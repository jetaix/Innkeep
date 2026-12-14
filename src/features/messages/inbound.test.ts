import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { fetchResendEmail, verifyResendSignature } from "./inbound";

describe("verifyResendSignature", () => {
  const secret = `whsec_${Buffer.from("key").toString("base64")}`;
  const sign = (body: string, timestamp: string) =>
    `v1,${createHmac("sha256", "key").update(`msg_1.${timestamp}.${body}`).digest("base64")}`;

  it("accepts Resend's signature and refuses a changed body or an old request", () => {
    const now = 1_800_000_000_000;
    const ts = String(now / 1000);
    const body = '{"type":"email.received"}';
    const headers = { id: "msg_1", timestamp: ts, signature: `v1,bad ${sign(body, ts)}` };
    expect(verifyResendSignature(secret, headers, body, now)).toBe(true);
    expect(verifyResendSignature(secret, headers, `${body} `, now)).toBe(false);
    expect(verifyResendSignature(secret, headers, body, now + 10 * 60_000)).toBe(false);
    expect(verifyResendSignature(secret, { ...headers, signature: null }, body, now)).toBe(false);
  });
});

describe("fetchResendEmail", () => {
  it("reads the envelope recipients and the headers Innkeep needs", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        from: "Airbnb <express@airbnb.com>",
        to: ["host@gmail.com"],
        received_for: ["m1-abc@in.example"],
        reply_to: ["abc@reply.airbnb.com"],
        subject: "Réservation",
        text: "Hello",
        headers: { "X-Template": "MESSAGING_NEW_MESSAGE_EMAIL_DIGEST" },
        created_at: "2026-12-14T09:00:00.000Z",
      }),
    );
    const { recipients, email } = await fetchResendEmail("e1", "re_key", fetcher as unknown as typeof fetch);
    expect(fetcher).toHaveBeenCalledWith("https://api.resend.com/emails/receiving/e1", {
      headers: { Authorization: "Bearer re_key" },
    });
    expect(recipients).toEqual(["m1-abc@in.example", "host@gmail.com"]);
    expect(email).toEqual({
      from: "Airbnb <express@airbnb.com>",
      replyTo: "abc@reply.airbnb.com",
      subject: "Réservation",
      text: "Hello",
      template: "MESSAGING_NEW_MESSAGE_EMAIL_DIGEST",
      receivedAt: Date.parse("2026-12-14T09:00:00Z"),
    });
  });
});
