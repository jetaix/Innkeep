import { describe, expect, it } from "vitest";
import { calendarDates, namelessStays } from "./dates";
import type { DataSource } from "./sources";

const HOUR = 60 * 60_000;
const NOW = Date.UTC(2026, 11, 22, 12);

const source = (extra: Partial<DataSource>): DataSource => ({
  id: "x",
  kind: "calendar",
  propertyId: 1,
  channel: "airbnb",
  at: NOW,
  state: "fresh",
  automatic: true,
  action: { type: "sync", listingId: 1 },
  ...extra,
});

describe("the age of the dates", () => {
  it("is that of the calendar link read the longest ago", () => {
    const at = NOW - 3 * HOUR;
    expect(calendarDates([source({}), source({ at })], NOW)).toEqual({ linked: 2, at, late: false });
  });

  it("is late after 12 hours, on a failing link, or when one was never read", () => {
    expect(calendarDates([source({ at: NOW - 12 * HOUR })], NOW).late).toBe(true);
    expect(calendarDates([source({ error: "The channel answered 404" })], NOW).late).toBe(true);
    expect(calendarDates([source({}), source({ at: null })], NOW)).toMatchObject({ at: null, late: true });
  });

  it("leaves out a listing with no link", () => {
    const none = source({ at: null, action: { type: "blocked", reason: "calendarLink" } });
    expect(calendarDates([none], NOW)).toEqual({ linked: 0, at: null, late: false });
  });
});

describe("stays without a guest name", () => {
  const read = (channel: "airbnb" | "booking", at: number, extra: Partial<DataSource> = {}) =>
    source({
      kind: "reservations",
      channel,
      at,
      action: { type: "run", sourceId: `reservations:${channel}`, lookup: false },
      ...extra,
    });
  const stay = {
    source: "airbnb",
    guestName: "",
    checkOut: "2026-12-30",
    kind: "reservation",
    createdAt: NOW - HOUR,
  } as const;
  const old = NOW - 13 * HOUR;

  it("counts the coming ones of a platform not read for 12 hours", () => {
    const stays = [
      stay,
      { ...stay, guestName: "Ada Lovelace" },
      { ...stay, checkOut: "2026-12-22" },
      { ...stay, source: "direct" as const },
    ];
    expect(namelessStays([read("airbnb", old)], stays, NOW, "2026-12-22")).toEqual({ airbnb: 1, booking: 0 });
    expect(namelessStays([read("airbnb", NOW - HOUR)], stays, NOW, "2026-12-22").airbnb).toBe(0);
  });

  it("counts a Booking.com closed period only when it appeared since the last read", () => {
    const closed = { ...stay, source: "booking" as const, kind: "block" as const };
    const stays = [closed, { ...closed, createdAt: old - HOUR }];
    expect(namelessStays([read("booking", old)], stays, NOW, "2026-12-22").booking).toBe(1);
  });

  it("asks nothing while the extension cannot read the platform", () => {
    const blocked = read("airbnb", old, { action: { type: "blocked", reason: "extension" } });
    expect(namelessStays([blocked], [stay], NOW, "2026-12-22").airbnb).toBe(0);
  });
});
