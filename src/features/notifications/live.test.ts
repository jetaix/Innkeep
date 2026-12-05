import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/features/reservations/day";
import { notifications } from "@/i18n/messages/notifications";
import { APNS_TOKEN, apnsBody, todayState } from "./live";

const words = notifications.en.live;
const guest = (name: string | null) => ({
  id: 1,
  source: "airbnb" as const,
  checkIn: "2026-12-04",
  checkOut: "2026-12-06",
  guest: name,
});
const place = (name: string, day: Partial<DayPlan> = {}): DayPlan => ({
  propertyId: 1,
  name,
  checkInTime: "16:00",
  checkOutTime: "11:00",
  leaving: null,
  arriving: null,
  staying: null,
  closed: false,
  clash: false,
  cleaning: null,
  ...day,
});

describe("the day's Live Activity", () => {
  it("has nothing to show on a day when nobody leaves or arrives", () => {
    expect(todayState([place("Maison Colibri", { staying: guest("Jonas") })], words, "Sat 6 Dec")).toBeNull();
    expect(todayState([], words, "Sat 6 Dec")).toBeNull();
  });

  it("lists who leaves and who arrives, the earliest first", () => {
    const state = todayState(
      [
        place("Maison Colibri", { leaving: guest("Inès"), arriving: guest("Camille") }),
        place("Studio du Port", { arriving: guest(null), checkInTime: "14:00" }),
      ],
      words,
      "Sat 6 Dec",
    );
    expect(state).toEqual({
      heading: "Today",
      date: "Sat 6 Dec",
      outs: "1",
      ins: "2",
      total: "3",
      outsLabel: "1 departure",
      insLabel: "2 arrivals",
      first: "11:00 Check-out · Inès · Maison Colibri",
      second: "14:00 Check-in · Studio du Port",
      third: "16:00 Check-in · Camille · Maison Colibri",
    });
  });

  it("puts a departure before an arrival at the same hour, and sums up what does not fit", () => {
    const busy = ["A", "B", "C"].map((name) =>
      place(name, { leaving: guest(`${name} out`), arriving: guest(`${name} in`), checkInTime: "11:00" }),
    );
    const state = todayState(busy, notifications.fr.live, "sam. 6 déc.");
    expect(state).toMatchObject({
      heading: "Aujourd’hui",
      outsLabel: "3 départs",
      insLabel: "3 arrivées",
      first: "11:00 Départ · A out · A",
      second: "11:00 Départ · B out · B",
      third: "et 4 de plus",
    });
  });

  it("says none where there is none", () => {
    const state = todayState([place("Maison Colibri", { arriving: guest("Camille") })], words, "Sat 6 Dec");
    expect(state).toMatchObject({ outs: "0", outsLabel: "No departure", insLabel: "1 arrival", second: "" });
  });
});

describe("what Apple is sent for the activity", () => {
  const state = todayState([place("Maison Colibri", { arriving: guest("Camille") })], words, "Sat 6 Dec");
  if (!state) throw new Error("a day with an arrival has a state");
  const entry = { generation: "g3n", shape: "sh4pe" };
  const NOW = Date.UTC(2026, 11, 6, 6);

  it("starts one in Exact's envelope, with a quiet alert", () => {
    expect(apnsBody("start", entry, state, NOW, NOW + 3_600_000)).toEqual({
      aps: {
        timestamp: NOW / 1000,
        event: "start",
        "content-state": { shape: "sh4pe", state },
        "attributes-type": "ExactActivityAttributes",
        attributes: { kind: "today", generation: "g3n", shape: "sh4pe" },
        alert: { title: "Today · Sat 6 Dec", body: "No departure · 1 arrival" },
        "stale-date": NOW / 1000 + 3600,
      },
    });
  });

  it("updates with the state alone, and ends by taking it off the Lock Screen now", () => {
    expect(apnsBody("update", entry, state, NOW)).toEqual({
      aps: { timestamp: NOW / 1000, event: "update", "content-state": { shape: "sh4pe", state } },
    });
    expect(apnsBody("end", entry, state, NOW, NOW + 1).aps).toEqual({
      timestamp: NOW / 1000,
      event: "end",
      "content-state": { shape: "sh4pe", state },
      "dismissal-date": NOW / 1000,
    });
  });

  it("knows a token from anything else", () => {
    expect(APNS_TOKEN.test("80aa9c1f".repeat(8))).toBe(true);
    expect(APNS_TOKEN.test("ExponentPushToken[ph0ne]")).toBe(false);
    expect(APNS_TOKEN.test("../3/device/abc")).toBe(false);
  });
});
