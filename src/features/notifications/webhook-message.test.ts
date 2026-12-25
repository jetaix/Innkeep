import { describe, expect, it } from "vitest";
import { notifications as raw } from "@/i18n/messages/notifications";
import { withFrenchSpaces } from "@/i18n/typography";

const notifications = withFrenchSpaces(raw);
import {
  privateAddress,
  readAddress,
  type WebhookStay,
  type WebhookWords,
  webhookPayload,
  webhookText,
} from "./webhook-message";

const words = (locale: "en" | "fr"): WebhookWords => {
  const t = notifications[locale];
  return {
    title: t.title.new,
    unsure: t.unsure.new,
    hint: t.unsure.hint.new,
    nights: t.webhook.nights,
    sentence: t.webhook.sentence,
  };
};
const stay = (over: Partial<WebhookStay> = {}): WebhookStay => ({
  id: 7,
  source: "airbnb",
  channel: "Airbnb",
  certain: true,
  guest: "Inès",
  property: "Maison Colibri",
  checkIn: "2026-03-12",
  checkOut: "2026-03-22",
  nights: 10,
  ...over,
});

describe("webhookText", () => {
  it("says who booked, for how long, where and when, as one sentence", () => {
    expect(webhookText(stay(), words("en"), "12 March to 22 March")).toBe(
      "New reservation on Airbnb: Inès, 10 nights at Maison Colibri, 12 March to 22 March.",
    );
    expect(webhookText(stay(), words("fr"), "du 12 mars au 22 mars")).toBe(
      "Nouvelle réservation sur Airbnb\u00A0: Inès, 10 nuits à Maison Colibri, du 12 mars au 22 mars.",
    );
  });

  it("leaves the guest out when the calendar gave no name", () => {
    expect(webhookText(stay({ guest: null, nights: 1 }), words("en"), "12 March to 13 March")).toBe(
      "New reservation on Airbnb: 1 night at Maison Colibri, 12 March to 13 March.",
    );
  });

  it("says it may be closed dates where the calendar cannot tell", () => {
    const said = webhookText(
      stay({ source: "booking", channel: "Booking.com", certain: false, guest: null, nights: 3 }),
      words("en"),
      "12 March to 15 March",
    );
    expect(said).toBe(
      "Dates now unavailable on Booking.com: 3 nights at Maison Colibri, 12 March to 15 March. A booking, or dates you blocked.",
    );
  });
});

describe("webhookPayload", () => {
  it("carries the sentence beside the stay's facts and when it was sent", () => {
    expect(webhookPayload("reservation.new", "A sentence.", stay(), Date.UTC(2026, 2, 1, 9))).toEqual({
      event: "reservation.new",
      text: "A sentence.",
      reservation: stay(),
      sentAt: "2026-03-01T09:00:00.000Z",
    });
    expect(webhookPayload("test", "A test.", null, 0).reservation).toBeNull();
  });
});

describe("readAddress", () => {
  it("takes a web address, with or without TLS", () => {
    expect(readAddress(" https://home.example.com/api/webhook/abc ")?.hostname).toBe("home.example.com");
    expect(readAddress("http://192.168.1.20:8123/api/webhook/abc")?.port).toBe("8123");
  });

  it.each([
    "",
    "home.example.com/hook",
    "ftp://home.example.com/hook",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "https://someone:secret@home.example.com/hook",
    `https://home.example.com/${"a".repeat(2000)}`,
  ])("refuses %s", (typed) => {
    expect(readAddress(typed)).toBeNull();
  });
});

describe("privateAddress", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.4",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.20",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fd12:3456::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "not an address",
  ])("keeps %s to the server's own network", (ip) => {
    expect(privateAddress(ip)).toBe(true);
  });

  it.each(["93.184.216.34", "172.32.0.1", "8.8.8.8", "2606:4700::6810:1"])("lets %s through", (ip) => {
    expect(privateAddress(ip)).toBe(false);
  });
});
