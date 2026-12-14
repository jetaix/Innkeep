import "server-only";
import { eq } from "drizzle-orm";
import { central, getDb, MAIN_STORE, spaces } from "@/db";
import { appUserId, billingEnabled, revenueCatKey, stripePrice } from "./config";
import { type Access, access, type Price, priceOf, TRIAL_DAYS, WEB_PRICE } from "./rules";
import { stripe } from "./stripe";

const HOUR = 3_600_000;
let known: { id: string; at: number; price: Price } | null = null;

/**
 * What Checkout charges: the amount and currency of `STRIPE_PRICE_ID`, asked
 * of Stripe once an hour. Falls back to `WEB_PRICE` when Stripe is off or silent.
 */
export async function webPrice(now = Date.now()): Promise<Price> {
  const id = stripePrice();
  if (!billingEnabled() || !id) return WEB_PRICE;
  if (known?.id === id && now - known.at < HOUR) return known.price;
  try {
    const price = priceOf(
      await stripe<{ unit_amount: number | null; currency: string }>(`/prices/${encodeURIComponent(id)}`),
    );
    if (!price) return WEB_PRICE;
    known = { id, at: now, price };
    return price;
  } catch {
    return WEB_PRICE;
  }
}

/** A space's subscription as its pages show it. */
export async function billingOf(spaceId: number, now = Date.now()) {
  const row = await central(() =>
    getDb()
      .select()
      .from(spaces)
      .where(eq(spaces.id, spaceId))
      .then((rows) => rows[0]),
  );
  const enabled = billingEnabled();
  const seen: Access = row
    ? access(row, now, enabled, MAIN_STORE)
    : {
        state: enabled ? "expired" : "free",
        trialEndsAt: null,
        paidUntil: null,
        daysLeft: 0,
        paidThrough: null,
        ending: false,
      };
  return {
    enabled,
    price: enabled ? await webPrice() : WEB_PRICE,
    trialDays: TRIAL_DAYS,
    ...seen,
    // The portal is Stripe's: only a space that paid on the web has one.
    manage: Boolean(row?.stripeCustomer) && seen.paidThrough !== "apple",
    // What the iPhone app needs to open RevenueCat's Customer Center for this space: the app's
    // public key (made to sit in apps) and the id RevenueCat knows the space by.
    appStore: enabled && revenueCatKey() ? { key: revenueCatKey(), customer: appUserId(spaceId) } : null,
  };
}

export type Billing = Awaited<ReturnType<typeof billingOf>>;
