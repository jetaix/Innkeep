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
