import type { DayPlan } from "@/features/reservations/day";
import { describe, expect, it } from "vitest";
import { createFormat } from "@/i18n/format";
import { MESSAGES } from "@/i18n/messages";
import {
  atDigestHour,
  DEFAULT_TIME_ZONE,
  type DigestEvent,
  digestCounts,
  digestDue,
  digestEvents,
  digestMessage,
  digestTimeZone,
  localClock,
} from "./digest";

const PARIS = "Europe/Paris";

describe("localClock", () => {
  it("reads Paris time in winter (UTC+1) and in summer (UTC+2)", () => {
    expect(localClock(Date.parse("2026-12-08T08:00:00Z"), PARIS)).toEqual({
      date: "2026-12-08",
      hour: 9,
      weekday: 2,
    });
    expect(localClock(Date.parse("2026-07-12T07:00:00Z"), PARIS)).toEqual({
      date: "2026-07-12",
      hour: 9,
      weekday: 0,
    });
  });

  it("turns the date at the host's midnight, not UTC's", () => {
    expect(localClock(Date.parse("2026-12-12T23:30:00Z"), PARIS)).toMatchObject({
      date: "2026-12-13",
      hour: 0,
    });
  });
});

describe("digestTimeZone", () => {
  it("is Paris unless a known zone is named", () => {
    expect(digestTimeZone(undefined)).toBe(DEFAULT_TIME_ZONE);
    expect(digestTimeZone("America/New_York")).toBe("America/New_York");
    expect(digestTimeZone("Nowhere/Atlantis")).toBe(DEFAULT_TIME_ZONE);
  });
});

describe("digestDue", () => {
  const at = (iso: string) => localClock(Date.parse(iso), PARIS);

  it("sends the morning summary from 9:00 Paris time, once a day", () => {
    expect(digestDue("daily", at("2026-12-08T07:59:00Z"), null)).toBe(false);
    expect(digestDue("daily", at("2026-12-08T08:00:00Z"), null)).toBe(true);
    expect(digestDue("daily", at("2026-12-08T08:00:00Z"), "2026-12-08")).toBe(false);
    expect(digestDue("daily", at("2026-12-08T08:00:00Z"), "2026-12-07")).toBe(true);
    // Summer time: 9:00 in Paris is 07:00 UTC.
    expect(digestDue("daily", at("2026-07-08T07:00:00Z"), null)).toBe(true);
  });

  it("does not send the morning's summary in the evening", () => {
    expect(digestDue("daily", at("2026-12-08T10:59:00Z"), null)).toBe(true);
    expect(digestDue("daily", at("2026-12-08T11:00:00Z"), null)).toBe(false);
  });

  it("sends the week's summary on Sunday from 10:00 Paris time", () => {
    expect(digestDue("weekly", at("2026-12-13T08:30:00Z"), null)).toBe(false);
    expect(digestDue("weekly", at("2026-12-13T09:00:00Z"), null)).toBe(true);
    expect(digestDue("weekly", at("2026-12-13T09:00:00Z"), "2026-12-13")).toBe(false);
    expect(digestDue("weekly", at("2026-12-12T09:00:00Z"), null)).toBe(false);
    expect(digestDue("weekly", at("2026-07-12T08:00:00Z"), null)).toBe(true);
  });
});

describe("atDigestHour", () => {
  const at = (iso: string) => localClock(Date.parse(iso), PARIS);

  it("lets go the one of Vercel's two UTC calls that is not the host's hour", () => {
    // Winter: 07:00 UTC is 8:00, 08:00 UTC is 9:00.
    expect(atDigestHour("daily", at("2026-12-08T07:00:00Z"))).toBe(false);
    expect(atDigestHour("daily", at("2026-12-08T08:00:00Z"))).toBe(true);
    // Summer: 07:00 UTC is 9:00, 08:00 UTC is 10:00.
    expect(atDigestHour("daily", at("2026-07-08T07:00:00Z"))).toBe(true);
    expect(atDigestHour("daily", at("2026-07-08T08:00:00Z"))).toBe(false);
    // Sundays: 09:00 UTC in winter, 08:00 UTC in summer.
    expect(atDigestHour("weekly", at("2026-12-13T09:00:00Z"))).toBe(true);
    expect(atDigestHour("weekly", at("2026-12-13T08:00:00Z"))).toBe(false);
    expect(atDigestHour("weekly", at("2026-07-12T08:00:00Z"))).toBe(true);
    expect(atDigestHour("weekly", at("2026-07-11T08:00:00Z"))).toBe(false);
  });
});

const event = (over: Partial<DigestEvent> = {}): DigestEvent => ({
  kind: "new",
  guestName: "Inès",
  checkIn: "2027-03-12",
  checkOut: "2027-03-15",
  property: "Flat by the port",
  propertyId: 1,
  source: "airbnb",
  unsure: false,
  ...over,
});

describe("digestCounts", () => {
  it("counts new stays with their nights, and cancellations", () => {
    expect(
      digestCounts([
        event(),
        event({ checkOut: "2027-03-13" }),
        event({ kind: "cancelled" }),
        event({ kind: "changed" }),
      ]),
    ).toEqual({ booked: 2, nights: 4, cancelled: 1, closed: 0 });
  });

  it("counts Booking.com's closed dates apart, without nights", () => {
    expect(digestCounts([event({ unsure: true, source: "booking", checkOut: "2027-09-12" })])).toEqual({
      booked: 0,
      nights: 0,
      cancelled: 0,
      closed: 1,
    });
  });
});

