import { readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { exportEvents } from "../../src/channels/sync";
import { appState, getDb, listings, properties, reservations } from "../../src/db";
import { TOOLS } from "../../src/features/mcp/server";
import { MESSAGES } from "../../src/i18n/messages";
import { addDays, today } from "../../src/lib/dates";
import { generateICal } from "../../src/lib/ical";
import { server } from "./app";
import { signedUp } from "./testing";

/** The host's cookie, once they have signed up in `beforeAll`. */
let session = "";
const EXTENSION = "the extension's token";
const CRON = "the scheduler's secret";
const MCP = "the assistant's token";
const ORIGIN = "http://innkeep.test";

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
const call = (path: string, init?: RequestInit) => server.request(`${ORIGIN}${path}`, init);
const post = (path: string, body: unknown, token = EXTENSION) =>
  call(path, {
    method: "POST",
    headers: { ...bearer(token), "content-type": "application/json", "x-innkeep-extension": "0.13.1" },
    body: JSON.stringify(body),
  });

/** Every route a token guards, with the variable that holds the token. */
const GUARDED = [
  ["GET", "/api/cron", "CRON_SECRET", "Set CRON_SECRET to enable scheduled runs"],
  ["GET", "/api/cron/daily", "CRON_SECRET", "Set CRON_SECRET to enable scheduled runs"],
  ["GET", "/api/cron/weekly", "CRON_SECRET", "Set CRON_SECRET to enable scheduled runs"],
  ["POST", "/api/mcp", "MCP_TOKEN", "Set MCP_TOKEN to enable the MCP server"],
  ["GET", "/api/mcp", "MCP_TOKEN", "Set MCP_TOKEN to enable the MCP server"],
  ["DELETE", "/api/mcp", "MCP_TOKEN", "Set MCP_TOKEN to enable the MCP server"],
  ["GET", "/api/extension/tour", "EXTENSION_TOKEN", "Set EXTENSION_TOKEN to enable the extension"],
  ["GET", "/api/extension/events", "EXTENSION_TOKEN", "Set EXTENSION_TOKEN to enable the extension"],
  ["GET", "/api/ingest/reservations", "EXTENSION_TOKEN", "Set EXTENSION_TOKEN to enable the extension"],
  ...["identify", "listing", "page", "preview", "prices", "quote", "reservations", "reviews", "similar"].map(
    (kind) =>
      [
        "POST",
        `/api/ingest/${kind}`,
        "EXTENSION_TOKEN",
        "Set EXTENSION_TOKEN to enable the extension",
      ] as const,
  ),
] as const;

let propertyId: number;

beforeAll(async () => {
  process.env.PUBLIC_DEMO = "1";
  process.env.EXTENSION_TOKEN = EXTENSION;
  process.env.CRON_SECRET = CRON;
  process.env.MCP_TOKEN = MCP;
  // A shell set up for deploying exports the host's own Telegram bot: no test may write to it.
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;
  delete process.env.APP_URL;
  session = (await signedUp()).cookie;
  const db = getDb();
  propertyId = (
    await db
      .insert(properties)
      .values({ name: "The host's flat", icalToken: "feed-token", createdAt: 0 })
      .returning({ id: properties.id })
      .then((rows) => rows[0])
  ).id;
  await db
    .insert(listings)
    .values({ propertyId, channel: "airbnb", externalId: "4242", icalUrl: "https://example.test/cal.ics" });
  await db.insert(reservations).values([
    {
      propertyId,
      source: "booking",
      guestName: "A guest whose name stays private",
      checkIn: addDays(today(), 10),
      checkOut: addDays(today(), 13),
      createdAt: 0,
    },
    {
      propertyId,
      source: "airbnb",
      checkIn: addDays(today(), 20),
      checkOut: addDays(today(), 22),
      createdAt: 0,
    },
  ]);
});

/** Nothing here may reach the network; the one test that fetches a calendar brings its own answer. */
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("A test tried to reach the network.");
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  process.env.LANDING_ONLY = "";
  process.env.VERCEL = "";
  process.env.PUBLIC_DEMO = "1";
  process.env.EXTENSION_TOKEN = EXTENSION;
  process.env.CRON_SECRET = CRON;
  process.env.MCP_TOKEN = MCP;
});

