import { describe, expect, it } from "vitest";
import { access, openWhenExpired, priceOf, stripeTrialEnd, TRIAL_DAYS, WEB_PRICE } from "./rules";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 11);
const space = {
  store: "s2",
  createdAt: now - DAY,
  trialEndsAt: null,
  plan: "none",
  paidUntil: null,
  paidThrough: null,
} as const;

describe("access", () => {
  it("is free when billing is off, as on a self-hosted Innkeep", () => {
    expect(access({ ...space, createdAt: now - 100 * DAY }, now, false).state).toBe("free");
  });

  it("is free for the main database, the host's own", () => {
    expect(access({ ...space, store: "", createdAt: now - 100 * DAY }, now, true).state).toBe("free");
  });

  it("gives seven days of trial from sign-up", () => {
    const seen = access(space, now, true);
    expect(seen.state).toBe("trial");
    expect(seen.daysLeft).toBe(TRIAL_DAYS - 1);
    expect(access(space, now + 6 * DAY + 1, true).state).toBe("expired");
  });

  it("follows the trial end kept on the space", () => {
    expect(access({ ...space, trialEndsAt: now + DAY / 2 }, now, true).daysLeft).toBe(1);
  });

  it("is paid until the period ends, and a few days after while the store retries", () => {
    const paying = { ...space, createdAt: now - 60 * DAY, plan: "active", paidUntil: now + DAY };
    expect(access(paying, now, true).state).toBe("paid");
    expect(access(paying, now + 3 * DAY, true).state).toBe("paid");
    expect(access(paying, now + 5 * DAY, true).state).toBe("expired");
  });

  it("says when a cancelled subscription will not renew", () => {
    const leaving = { ...space, plan: "canceled", paidUntil: now + 10 * DAY, paidThrough: "stripe" as const };
    expect(access(leaving, now, true)).toMatchObject({ state: "paid", ending: true, paidThrough: "stripe" });
  });
});

describe("openWhenExpired", () => {
  it("keeps the subscription, the session and the password reachable, and nothing else", () => {
    for (const path of [
      "/session",
      "/billing",
      "/billing/checkout",
      "/billing/portal",
      "/billing/apple",
      "/account/password",
    ]) {
      expect(openWhenExpired(path), path).toBe(true);
    }
    for (const path of ["/overview", "/reservations", "/billing/x/y", "/members"]) {
      expect(openWhenExpired(path), path).toBe(false);
    }
  });
});

describe("stripeTrialEnd", () => {
  it("passes the trial on to Stripe only when more than two days are left", () => {
    expect(stripeTrialEnd(now + 5 * DAY, now)).toBe(Math.floor((now + 5 * DAY) / 1000));
    expect(stripeTrialEnd(now + DAY, now)).toBeNull();
  });
});

describe("priceOf", () => {
  it("reads a Stripe price in minor units with its currency in capitals", () => {
    expect(priceOf({ unit_amount: 1000, currency: "eur" })).toEqual({ amount: 1000, currency: "EUR" });
  });
  it("has nothing to show for a price without a fixed amount", () => {
    expect(priceOf({ unit_amount: null, currency: "eur" })).toBeNull();
  });
  it("charges 10 € on the web unless Stripe says otherwise", () => {
    expect(WEB_PRICE).toEqual({ amount: 1000, currency: "EUR" });
  });
});
