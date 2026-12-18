import { describe, expect, it } from "vitest";
import type { DayPlan } from "@/features/reservations/day";
import { notifications as raw } from "@/i18n/messages/notifications";
import { withFrenchSpaces } from "@/i18n/typography";

const notifications = withFrenchSpaces(raw);
import {
  APNS_TOKEN,
  apnsBody,
  asLayout1,
  eveState,
  instantOf,
  minutesOf,
  todayState,
  wallClock,
} from "./live";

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

/** Sat 6 Dec 2026 in Paris, at a given hour. */
const day = (time = "08:00") => ({
  date: "Sat 6 Dec",
  minute: minutesOf(time),
  instant: (at: string) => instantOf("2026-12-06", at, "Europe/Paris"),
});

describe("the day's Live Activity", () => {
  it("has nothing to show on a day when nobody leaves or arrives", () => {
    expect(todayState([place("Maison Colibri", { staying: guest("Jonas") })], words, day())).toBeNull();
    expect(todayState([], words, day())).toBeNull();
  });

  it("lists the day's moves, the earliest first, with the place and never the guest", () => {
    const state = todayState(
      [
        place("Maison Colibri", { leaving: guest("Inès"), arriving: guest("Camille") }),
        { ...place("Studio du Port", { arriving: guest(null), checkInTime: "14:00" }), propertyId: 2 },
      ],
      words,
      day(),
    );
    expect(state).toEqual({
      heading: "Today",
      date: "Sat 6 Dec",
      summary: "1 departure · 2 arrivals",
      left: "3",
      leftLabel: "3 to go",
      next: "11:00",
      nextOut: true,
      moves: [
        {
          key: "1-out-0",
          time: "11:00",
          at: Date.UTC(2026, 11, 6, 10),
          out: true,
          label: "Check-out · Maison Colibri",
          note: "",
          done: false,
        },
        {
          key: "2-in-1",
          time: "14:00",
          at: Date.UTC(2026, 11, 6, 13),
          out: false,
          label: "Check-in · Studio du Port",
          note: "",
          done: false,
        },
        {
          key: "1-in-2",
          time: "16:00",
          at: Date.UTC(2026, 11, 6, 15),
          out: false,
          label: "Check-in · Maison Colibri",
          note: "",
          done: false,
        },
      ],
      more: "",
    });
  });

  it("ticks a move off once its hour has come", () => {
    const plans = [place("Maison Colibri", { leaving: guest("Inès"), arriving: guest("Camille") })];
    expect(todayState(plans, words, day("11:00"))).toMatchObject({
      left: "1",
      leftLabel: "1 to go",
      next: "16:00",
      nextOut: false,
      moves: [{ done: true }, { done: false }],
    });
    expect(todayState(plans, notifications.fr.live, day("16:30"))).toMatchObject({
      heading: "Aujourd’hui",
      left: "0",
      leftLabel: "Tout est passé",
      next: "",
      moves: [
        { label: "Départ · Maison Colibri", done: true },
        { label: "Arrivée · Maison Colibri", done: true },
      ],
    });
  });

  it("puts a departure before an arrival at the same hour, and keeps the rows still to come in view", () => {
    const busy = ["A", "B", "C"].map((name, index) => ({
      ...place(name, { leaving: guest("out"), arriving: guest("in"), checkInTime: "12:00" }),
      propertyId: index + 1,
    }));
    const morning = todayState(busy, words, day("09:00"));
    expect(morning?.moves.map((move) => move.label)).toEqual([
      "Check-out · A",
      "Check-out · B",
      "Check-out · C",
    ]);
    expect(morning?.more).toBe("and 3 more");
    // Past the check-outs, the last one passed and the arrivals.
    const noon = todayState(busy, words, day("11:30"));
    expect(noon?.moves.map((move) => move.label)).toEqual(["Check-out · C", "Check-in · A", "Check-in · B"]);
    expect(noon?.more).toBe("and 1 more");
    expect(noon?.left).toBe("3");
  });

  it("says none where there is none", () => {
    const state = todayState([place("Maison Colibri", { arriving: guest("Camille") })], words, day());
    expect(state).toMatchObject({ summary: "No departure · 1 arrival", moves: [{ out: false }] });
  });

  it("is written in three lines for an app from before the list", () => {
    const state = todayState(
      [place("Maison Colibri", { leaving: guest("Inès"), arriving: guest("Camille") })],
      words,
      day("12:00"),
    );
    if (!state) throw new Error("a day with moves has a state");
    expect(asLayout1(state)).toEqual({
      heading: "Today",
      date: "Sat 6 Dec",
      outs: "1",
      ins: "1",
      total: "1",
      outsLabel: "1 departure",
      insLabel: "1 arrival",
      first: "✓ 11:00 Check-out · Maison Colibri",
      second: "16:00 Check-in · Maison Colibri",
      third: "",
    });
  });
});

