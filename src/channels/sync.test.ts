import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

process.env.DATA_DIR = ":memory:";

import { getDb, listings, properties, reservations } from "@/db";
import { addDays, today } from "@/lib/dates";
import { exportEvents, syncListing } from "./sync";

const feed = (events: string[]) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", ...events, "END:VCALENDAR"].join("\r\n");
const event = (uid: string, start: string, end: string, summary = "Reserved") =>
  `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTART;VALUE=DATE:${start}\r\nDTEND;VALUE=DATE:${end}\r\nSUMMARY:${summary}\r\nEND:VEVENT`;

function serve(body: string, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status })),
  );
}

describe("syncListing", () => {
  let propertyId: number;
  let listingId: number;

  beforeAll(async () => {
    const db = getDb();
    propertyId = (
      await db
        .insert(properties)
        .values({ name: "Test", icalToken: "t", createdAt: 0 })
        .returning({ id: properties.id })
        .then((rows) => rows[0])
    ).id;
    listingId = (
      await db
        .insert(listings)
        .values({ propertyId, channel: "airbnb", icalUrl: "https://example.test/cal.ics" })
        .returning({ id: listings.id })
        .then((rows) => rows[0])
    ).id;
  });

  const rows = async () =>
    await getDb().select().from(reservations).where(eq(reservations.propertyId, propertyId));

  it("imports reservations and blocks from the feed", async () => {
    serve(
      feed([
        event("a", "20990104", "20990108"),
        event("b", "20990210", "20990212", "Airbnb (Not available)"),
      ]),
    );
    expect(await syncListing(listingId)).toEqual({ ok: true, imported: 2, cancelled: 0 });
    expect((await rows()).map((r) => [r.externalUid, r.kind, r.checkIn, r.checkOut])).toEqual([
      ["a", "reservation", "2099-01-04", "2099-01-08"],
      ["b", "block", "2099-02-10", "2099-02-12"],
    ]);
  });

  it("updates changed dates in place, keeps host edits and cancels vanished stays", async () => {
    const db = getDb();
    await db.update(reservations).set({ guestName: "Léa" }).where(eq(reservations.externalUid, "a"));

    serve(feed([event("a", "20990105", "20990109")]));
    expect(await syncListing(listingId)).toEqual({ ok: true, imported: 1, cancelled: 1 });

    const [a, b] = await rows();
    expect(a).toMatchObject({
      checkIn: "2099-01-05",
      checkOut: "2099-01-09",
      guestName: "Léa",
      status: "confirmed",
    });
    expect(b.status).toBe("cancelled");
  });

  it("records the error and leaves reservations untouched when the feed fails", async () => {
    serve("nope", 500);
    const result = await syncListing(listingId);
    expect(result.ok).toBe(false);
    expect((await rows()).filter((r) => r.status === "confirmed")).toHaveLength(1);
    const listing = await getDb()
      .select()
      .from(listings)
      .where(eq(listings.id, listingId))
      .then((rows) => rows[0]);
    expect(listing?.lastSyncError).toMatch(/500/);
  });

  it("exports to a channel only the stays that channel does not already know", async () => {
    await (await getDb()).insert(reservations).values({
      propertyId,
      source: "direct",
      kind: "block",
      checkIn: "2099-03-01",
      checkOut: "2099-03-03",
      createdAt: 0,
    });
    expect((await exportEvents(propertyId, "airbnb")).map((e) => e.summary)).toEqual(["Blocked"]);
    expect((await exportEvents(propertyId, "booking")).map((e) => e.summary)).toEqual([
      "Reserved (Airbnb)",
      "Blocked",
    ]);
  });
});

