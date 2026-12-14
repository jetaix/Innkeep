import { createHmac, timingSafeEqual } from "node:crypto";
import { stripeKey } from "./config";

/**
 * The few calls Innkeep makes to Stripe, over its HTTP API: no SDK, the
 * body is a form. Everything else (cards, invoices, receipts, cancelling)
 * happens on Stripe's own pages: Checkout and the customer portal.
 */
const API = "https://api.stripe.com/v1";
/**
 * The version every call is read with, so a change to the account's default
 * in the Dashboard never changes the shape of what Innkeep reads.
 */
export const STRIPE_VERSION = "2026-11-18.endive";

/** Flattens `{a: {b: 1}}` into Stripe's `a[b]=1`. */
export function form(fields: Record<string, unknown>, prefix = ""): URLSearchParams {
  const out = new URLSearchParams();
  const add = (key: string, value: unknown) => {
    if (value == null) return;
    if (typeof value === "object") {
      for (const [inner, nested] of Object.entries(value as Record<string, unknown>))
        add(`${key}[${inner}]`, nested);
    } else out.append(key, String(value));
  };
  for (const [key, value] of Object.entries(fields)) add(prefix ? `${prefix}[${key}]` : key, value);
  return out;
}

export class StripeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StripeError";
  }
}

/**
 * One call to Stripe. A POST given an `idempotencyKey` happens once however
 * often it is sent within a day: Stripe answers a repeat with the first result.
 */
export async function stripe<T>(
  path: string,
  fields?: Record<string, unknown>,
  idempotencyKey?: string,
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: fields ? "POST" : "GET",
    headers: {
      authorization: `Bearer ${stripeKey()}`,
      "stripe-version": STRIPE_VERSION,
      ...(fields ? { "content-type": "application/x-www-form-urlencoded" } : {}),
      ...(fields && idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
    },
    body: fields ? form(fields) : undefined,
  });
  const body = (await response.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!response.ok || !body)
    throw new StripeError(body?.error?.message ?? `Stripe answered ${response.status}`);
  return body;
}

/** Five minutes either way, as Stripe's own libraries allow. */
const TOLERANCE_S = 300;

/**
 * Whether a webhook really comes from Stripe: the `Stripe-Signature` header
 * holds the time and an HMAC of `time.payload` made with the endpoint's secret.
 */
export function stripeSignatureValid(
  payload: string,
  header: string | undefined,
  secret: string,
  now = Date.now(),
) {
  if (!header || !secret) return false;
  const parts = header.split(",").map((part) => part.split("=") as [string, string]);
  const time = Number(parts.find(([key]) => key === "t")?.[1]);
  if (!Number.isFinite(time) || Math.abs(now / 1000 - time) > TOLERANCE_S) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${time}.${payload}`).digest("hex"));
  return parts.some(([key, value]) => {
    if (key !== "v1" || !value) return false;
    const given = Buffer.from(value);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** What Innkeep reads of a subscription. Recent API versions keep the period on the item. */
export type StripeSubscription = {
  id: string;
  status: string;
  customer: string;
  cancel_at_period_end?: boolean;
  current_period_start?: number;
  current_period_end?: number;
  ended_at?: number | null;
  metadata?: Record<string, string>;
  items?: { data?: { current_period_start?: number; current_period_end?: number }[] };
};

export const periodEnd = (subscription: StripeSubscription): number | null => {
  const end = subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end;
  return end == null ? null : end * 1000;
};

export const periodStart = (subscription: StripeSubscription): number | null => {
  const start = subscription.current_period_start ?? subscription.items?.data?.[0]?.current_period_start;
  return start == null ? null : start * 1000;
};

/** The subscription an invoice bills: on the invoice in old versions, under `parent` since 2025. */
export type StripeInvoice = {
  subscription?: string | null;
  parent?: { subscription_details?: { subscription?: string | null } | null } | null;
};
export const subscriptionOfInvoice = (invoice: StripeInvoice): string | null =>
  invoice.parent?.subscription_details?.subscription ?? invoice.subscription ?? null;

/** Ends a subscription at once (`DELETE /v1/subscriptions/:id`): for an account being deleted. */
export async function cancelStripeSubscription(id: string): Promise<void> {
  const response = await fetch(`${API}/subscriptions/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${stripeKey()}`, "stripe-version": STRIPE_VERSION },
  });
  if (response.ok) return;
  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;
  // Already gone: nothing left to cancel.
  if (response.status === 404 || body?.error?.code === "resource_missing") return;
  throw new StripeError(body?.error?.message ?? `Stripe answered ${response.status}`);
}
