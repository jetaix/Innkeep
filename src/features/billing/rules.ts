/**
 * Whether a space may use the hosted Innkeep, from what is kept on it. Pure:
 * the caller reads the space and the clock.
 *
 * - Billing off (a self-hosted Innkeep, no Stripe key): everything is free.
 * - The main database is the host's own: free too.
 * - Otherwise a space has a free trial, then pays 10 € a month on the web
 *   (Stripe) or in the iPhone app (Apple, through RevenueCat, priced per country).
 */

/** An amount in minor units (cents) and its ISO currency, as Stripe keeps a price. */
export type Price = { amount: number; currency: string };

/**
 * The web price, VAT included. Stripe's `STRIPE_PRICE_ID` is what is really
 * charged: signed-in pages read it from Stripe, and fall back to this where
 * Stripe cannot be asked (the public pricing page, a self-hosted Innkeep).
 * Keep the two the same.
 */
export const WEB_PRICE: Price = { amount: 1000, currency: "EUR" };

/** A Stripe price as Innkeep shows it, or null when it has no fixed amount. */
export function priceOf(stripePrice: { unit_amount?: number | null; currency?: string }): Price | null {
  const { unit_amount: amount, currency } = stripePrice;
  if (typeof amount !== "number" || !currency) return null;
  return { amount, currency: currency.toUpperCase() };
}
export const TRIAL_DAYS = 7;
const DAY = 86_400_000;
/** A failed renewal is retried by the store for days: the space keeps working meanwhile. */
export const GRACE_DAYS = 3;

export type Plan = {
  store: string;
  createdAt: number;
  trialEndsAt: number | null;
  plan: string;
  paidUntil: number | null;
  paidThrough: "stripe" | "apple" | null;
};

export type AccessState = "free" | "trial" | "paid" | "expired";
export type Access = {
  state: AccessState;
  trialEndsAt: number | null;
  paidUntil: number | null;
  /** Whole days of trial left, rounded up; 0 outside the trial. */
  daysLeft: number;
  paidThrough: "stripe" | "apple" | null;
  /** The subscription will not renew: cancelled, still paid until `paidUntil`. */
  ending: boolean;
};

export const trialEnd = (space: Pick<Plan, "createdAt" | "trialEndsAt">) =>
  space.trialEndsAt ?? space.createdAt + TRIAL_DAYS * DAY;

export function access(space: Plan, now: number, billing: boolean, mainStore = ""): Access {
  const base = { trialEndsAt: null, paidUntil: null, daysLeft: 0, paidThrough: null, ending: false };
  if (!billing || space.store === mainStore) return { ...base, state: "free" };
  const paidUntil = space.paidUntil;
  const paid = paidUntil != null && paidUntil + GRACE_DAYS * DAY > now && space.plan !== "none";
  const ends = trialEnd(space);
  const common = {
    trialEndsAt: ends,
    paidUntil,
    paidThrough: space.paidThrough,
    ending: space.plan === "canceled",
  };
  if (paid) return { ...common, state: "paid", daysLeft: 0 };
  if (ends > now) return { ...common, state: "trial", daysLeft: Math.ceil((ends - now) / DAY) };
  return { ...common, state: "expired", daysLeft: 0 };
}

/**
 * Paths of the app's API (after `/api/app`) a space whose trial is over may
 * still use: who they are, the subscription itself, their password, signing out.
 */
const OPEN_WHEN_EXPIRED = /^\/(?:session|billing(?:\/[a-z]+)?|account\/password(?:\/native)?)$/;
export const openWhenExpired = (path: string) => OPEN_WHEN_EXPIRED.test(path);

/**
 * Stripe's trial must end at least two days ahead: a trial with less left is
 * charged at once. Answers the trial end to give Stripe, in seconds, or null.
 */
export function stripeTrialEnd(trialEndsAt: number, now: number): number | null {
  return trialEndsAt - now > 2 * DAY + 60_000 ? Math.floor(trialEndsAt / 1000) : null;
}
