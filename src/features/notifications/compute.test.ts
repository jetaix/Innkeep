import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/i18n/messages";
import {
  EXPO_TOKEN,
  expoMessage,
  expoMessages,
  goneTokens,
  notificationBody,
  reservationEvent,
  type Snapshot,
  soundFile,
} from "./compute";

const stay = (over: Partial<Snapshot> = {}): Snapshot => ({
  kind: "reservation",
  status: "confirmed",
  checkIn: "2026-03-12",
  checkOut: "2026-03-15",
  ...over,
});
const TODAY = "2026-03-01";

describe("reservationEvent", () => {
  it("announces a stay that was not there before", () => {
    expect(reservationEvent("airbnb", null, stay(), TODAY)).toEqual({ kind: "new", detail: "" });
  });

  it("stays quiet about the closed nights at the edge of the booking window, a year away", () => {
    // Booking.com on 10 Dec 2026: closed from 11 Dec 2027, a day further each morning.
    const edge = stay({ kind: "block", checkIn: "2027-12-11", checkOut: "2028-06-10" });
    const moved = { ...edge, checkIn: "2027-12-12", checkOut: "2028-06-11" };
    expect(reservationEvent("booking", null, edge, "2026-12-10")).toBeNull();
    expect(reservationEvent("booking", edge, moved, "2026-12-11")).toBeNull();
    // Closed nights within the year are still told.
    expect(reservationEvent("booking", null, stay({ kind: "block" }), TODAY)).toEqual({
      kind: "new",
      detail: "",
    });
  });

  it("stays quiet about a stay that is already over", () => {
    expect(reservationEvent("airbnb", null, stay({ checkOut: "2026-02-20" }), TODAY)).toBeNull();
    expect(reservationEvent("airbnb", null, stay({ checkOut: TODAY }), TODAY)).toBeNull();
  });

  it("announces a cancellation once", () => {
    const cancelled = stay({ status: "cancelled" });
    expect(reservationEvent("airbnb", stay(), cancelled, TODAY)?.kind).toBe("cancelled");
    expect(reservationEvent("airbnb", cancelled, cancelled, TODAY)).toBeNull();
    expect(reservationEvent("airbnb", null, cancelled, TODAY)).toBeNull();
  });

  it("gives the old dates when a stay moves", () => {
    expect(reservationEvent("airbnb", stay(), stay({ checkOut: "2026-03-16" }), TODAY)).toEqual({
      kind: "changed",
      detail: "2026-03-12/2026-03-15",
    });
    expect(reservationEvent("airbnb", stay(), stay(), TODAY)).toBeNull();
  });

  it("announces a stay that is booked again after a cancellation", () => {
    expect(reservationEvent("airbnb", stay({ status: "cancelled" }), stay(), TODAY)?.kind).toBe("new");
  });

  it("ignores dates the host closed on Airbnb, but not closed dates on Booking.com", () => {
    const closed = stay({ kind: "block" });
    expect(reservationEvent("airbnb", null, closed, TODAY)).toBeNull();
    expect(reservationEvent("booking", null, closed, TODAY)?.kind).toBe("new");
  });

  it("never announces what the host entered themselves", () => {
    expect(reservationEvent("direct", null, stay(), TODAY)).toBeNull();
  });
});

describe("expoMessages", () => {
  it("sends each notification to each phone, and a tap opens its stay", () => {
    const messages = expoMessages(
      [
        { title: "New reservation on Airbnb", body: "Ana", stayId: 7 },
        { title: "2 more reservation changes", body: "Open Innkeep to see them.", stayId: 0 },
      ],
      [{ token: "ExpoPushToken[a]" }, { token: "ExpoPushToken[b]", sound: "doorbell" }],
    );
    expect(messages.map((m) => [m.to, m.data.navigate])).toEqual([
      ["ExpoPushToken[a]", "/stays/7"],
      ["ExpoPushToken[a]", "/stays"],
      ["ExpoPushToken[b]", "/stays/7"],
      ["ExpoPushToken[b]", "/stays"],
    ]);
    expect(messages[0]).toMatchObject({ title: "New reservation on Airbnb", body: "Ana", sound: "default" });
    expect(messages[2].sound).toBe("doorbell.wav");
  });
});

describe("soundFile", () => {
  it("names a bundled sound by its file, the phone's own otherwise, and none for a quiet phone", () => {
    expect(soundFile("cha-ching")).toBe("cha-ching.wav");
    expect(soundFile("default")).toBe("default");
    expect(soundFile(null)).toBe("default");
    expect(soundFile("../secret")).toBe("default");
    expect(soundFile("none")).toBeUndefined();
    expect("sound" in expoMessage({ token: "t", sound: "none" }, "T", "B", "/stays")).toBe(false);
  });
});

describe("goneTokens", () => {
  it("names the phones Expo says no longer take pushes, once each", () => {
    const sent = [{ to: "a" }, { to: "b" }, { to: "b" }, { to: "c" }];
    const gone = goneTokens(sent, [
      { status: "ok" },
      { status: "error", details: { error: "DeviceNotRegistered" } },
      { status: "error", details: { error: "DeviceNotRegistered" } },
      { status: "error", details: { error: "MessageRateExceeded" } },
    ]);
    expect(gone).toEqual(["b"]);
  });
});

describe("EXPO_TOKEN", () => {
  it("takes Expo's tokens and nothing else", () => {
    expect(EXPO_TOKEN.test("ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]")).toBe(true);
    expect(EXPO_TOKEN.test("ExpoPushToken[xxxxxxxxxxxxxxxxxxxxxx]")).toBe(true);
    expect(EXPO_TOKEN.test("ExponentPushToken[]")).toBe(false);
    expect(EXPO_TOKEN.test("https://example.com")).toBe(false);
  });
});

describe("notificationBody", () => {
  const wordsIn = (locale: "en" | "fr") => ({
    dates: MESSAGES[locale].notifications.dates,
    was: MESSAGES[locale].notifications.was,
    nights: MESSAGES[locale].common.count.nights,
  });
  const date = (iso: string) => iso.slice(5);
  const row = {
    guestName: "Léa Martin",
    checkIn: "2026-12-12",
    checkOut: "2026-12-15",
    property: "Canal Loft",
    detail: "",
  };

  it("says how many nights the stay is", () => {
    expect(notificationBody(row, wordsIn("en"), date)).toBe(
      "Léa Martin · 12-12 to 12-15 · 3 nights · Canal Loft",
    );
    expect(notificationBody(row, wordsIn("fr"), date)).toBe(
      "Léa Martin · du 12-12 au 12-15 · 3 nuits · Canal Loft",
    );
  });

  it("counts one night in the singular", () => {
    expect(notificationBody({ ...row, checkOut: "2026-12-13" }, wordsIn("en"), date)).toContain(
      "· 1 night ·",
    );
    expect(notificationBody({ ...row, checkOut: "2026-12-13" }, wordsIn("fr"), date)).toContain("· 1 nuit ·");
  });

  it("counts the nights of the new dates when a stay moves", () => {
    expect(notificationBody({ ...row, detail: "2026-12-10/2026-12-12" }, wordsIn("en"), date)).toBe(
      "Léa Martin · 12-12 to 12-15 (was 12-10 to 12-12) · 3 nights · Canal Loft",
    );
  });

  it("leaves out a missing guest and adds the hint last", () => {
    expect(notificationBody({ ...row, guestName: null }, wordsIn("en"), date, "A hint.")).toBe(
      "12-12 to 12-15 · 3 nights · Canal Loft · A hint.",
    );
  });
});
