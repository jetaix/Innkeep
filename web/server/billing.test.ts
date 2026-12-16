import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { central, getDb, spaces } from "../../src/db";
import { app, server } from "./app";
import { signedUp } from "./testing";

const call = (method: string, path: string, cookie?: string, body?: unknown) =>
  app.request(`/api/app${path}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const DAY = 86_400_000;
const setSpace = (id: number, values: Partial<typeof spaces.$inferInsert>) =>
  central(() => getDb().update(spaces).set(values).where(eq(spaces.id, id)));

function stripeEvent(event: unknown, secret = "whsec_test") {
  const payload = JSON.stringify(event);
  const time = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${time}.${payload}`).digest("hex");
  return server.request("/api/stripe/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "stripe-signature": `t=${time},v1=${signature}` },
    body: payload,
  });
}

/** Stripe as the webhook handler reads it back: the subscriptions it holds now. */
const stripeHas = new Map<string, Record<string, unknown>>();
const realFetch = globalThis.fetch;
const stripeCalls: { url: string; headers: Record<string, string> }[] = [];
function fakeStripe(input: string | URL | Request, init?: RequestInit) {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith("https://api.stripe.com/")) return realFetch(input, init);
  stripeCalls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
  const found = stripeHas.get(url.split("/").pop() ?? "");
  return Promise.resolve(
    found
      ? Response.json(found)
      : Response.json({ error: { message: "No such subscription" } }, { status: 404 }),
  );
}
const seconds = (at: number) => Math.floor(at / 1000);
const subscriptionOf = (space: number, id: string, status: string, start: number, end: number) => ({
  id,
  status,
  customer: "cus_1",
  metadata: { space_id: String(space) },
  items: { data: [{ current_period_start: seconds(start), current_period_end: seconds(end) }] },
});

const revenueCat = (event: unknown, auth = "rc-secret") =>
  server.request("/api/revenuecat/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: auth },
    body: JSON.stringify({ event }),
  });

