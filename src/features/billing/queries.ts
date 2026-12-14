import "server-only";
import { eq } from "drizzle-orm";
import { central, getDb, MAIN_STORE, spaces } from "@/db";
import { appUserId, billingEnabled, revenueCatKey } from "./config";
import { type Access, access, PRICE_USD, TRIAL_DAYS } from "./rules";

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
    price: PRICE_USD,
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
