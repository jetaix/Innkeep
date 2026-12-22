import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, properties, reservationEvents, reservations } from "../../src/db";
import { addMonths, monthOf } from "../../src/features/revenue/compute";
import { today } from "../../src/lib/dates";
import { app } from "./app";
import { signedUp } from "./testing";

/** The host's cookie, once they have signed up in `beforeAll`. */
let session = "";
const get = (path: string, cookie?: string) =>
  app.request(`/api/app${path}`, { headers: cookie ? { cookie } : undefined });

/** Every address a page reads from. A new one belongs in this list. */
const OPEN = [
  "/session",
  "/overview",
  "/nav",
  "/properties",
  "/properties/1",
  "/properties/1/preview",
  "/stays",
  "/stays?from=2026-01-01&to=2026-02-01",
  "/feeds",
  "/cleaning",
  "/revenue",
  "/revenue?back=0&ahead=1",
  "/revenue/years",
  "/charges",
  "/pricing?property=1",
  "/reviews",
  "/suggestions?locale=fr",
  "/advice",
  "/freshness",
];
const HOST_ONLY = ["/news", "/extension", "/settings", "/setup/progress", "/setup/1"];

describe("the read API", () => {
  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "1";
    session = (await signedUp()).cookie;
    await getDb().insert(properties).values({ name: "The host's flat", icalToken: "t", createdAt: 0 });
  });

  it.each(OPEN)("answers a visitor from the sample data: %s", async (path) => {
    const response = await get(path);
    expect(response.status).toBe(200);
    expect(JSON.stringify(await response.json())).not.toContain("The host's flat");
  });

  it.each([...OPEN, ...HOST_ONLY])("answers the host: %s", async (path) => {
    expect((await get(path, session)).status).toBe(200);
  });

  it.each(HOST_ONLY)("keeps how Innkeep is set up from a visitor: %s", async (path) => {
    expect((await get(path)).status).toBe(403);
  });

  it("gives calendar links on www when the bare domain only redirects there", async () => {
    const before = process.env.APP_URL;
    process.env.APP_URL = "https://innkeep.club";
    try {
      const headers = { cookie: session, host: "www.innkeep.club", "x-forwarded-proto": "https" };
      const feeds = (await (await app.request("/api/app/feeds", { headers })).json()) as { origin: string };
      const property = (await (await app.request("/api/app/properties/1", { headers })).json()) as {
        origin: string;
      };
      expect(feeds.origin).toBe("https://www.innkeep.club");
      expect(property.origin).toBe("https://www.innkeep.club");
    } finally {
      if (before === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = before;
    }
  });

  it("shows the host their own properties", async () => {
    const own = (await (await get("/properties", session)).json()) as { properties: { name: string }[] };
    expect(own.properties.map((property) => property.name)).toEqual(["The host's flat"]);
  });

  it("gives the host what the extension's guide and the setup guide show", async () => {
    process.env.EXTENSION_TOKEN = "a token only the test knows";
    const guide = (await (await get("/extension", session)).json()) as Record<string, unknown>;
    expect(guide).toMatchObject({
      token: "a token only the test knows",
      hosted: false,
      store: null,
      links: [],
    });
    expect(guide.version).toMatch(/^\d+\.\d+/);
    expect((guide.paths as { extension: string }).extension).toMatch(/extension$/);
    delete process.env.EXTENSION_TOKEN;
    expect(await (await get("/extension", session)).json()).toMatchObject({ token: null });

    expect(await (await get("/setup/1", session)).json()).toEqual({
      property: { id: 1, name: "The host's flat" },
      listings: [],
      summary: {
        stays: 0,
        named: 0,
        found: { airbnb: 0, booking: 0 },
        closed: { airbnb: 0, booking: 0 },
        upcoming: [],
        ahead: [],
      },
    });
    expect(await (await get("/setup/progress", session)).json()).toEqual({
      extension: false,
      readAt: 0,
      read: { airbnb: 0, booking: 0 },
    });
    expect(await (await get("/freshness", session)).json()).toMatchObject({
      reservationsReadAt: null,
      // No calendar link yet: no date to be late, and no platform to read names from.
      dates: { linked: 0, at: null, late: false },
      nameless: { airbnb: 0, booking: 0 },
    });
  });

  it("tells the phone of new and cancelled reservations since the last one it showed, never of old ones", async () => {
    const [place] = await getDb().select().from(properties).limit(1);
    const [stay] = await getDb()
      .insert(reservations)
      .values({
        propertyId: place.id,
        source: "airbnb",
        guestName: "Ada Lovelace",
        checkIn: "2020-01-10",
        checkOut: "2020-01-12",
        createdAt: 0,
      })
      .returning();
    const note = (kind: "new" | "changed" | "cancelled") =>
      getDb()
        .insert(reservationEvents)
        .values({ reservationId: stay.id, kind, at: 0 })
        .returning()
        .then((rows) => rows[0].id);
    const old = await note("new");
    const start = (await (await get("/news", session)).json()) as { space: number };
    expect(start).toEqual({ space: expect.any(Number), last: old, notifications: [] });
    const booked = await note("new");
    await note("changed");
    await getDb().update(reservations).set({ status: "cancelled" }).where(eq(reservations.id, stay.id));
    const last = await note("cancelled");
    const news = (await (await get(`/news?after=${old}&space=${start.space}&lang=fr`, session)).json()) as {
      last: number;
      notifications: { kind: string; stayId: number; title: string }[];
    };
    expect(news.last).toBe(last);
    expect(news.notifications).toMatchObject([
      // Booked, then cancelled before the host looked: no stay left to open.
      { id: booked, kind: "new", gone: true, over: true },
      {
        kind: "cancelled",
        stayId: stay.id,
        dates: false,
        gone: true,
        title: "Réservation annulée sur Airbnb",
      },
    ]);
    // Counted in another account's space, `after` hides nothing: this one starts from now.
    expect(await (await get(`/news?after=${last + 90}&space=${start.space + 1}`, session)).json()).toEqual({
      space: start.space,
      last,
      notifications: [],
    });
    await getDb().delete(reservations).where(eq(reservations.id, stay.id));
  });

  it("lists the revenue months as far as the last booked night", async () => {
    const far = addMonths(monthOf(today()), 9);
    const [place] = await getDb().select().from(properties).limit(1);
    await getDb()
      .insert(reservations)
      .values({
        propertyId: place.id,
        source: "airbnb",
        checkIn: `${far}-10`,
        checkOut: `${far}-14`,
        createdAt: 0,
      });
    const body = (await (await get("/revenue", session)).json()) as { summaries: { month: string }[] };
    expect(body.summaries.at(-1)?.month).toBe(far);
    const set = (await (await get("/revenue?back=0&ahead=1", session)).json()) as { summaries: unknown[] };
    expect(set.summaries).toHaveLength(2);
  });

  it("turns everyone without a session away when no demo is offered", async () => {
    process.env.PUBLIC_DEMO = "";
    for (const path of [...OPEN, ...HOST_ONLY]) expect((await get(path)).status).toBe(401);
    process.env.PUBLIC_DEMO = "1";
  });

  it.each([
    ["/properties/999", 404],
    ["/properties/abc", 404],
    ["/setup/999", 404],
    ["/setup/abc", 404],
    ["/pricing", 400],
    ["/pricing?property=999", 404],
    ["/stays?from=yesterday", 400],
    ["/suggestions?locale=de", 400],
    ["/nowhere", 404],
  ])("says what is wrong with %s", async (path, status) => {
    const response = await get(path, session);
    expect(response.status).toBe(status);
  });
});