describe("Booking.com feeds", () => {
  it("imports closed dates as blocks and keeps a stay the extension confirmed as a reservation", async () => {
    const db = getDb();
    const propertyId = (
      await db
        .insert(properties)
        .values({ name: "Flat", icalToken: "b", createdAt: 0 })
        .returning({ id: properties.id })
        .then((rows) => rows[0])
    ).id;
    const listingId = (
      await db
        .insert(listings)
        .values({ propertyId, channel: "booking", icalUrl: "https://example.test/booking.ics" })
        .returning({ id: listings.id })
        .then((rows) => rows[0])
    ).id;
    const closed = (uid: string, start: string, end: string) =>
      event(uid, start, end, "CLOSED - Not available");
    const stays = async () =>
      await db.select().from(reservations).where(eq(reservations.propertyId, propertyId));

    serve(feed([closed("x", "20990601", "20990608"), closed("y", "20991119", "21000519")]));
    await syncListing(listingId);
    expect((await stays()).map((stay) => stay.kind)).toEqual(["block", "block"]);

    // The extension matched the first one to a reservation number.
    await db
      .update(reservations)
      .set({ kind: "reservation", externalCode: "5000000001" })
      .where(eq(reservations.externalUid, "x"));
    await syncListing(listingId);
    expect((await stays()).map((stay) => stay.kind)).toEqual(["reservation", "block"]);

    // The reservations page said the guest leaves on the 6th: the feed's two other nights stay closed.
    const { fitClosedDates } = await import("@/features/reservations/closed");
    const x = (await stays())[0];
    await fitClosedDates(db, { ...x, checkOut: "2099-06-06" }, { start: "2099-06-01", end: "2099-06-08" });
    await db.update(reservations).set({ checkOut: "2099-06-06" }).where(eq(reservations.id, x.id));
    const shape = async () =>
      (await stays())
        .filter((stay) => stay.status === "confirmed" && stay.checkIn < "2099-11-01")
        .map((stay) => [stay.externalUid, stay.kind, stay.checkIn, stay.checkOut]);
    const split = [
      ["x", "reservation", "2099-06-01", "2099-06-06"],
      ["x#after", "block", "2099-06-06", "2099-06-08"],
    ];
    expect(await syncListing(listingId)).toEqual({ ok: true, imported: 2, cancelled: 0 });
    expect(await shape()).toEqual(split);

    // The host closes more nights after it: they join the closed ones, not the stay.
    serve(feed([closed("x", "20990601", "20990612"), closed("y", "20991119", "21000519")]));
    await syncListing(listingId);
    expect(await shape()).toEqual([split[0], ["x#after", "block", "2099-06-06", "2099-06-12"]]);

    // The feed closes only the stay's nights again.
    serve(feed([closed("x", "20990601", "20990606"), closed("y", "20991119", "21000519")]));
    expect(await syncListing(listingId)).toEqual({ ok: true, imported: 2, cancelled: 0 });
    expect(await shape()).toEqual([split[0]]);

    // The feed moves the closed nights off the stay's dates: the feed wins until the page is read again.
    serve(feed([closed("x", "20990603", "20990605"), closed("y", "20991119", "21000519")]));
    await syncListing(listingId);
    expect(await shape()).toEqual([["x", "reservation", "2099-06-03", "2099-06-05"]]);
  });
});

describe("syncListing: what the host is told", () => {
  it("notes a new stay, its change of dates and its cancellation, once each", async () => {
    const db = getDb();
    const { reservationEvents } = await import("@/db");
    const property = await db
      .insert(properties)
      .values({ name: "Told", icalToken: "told", createdAt: 0 })
      .returning({ id: properties.id })
      .then((rows) => rows[0]);
    const listing = await db
      .insert(listings)
      .values({ propertyId: property.id, channel: "airbnb", icalUrl: "https://example.test/told.ics" })
      .returning({ id: listings.id })
      .then((rows) => rows[0]);
    const kinds = async () =>
      (await db.select().from(reservationEvents).orderBy(reservationEvents.id))
        .filter((row) => row.at > 0)
        .map((row) => row.kind);
    const start = (await kinds()).length;

    serve(feed([event("told-1", "20990110", "20990114"), event("old-1", "20200110", "20200114")]));
    await syncListing(listing.id);
    await syncListing(listing.id);
    expect((await kinds()).slice(start)).toEqual(["new"]);

    serve(feed([event("told-1", "20990110", "20990115")]));
    await syncListing(listing.id);
    expect((await kinds()).slice(start)).toEqual(["new", "changed"]);

    serve(feed([]));
    await syncListing(listing.id);
    await syncListing(listing.id);
    expect((await kinds()).slice(start)).toEqual(["new", "changed", "cancelled"]);
  });
});

