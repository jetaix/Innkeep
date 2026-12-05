import { describe, expect, it } from "vitest";
import { EXPO_TOKEN, expoMessages, goneTokens, reservationEvent, type Snapshot } from "./compute";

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
      ["ExpoPushToken[a]", "ExpoPushToken[b]"],
    );
    expect(messages.map((m) => [m.to, m.data.navigate])).toEqual([
      ["ExpoPushToken[a]", "/stays/7"],
      ["ExpoPushToken[a]", "/stays"],
      ["ExpoPushToken[b]", "/stays/7"],
      ["ExpoPushToken[b]", "/stays"],
    ]);
    expect(messages[0]).toMatchObject({ title: "New reservation on Airbnb", body: "Ana", sound: "default" });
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