describe("tokens", () => {
  it.each(GUARDED)("%s %s is off until its token is set", async (method, path, variable, message) => {
    process.env[variable] = "";
    const response = await call(path, { method, headers: bearer("anything") });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: message });
  });

  it.each(GUARDED)("%s %s refuses a wrong token", async (method, path) => {
    const wrong = await call(path, { method, headers: bearer("a guess") });
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ error: "Unauthorized" });
    expect((await call(path, { method })).status).toBe(401);
  });

  it("does not take the host's session in place of a token", async () => {
    expect((await call("/api/cron", { headers: { cookie: session } })).status).toBe(401);
  });

  it("answers a method a route does not take with an empty 405", async () => {
    const response = await call("/api/cron", { method: "POST", headers: bearer(CRON) });
    expect(response.status).toBe(405);
    expect(await response.text()).toBe("");
    expect((await call("/api/ingest/prices", { headers: bearer(EXTENSION) })).status).toBe(405);
  });
});

describe("GET /api/cron/daily and /api/cron/weekly", () => {
  afterEach(() => vi.useRealTimers());

  it("does nothing when called at an hour that is not the summary's in Paris", async () => {
    // 07:00 UTC on a Tuesday in winter is 8:00 in Paris: Vercel's summer call for 9:00.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T07:00:00Z"));
    const fetched = vi.fn(async () => new Response(""));
    vi.stubGlobal("fetch", fetched);
    const daily = await call("/api/cron/daily", { headers: bearer(CRON) });
    expect(await daily.json()).toEqual({ ok: true, skipped: "Not the hour of the daily summary" });
    // 09:00 UTC on a Tuesday is no Sunday.
    vi.setSystemTime(new Date("2026-12-08T09:00:00Z"));
    const weekly = await call("/api/cron/weekly", { headers: bearer(CRON) });
    expect(await weekly.json()).toEqual({ ok: true, skipped: "Not the hour of the weekly summary" });
    expect(fetched).not.toHaveBeenCalled();
  });

  it("runs the whole round at the summary's hour", async () => {
    // 08:00 UTC in winter is 9:00 in Paris.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T08:00:00Z"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("BEGIN:VCALENDAR\r\nEND:VCALENDAR")),
    );
    const response = await call("/api/cron/daily", { headers: bearer(CRON) });
    expect(await response.json()).toMatchObject({
      ok: true,
      sync: expect.any(Object),
      digests: expect.any(Object),
    });
  });
});

describe("GET /api/cron", () => {
  it("imports every calendar and says what it did", async () => {
    const feed = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:from-airbnb",
      `DTSTART;VALUE=DATE:${addDays(today(), 40).replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${addDays(today(), 43).replaceAll("-", "")}`,
      "SUMMARY:Reserved",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const fetched = vi.fn(async () => new Response(feed));
    vi.stubGlobal("fetch", fetched);

    const response = await call("/api/cron", { headers: bearer(CRON) });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      sync: { synced: 1, failed: 0 },
      notified: { needed: 0, cancelled: 0 },
      pushed: { sent: 0 },
      live: { sent: 0 },
      webhook: { sent: 0 },
      // Whether a summary is due depends on the hour the test runs at; no phone gets one anyway.
      digests: expect.any(Object),
      spaces: 1,
    });
    expect(fetched).toHaveBeenCalledTimes(1);
    // The stay landed in the host's data, not in the demo a visitor sees.
    const imported = await getDb()
      .select()
      .from(reservations)
      .where(eq(reservations.externalUid, "from-airbnb"))
      .then((rows) => rows[0]);
    expect(imported?.propertyId).toBe(propertyId);
  });
});

describe("GET /api/ical/:token/:file", () => {
  it("serves the feed a channel imports, byte for byte", async () => {
    // The feed is stamped to the second: hold the clock, or the two can differ.
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    for (const target of ["airbnb", "booking", "all"] as const) {
      const response = await call(`/api/ical/feed-token/${target}.ics`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
      expect(response.headers.get("cache-control")).toBe("no-store");
      const expected = generateICal("The host's flat", await exportEvents(propertyId, target));
      expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(expected));
    }
  });

  it("leaves a channel's own bookings out of its feed", async () => {
    const airbnb = await (await call("/api/ical/feed-token/airbnb.ics")).text();
    expect(airbnb).toContain("Reserved (Booking.com)");
    expect(airbnb).not.toContain("Reserved (Airbnb)");
    expect(airbnb).not.toContain("private");
  });

  it("takes the address without its ending, and in capitals", async () => {
    // Stamped to the second, like the feed above: hold the clock.
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    const plain = await call("/api/ical/feed-token/all");
    expect(plain.status).toBe(200);
    expect(await (await call("/api/ical/feed-token/all.ICS")).text()).toBe(await plain.text());
  });

  it("knows nothing of an unknown token or calendar", async () => {
    for (const path of ["/api/ical/a-guess/all.ics", "/api/ical/feed-token/vrbo.ics"]) {
      const response = await call(path);
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("Not found");
    }
  });
});