describe("syncListing: a feed that names the same nights afresh", () => {
  it("takes a Booking.com window that moves on by a day as a change of dates, not a cancellation and a new booking", async () => {
    const db = getDb();
    const { reservationEvents } = await import("@/db");
    const property = await db
      .insert(properties)
      .values({ name: "Window", icalToken: "window", createdAt: 0 })
      .returning({ id: properties.id })
      .then((rows) => rows[0]);
    const listing = await db
      .insert(listings)
      .values({ propertyId: property.id, channel: "booking", icalUrl: "https://example.test/window.ics" })
      .returning({ id: listings.id })
      .then((rows) => rows[0]);
    const closed = (uid: string, start: string, end: string) =>
      event(uid, start, end, "CLOSED - Not available");
    const stays = async () =>
      (await db.select().from(reservations).where(eq(reservations.propertyId, property.id))).map((stay) => [
        stay.externalUid,
        stay.status,
        stay.checkIn,
        stay.checkOut,
      ]);
    const told = async () =>
      (
        await db
          .select({ kind: reservationEvents.kind })
          .from(reservationEvents)
          .innerJoin(reservations, eq(reservations.id, reservationEvents.reservationId))
          .where(eq(reservations.propertyId, property.id))
          .orderBy(reservationEvents.id)
      ).map((row) => row.kind);

    // A run of closed nights within the year, as the host's other calendar can close them.
    const day = (n: number) => addDays(today(), n);
    const ics = (n: number) => day(n).replaceAll("-", "");
    serve(feed([closed("monday", ics(30), ics(212))]));
    await syncListing(listing.id);
    // The next morning, Booking.com sends the same nights a day later, under another name.
    serve(feed([closed("tuesday", ics(31), ics(213))]));
    expect(await syncListing(listing.id)).toEqual({ ok: true, imported: 1, cancelled: 0 });
    expect(await stays()).toEqual([["tuesday", "confirmed", day(31), day(213)]]);
    expect(await told()).toEqual(["new", "changed"]);

    // Nights that close elsewhere are still new, and a run that ends is still a cancellation.
    serve(feed([closed("wednesday", ics(250), ics(254))]));
    expect(await syncListing(listing.id)).toEqual({ ok: true, imported: 1, cancelled: 1 });
    expect(await told()).toEqual(["new", "changed", "new", "cancelled"]);
  });
});

