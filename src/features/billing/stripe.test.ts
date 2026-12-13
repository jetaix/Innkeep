import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { form, periodEnd, stripeSignatureValid, subscriptionOfInvoice } from "./stripe";

describe("form", () => {
  it("writes nested fields the way Stripe reads them", () => {
    const body = form({
      mode: "subscription",
      line_items: [{ price: "price_1", quantity: 1 }],
      skip: undefined,
    });
    expect(body.toString()).toBe(
      "mode=subscription&line_items%5B0%5D%5Bprice%5D=price_1&line_items%5B0%5D%5Bquantity%5D=1",
    );
  });
});

describe("stripeSignatureValid", () => {
  const secret = "whsec_test";
  const payload = '{"id":"evt_1"}';
  const now = Date.UTC(2026, 11, 11);
  const time = Math.floor(now / 1000);
  const sign = (at: number, body = payload) =>
    createHmac("sha256", secret).update(`${at}.${body}`).digest("hex");

  it("takes what Stripe signed", () => {
    expect(stripeSignatureValid(payload, `t=${time},v1=${sign(time)}`, secret, now)).toBe(true);
  });

  it("refuses a changed body, an old signature, another secret or no header", () => {
    expect(stripeSignatureValid('{"id":"evt_2"}', `t=${time},v1=${sign(time)}`, secret, now)).toBe(false);
    expect(stripeSignatureValid(payload, `t=${time - 600},v1=${sign(time - 600)}`, secret, now)).toBe(false);
    expect(stripeSignatureValid(payload, `t=${time},v1=${sign(time)}`, "whsec_other", now)).toBe(false);
    expect(stripeSignatureValid(payload, undefined, secret, now)).toBe(false);
  });
});

describe("periodEnd", () => {
  it("reads the period from the subscription or, in newer versions, its item", () => {
    expect(periodEnd({ id: "s", status: "active", customer: "c", current_period_end: 10 })).toBe(10_000);
    expect(
      periodEnd({ id: "s", status: "active", customer: "c", items: { data: [{ current_period_end: 20 }] } }),
    ).toBe(20_000);
  });
});

describe("subscriptionOfInvoice", () => {
  it("finds the subscription under parent, as since 2025, or on the invoice", () => {
    expect(subscriptionOfInvoice({ parent: { subscription_details: { subscription: "sub_a" } } })).toBe(
      "sub_a",
    );
    expect(subscriptionOfInvoice({ subscription: "sub_b" })).toBe("sub_b");
    expect(subscriptionOfInvoice({})).toBeNull();
  });
});
