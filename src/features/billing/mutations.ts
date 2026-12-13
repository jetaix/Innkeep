import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { central, getDb, spaces } from "@/db";
import { parse } from "@/lib/form";
import { appUserId, revenueCatKey, spaceOfAppUser, stripePrice } from "./config";
import { appleChange, sendAppleTransaction } from "./revenuecat";
import { stripeTrialEnd, trialEnd } from "./rules";
import { periodEnd, type StripeSubscription, stripe } from "./stripe";

/**
 * Changes to a space's subscription: starting one on Stripe's pages, and
 * what Stripe and RevenueCat say afterwards. The stores are the truth; the
 * space keeps a copy so each request can be checked without asking them.
 */
const findSpace = (id: number) =>
  central(() =>
    getDb()
      .select()
      .from(spaces)
      .where(eq(spaces.id, id))
      .then((rows) => rows[0]),
  );

type Change = {
  plan: string;
  paidUntil: number | null;
  through: "stripe" | "apple";
  subscription?: string;
  customer?: string;
};

/**
 * Keeps what a store said. A space paid through both keeps the later end:
 * news from one store never shortens what the other was paid for.
 */
export async function recordPlan(spaceId: number, change: Change) {
  await central(async () => {
    const db = getDb();
    const space = await db
      .select()
      .from(spaces)
      .where(eq(spaces.id, spaceId))
      .then((rows) => rows[0]);
    if (!space) return;
    const other = space.paidThrough && space.paidThrough !== change.through;
    if (other && (space.paidUntil ?? 0) > Math.max(Date.now(), change.paidUntil ?? 0)) return;
    await db
      .update(spaces)
      .set({
        plan: change.plan,
        paidUntil: change.paidUntil,
        paidThrough: change.through,
        ...(change.subscription ? { stripeSubscription: change.subscription } : {}),
        ...(change.customer ? { stripeCustomer: change.customer } : {}),
      })
      .where(eq(spaces.id, spaceId));
  });
}

/** The Stripe customer for a space, made the first time it is needed. */
async function customerOf(spaceId: number, email: string): Promise<string> {
  const space = await findSpace(spaceId);
  if (!space) throw new Error("No such space");
  if (space.stripeCustomer) return space.stripeCustomer;
  const made = await stripe<{ id: string }>("/customers", {
    email,
    name: space.name,
    metadata: { space_id: spaceId },
  });
  await central(() => getDb().update(spaces).set({ stripeCustomer: made.id }).where(eq(spaces.id, spaceId)));
  return made.id;
}

/**
 * A Checkout page for the monthly subscription. What is left of the free
 * trial carries over, so subscribing early never costs days.
 */
export async function startCheckout(spaceId: number, email: string, origin: string): Promise<string> {
  const space = await findSpace(spaceId);
  if (!space) throw new Error("No such space");
  const customer = await customerOf(spaceId, email);
  const trial = stripeTrialEnd(trialEnd(space), Date.now());
  const session = await stripe<{ url: string }>("/checkout/sessions", {
    mode: "subscription",
    customer,
    client_reference_id: spaceId,
    line_items: [{ price: stripePrice(), quantity: 1 }],
    allow_promotion_codes: true,
    // The $10 includes tax: Stripe Tax works out the VAT or sales tax inside it
    // from the address, and every renewal keeps doing so.
    automatic_tax: { enabled: true },
    customer_update: { address: "auto", name: "auto" },
    tax_id_collection: { enabled: true },
    subscription_data: { metadata: { space_id: spaceId }, ...(trial ? { trial_end: trial } : {}) },
    success_url: `${origin}/settings?tab=account&subscribed=1#subscription`,
    cancel_url: `${origin}/settings?tab=account#subscription`,
  });
  return session.url;
}

/** Stripe's customer portal: the card, the invoices, cancelling. */
export async function openPortal(spaceId: number, origin: string): Promise<string> {
  const space = await findSpace(spaceId);
  if (!space?.stripeCustomer) throw new Error("This space has no Stripe customer");
  const session = await stripe<{ url: string }>("/billing_portal/sessions", {
    customer: space.stripeCustomer,
    return_url: `${origin}/settings?tab=account#subscription`,
  });
  return session.url;
}

/** The space a Stripe subscription is for: its metadata, or the customer the space keeps. */
async function spaceOfSubscription(subscription: StripeSubscription): Promise<number | null> {
  const named = Number(subscription.metadata?.space_id);
  if (Number.isInteger(named) && named > 0) return named;
  const row = await central(() =>
    getDb()
      .select({ id: spaces.id })
      .from(spaces)
      .where(eq(spaces.stripeCustomer, subscription.customer))
      .then((rows) => rows[0]),
  );
  return row?.id ?? null;
}

/** Applies a webhook event Stripe signed (see `stripeSignatureValid`). Other events are ignored. */
export async function applyStripeEvent(event: { type?: string; data?: { object?: unknown } }) {
  const object = event.data?.object;
  if (!object || typeof object !== "object") return;
  if (event.type === "checkout.session.completed") {
    const session = object as { client_reference_id?: string; customer?: string; subscription?: string };
    const spaceId = Number(session.client_reference_id);
    if (!session.subscription || !Number.isInteger(spaceId)) return;
    // The session does not say until when: the subscription does.
    const subscription = await stripe<StripeSubscription>(`/subscriptions/${session.subscription}`);
    await recordPlan(spaceId, fromStripe(subscription));
    return;
  }
  if (!event.type?.startsWith("customer.subscription.")) return;
  const subscription = object as StripeSubscription;
  const spaceId = await spaceOfSubscription(subscription);
  if (spaceId == null) return;
  await recordPlan(spaceId, fromStripe(subscription, event.type === "customer.subscription.deleted"));
}

function fromStripe(subscription: StripeSubscription, deleted = false): Change {
  const ended = subscription.ended_at ? subscription.ended_at * 1000 : Date.now();
  return {
    plan: deleted ? "expired" : subscription.cancel_at_period_end ? "canceled" : subscription.status,
    paidUntil: deleted ? ended : periodEnd(subscription),
    through: "stripe",
    subscription: subscription.id,
    customer: subscription.customer,
  };
}

const appleSent = z.object({ jws: z.string().min(20).max(20_000) });

/** A purchase made in the iPhone app: RevenueCat checks it with Apple, and the space is paid at once. */
export async function recordApplePurchase(spaceId: number, input: unknown) {
  if (!revenueCatKey()) throw new Error("RevenueCat is not set up");
  const { jws } = parse(appleSent, input);
  const granted = await sendAppleTransaction(appUserId(spaceId), jws);
  if (granted.active)
    await recordPlan(spaceId, { plan: "active", paidUntil: granted.expiresAt, through: "apple" });
  return granted;
}

/** Applies a RevenueCat webhook event (its Authorization header already checked). */
export async function applyRevenueCatEvent(body: unknown) {
  const event = (
    body as { event?: { type?: string; app_user_id?: string; expiration_at_ms?: number | null } } | null
  )?.event;
  if (!event) return;
  const spaceId = spaceOfAppUser(event.app_user_id);
  const change = appleChange(event);
  if (spaceId == null || !change) return;
  await recordPlan(spaceId, { ...change, through: "apple" });
}