describe("what the extension sends", () => {
  it("stores reservations in the host's data and notes the update", async () => {
    const response = await post("/api/ingest/reservations", {
      source: "airbnb",
      listingId: "4242",
      reservations: [
        {
          code: "HMABCDEF12",
          // A finished stay Innkeep has never seen is kept as history.
          checkIn: addDays(today(), -12),
          checkOut: addDays(today(), -9),
          guestName: "Ada",
          payout: 41200,
        },
      ],
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, added: 1 });
    const stored = await getDb()
      .select()
      .from(reservations)
      .where(eq(reservations.externalCode, "HMABCDEF12"))
      .then((rows) => rows[0]);
    expect(stored).toMatchObject({ propertyId, guestName: "Ada" });
    const seen = await getDb()
      .select()
      .from(appState)
      .where(eq(appState.key, "extension"))
      .then((rows) => rows[0]);
    expect(JSON.parse(seen?.value ?? "{}").version).toBe("0.13.1");
    expect(
      await getDb()
        .select()
        .from(appState)
        .where(eq(appState.key, "updated:airbnb"))
        .then((rows) => rows[0]),
    ).toBeTruthy();
  });

  it("says what is wrong with a payload it cannot read", async () => {
    const invalid = await post("/api/ingest/reservations", { source: "vrbo", reservations: [] });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ error: "Invalid payload", issues: [{ path: ["source"] }] });

    const notJson = await call("/api/ingest/prices", {
      method: "POST",
      headers: bearer(EXTENSION),
      body: "not json",
    });
    expect(notJson.status).toBe(400);
    expect((await notJson.json()).error).toBe("Invalid payload");
  });

  it("names a listing it could not place", async () => {
    const response = await post("/api/ingest/quote", {
      source: "booking",
      listingId: "no-such-listing",
      checkIn: addDays(today(), 5),
      checkOut: addDays(today(), 7),
      total: 24000,
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "This is not one of your listings in Innkeep." });

    const known = await post("/api/ingest/quote", {
      source: "airbnb",
      listingId: "4242",
      checkIn: addDays(today(), 5),
      checkOut: addDays(today(), 7),
      total: 24000,
    });
    expect(known.status).toBe(200);
    expect(await known.json()).toEqual({ ok: true });
  });

  it("keeps the rentals of a search the host opened from a property, and sets its price among them", async () => {
    const stay = { checkIn: addDays(today(), 20), checkOut: addDays(today(), 22) };
    const rentals = [80, 90, 100, 110, 120, 60].map((nightly, index) => ({
      // The last one is the host's own listing, as the search shows it.
      listingId: index === 5 ? "4242" : `9000${index}`,
      title: "Apartment in Lyon",
      total: nightly * 200,
      rating: 4.8,
      reviews: 12,
      position: index + 1,
    }));
    const unasked = await post("/api/ingest/similar", { source: "airbnb", ...stay, rentals });
    expect(unasked.status).toBe(409);

    const own = (path: string, init?: RequestInit) =>
      call(`/api/app${path}`, { ...init, headers: { cookie: session, "content-type": "application/json" } });
    const put = (body: unknown) =>
      own(`/properties/${propertyId}/similar`, { method: "PUT", body: JSON.stringify(body) });
    // A search is made around the address: none yet.
    expect((await put(stay)).status).toBe(400);
    await getDb()
      .update(properties)
      .set({ address: "12 rue Mercière, Lyon" })
      .where(eq(properties.id, propertyId));
    expect((await put({ checkIn: stay.checkOut, checkOut: stay.checkIn })).status).toBe(400);
    expect((await put(stay)).status).toBe(200);

    const read = await post("/api/ingest/similar", { source: "airbnb", ...stay, rentals });
    expect(await read.json()).toEqual({ ok: true, saved: 6, propertyId });
    // A second page of the same search adds to the first.
    const more = await post("/api/ingest/similar", {
      source: "airbnb",
      ...stay,
      rentals: [{ listingId: "90009", title: "Loft in Lyon", total: 26000, position: 7 }],
    });
    expect((await more.json()).saved).toBe(7);

    const answer = await (await own(`/properties/${propertyId}/similar`)).json();
    expect(answer.terms).toMatchObject({ origin: "https://www.airbnb.com", place: "12 rue Mercière, Lyon" });
    expect(answer.searches).toHaveLength(1);
    expect(answer.current.comparison).toMatchObject({
      nights: 2,
      counted: 6,
      own: { nightly: 6000, basis: "search", position: 6 },
      standing: "below",
    });

    const gone = await own(`/properties/${propertyId}/similar/${answer.current.id}`, { method: "DELETE" });
    expect(gone.status).toBe(200);
    expect((await (await own(`/properties/${propertyId}/similar`)).json()).current).toBeNull();
  });

  it("answers the connection test with the reservations pages", async () => {
    const response = await call("/api/ingest/reservations", { headers: bearer(EXTENSION) });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, app: "innkeep", links: expect.any(Array) });
  });
});

