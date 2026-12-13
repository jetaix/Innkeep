import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  aiAdvice,
  central,
  charges,
  dismissedSuggestions,
  getDb,
  MAIN_STORE,
  newStore,
  properties,
  spaces,
  users,
  withData,
  withSpace,
} from "@/db";
import { seedDemo } from "@/db/seed";
import { parse } from "@/lib/form";
import { MIN_PASSWORD } from "./mutations";
import { hashPassword } from "./password";

/**
 * The account an app store's reviewer signs in with: an admin in a space of
 * its own, filled with the sample properties and bookings. Made by the
 * host from a shell (`bun run review-account`), never from a request, so it
 * passes whatever `SIGN_UP` says.
 *
 * Running it again is safe and is how the account is refreshed before a
 * submission: the password becomes the one given, and the space is emptied
 * and filled again with the sample data around today, with guest names and
 * payouts, whatever the last reviewer added or changed.
 */
export const REVIEW_EMAIL = "hello.apple@innkeep.club";
const REVIEW_NAME = "App Review";

const given = z.object({
  email: z
    .email()
    .max(200)
    .transform((value) => value.trim().toLowerCase()),
  password: z.string().min(MIN_PASSWORD).max(500),
  name: z.string().trim().min(1).max(100).default(REVIEW_NAME),
});

/** Refused: the address belongs to the host's own data, which sample data must never touch. */
export class HostAccountError extends Error {
  constructor() {
    super("This address is in the host's own space. Choose an address used only for review.");
    this.name = "HostAccountError";
  }
}

export async function prepareReviewAccount(input: unknown) {
  const data = parse(given, input);
  const { user, space, created } = await central(async () => {
    const db = getDb();
    const found = await db
      .select({ user: users, space: spaces })
      .from(users)
      .innerJoin(spaces, eq(spaces.id, users.spaceId))
      .where(eq(users.email, data.email))
      .then((rows) => rows[0]);
    if (found) {
      if (found.space.store === MAIN_STORE) throw new HostAccountError();
      // A new password also ends every session the last reviewer had open.
      const user = await db
        .update(users)
        .set({ passwordHash: hashPassword(data.password), role: "admin" })
        .where(eq(users.id, found.user.id))
        .returning()
        .then((rows) => rows[0]);
      return { user, space: found.space, created: false };
    }

    const now = Date.now();
    let space = await db
      .insert(spaces)
      .values({ name: data.name, store: "pending", createdAt: now })
      .returning()
      .then((rows) => rows[0]);
    try {
      space = await db
        .update(spaces)
        .set({ store: await newStore(space.id) })
        .where(eq(spaces.id, space.id))
        .returning()
        .then((rows) => rows[0]);
      const user = await db
        .insert(users)
        .values({
          spaceId: space.id,
          email: data.email,
          name: data.name,
          role: "admin",
          passwordHash: hashPassword(data.password),
          createdAt: now,
        })
        .returning()
        .then((rows) => rows[0]);
      return { user, space, created: true };
    } catch (error) {
      await db.delete(spaces).where(eq(spaces.id, space.id));
      throw error;
    }
  });

  await withData("real", () =>
    withSpace({ id: space.id, store: space.store }, async () => {
      // The space is the reviewer's alone: everything goes, its stays and listings with their properties.
      const db = getDb();
      await db.transaction(async (tx) => {
        await tx.delete(properties);
        await tx.delete(charges);
        await tx.delete(dismissedSuggestions);
        await tx.delete(aiAdvice);
      });
      await seedDemo();
    }),
  );
  return { created, email: user.email, spaceId: space.id };
}
