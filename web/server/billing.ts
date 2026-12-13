import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { withData } from "../../src/db";
import {
  billingEnabled,
  revenueCatWebhookAuth,
  stripeWebhookSecret,
} from "../../src/features/billing/config";
import {
  applyRevenueCatEvent,
  applyStripeEvent,
  openPortal,
  recordApplePurchase,
  startCheckout,
} from "../../src/features/billing/mutations";
import { billingOf } from "../../src/features/billing/queries";
import { stripeSignatureValid } from "../../src/features/billing/stripe";
import { adminOnly, type Env } from "./env";

/**
 * The hosted version's subscription. `billing` joins the app's API, behind
 * the session; `stores` are the two webhooks the stores call, each behind
 * its own secret. With billing off (a self-hosted Innkeep) the page reads
 * "free" and the rest answers 404.
 */
const off = () => new HTTPException(404, { message: "Billing is off on this Innkeep." });

/** Where the browser is: Stripe sends it back there. */
const originOf = (url: string, forwarded?: string) => {
  const { protocol, host } = new URL(url);
  return `${forwarded ?? protocol.replace(":", "")}://${host}`;
};

export const billing = new Hono<Env>()
  .get("/billing", async (c) => {
    const space = c.get("space");
    if (!space) throw adminOnly();
    return c.json(await billingOf(space.id));
  })
  .post("/billing/checkout", async (c) => {
    const space = c.get("space");
    const member = c.get("member");
    if (!space || !member || c.get("role") !== "admin") throw adminOnly();
    if (!billingEnabled()) throw off();
    const url = await startCheckout(
      space.id,
      member.email,
      originOf(c.req.url, c.req.header("x-forwarded-proto")),
    );
    return c.json({ url });
  })
  .post("/billing/portal", async (c) => {
    const space = c.get("space");
    if (!space || c.get("role") !== "admin") throw adminOnly();
    if (!billingEnabled()) throw off();
    return c.json({
      url: await openPortal(space.id, originOf(c.req.url, c.req.header("x-forwarded-proto"))),
    });
  })
  // The iPhone app hands over the App Store transaction it just bought (see `recordApplePurchase`).
  .post("/billing/apple", async (c) => {
    const space = c.get("space");
    if (!space || c.get("role") !== "admin") throw adminOnly();
    if (!billingEnabled()) throw off();
    const granted = await recordApplePurchase(space.id, await c.req.json().catch(() => null));
    return c.json({ ok: true as const, active: granted.active, paidUntil: granted.expiresAt });
  });

const same = (a: string, b: string) => {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
};

export const stores = new Hono()
  /*
   * Stripe: subscriptions started, renewed, failing, cancelled. The raw body
   * is what Stripe signed, so it is read as text before anything else.
   */
  .post("/api/stripe/webhook", async (c) => {
    const secret = stripeWebhookSecret();
    if (!billingEnabled() || !secret) return c.json({ error: "Set STRIPE_WEBHOOK_SECRET to enable it" }, 503);
    const payload = await c.req.text();
    if (!stripeSignatureValid(payload, c.req.header("stripe-signature"), secret)) {
      return c.json({ error: "Bad signature" }, 400);
    }
    await withData("real", () => applyStripeEvent(JSON.parse(payload)));
    return c.json({ received: true });
  })
  // RevenueCat: the same for the App Store. It sends the Authorization header set in its dashboard.
  .post("/api/revenuecat/webhook", async (c) => {
    const secret = revenueCatWebhookAuth();
    if (!billingEnabled() || !secret)
      return c.json({ error: "Set REVENUECAT_WEBHOOK_AUTH to enable it" }, 503);
    const sent = c.req.header("authorization") ?? "";
    if (!same(sent, secret) && !same(sent, `Bearer ${secret}`)) return c.json({ error: "Unauthorized" }, 401);
    await withData("real", async () => applyRevenueCatEvent(await c.req.json().catch(() => null)));
    return c.json({ received: true });
  });
