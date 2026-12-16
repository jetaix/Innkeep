import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb, listings, properties, reservations } from "../../src/db";
import { app } from "./app";
import { signedUp } from "./testing";

let cookie = "";
const request = (path: string, init: RequestInit = {}) =>
  app.request(`/api/app${path}`, { ...init, headers: { cookie, "content-type": "application/json" } });
const setup = async () => (await (await request("/session")).json()).setup;

describe("a new host's first run", () => {
  beforeAll(async () => {
    cookie = (await signedUp()).cookie;
  });

  it("holds a new space in the guide until a calendar link is saved", async () => {
    expect(await setup()).toEqual({ property: null });

    const [place] = await getDb()
      .insert(properties)
      .values({ name: "The flat", icalToken: "first-run", createdAt: 0 })
      .returning();
    // A property without a calendar: the guide starts again at its calendars.
    expect(await setup()).toEqual({ property: place.id });

    // Nothing to save and nothing saved: the calendar step does not go on.
    const empty = await request(`/setup/${place.id}/calendars`, {
      method: "PUT",
      body: JSON.stringify({ airbnb: "", booking: "" }),
    });
    expect(empty.status).toBe(400);

    await getDb()
      .insert(listings)
      .values({ propertyId: place.id, channel: "airbnb", icalUrl: "https://example.com/a.ics" });
    expect(await setup()).toBeNull();
  });

  it("never holds back a space that already has stays", async () => {
    await getDb().update(listings).set({ icalUrl: "" }).where(eq(listings.channel, "airbnb"));
    expect(await setup()).not.toBeNull();
    const [place] = await getDb().select().from(properties).limit(1);
    await getDb().insert(reservations).values({
      propertyId: place.id,
      source: "airbnb",
      checkIn: "2027-01-02",
      checkOut: "2027-01-05",
      createdAt: 0,
    });
    expect(await setup()).toBeNull();
  });
});

describe("what the calendar step shows once a link reads", () => {
  it("counts Airbnb's bookings and Booking.com's closed periods, and lists the next four weeks without names", async () => {
    const [place] = await getDb()
      .insert(properties)
      .values({ name: "The cottage", icalToken: "summary", createdAt: 0 })
      .returning();
    const soon = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
    await getDb()
      .insert(reservations)
      .values([
        {
          propertyId: place.id,
          source: "airbnb",
          guestName: "Ada",
          checkIn: soon(2),
          checkOut: soon(5),
          createdAt: 0,
        },
        { propertyId: place.id, source: "airbnb", checkIn: soon(40), checkOut: soon(44), createdAt: 0 },
        {
          propertyId: place.id,
          source: "airbnb",
          kind: "block",
          checkIn: soon(8),
          checkOut: soon(9),
          createdAt: 0,
        },
        {
          propertyId: place.id,
          source: "booking",
          kind: "block",
          checkIn: soon(10),
          checkOut: soon(12),
          createdAt: 0,
        },
        // A booking the extension has named: counted as a reservation, not as closed nights.
        {
          propertyId: place.id,
          source: "booking",
          guestName: "Grace",
          checkIn: soon(20),
          checkOut: soon(23),
          createdAt: 0,
        },
        // Booking.com's own closed run past its booking window: not the host's, left out.
        {
          propertyId: place.id,
          source: "booking",
          kind: "block",
          checkIn: soon(366),
          checkOut: soon(500),
          createdAt: 0,
        },
      ]);
    const { summary } = await (await request(`/setup/${place.id}`)).json();
    expect(summary.found).toEqual({ airbnb: 2, booking: 1 });
    expect(summary.closed).toEqual({ airbnb: 0, booking: 1 });
    expect(summary.stays).toBe(3);
    expect(summary.upcoming).toEqual([
      { source: "airbnb", checkIn: soon(2), checkOut: soon(5) },
      { source: "booking", checkIn: soon(10), checkOut: soon(12) },
      { source: "booking", checkIn: soon(20), checkOut: soon(23) },
    ]);
    // Every coming period, for the months on the step after, still without a name.
    expect(summary.ahead).toEqual([
      { source: "airbnb", kind: "reservation", checkIn: soon(2), checkOut: soon(5) },
      { source: "booking", kind: "block", checkIn: soon(10), checkOut: soon(12) },
      { source: "booking", kind: "reservation", checkIn: soon(20), checkOut: soon(23) },
      { source: "airbnb", kind: "reservation", checkIn: soon(40), checkOut: soon(44) },
    ]);
  });
});