describe("the reminder the evening before a departure", () => {
  const leaving = [
    place("Maison Colibri", { leaving: guest("Inès") }),
    { ...place("Studio du Port", { leaving: guest("Jonas"), checkOutTime: "10:00" }), propertyId: 2 },
    { ...place("Cabane", { leaving: guest("Léa") }), propertyId: 3 },
  ];

  it("lists tomorrow's check-outs at the places with cleaning, ticked once the cleaner said yes", () => {
    const state = eveState(
      leaving,
      [
        { propertyId: 1, request: "confirmed", cleaner: "Marie" },
        { propertyId: 2, request: "asked", cleaner: "Paul" },
      ],
      words,
      { ...day(), date: "Sun 7 Dec" },
    );
    expect(state).toMatchObject({
      heading: "Tomorrow",
      date: "Sun 7 Dec",
      summary: "2 departures · 1 cleaning to arrange",
      left: "1",
      leftLabel: "1 cleaning to arrange",
      next: "10:00",
      moves: [
        { time: "10:00", label: "Check-out · Studio du Port", note: "Paul asked, no reply yet", done: false },
        {
          time: "11:00",
          label: "Check-out · Maison Colibri",
          note: "Marie confirmed the cleaning",
          done: true,
        },
      ],
    });
  });

  it("says who is to be asked, or that nobody cleans yet, in French too", () => {
    const state = eveState(
      leaving.slice(0, 2),
      [
        { propertyId: 1, request: "none", cleaner: "Marie" },
        { propertyId: 2, request: "confirmed", cleaner: null },
      ],
      notifications.fr.live,
      day(),
    );
    expect(state).toMatchObject({
      heading: "Demain",
      summary: "2 départs · 2 ménages à organiser",
      moves: [{ note: "Personne pour le ménage" }, { note: "Demander le ménage à Marie" }],
    });
  });

  it("says when the cleaner said no, and counts it still to arrange", () => {
    const state = eveState(
      leaving.slice(0, 2),
      [
        { propertyId: 1, request: "refused", cleaner: "Marie" },
        { propertyId: 2, request: "waiting", cleaner: "Paul" },
      ],
      words,
      day(),
    );
    expect(state).toMatchObject({
      summary: "2 departures · 2 cleanings to arrange",
      moves: [
        { note: "Paul asked, no reply yet", done: false },
        { note: "Marie said no, find someone else", done: false },
      ],
    });
  });

  it("has nothing to say when nobody leaves from a place with cleaning", () => {
    expect(eveState(leaving, [], words, day())).toBeNull();
    expect(eveState([place("Maison Colibri", { arriving: guest("Camille") })], [], words, day())).toBeNull();
  });
});

describe("the host's clock", () => {
  it("reads the date and minute in the host's time zone, and back, across a change of hour", () => {
    expect(wallClock(Date.UTC(2026, 11, 6, 23, 30), "Europe/Paris")).toEqual({
      date: "2026-12-07",
      minute: 30,
    });
    expect(instantOf("2026-12-06", "11:00", "Europe/Paris")).toBe(Date.UTC(2026, 11, 6, 10));
    expect(instantOf("2026-07-06", "11:00", "Europe/Paris")).toBe(Date.UTC(2026, 6, 6, 9));
    expect(instantOf("2026-03-29", "16:00", "Europe/Paris")).toBe(Date.UTC(2026, 2, 29, 14));
  });
});

describe("what Apple is sent for the activity", () => {
  const state = todayState([place("Maison Colibri", { arriving: guest("Camille") })], words, day());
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

  it("ends it at a given time, for a day all done", () => {
    expect(apnsBody("end", entry, state, NOW, undefined, NOW + 3_600_000).aps["dismissal-date"]).toBe(
      NOW / 1000 + 3600,
    );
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
