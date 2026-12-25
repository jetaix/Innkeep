import { revenueCatEntitlement, revenueCatKey, revenueCatStripeKey } from "./config";

/**
 * The iPhone app sells the same subscription through Apple. The app buys with
 * StoreKit (Exact's `@exact/purchases`) and hands the signed transaction to
 * the server, which passes it to RevenueCat; RevenueCat checks it with Apple,
 * then tells the server about every renewal, cancellation and expiry through
 * its webhook. On the phone RevenueCat only shows its Customer Center (manage,
 * cancel, refund, restore), signed in as the same space; it never finishes a
 * purchase, which stays Exact's.
 */
const API = "https://api.revenuecat.com/v1";

export type Entitlement = { expiresAt: number | null; active: boolean };

type CustomerInfo = {
  subscriber?: {
    entitlements?: Record<
      string,
      { expires_date?: string | null; grace_period_expires_date?: string | null }
    >;
  };
};

/** The entitlement in RevenueCat's answer: until when the person has paid. */
export function entitlementOf(info: CustomerInfo, name: string, now = Date.now()): Entitlement {
  const found = info.subscriber?.entitlements?.[name];
  if (!found) return { expiresAt: null, active: false };
  const until = found.grace_period_expires_date ?? found.expires_date;
  const expiresAt = until ? Date.parse(until) : null;
  return { expiresAt, active: expiresAt == null || expiresAt > now };
}

/** Sends an App Store transaction (its JWS) to RevenueCat for the space, and answers with what it grants. */
export async function sendAppleTransaction(appUserId: string, jws: string): Promise<Entitlement> {
  const response = await fetch(`${API}/receipts`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${revenueCatKey()}`,
      "content-type": "application/json",
      "x-platform": "ios",
    },
    body: JSON.stringify({ app_user_id: appUserId, fetch_token: jws }),
  });
  const body = (await response.json().catch(() => null)) as (CustomerInfo & { message?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.message ?? `RevenueCat answered ${response.status}`);
  return entitlementOf(body, revenueCatEntitlement());
}

/**
 * Tells RevenueCat about a web subscription, so it shows beside the App
 * Store ones (charts, customers, the same entitlement) under the same app
 * user id. Only a copy: Stripe's own webhook still decides the space's plan.
 * Sending the same subscription again refreshes it at once (a cancellation,
 * a renewal) instead of at RevenueCat's next check.
 */
export async function sendStripeSubscription(appUserId: string, subscription: string) {
  const response = await fetch(`${API}/receipts`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${revenueCatStripeKey()}`,
      "content-type": "application/json",
      "x-platform": "stripe",
    },
    body: JSON.stringify({ app_user_id: appUserId, fetch_token: subscription }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `RevenueCat answered ${response.status}`);
  }
}

/**
 * Stores whose RevenueCat events the server leaves alone: web purchases,
 * which Stripe's own webhook already applies. Everything else (the App Store,
 * a promotional grant from RevenueCat's dashboard) counts as the iPhone's.
 */
const WEB_STORES = new Set(["STRIPE", "RC_BILLING", "PADDLE"]);

/** What a RevenueCat webhook event changes on a space; null for events that change nothing. */
export type AppleChange = { plan: string; paidUntil: number | null };

export function appleChange(event: {
  type?: string;
  store?: string;
  expiration_at_ms?: number | null;
}): AppleChange | null {
  if (event.store && WEB_STORES.has(event.store)) return null;
  const until = event.expiration_at_ms ?? null;
  switch (event.type) {
    case "INITIAL_PURCHASE":
    case "RENEWAL":
    case "UNCANCELLATION":
    case "PRODUCT_CHANGE":
    case "SUBSCRIPTION_EXTENDED":
      return { plan: "active", paidUntil: until };
    case "CANCELLATION":
      return { plan: "canceled", paidUntil: until };
    case "BILLING_ISSUE":
      return { plan: "past_due", paidUntil: until };
    case "EXPIRATION":
      return { plan: "expired", paidUntil: until };
    default:
      return null;
  }
}
