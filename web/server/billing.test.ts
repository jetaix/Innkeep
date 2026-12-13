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
  });
  afterAll(() => {
    for (const name of [
      "STRIPE_SECRET_KEY",
      "STRIPE_PRICE_ID",
      "STRIPE_WEBHOOK_SECRET",
      "REVENUECAT_WEBHOOK_AUTH",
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
    await setSpace(guest.space, { trialEndsAt: Date.now() + 3 * DAY });
    expect(await (await call("GET", "/billing", guest.cookie)).json()).toMatchObject({
      enabled: true,
      state: "trial",
      daysLeft: 3,
      price: 10,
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
    const realFetch = globalThis.fetch;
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
      vi.unstubAllGlobals();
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
    const subscription = {
      id: "sub_1",
      status: "active",
      customer: "cus_1",
      metadata: { space_id: String(guest.space) },
      items: { data: [{ current_period_end: Math.floor((Date.now() + 30 * DAY) / 1000) }] },
    };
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

    const deleted = { ...subscription, ended_at: Math.floor((Date.now() - 5 * DAY) / 1000) };
    expect(
      (await stripeEvent({ type: "customer.subscription.deleted", data: { object: deleted } })).status,
    ).toBe(200);
    expect((await call("GET", "/overview", guest.cookie)).status).toBe(402);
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
    });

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