describe("GET /api/extension/events", () => {
  it("says where to start from, in the language asked for", async () => {
    const response = await call("/api/extension/events?lang=fr-FR", { headers: bearer(EXTENSION) });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, notifications: [] });
    expect(body.last).toBeGreaterThan(0);
    expect(body.test).toEqual(expect.any(Object));
    const english = await (await call("/api/extension/events", { headers: bearer(EXTENSION) })).json();
    expect(english.test).not.toEqual(body.test);
  });

  it("lists what happened since an event", async () => {
    const response = await call("/api/extension/events?after=0", { headers: bearer(EXTENSION) });
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.notifications.length).toBeGreaterThan(0);
    expect(body).not.toHaveProperty("test");
  });

  it("refuses a query it cannot read", async () => {
    const response = await call("/api/extension/events?after=soon", { headers: bearer(EXTENSION) });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid query" });
  });
});

describe("GET /api/extension/tour", () => {
  it("lists the pages of a run and where it ends", async () => {
    const response = await call("/api/extension/tour?scope=all", { headers: bearer(EXTENSION) });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      steps: expect.any(Array),
      doneUrl: `${ORIGIN}/settings?tab=data`,
    });
  });

  it("refuses a key that was never made", async () => {
    const response = await call("/api/extension/tour?key=made-up", { headers: bearer(EXTENSION) });
    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: "This link has expired. Press the button again." });
  });
});

describe("POST /api/mcp", () => {
  it("answers an assistant that carries the token", async () => {
    const response = await call("/api/mcp", {
      method: "POST",
      headers: {
        ...bearer(MCP),
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "test", version: "0" },
        },
      }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ jsonrpc: "2.0", id: 1, result: { serverInfo: {} } });
  });

  // An open stream would keep the function running until the host's limit, every time an assistant connects.
  it.each(["GET", "DELETE"])(
    "answers %s at once with 405 rather than holding a stream open",
    async (method) => {
      const response = await call("/api/mcp", {
        method,
        headers: { ...bearer(MCP), accept: "text/event-stream" },
      });
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("POST");
      expect(response.headers.get("content-type")).toBeNull();
      expect(await response.text()).toBe("");
    },
  );
});