describe("the hosted version's subscription", () => {
  let host = "";
  let guest = { cookie: "", space: 0 };

  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "";
    process.env.SIGN_UP = "open";
    host = (await signedUp("host@example.com")).cookie;
    const made = await signedUp("guest@example.com", "A guest");
    guest = { cookie: made.cookie, space: made.space.id };
    vi.stubGlobal("fetch", fakeStripe);
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    for (const name of [
      "STRIPE_SECRET_KEY",
      "STRIPE_PRICE_ID",
      "STRIPE_WEBHOOK_SECRET",
      "REVENUECAT_WEBHOOK_AUTH",
      "REVENUECAT_STRIPE_API_KEY",
    ]) {
      delete process.env[name];
    }
  });

  it("is free, and asks nothing, while Stripe is not set up (a self-hosted Innkeep)", async () => {
    await setSpace(guest.space, { trialEndsAt: Date.now() - DAY });
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({
      enabled: false,
      state: "free",
    });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(200);
    expect((await call("POST", "/billing/checkout", guest.cookie)).status).toBe(404);
    expect((await stripeEvent({ type: "x" })).status).toBe(503);
  });

  it("gives a new space seven days, then keeps only the subscription open", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test";
    process.env.STRIPE_PRICE_ID = "price_test";
    // The amount shown is the one Stripe charges, whatever its currency.
    stripeHas.set("price_test", { id: "price_test", unit_amount: 1200, currency: "eur" });
    await setSpace(guest.space, { trialEndsAt: Date.now() + 3 * DAY });
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({
      enabled: true,
      state: "trial",
      daysLeft: 3,
      price: { amount: 1200, currency: "EUR" },
    });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(200);

    await setSpace(guest.space, { trialEndsAt: Date.now() - DAY });
    const refused = await call("GET", "/overview", guest.cookie);
    expect(refused.status).toBe(402);
    expect((await call("GET", "/session", guest.cookie)).status).toBe(200);
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({ state: "expired" });
  });

  it("opens Checkout with the price, tax worked out inside it, and the trial left", async () => {
    await setSpace(guest.space, { trialEndsAt: Date.now() + 5 * DAY, stripeCustomer: "cus_1" });
    const sent: Record<string, URLSearchParams> = {};
    vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.startsWith("https://api.stripe.com/")) return realFetch(input, init);
      sent[new URL(url).pathname] = new URLSearchParams(String(init?.body ?? ""));
      return Promise.resolve(Response.json({ id: "cs_1", url: "https://checkout.stripe.com/c/cs_1" }));
    });
    try {
      const opened = await call("POST", "/billing/checkout", guest.cookie);
      expect(await opened.json()).toEqual({ url: "https://checkout.stripe.com/c/cs_1" });
    } finally {
      // Back to the Stripe the other tests read, not the real one.
      vi.stubGlobal("fetch", fakeStripe);
    }
    const session = sent["/v1/checkout/sessions"];
    expect(Object.fromEntries(session ?? [])).toMatchObject({
      mode: "subscription",
      customer: "cus_1",
      "line_items[0][price]": "price_test",
      "automatic_tax[enabled]": "true",
      "customer_update[address]": "auto",
      "tax_id_collection[enabled]": "true",
    });
    expect(Number(session?.get("subscription_data[trial_end]"))).toBeGreaterThan(Date.now() / 1000);
    await setSpace(guest.space, { trialEndsAt: Date.now() - DAY });
  });

  it("keeps the host's own space free", async () => {
    expect(await (await call("GET", "/billing", host)).json()).toMatchObject({ state: "free" });
    expect((await call("GET", "/overview", host)).status).toBe(200);
  });

  it("opens the space again when Stripe says the subscription is paid, and refuses what Stripe did not sign", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
    const subscription = subscriptionOf(guest.space, "sub_1", "active", Date.now(), Date.now() + 30 * DAY);
    stripeHas.set("sub_1", subscription);
    const event = { type: "customer.subscription.updated", data: { object: subscription } };
    expect((await stripeEvent(event, "whsec_other")).status).toBe(400);
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(402);

    expect((await stripeEvent(event)).status).toBe(200);
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({
      state: "paid",
      paidThrough: "stripe",
      manage: true,
    });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(200);
    // Read at the version Innkeep is written for, whatever the account's default.
    expect(stripeCalls.at(-1)?.headers["stripe-version"]).toBe("2026-11-18.endive");

    stripeHas.set("sub_1", { ...subscription, status: "canceled", ended_at: seconds(Date.now() - 5 * DAY) });
    expect(
      (await stripeEvent({ type: "customer.subscription.deleted", data: { object: subscription } })).status,
    ).toBe(200);
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(402);
  });

  it("keeps what Stripe has now, not what a late event carried", async () => {
    const now = Date.now();
    const current = subscriptionOf(guest.space, "sub_2", "active", now, now + 30 * DAY);
    stripeHas.set("sub_2", current);
    // An older event, sent again after the subscription was paid, still says "incomplete".
    const stale = { ...current, status: "incomplete" };
    await stripeEvent({ type: "customer.subscription.created", data: { object: stale } });
    await stripeEvent({ type: "customer.subscription.created", data: { object: stale } });
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({ state: "paid" });
  });

  it("stops at the grace days when a renewal fails, not a month later", async () => {
    const renewed = Date.now() - 4 * DAY;
    const failing = subscriptionOf(guest.space, "sub_2", "past_due", renewed, renewed + 30 * DAY);
    stripeHas.set("sub_2", failing);
    const invoice = { object: "invoice", parent: { subscription_details: { subscription: "sub_2" } } };
    expect((await stripeEvent({ type: "invoice.payment_failed", data: { object: invoice } })).status).toBe(
      200,
    );
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(402);

    stripeHas.set("sub_2", { ...failing, status: "active" });
    await stripeEvent({ type: "invoice.paid", data: { object: invoice } });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(200);
  });

  it("lets an old subscription end without touching the one the space has now", async () => {
    const old = subscriptionOf(
      guest.space,
      "sub_1",
      "canceled",
      Date.now() - 60 * DAY,
      Date.now() - 30 * DAY,
    );
    stripeHas.set("sub_1", { ...old, ended_at: seconds(Date.now() - DAY) });
    await stripeEvent({ type: "customer.subscription.deleted", data: { object: old } });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(200);
  });

  it("copies each web subscription to RevenueCat when its Stripe key is set, without failing on it", async () => {
    process.env.REVENUECAT_STRIPE_API_KEY = "strp_test";
    const subscription = subscriptionOf(guest.space, "sub_3", "active", Date.now(), Date.now() + 30 * DAY);
    stripeHas.set("sub_3", subscription);
    const told: { headers: Record<string, string>; body: unknown }[] = [];
    let answer = 200;
    vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url !== "https://api.revenuecat.com/v1/receipts") return fakeStripe(input, init);
      told.push({ headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)) });
      return Promise.resolve(Response.json({ message: "down" }, { status: answer }));
    });
    try {
      const event = { type: "customer.subscription.created", data: { object: subscription } };
      expect((await stripeEvent(event)).status).toBe(200);
      expect(told).toEqual([
        {
          headers: expect.objectContaining({ authorization: "Bearer strp_test", "x-platform": "stripe" }),
          body: { app_user_id: `innkeep-space-${guest.space}`, fetch_token: "sub_3" },
        },
      ]);
      // Invoices change nothing RevenueCat does not already read from Stripe.
      const invoice = { object: "invoice", parent: { subscription_details: { subscription: "sub_3" } } };
      await stripeEvent({ type: "invoice.paid", data: { object: invoice } });
      expect(told).toHaveLength(1);
      // RevenueCat down: the space is still updated and Stripe is not asked to send again.
      answer = 503;
      expect((await stripeEvent({ ...event, type: "customer.subscription.updated" })).status).toBe(200);
      expect(told).toHaveLength(2);
      expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({ state: "paid" });
    } finally {
      vi.stubGlobal("fetch", fakeStripe);
      delete process.env.REVENUECAT_STRIPE_API_KEY;
    }
  });

  it("answers an error, so Stripe sends again, when it cannot read the subscription", async () => {
    const missing = subscriptionOf(guest.space, "sub_gone", "active", Date.now(), Date.now() + DAY);
    const sent = await stripeEvent({ type: "customer.subscription.updated", data: { object: missing } });
    expect(sent.status).toBeGreaterThanOrEqual(500);
  });

  it("follows what RevenueCat says about the App Store subscription", async () => {
    process.env.REVENUECAT_WEBHOOK_AUTH = "rc-secret";
    const event = {
      type: "INITIAL_PURCHASE",
      app_user_id: `innkeep-space-${guest.space}`,
      expiration_at_ms: Date.now() + 30 * DAY,
    };
    expect((await revenueCat(event, "wrong")).status).toBe(401);
    expect((await revenueCat(event)).status).toBe(200);
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({
      state: "paid",
      paidThrough: "apple",
      manage: false,
      appStore: null,
    });
    // With the app's public key set, the phone gets what opens RevenueCat's Customer Center.
    process.env.REVENUECAT_API_KEY = "appl_test";
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({
      appStore: { key: "appl_test", customer: `innkeep-space-${guest.space}` },
    });
    delete process.env.REVENUECAT_API_KEY;

    // RevenueCat also sees the web subscriptions: their events are Stripe's webhook's to apply.
    await revenueCat({ ...event, type: "EXPIRATION", store: "STRIPE", expiration_at_ms: Date.now() - DAY });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(200);

    await revenueCat({ ...event, type: "EXPIRATION", expiration_at_ms: Date.now() - 5 * DAY });
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(402);
  });
});

