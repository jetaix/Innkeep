import { describe, expect, it } from "vitest";
import { appleChange, entitlementOf } from "./revenuecat";

describe("entitlementOf", () => {
  const now = Date.UTC(2026, 11, 11);
  it("reads until when the entitlement is paid", () => {
    const info = { subscriber: { entitlements: { hosted: { expires_date: "2027-01-11T00:00:00Z" } } } };
    expect(entitlementOf(info, "hosted", now)).toEqual({ expiresAt: Date.UTC(2027, 0, 11), active: true });
  });
  it("is inactive when missing or past", () => {
    expect(entitlementOf({}, "hosted", now).active).toBe(false);
    const old = { subscriber: { entitlements: { hosted: { expires_date: "2026-01-01T00:00:00Z" } } } };
    expect(entitlementOf(old, "hosted", now).active).toBe(false);
  });
});

describe("appleChange", () => {
  it("turns RevenueCat's events into the space's plan", () => {
    expect(appleChange({ type: "RENEWAL", expiration_at_ms: 5 })).toEqual({ plan: "active", paidUntil: 5 });
    expect(appleChange({ type: "CANCELLATION", expiration_at_ms: 5 })).toEqual({
      plan: "canceled",
      paidUntil: 5,
    });
    expect(appleChange({ type: "EXPIRATION", expiration_at_ms: 5 })).toEqual({
      plan: "expired",
      paidUntil: 5,
    });
    expect(appleChange({ type: "TEST" })).toBeNull();
  });
  it("leaves web subscriptions to Stripe's own webhook", () => {
    expect(appleChange({ type: "RENEWAL", store: "STRIPE", expiration_at_ms: 5 })).toBeNull();
    expect(appleChange({ type: "EXPIRATION", store: "STRIPE", expiration_at_ms: 5 })).toBeNull();
    expect(appleChange({ type: "RENEWAL", store: "APP_STORE", expiration_at_ms: 5 })).toEqual({
      plan: "active",
      paidUntil: 5,
    });
  });
});
