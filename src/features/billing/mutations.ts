import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { central, getDb, spaces } from "@/db";
import { parse } from "@/lib/form";
import { appUserId, revenueCatKey, revenueCatStripeKey, spaceOfAppUser, stripePrice } from "./config";
import { appleChange, sendAppleTransaction, sendStripeSubscription } from "./revenuecat";
import { stripeTrialEnd, trialEnd } from "./rules";
import {
  periodEnd,
  periodStart,
  type StripeInvoice,
  type StripeSubscription,
  stripe,
  subscriptionOfInvoice,
} from "./stripe";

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
  const fields = { email, name: space.name, metadata: { space_id: spaceId } };
  // Two clicks on Subscribe make one customer, not two: the same request has the same key.
  const key = createHash("sha256").update(JSON.stringify(fields)).digest("hex").slice(0, 32);
  const made = await stripe<{ id: string }>("/customers", fields, `innkeep-customer-${spaceId}-${key}`);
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
    // The price includes tax: Stripe Tax works out the VAT or sales tax inside it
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

/** The subscription an event is about, whichever object the event carries. */
function subscriptionOfEvent(type: string, object: Record<string, unknown>): string | null {
  if (type === "checkout.session.completed") return (object.subscription as string | null) ?? null;
  if (type.startsWith("customer.subscription.")) return (object.id as string | undefined) ?? null;
  if (type === "invoice.paid" || type === "invoice.payment_failed")
    return subscriptionOfInvoice(object as StripeInvoice);
  return null;
}

/**
 * Applies a webhook event Stripe signed (see `stripeSignatureValid`). Other
 * events are ignored. Events come late, twice or out of order, so the event
 * only says which subscription changed: what is kept is the subscription as
 * Stripe has it now. A failure throws, and Stripe sends the event again.
 */
export async function applyStripeEvent(event: { type?: string; data?: { object?: unknown } }) {
  const object = event.data?.object;
  if (!event.type || !object || typeof object !== "object") return;
  const id = subscriptionOfEvent(event.type, object as Record<string, unknown>);
  if (!id) return;
  const subscription = await stripe<StripeSubscription>(`/subscriptions/${id}`);
  const named = Number((object as { client_reference_id?: string }).client_reference_id);
  const spaceId =
    event.type === "checkout.session.completed" && Number.isInteger(named) && named > 0
      ? named
      : await spaceOfSubscription(subscription);
  if (spaceId == null) return;
  const space = await findSpace(spaceId);
  if (!space) return;
  // An old subscription ending says nothing about the one the space has now.
  const replaced = space.stripeSubscription && space.stripeSubscription !== subscription.id;
  if (replaced && ENDED.has(subscription.status)) return;
  await recordPlan(spaceId, fromStripe(subscription));
  if (revenueCatStripeKey() && TOLD_TO_REVENUECAT.has(event.type))
    await copyToRevenueCat(spaceId, subscription.id);
}

/** The events that start, change or end a subscription: each one is copied to RevenueCat. */
const TOLD_TO_REVENUECAT = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

/**
 * RevenueCat's copy is only for its dashboard, so a failure there is logged
 * and never fails Stripe's webhook: the space is already up to date, and an
 * error would make Stripe send the event again for days.
 */
async function copyToRevenueCat(spaceId: number, subscription: string) {
  try {
    await sendStripeSubscription(appUserId(spaceId), subscription);
  } catch (error) {
    console.error(`RevenueCat did not take Stripe subscription ${subscription}:`, error);
  }
}

/** Statuses after which a subscription never bills again. */
const ENDED = new Set(["canceled", "incomplete_expired"]);
/** Statuses where the last bill is unpaid: Stripe retries it, the space keeps the grace days. */
const UNPAID = new Set(["past_due", "unpaid", "incomplete", "paused"]);

/**
 * What a subscription means for the space. An unpaid renewal has already
 * moved the period on, so the space is paid only until the period began.
 */
export function fromStripe(subscription: StripeSubscription, now = Date.now()): Change {
  const common = {
    through: "stripe" as const,
    subscription: subscription.id,
    customer: subscription.customer,
  };
  if (ENDED.has(subscription.status)) {
    const ended = subscription.ended_at ? subscription.ended_at * 1000 : now;
    return { ...common, plan: "expired", paidUntil: ended };
  }
  if (UNPAID.has(subscription.status))
    return { ...common, plan: subscription.status, paidUntil: periodStart(subscription) ?? now };
  return {
    ...common,
    plan: subscription.cancel_at_period_end ? "canceled" : subscription.status,
    paidUntil: periodEnd(subscription),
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

/**
 * Applies a RevenueCat webhook event (its Authorization header already
 * checked). Events about web subscriptions are skipped (see `appleChange`):
 * Stripe's webhook has applied them, and recording them as Apple's would
 * hide the Stripe subscription from Settings.
 */
export async function applyRevenueCatEvent(body: unknown) {
  const event = (
    body as {
      event?: { type?: string; store?: string; app_user_id?: string; expiration_at_ms?: number | null };
    } | null
  )?.event;
  if (!event) return;
  const spaceId = spaceOfAppUser(event.app_user_id);
  const change = appleChange(event);
  if (spaceId == null || !change) return;
  await recordPlan(spaceId, { ...change, through: "apple" });
}