describe("syncListing: nights closed again after a Booking.com guest cancelled", () => {
  const closed = (uid: string, start: string, end: string) =>
    event(uid, start, end, "CLOSED - Not available");
  // Within the year: further out, closed nights are the platform's and are not told.
  const day = (n: number) => addDays(today(), n);
  const ics = (n: number) => day(n).replaceAll("-", "");
  const JUNE = closed("june", ics(170), ics(177));
  const row = {
    code: "5000000058",
    checkIn: day(170),
    checkOut: day(177),
    guestName: "Inès Martin",
    payout: 40000,
    price: 50000,
    fees: 10000,
    statusText: "OK",
  };
  const cancelledRow = { ...row, payout: null, price: null, fees: null, status: "cancelled" as const };

  /** A flat whose June nights a guest booked, read from the feed and named by the reservations page. */
  async function booked(name: string) {
    const db = getDb();
    const { reservationEvents } = await import("@/db");
    const { ingestReservations } = await import("@/features/reservations/ingest");
    const property = await db
      .insert(properties)
      .values({ name, icalToken: name, createdAt: 0 })
      .returning({ id: properties.id })
      .then((rows) => rows[0]);
    const listing = await db
      .insert(listings)
      .values({
        propertyId: property.id,
        channel: "booking",
        externalId: name,
        icalUrl: "https://example.test/june.ics",
      })
      .returning({ id: listings.id })
      .then((rows) => rows[0]);
    const code = `${row.code}-${name}`;
    const sync = async (...events: string[]) => {
      serve(feed(events));
      await syncListing(listing.id);
      // Imports are minutes apart in life; here the clock must at least move on.
      await new Promise((resolve) => setTimeout(resolve, 5));
    };
    const page = async (sent: typeof row | typeof cancelledRow) => {
      await ingestReservations({ source: "booking", listingId: name, reservations: [{ ...sent, code }] });
      await new Promise((resolve) => setTimeout(resolve, 5));
    };
    const stays = async () =>
      (
        await db
          .select()
          .from(reservations)
          .where(eq(reservations.propertyId, property.id))
          .orderBy(reservations.id)
      ).map((stay) => [stay.guestName, stay.kind, stay.status, stay.externalUid]);
    const told = async () =>
      (
        await db
          .select({ kind: reservationEvents.kind, stay: reservations.kind })
          .from(reservationEvents)
          .innerJoin(reservations, eq(reservations.id, reservationEvents.reservationId))
          .where(eq(reservations.propertyId, property.id))
          .orderBy(reservationEvents.id)
      ).map((told) => `${told.kind} ${told.stay}`);

    await sync(JUNE);
    await page(row);
    expect(await stays()).toEqual([["Inès Martin", "reservation", "confirmed", "june"]]);
    expect(await told()).toEqual(["new reservation"]);
    return { propertyId: property.id, sync, page, stays, told };
  }
  const apart = [
    ["Inès Martin", "reservation", "cancelled", null],
    ["", "block", "confirmed", "june"],
  ];

  it("does not announce the cancelled guest again: the nights are a new row without a name", async () => {
    const flat = await booked("again");
    await flat.sync();
    await flat.page({ ...cancelledRow, statusText: "Cancelled" });
    expect(await flat.told()).toEqual(["new reservation", "cancelled reservation"]);

    await flat.sync(JUNE);
    await flat.page({ ...cancelledRow, statusText: "Cancelled" });
    await flat.sync(JUNE);
    expect(await flat.stays()).toEqual(apart);
    expect(await flat.told()).toEqual(["new reservation", "cancelled reservation", "new block"]);
  });

  it("says nothing more when the calendar has not opened the nights yet", async () => {
    const flat = await booked("late");
    await flat.page({ ...cancelledRow, statusText: "Annulée" });
    await flat.sync(JUNE);
    expect(await flat.stays()).toEqual(apart);
    expect(await flat.told()).toEqual(["new reservation", "cancelled reservation"]);
  });

  it("puts right a cancelled guest an earlier import had brought back, quietly", async () => {
    const db = getDb();
    const { reservationEvents } = await import("@/db");
    const flat = await booked("healed");
    await flat.sync();
    await flat.page({ ...cancelledRow, statusText: "Cancelled" });
    const [stay] = await db.select().from(reservations).where(eq(reservations.propertyId, flat.propertyId));
    await db.update(reservations).set({ status: "confirmed" }).where(eq(reservations.id, stay.id));
    await db
      .insert(reservationEvents)
      .values({ reservationId: stay.id, kind: "new", detail: "", at: Date.now() });

    await flat.sync(JUNE);
    expect(await flat.stays()).toEqual(apart);
    // The booking that really arrived is still counted; only the false one is taken back.
    expect(await flat.told()).toEqual(["new reservation", "cancelled reservation"]);
  });

  it("puts right a guest brought back whose nights the calendar has renamed since", async () => {
    const db = getDb();
    const flat = await booked("renamed");
    await flat.sync();
    await flat.page({ ...cancelledRow, statusText: "Cancelled" });
    await db
      .update(reservations)
      .set({ status: "confirmed" })
      .where(eq(reservations.propertyId, flat.propertyId));

    await flat.sync(closed("longer", ics(170), ics(179)));
    expect(await flat.stays()).toEqual([apart[0], ["", "block", "confirmed", "longer"]]);
    expect(await flat.told()).toEqual(["new reservation", "cancelled reservation", "new block"]);
  });

  it("knows a cancellation the page sent without words for it", async () => {
    const flat = await booked("wordless");
    await flat.sync();
    await flat.page({ ...cancelledRow, statusText: "" });
    await flat.sync(JUNE);
    expect(await flat.stays()).toEqual(apart);
  });

  it("keeps a guest the page confirms again after a cancellation, words or not", async () => {
    const flat = await booked("back");
    await flat.page({ ...cancelledRow, statusText: "" });
    await flat.page({ ...row, statusText: "" });
    await flat.sync(JUNE);
    expect(await flat.stays()).toEqual([["Inès Martin", "reservation", "confirmed", "june"]]);
  });

  it("still brings a guest back when only the calendar had dropped the stay", async () => {
    const flat = await booked("dropped");
    await flat.sync();
    await flat.sync(JUNE);
    expect(await flat.stays()).toEqual([["Inès Martin", "reservation", "confirmed", "june"]]);
    expect(await flat.told()).toEqual(["new reservation", "cancelled reservation", "new reservation"]);
  });

  it("keeps the next guest's stay when a booking beside it is cancelled", async () => {
    const db = getDb();
    const flat = await booked("beside");
    const run = closed("june", ics(170), ics(184));
    await flat.sync(run);
    await db
      .update(reservations)
      .set({ kind: "reservation", externalCode: "5000000059", guestName: "Paul", channelStatus: "OK" })
      .where(eq(reservations.externalUid, "june#after"));
    await flat.page({ ...cancelledRow, statusText: "Cancelled" });
    const before = await flat.told();
    await flat.sync(run);
    expect((await flat.stays()).find((stay) => stay[0] === "Paul")?.[2]).toBe("confirmed");
    expect(await flat.told()).toEqual(before);
  });
});
