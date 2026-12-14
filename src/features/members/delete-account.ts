import "server-only";
import { createClerkClient } from "@clerk/backend";
import { and, count, eq, ne } from "drizzle-orm";
import {
  accessRequests,
  central,
  getDb,
  identities,
  invitations,
  liveActivityDevices,
  MAIN_STORE,
  pushDevices,
  removeStore,
  spaces,
  users,
  withSpace,
} from "@/db";
import { cancelStripeSubscription } from "../billing/stripe";
import { clerkEnabled } from "./clerk";

/**
 * A person deleting their own account. What goes depends on where they are:
 *
 * - Alone in their space (the usual hosted account): the whole space goes.
 *   Its data (properties, bookings, money, cleanings, messages) is deleted
 *   with its database, the Stripe subscription is cancelled at once, the
 *   Clerk user is deleted, and so is the space itself.
 * - One of several people in a space: only they go (their user, their reset
 *   links, their phone's notification tokens, their Clerk user). The space
 *   and its data stay with the others.
 * - Refused when it would leave a space nobody can run: the last admin of a
 *   space where others remain (they make someone else admin first), and the
 *   last admin of the main database, which holds every account and is never
 *   deleted from the app (a self-hosted host deletes its data folder).
 *
 * An App Store subscription cannot be cancelled by a server: the page tells
 * the person to cancel it in their iPhone's Settings.
 */
export type Deletion =
  | { allowed: true; scope: "space" | "member"; others: number; paidThrough: "stripe" | "apple" | null }
  | { allowed: false; reason: "main" | "lastAdmin"; others: number };

type Member = { id: number; spaceId: number; role: string };

const ACTIVE = new Set(["active", "trialing", "past_due"]);

/** What deleting this member's account would do, or why it cannot. */
export async function deletionPlan(member: Member): Promise<Deletion> {
  return central(async () => {
    const db = getDb();
    const space = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, member.spaceId))
      .then((rows) => rows[0]);
    const tally = async (extra?: ReturnType<typeof eq>) =>
      (
        await db
          .select({ n: count() })
          .from(users)
          .where(and(eq(users.spaceId, member.spaceId), ne(users.id, member.id), extra))
      )[0]?.n ?? 0;
    const others = await tally();
    const otherAdmins = await tally(eq(users.role, "admin"));
    const lastAdmin = member.role === "admin" && otherAdmins === 0;
    const main = !space || space.store === MAIN_STORE;
    if (lastAdmin && main) return { allowed: false, reason: "main", others };
    if (lastAdmin && others > 0) return { allowed: false, reason: "lastAdmin", others };
    if (others > 0 || main) return { allowed: true, scope: "member", others, paidThrough: null };
    const paying = ACTIVE.has(space.plan) ? (space.paidThrough ?? null) : null;
    return { allowed: true, scope: "space", others: 0, paidThrough: paying };
  });
}

export class DeletionRefused extends Error {
  constructor(readonly reason: "main" | "lastAdmin" | "confirm" | "billing") {
    super(`The account cannot be deleted (${reason})`);
    this.name = "DeletionRefused";
  }
}

export type ClerkDelete = (userId: string) => Promise<void>;
const clerkDelete: ClerkDelete = async (userId) => {
  await createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY?.trim() ?? "" }).users.deleteUser(userId);
};

/**
 * Deletes the member's account as `deletionPlan` describes, once they typed
 * their own email address to confirm. Order matters: what can fail outside
 * (Stripe) happens before anything is deleted, so a refusal leaves all as it
 * was; Clerk is asked last, and a failure there is logged, not thrown, since
 * the Innkeep account is gone by then and the person can no longer get in.
 */
export async function deleteAccount(
  member: Member & { email: string },
  typed: unknown,
  {
    cancel = cancelStripeSubscription,
    forget = clerkDelete,
  }: { cancel?: typeof cancelStripeSubscription; forget?: ClerkDelete } = {},
): Promise<Deletion & { allowed: true }> {
  if (typeof typed !== "string" || typed.trim().toLowerCase() !== member.email.toLowerCase())
    throw new DeletionRefused("confirm");
  const plan = await deletionPlan(member);
  if (!plan.allowed) throw new DeletionRefused(plan.reason);

  const space = await central(() =>
    getDb()
      .select()
      .from(spaces)
      .where(eq(spaces.id, member.spaceId))
      .then((rows) => rows[0]),
  );
  if (plan.scope === "space" && space?.stripeSubscription && plan.paidThrough === "stripe") {
    try {
      await cancel(space.stripeSubscription);
    } catch (error) {
      console.error("[account] could not cancel the Stripe subscription", error);
      throw new DeletionRefused("billing");
    }
  }

  // The data first: if its database cannot be removed, the account is still there to try again.
  if (plan.scope === "space" && space) await removeStore(space.store);

  const subjects = await central(async () => {
    const db = getDb();
    const tied = await db
      .select({ subject: identities.subject })
      .from(identities)
      .where(and(eq(identities.userId, member.id), eq(identities.provider, "clerk")));
    await db.delete(identities).where(eq(identities.userId, member.id));
    await db.delete(accessRequests).where(eq(accessRequests.email, member.email.toLowerCase()));
    if (plan.scope === "space") {
      await db.delete(invitations).where(eq(invitations.spaceId, member.spaceId));
      await db.delete(users).where(eq(users.spaceId, member.spaceId));
    } else {
      await db.delete(invitations).where(eq(invitations.userId, member.id));
      await db.delete(users).where(eq(users.id, member.id));
    }
    return tied.map((row) => row.subject);
  });

  if (plan.scope === "space" && space) {
    await central(() => getDb().delete(spaces).where(eq(spaces.id, space.id)));
  } else if (space) {
    // The space stays: only this person's phone stops getting its notifications.
    await withSpace({ id: space.id, store: space.store }, async () => {
      const db = getDb();
      await db.delete(pushDevices).where(eq(pushDevices.userId, member.id));
      await db.delete(liveActivityDevices).where(eq(liveActivityDevices.userId, member.id));
    });
  }

  if (clerkEnabled()) {
    for (const subject of subjects) {
      await forget(subject).catch((error) =>
        console.error("[account] could not delete the Clerk user", error),
      );
    }
  }
  return plan;
}