describe("digestEvents", () => {
  it("leaves out a stay that only moved: cancelled, and new over some of the same nights", () => {
    // Booking.com's window of closed dates, named afresh a day later.
    const window = { unsure: true, source: "booking", property: "T2 cosy + balcon", propertyId: 7 };
    const gone = event({ ...window, kind: "cancelled", checkIn: "2026-12-10", checkOut: "2027-06-09" });
    const came = event({ ...window, kind: "new", checkIn: "2026-12-11", checkOut: "2027-06-10" });
    expect(digestEvents([gone, came])).toEqual([]);
  });

  it("keeps a cancelled reservation and a new one on the same nights, and closed dates moved elsewhere", () => {
    const gone = event({ kind: "cancelled" });
    const closed = { unsure: true, source: "booking" };
    const elsewhere = [
      event(),
      event({ ...closed, kind: "cancelled" }),
      event({ ...closed, checkIn: "2027-04-01", checkOut: "2027-04-03" }),
      event({ checkIn: "2027-04-01", checkOut: "2027-04-03" }),
      event({ propertyId: 2 }),
      event({ source: "booking" }),
    ];
    expect(digestEvents([gone, ...elsewhere])).toEqual([gone, ...elsewhere]);
  });
});

describe("digestMessage", () => {
  const words = (locale: "en" | "fr") => {
    const t = MESSAGES[locale].notifications;
    return { ...t.digest, dates: t.dates };
  };
  const date = createFormat("en").date;

  it("gives the counts, then names the first stays, every morning", () => {
    const message = digestMessage(
      "daily",
      [event(), event({ kind: "cancelled", guestName: "Bruno" }), event({ kind: "changed" })],
      words("en"),
      date,
    );
    expect(message.title).toBe("Since yesterday");
    expect(message.body.split("\n")).toEqual([
      "1 new reservation (3 nights), 1 cancellation.",
      "New · Inès · 12 Mar to 15 Mar · Flat by the port",
      "Cancelled · Bruno · 12 Mar to 15 Mar · Flat by the port",
    ]);
  });

  it("says so on a quiet morning", () => {
    expect(digestMessage("daily", [], words("en"), date).body).toBe("No new reservation or cancellation.");
    expect(digestMessage("daily", [], words("fr"), date).body).toBe(
      "Aucune nouvelle réservation ni annulation.",
    );
  });

  it("words Booking.com's closed dates as such, and says nothing of the window that only moved", () => {
    const window = { unsure: true, source: "booking", property: "T2 cosy + balcon", propertyId: 7 };
    const message = digestMessage(
      "daily",
      [
        event({ ...window, kind: "cancelled", checkIn: "2026-12-10", checkOut: "2027-06-09" }),
        event({ ...window, kind: "new", checkIn: "2026-12-11", checkOut: "2027-06-10" }),
        event({ ...window, kind: "new", checkIn: "2027-03-12", checkOut: "2027-03-15" }),
      ],
      words("fr"),
      createFormat("fr").date,
    );
    expect(message.body.split("\n")).toEqual([
      "Aucune nouvelle réservation ni annulation. 1 changement de dates indisponibles sur Booking.com.",
      "Dates indisponibles · du 12 mars au 15 mars · T2 cosy + balcon",
    ]);
  });

  const plan = (over: Partial<DayPlan> = {}): DayPlan => ({
    propertyId: 1,
    name: "T2 cosy + balcon",
    checkInTime: "15:00",
    checkOutTime: "11:00",
    leaving: null,
    arriving: null,
    staying: null,
    closed: false,
    clash: false,
    cleaning: null,
    ...over,
  });
  const guest = (name: string, checkIn: string, checkOut: string): DayPlan["staying"] => ({
    id: 1,
    source: "airbnb",
    checkIn,
    checkOut,
    guest: name,
  });

  it("starts the morning with today: who leaves, who arrives, who is staying", () => {
    const message = digestMessage("daily", [], words("fr"), createFormat("fr").date, [
      plan({
        leaving: guest("Inès", "2026-12-08", "2026-12-11"),
        arriving: guest("Marc", "2026-12-11", "2026-12-14"),
      }),
      plan({ name: "Studio", staying: guest("Paul", "2026-12-02", "2027-01-23") }),
      plan({ name: "Vide" }),
    ]);
    expect(message.body.split("\n")).toEqual([
      "Départ aujourd’hui 11:00 · Inès · T2 cosy + balcon",
      "Arrivée aujourd’hui 15:00 · Marc · T2 cosy + balcon",
      "En cours · Paul · jusqu’au 23 janv. · Studio",
      "Aucune nouvelle réservation ni annulation.",
    ]);
  });

  it("leaves today out of the week's summary", () => {
    const week = digestMessage("weekly", [], words("en"), date, [
      plan({ staying: guest("Paul", "2026-12-02", "2027-01-23") }),
    ]);
    expect(week.body).toBe("No new reservation or cancellation this week.");
  });

  it("sums up the week in one line", () => {
    const week = digestMessage("weekly", [event(), event(), event({ kind: "cancelled" })], words("en"), date);
    expect(week).toEqual({
      title: "Your week",
      body: "This week: 2 new reservations (6 nights), 1 cancellation.",
    });
    const semaine = digestMessage("weekly", [event({ kind: "cancelled" })], words("fr"), date);
    expect(semaine).toEqual({
      title: "Votre semaine",
      body: "Cette semaine\u00A0: aucune nouvelle réservation, 1 annulation.",
    });
  });
});