describe("the MCP server's tools", () => {
  /** One request to the server, as an assistant sends it. */
  const rpc = async (method: string, params: unknown) => {
    const response = await call("/api/mcp", {
      method: "POST",
      headers: {
        ...bearer(MCP),
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    return (await response.json()) as { result: Record<string, unknown> };
  };
  /** A tool's answer, read back from its text, and whether the tool refused. */
  const tool = async (name: string, args: Record<string, unknown> = {}) => {
    const { result } = await rpc("tools/call", { name, arguments: args });
    const text = (result.content as { text: string }[])[0].text;
    const refused = result.isError === true;
    // oxlint-disable-next-line typescript/no-explicit-any -- each test reads the shape it asked for.
    return { refused, text, data: (refused ? null : JSON.parse(text)) as any };
  };
  const day = (ahead: number) => addDays(today(), ahead);

  it("lists every tool, saying which ones change something", async () => {
    const { result } = await rpc("tools/list", {});
    const listed = result.tools as { name: string; annotations: { readOnlyHint?: boolean } }[];
    expect(listed.map((entry) => entry.name).sort()).toEqual(Object.keys(TOOLS).sort());
    for (const entry of listed) {
      expect([entry.name, entry.annotations.readOnlyHint === true]).toEqual([
        entry.name,
        TOOLS[entry.name as keyof typeof TOOLS] === "read",
      ]);
    }
  });

  it("is documented tool by tool, in the README and on the AI page in both languages", () => {
    const readme = readFileSync(path.join(import.meta.dirname, "../../README.md"), "utf8");
    // The table's columns are padded by the formatter: match the cells, not the spaces between them.
    for (const [name, kind] of Object.entries(TOOLS)) {
      const row = new RegExp(`\\| \`${name}\` +\\| ${kind === "read" ? "Reads" : "Changes"} +\\|`);
      expect([name, row.test(readme)]).toEqual([name, true]);
    }
    for (const locale of ["en", "fr"] as const) {
      const documented = MESSAGES[locale].ai.tools.items.map((item) => [item.name, item.kind]);
      expect(documented).toEqual(Object.entries(TOOLS));
    }
  });

  it("reads the properties with their calendars, and the stays with their guests", async () => {
    const places = await tool("list_properties");
    const mine = places.data.find((place: { id: number }) => place.id === propertyId);
    expect(mine.listings).toEqual([expect.objectContaining({ platform: "airbnb", calendarLinked: true })]);

    const stays = await tool("list_reservations", { propertyId });
    expect(stays.data.map((stay: { guestName: string }) => stay.guestName)).toContain(
      "A guest whose name stays private",
    );
    expect(Array.isArray((await tool("list_cancelled_reservations")).data)).toBe(true);
  });

  it("adds a direct stay, changes it and deletes it, and leaves a platform's booking alone", async () => {
    const clash = await tool("add_reservation", { propertyId, checkIn: day(11), checkOut: day(12) });
    expect(clash.refused).toBe(true);
    expect(clash.text).toContain("overlap");

    const added = await tool("add_reservation", {
      propertyId,
      guestName: "Margaret Hamilton",
      checkIn: day(200),
      checkOut: day(203),
      amount: "450",
    });
    expect(added.data).toMatchObject({ status: "added" });
    const id = added.data.id as number;
    const find = async (wanted: number) =>
      (await tool("list_reservations", { from: day(199), to: day(210) })).data.find(
        (stay: { id: number }) => stay.id === wanted,
      );
    expect(await find(id)).toMatchObject({ source: "direct", payout: { amount: 45000, estimated: false } });

    const changed = await tool("update_reservation", {
      id,
      guestName: "M. Hamilton",
      notes: "Brings a dog",
      amount: "500",
    });
    expect(changed.data).toEqual({ id, status: "changed" });
    expect(await find(id)).toMatchObject({ guestName: "M. Hamilton", notes: "Brings a dog" });

    expect((await tool("delete_reservation", { id })).data).toEqual({ id, status: "deleted" });
    expect(await find(id)).toBeUndefined();

    const platforms = (await tool("list_reservations", { propertyId })).data.find(
      (stay: { source: string }) => stay.source === "booking",
    );
    const moved = await tool("update_reservation", {
      id: platforms.id,
      guestName: "",
      notes: "",
      amount: "",
      checkIn: day(40),
    });
    expect(moved.refused).toBe(true);
    const refused = await tool("delete_reservation", { id: platforms.id });
    expect(refused.refused).toBe(true);
    expect(refused.text).toContain("cancel it on the platform");
    expect((await tool("delete_reservation", { id: 999_999 })).refused).toBe(true);
  });

  it("reads the cleanings, adds one by hand and marks it done", async () => {
    await tool("add_cleaning", { propertyId, date: day(3), notes: "Before the first guest" });
    const planned = async () =>
      (await tool("get_cleaning_schedule", { propertyId })).data.cleanings.find(
        (cleaning: { date: string }) => cleaning.date === day(3),
      );
    expect(await planned()).toMatchObject({
      addedByHand: true,
      status: "pending",
      notes: "Before the first guest",
    });
    await tool("set_cleaning_status", { propertyId, date: day(3), status: "done" });
    expect(await planned()).toMatchObject({ status: "done" });
    expect((await tool("set_cleaning_status", { propertyId, date: "soon", status: "done" })).refused).toBe(
      true,
    );
  });

  it("adds a cost, counts it in the revenue per platform, and deletes it", async () => {
    const added = await tool("add_cost", { label: "Internet", amount: "35", frequency: "monthly" });
    const id = added.data.id as number;
    const costs = (await tool("list_costs")).data;
    expect(costs.costs).toContainEqual(expect.objectContaining({ id, label: "Internet", amount: 3500 }));
    expect(Array.isArray(costs.loans)).toBe(true);

    const revenue = (await tool("get_revenue", { months: 1 })).data;
    expect(revenue.months[0].costs).toBeGreaterThanOrEqual(3500);
    expect(Array.isArray(revenue.months[0].byPlatform)).toBe(true);

    expect((await tool("add_cost", { label: "Nothing", amount: "0", frequency: "monthly" })).refused).toBe(
      true,
    );
    expect((await tool("delete_cost", { id })).data).toEqual({ id, status: "deleted" });
    expect((await tool("delete_cost", { id })).refused).toBe(true);
  });

  it("reads reviews, prices, similar rentals, advice and freshness without changing anything", async () => {
    expect(Array.isArray((await tool("list_reviews", { propertyId })).data)).toBe(true);
    const pricing = (await tool("get_pricing", { propertyId, days: 7 })).data;
    expect(pricing.nights).toHaveLength(7);
    expect((await tool("get_pricing", { propertyId: 999_999 })).refused).toBe(true);
    expect((await tool("get_similar_rentals", { propertyId })).data).toHaveProperty("staysCompared");
    expect((await tool("get_advice")).data).toBeNull();
    const sources = (await tool("get_data_freshness")).data;
    expect(sources.some((source: { what: string }) => source.what === "calendar")).toBe(true);
  });

  it("dismisses a suggestion by its key, and brings them back", async () => {
    const before = (await tool("list_suggestions")).data;
    expect((await tool("dismiss_suggestion", { key: "no such key" })).refused).toBe(true);
    const first = before.suggestions[0];
    if (first) {
      await tool("dismiss_suggestion", { key: first.key });
      const after = (await tool("list_suggestions")).data;
      expect(after.dismissed).toBe(before.dismissed + 1);
      expect(after.suggestions.map((item: { key: string }) => item.key)).not.toContain(first.key);
    }
    await tool("restore_suggestions");
    expect((await tool("list_suggestions")).data.dismissed).toBe(0);
  });
});

describe("GET /extension/start", () => {
  const start = (headers: Record<string, string>, query = "") =>
    call(`/extension/start${query}`, { headers, redirect: "manual" });

  it("refuses a link from another site", async () => {
    for (const site of ["cross-site", "same-site", "none"]) {
      const response = await start({ cookie: session, "sec-fetch-site": site });
      expect(response.status).toBe(303);
      expect(response.headers.get("location")).toBe(`${ORIGIN}/settings?tab=data`);
    }
    expect((await start({ cookie: session })).headers.get("location")).toBe(`${ORIGIN}/settings?tab=data`);
  });

  it("sends a click inside Innkeep on with a key that works once", async () => {
    const response = await start({ cookie: session, "sec-fetch-site": "same-origin" }, "?scope=all");
    expect(response.status).toBe(303);
    const target = new URL(response.headers.get("location") ?? "");
    expect(target.origin + target.pathname).toBe(`${ORIGIN}/extension/run`);
    expect(target.searchParams.get("scope")).toBe("all");
    const key = target.searchParams.get("key") ?? "";
    expect(key.length).toBeGreaterThan(10);

    const tour = () => call(`/api/extension/tour?key=${key}`, { headers: bearer(EXTENSION) });
    const first = await tour();
    expect(first.status).toBe(200);
    expect((await first.json()).doneUrl).toBe(`${ORIGIN}/settings?tab=data`);
    expect((await tour()).status).toBe(410);
  });

  it("asks for reservations only unless told otherwise", async () => {
    const response = await start({ cookie: session, "sec-fetch-site": "same-origin" }, "?scope=everything");
    expect(new URL(response.headers.get("location") ?? "").searchParams.get("scope")).toBe("reservations");
  });

  it("makes no key for someone who is not signed in", async () => {
    const keys = async () =>
      (await getDb().select().from(appState)).filter(
        (row) => row.key.startsWith("run:") && row.key !== "run:all",
      ).length;
    const before = await keys();
    const visitor = await start({ "sec-fetch-site": "same-origin" });
    expect(visitor.status).toBe(307);
    expect(visitor.headers.get("location")).toBe(`${ORIGIN}/overview`);

    process.env.PUBLIC_DEMO = "";
    const stranger = await start({ "sec-fetch-site": "same-origin", cookie: "innkeep-session=a-guess" });
    expect(stranger.status).toBe(307);
    expect(stranger.headers.get("location")).toBe(`${ORIGIN}/login`);
    expect(await keys()).toBe(before);
  });
});

describe("one row of the Data page at a time", () => {
  /** Starts the run of one row from a click in Innkeep, and gives the pages the extension is told to read. */
  async function runOf(source: string) {
    const response = await call(`/extension/start?scope=source&source=${encodeURIComponent(source)}`, {
      headers: { cookie: session, "sec-fetch-site": "same-origin" },
      redirect: "manual",
    });
    const target = new URL(response.headers.get("location") ?? "");
    expect(target.pathname).toBe("/extension/run");
    expect(target.searchParams.get("scope")).toBe("source");
    return tourOf(target.searchParams.get("key") ?? "");
  }
  async function tourOf(key: string) {
    const response = await call(`/api/extension/tour?key=${key}`, { headers: bearer(EXTENSION) });
    expect(response.status).toBe(200);
    return (await response.json()) as { steps: { url: string }[]; doneUrl: string };
  }

  it("reads only that row's page when Innkeep knows the listing", async () => {
    const plan = await runOf(`prices:${propertyId}:airbnb`);
    expect(plan.steps.map((step) => step.url)).toEqual(["https://www.airbnb.com/multicalendar/4242"]);
    expect(plan.doneUrl).toBe(`${ORIGIN}/settings?tab=data`);
  });

  it("follows Airbnb's Today page with the page of each stay that has no payout, for an extension that reads it", async () => {
    const db = getDb();
    const [stay] = await db
      .insert(reservations)
      .values({
        propertyId,
        source: "airbnb",
        externalCode: "HMNOPAY123",
        checkIn: addDays(today(), 40),
        checkOut: addDays(today(), 43),
        createdAt: 0,
      })
      .returning({ id: reservations.id });
    onTestFinished(async () => {
      await db.delete(reservations).where(eq(reservations.id, stay.id));
    });
    const seenAs = async (version: string) => {
      const value = JSON.stringify({ version, at: Date.now() });
      await db
        .insert(appState)
        .values({ key: "extension", value })
        .onConflictDoUpdate({ target: appState.key, set: { value } });
    };

    await seenAs("0.19.0");
    expect((await runOf("reservations:airbnb")).steps.map((step) => step.url)).toEqual([
      "https://www.airbnb.com/hosting?tab=upcoming",
    ]);

    await seenAs("0.20.0");
    expect((await runOf("reservations:airbnb")).steps.map((step) => step.url)).toEqual([
      "https://www.airbnb.com/hosting?tab=upcoming",
      "https://www.airbnb.com/hosting/stay/HMNOPAY123",
    ]);
  });

  it("finds a Booking.com listing on the extranet home first, then reads its page", async () => {
    const db = getDb();
    const [booking] = await db
      .insert(listings)
      .values({ propertyId, channel: "booking", icalUrl: "https://ical.booking.com/v1/export?t=x" })
      .returning({ id: listings.id });
    onTestFinished(async () => {
      await db.delete(listings).where(eq(listings.id, booking.id));
    });

    const first = await runOf(`preview:${propertyId}:booking`);
    expect(first.steps.map((step) => step.url)).toEqual(["https://admin.booking.com/"]);
    const next = new URL(first.doneUrl);
    expect(next.pathname).toBe("/extension/run");

    // The extension reads the extranet home it was sent to.
    const named = await post("/api/ingest/identify", {
      source: "booking",
      listings: [{ listingId: "777001", publicUrl: "https://www.booking.com/hotel/fr/the-flat.html" }],
    });
    expect(await named.json()).toEqual({ ok: true, linked: 1 });
    const stored = await db
      .select()
      .from(listings)
      .where(eq(listings.id, booking.id))
      .then((rows) => rows[0]);
    expect(stored).toMatchObject({
      externalId: "777001",
      listingUrl: "https://www.booking.com/hotel/fr/the-flat.html",
    });

    // Ending the first run on the second key starts the pages themselves.
    const second = await tourOf(next.searchParams.get("key") ?? "");
    expect(second.steps.map((step) => step.url)).toEqual(["https://www.booking.com/hotel/fr/the-flat.html"]);
    expect(second.doneUrl).toBe(`${ORIGIN}/settings?tab=data`);
  });

  it("does not look twice when the listing could not be found", async () => {
    const db = getDb();
    const [booking] = await db
      .insert(listings)
      .values({ propertyId, channel: "booking", icalUrl: "https://ical.booking.com/v1/export?t=x" })
      .returning({ id: listings.id });
    onTestFinished(async () => {
      await db.delete(listings).where(eq(listings.id, booking.id));
    });
    const first = await runOf(`prices:${propertyId}:booking`);
    const second = await tourOf(new URL(first.doneUrl).searchParams.get("key") ?? "");
    expect(second.steps.map((step) => step.url)).toEqual([`${ORIGIN}/settings?tab=data`]);
    expect(second.doneUrl).toBe(`${ORIGIN}/settings?tab=data`);
  });

  it("never guesses which listing a page names", async () => {
    const response = await post("/api/ingest/identify", {
      source: "airbnb",
      listings: [{ listingId: "999999" }, { listingId: "888888" }],
    });
    // The only Airbnb listing already has its number: nothing to learn, nothing changed.
    expect(await response.json()).toEqual({ ok: true, linked: 0 });
    const airbnb = await getDb()
      .select()
      .from(listings)
      .where(eq(listings.channel, "airbnb"))
      .then((rows) => rows[0]);
    expect(airbnb.externalId).toBe("4242");
  });

  it("refuses a row it does not know", async () => {
    const response = await call("/extension/start?scope=source&source=everything", {
      headers: { cookie: session, "sec-fetch-site": "same-origin" },
      redirect: "manual",
    });
    expect(new URL(response.headers.get("location") ?? "").searchParams.get("scope")).toBe("reservations");
  });
});

describe("landing-only", () => {
  it("answers every API route as if it did not exist", async () => {
    process.env.LANDING_ONLY = "1";
    const paths = [
      ...GUARDED.map(([method, path]) => [method, path] as const),
      ["GET", "/api/ical/feed-token/all.ics"],
      ["GET", "/api/app/overview"],
      ["GET", "/api/app/session"],
      ["POST", "/api/app/session"],
      ["GET", "/api/anything-else"],
    ] as const;
    for (const [method, path] of paths) {
      const response = await call(path, { method, headers: { ...bearer(EXTENSION), cookie: session } });
      expect([path, response.status]).toEqual([path, 404]);
      expect(await response.text()).toBe("");
    }
  });

  it("sends the refresh button's address to the home page", async () => {
    process.env.LANDING_ONLY = "1";
    const response = await call("/extension/start", {
      headers: { cookie: session, "sec-fetch-site": "same-origin" },
      redirect: "manual",
    });
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/`);
  });
});

describe("a second space", () => {
  it("has machines of its own, which never reach the host's data", async () => {
    process.env.SIGN_UP = "open";
    const other = await signedUp("other@example.com", "Someone else");
    process.env.SIGN_UP = "";
    expect(other.space.store).not.toBe("");
    const asOther = { cookie: other.cookie, "content-type": "application/json" };

    // Their own token, handed to the extension by their own page.
    const page = await (await call("/api/app/extension", { headers: asOther })).json();
    expect(page.token).toMatch(/^x\d+\./);
    expect(page.token).not.toBe(EXTENSION);
    const events = await call("/api/extension/events", { headers: bearer(page.token) });
    expect(events.status).toBe(200);
    // A token altered to name the host's space is refused.
    const forged = page.token.replace(/^x\d+/, "x1");
    expect((await call("/api/extension/events", { headers: bearer(forged) })).status).toBe(401);

    // A property made there has a calendar link that names the space, and is not in the host's list.
    const made = await call("/api/app/properties", {
      method: "POST",
      headers: asOther,
      body: JSON.stringify({ name: "Their cabin" }),
    });
    const { id } = (await made.json()) as { id: number };
    const theirs = await (await call(`/api/app/properties/${id}`, { headers: asOther })).json();
    expect(theirs.property.icalToken).toMatch(new RegExp(`^s${other.space.id}-`));
    const feed = await call(`/api/ical/${theirs.property.icalToken}/all.ics`);
    expect(feed.status).toBe(200);
    expect(await feed.text()).toContain("Their cabin");
    expect((await call(`/api/ical/s${other.space.id}-a-guess/all.ics`)).status).toBe(404);

    const mine = await (await call("/api/app/properties", { headers: { cookie: session } })).json();
    expect(JSON.stringify(mine)).not.toContain("Their cabin");
    const others = await (await call("/api/app/properties", { headers: asOther })).json();
    expect(JSON.stringify(others)).not.toContain("Canal");
    expect((await (await call("/api/app/overview", { headers: asOther })).json()).properties).toBe(1);

    // The scheduler goes through both.
    const cron = await (await call("/api/cron", { headers: bearer(CRON) })).json();
    expect(cron).toMatchObject({ ok: true, spaces: 2 });
  });
});

describe("the app's API, mounted beside the machines", () => {
  it("still shows a visitor the demo and the host their own", async () => {
    const visitor = await (await call("/api/app/overview")).json();
    expect(visitor.properties).toBe(3);
    const host = await (await call("/api/app/overview", { headers: { cookie: session } })).json();
    expect(host.properties).toBe(1);
  });

  it("keeps its own wording for errors", async () => {
    process.env.PUBLIC_DEMO = "";
    const response = await call("/api/app/overview");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Sign in first." });
  });
});