describe("the operator's page", () => {
  const admin = (method: string, path: string, cookie?: string, body?: unknown) =>
    call(method, `/admin${path}`, cookie, body);

  afterAll(() => {
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
  });

  it("does not exist until its username and password are set", async () => {
    expect((await admin("POST", "/session", undefined, { username: "a", password: "b" })).status).toBe(404);
    expect((await admin("GET", "/accounts")).status).toBe(404);
  });

  it("lists the accounts to whoever signs in with them, and to nobody else", async () => {
    process.env.ADMIN_USERNAME = "operator";
    process.env.ADMIN_PASSWORD = "a secret";
    expect((await admin("GET", "/accounts")).status).toBe(401);
    expect(
      (await admin("POST", "/session", undefined, { username: "operator", password: "wrong" })).status,
    ).toBe(401);
    const signedIn = await admin("POST", "/session", undefined, {
      username: "operator",
      password: "a secret",
    });
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers.get("set-cookie")?.split(";")[0] ?? "";
    const list = (await (await admin("GET", "/accounts", cookie)).json()) as {
      count: number;
      accounts: { email: string; plan: string }[];
    };
    expect(list.count).toBe(2);
    expect(list.accounts.map((account) => account.email).sort()).toEqual([
      "guest@example.com",
      "host@example.com",
    ]);
    // A member's own session opens nothing here.
    process.env.ADMIN_PASSWORD = "another secret";
    expect((await admin("GET", "/accounts", cookie)).status).toBe(401);
  });
});
