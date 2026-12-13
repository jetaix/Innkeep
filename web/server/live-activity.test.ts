import { createVerify, generateKeyPairSync } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  cleanerAssignments,
  cleaners,
  cleanings,
  getDb,
  liveActivityDevices,
  properties,
  reservations,
  users,
  withData,
  withSpace,
} from "../../src/db";
import {
  type ApnsAnswer,
  type ApnsMessage,
  apns,
  providerToken,
} from "../../src/features/notifications/apns";
import { instantOf } from "../../src/features/notifications/live";
import { sendTodayActivities } from "../../src/features/notifications/live-activity";
import { addDays } from "../../src/lib/dates";
import { app } from "./app";
import { signedUp } from "./testing";

const START = "5a".repeat(32);
const UPDATE = "7b".repeat(32);
const phone = { startToken: START, generation: "g3n", shape: "sh4pe", layout: 2, locale: "en" };

let session = "";
let space = { id: 0, store: "" };
let userId = 0;
const send = (method: string, body: unknown, cookie = session) =>
  app.request("/api/app/live-activity", {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
const inSpace = <T>(work: () => Promise<T>) => withData("real", () => withSpace(space, work));
const devices = () => inSpace(() => getDb().select().from(liveActivityDevices));
/** The host's day, in Paris, the summaries' time zone. */
const DAY = "2026-12-06";
const at = (time: string, day = DAY) => new Date(instantOf(day, time, "Europe/Paris"));
const MORNING = at("09:00");
/** A run at `when`, which the app's own calls after it also see as the time. */
const run = (when = MORNING) => {
  vi.setSystemTime(when);
  return inSpace(() => sendTodayActivities(when));
};

type Move = { time: string; label: string; note: string; done: boolean; out: boolean };
type Aps = {
  event: string;
  "content-state": { shape: string; state: Record<string, unknown> & { moves?: Move[] } };
  "dismissal-date"?: number;
  alert?: { title: string; body: string };
};
/** Apple's push service: takes everything, or answers as told for a token. */
function apple(answer: (message: ApnsMessage) => ApnsAnswer = () => ({ status: 200, reason: "" })) {
  const sent: { token: string; sandbox: boolean; aps: Aps }[] = [];
  vi.spyOn(apns, "send").mockImplementation(async (messages) => {
    sent.push(
      ...messages.map((m) => ({ token: m.token, sandbox: m.sandbox, aps: (m.body as { aps: Aps }).aps })),
    );
    return messages.map(answer);
  });
  return sent;
}

/** The host's flat. */
const flat = () =>
  inSpace(async () => {
    const db = getDb();
    const [first] = await db.select().from(properties);
    if (first) return first.id;
    const [made] = await db
      .insert(properties)
      .values({ name: "Flat by the port", icalToken: "p", createdAt: 0 })
      .returning();
    return made.id;
  });

/** A guest at the host's flat. */
async function stay(guestName: string, checkIn: string, checkOut: string) {
  const propertyId = await flat();
  return inSpace(async () => {
    const [row] = await getDb()
      .insert(reservations)
      .values({
        propertyId,
        source: "airbnb",
        externalUid: `${guestName}-${Math.random()}`,
        guestName,
        checkIn,
        checkOut,
        createdAt: 0,
      })
      .returning();
    return row.id;
  });
}

/** Back to a phone that has just registered, with nothing booked. */
async function fresh(layout = 2) {
  vi.setSystemTime(MORNING);
  await inSpace(async () => {
    const db = getDb();
    await db.delete(reservations);
    await db.delete(cleanings);
    await db.delete(liveActivityDevices);
  });
  apple();
  expect((await send("PUT", { ...phone, layout })).status).toBe(200);
  vi.restoreAllMocks();
}

describe("the Live Activity on the phone app", () => {
  beforeAll(async () => {
    const host = await signedUp();
    session = host.cookie;
    space = host.space;
    userId = host.user.id;
  });
  // What the app's own calls run at: the morning of the host's day.
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(MORNING);
  });
  afterAll(() => vi.useRealTimers());
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.APNS_KEY;
    delete process.env.APNS_KEY_ID;
    delete process.env.APNS_TEAM_ID;
  });
  const configured = () => {
    process.env.APNS_KEY = "a key";
    process.env.APNS_KEY_ID = "K2YKNX96ZH";
    process.env.APNS_TEAM_ID = "8E752HCMRN";
  };

  it("says so when this Innkeep has no key for Apple's push service", async () => {
    const response = await send("PUT", phone);
    expect(response.status).toBe(501);
    expect(await devices()).toEqual([]);
    expect(await run()).toEqual({ sent: 0 });
  });

  it("keeps a phone's tokens, and refuses anything else", async () => {
    configured();
    apple();
    expect((await send("PUT", { ...phone, startToken: "not a token" })).status).toBe(400);
    expect((await send("PUT", { ...phone, locale: "fr" })).status).toBe(200);
    expect((await send("PUT", phone)).status).toBe(200);
    expect(await devices()).toMatchObject([
      { startToken: START, updateToken: null, locale: "en", userId, sandbox: false, layout: 2 },
    ]);
  });

  it("starts nothing on a day when nobody leaves or arrives", async () => {
    configured();
    const sent = apple();
    expect(await run()).toEqual({ sent: 0 });
    expect(sent).toEqual([]);
  });

  it("starts the day's moves in the morning, once, without the guests' names", async () => {
    configured();
    await fresh();
    await stay("Camille", DAY, addDays(DAY, 3));
    await stay("Inès", addDays(DAY, -2), DAY);
    const sent = apple();
    // Not before 8:00.
    expect(await run(at("07:30"))).toEqual({ sent: 0 });
    expect(await run()).toEqual({ sent: 1 });
    expect(sent[0]).toMatchObject({ token: START, sandbox: false, aps: { event: "start" } });
    expect(sent[0].aps.alert).toEqual({ title: "Today · Sun 6 Dec", body: "1 departure · 1 arrival" });
    const state = sent[0].aps["content-state"].state;
    expect(state).toMatchObject({
      heading: "Today",
      left: "2",
      leftLabel: "2 to go",
      next: "11:00",
      nextOut: true,
    });
    expect(state.moves).toMatchObject([
      { time: "11:00", label: "Check-out · Flat by the port", done: false, out: true },
      { time: "15:00", label: "Check-in · Flat by the port", done: false, out: false },
    ]);
    expect(JSON.stringify(state)).not.toMatch(/Camille|Inès/);
    expect(await run()).toEqual({ sent: 0 });
    expect(await devices()).toMatchObject([{ day: DAY, updateToken: null }]);
  });

  it("ticks each move off as it passes, once the app has handed over the activity's token", async () => {
    configured();
    const sent = apple();
    // Without the token there is no way to reach the activity.
    expect(await run(at("11:15"))).toEqual({ sent: 0 });
    // The app hands it over when opened, and is sent what changed at once.
    expect((await send("PUT", { ...phone, updateToken: UPDATE })).status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent.at(-1)).toMatchObject({ token: UPDATE, aps: { event: "update" } });
    expect(sent.at(-1)?.aps["content-state"].state).toMatchObject({ left: "1", next: "15:00" });
    expect(sent.at(-1)?.aps["content-state"].state.moves?.map((move) => move.done)).toEqual([true, false]);
    expect(await run(at("11:30"))).toEqual({ sent: 0 });
    expect(await run(at("14:45"))).toEqual({ sent: 0 });
  });

  it("ends it, all ticked, after the last move, and leaves it an hour", async () => {
    configured();
    const sent = apple();
    const when = at("15:15");
    expect(await run(when)).toEqual({ sent: 1 });
    expect(sent[0]).toMatchObject({ token: UPDATE, aps: { event: "end" } });
    expect(sent[0].aps["content-state"].state).toMatchObject({ left: "0", leftLabel: "All done", next: "" });
    expect(sent[0].aps["dismissal-date"]).toBe(when.getTime() / 1000 + 3600);
    expect(await devices()).toMatchObject([{ updateToken: null }]);
    expect(await run(at("16:00"))).toEqual({ sent: 0 });
  });

  it("ends it at once when a cancellation empties the day", async () => {
    configured();
    await fresh();
    await stay("Priya", DAY, addDays(DAY, 2));
    apple();
    expect(await run()).toEqual({ sent: 1 });
    expect((await send("PUT", { ...phone, updateToken: UPDATE })).status).toBe(200);
    const sent = apple();
    await inSpace(() => getDb().update(reservations).set({ status: "cancelled" }));
    expect(await run(at("10:00"))).toEqual({ sent: 1 });
    expect(sent[0]).toMatchObject({ token: UPDATE, aps: { event: "end" } });
    expect(sent[0].aps["dismissal-date"]).toBe(at("10:00").getTime() / 1000);
    // And does not start it again the same day.
    await stay("Noor", DAY, addDays(DAY, 2));
    expect(await run(at("10:15"))).toEqual({ sent: 0 });
  });

  it("reminds the evening before a departure whether its cleaning is arranged", async () => {
    configured();
    await fresh();
    const tomorrow = addDays(DAY, 1);
    await stay("Jonas", addDays(DAY, -1), tomorrow);
    const propertyId = await flat();
    const sent = apple();
    // Not in the afternoon.
    expect(await run(at("17:45"))).toEqual({ sent: 0 });
    expect(await run(at("18:00"))).toEqual({ sent: 1 });
    expect(sent[0]).toMatchObject({ token: START, aps: { event: "start" } });
    expect(sent[0].aps.alert).toEqual({
      title: "Tomorrow · Mon 7 Dec",
      body: "1 departure · 1 cleaning to arrange",
    });
    expect(sent[0].aps["content-state"].state.moves).toMatchObject([
      { time: "11:00", label: "Check-out · Flat by the port", note: "No cleaner yet", done: false },
    ]);
    expect(await devices()).toMatchObject([{ day: `eve:${tomorrow}` }]);

    // The cleaner says yes: the row is ticked.
    expect((await send("PUT", { ...phone, updateToken: UPDATE })).status).toBe(200);
    await inSpace(async () => {
      const db = getDb();
      const [cleaner] = await db.insert(cleaners).values({ name: "Marie", createdAt: 0 }).returning();
      await db.insert(cleanerAssignments).values({ propertyId, cleanerId: cleaner.id });
      await db.insert(cleanings).values({ propertyId, date: tomorrow, request: "confirmed" });
    });
    expect(await run(at("19:00"))).toEqual({ sent: 1 });
    expect(sent.at(-1)).toMatchObject({ token: UPDATE, aps: { event: "update" } });
    expect(sent.at(-1)?.aps["content-state"].state).toMatchObject({ leftLabel: "Cleaning all set" });
    expect(sent.at(-1)?.aps["content-state"].state.moves).toMatchObject([
      { note: "Marie confirmed the cleaning", done: true },
    ]);

    // It stays through the night, and makes room for the day's moves in the morning.
    expect(await run(at("06:00", tomorrow))).toEqual({ sent: 0 });
    sent.length = 0;
    expect(await run(at("08:00", tomorrow))).toEqual({ sent: 2 });
    expect(sent.map((m) => [m.token, m.aps.event])).toEqual([
      [UPDATE, "end"],
      [START, "start"],
    ]);
    expect(await devices()).toMatchObject([{ day: tomorrow, updateToken: null }]);
  });

  it("writes three lines for an app from before the list of moves", async () => {
    configured();
    await fresh(1);
    await stay("Camille", DAY, addDays(DAY, 3));
    await stay("Inès", addDays(DAY, -2), DAY);
    const sent = apple();
    expect(await run(at("11:30"))).toEqual({ sent: 1 });
    expect(sent[0].aps["content-state"].state).toEqual({
      heading: "Today",
      date: "Sun 6 Dec",
      outs: "1",
      ins: "1",
      total: "1",
      outsLabel: "1 departure",
      insLabel: "1 arrival",
      first: "✓ 11:00 Check-out · Flat by the port",
      second: "15:00 Check-in · Flat by the port",
      third: "",
    });
  });

  it("forgets a phone Apple no longer knows, and one whose owner is no longer an admin", async () => {
    configured();
    await fresh();
    await stay("Camille", DAY, addDays(DAY, 3));
    apple(() => ({ status: 410, reason: "Unregistered" }));
    expect(await run()).toEqual({ sent: 0 });
    expect(await devices()).toEqual([]);

    apple();
    expect((await send("PUT", phone)).status).toBe(200);
    await withData("real", () => getDb().update(users).set({ role: "visitor" }).where(eq(users.id, userId)));
    try {
      expect(await run()).toEqual({ sent: 0 });
      expect(await devices()).toEqual([]);
    } finally {
      await withData("real", () => getDb().update(users).set({ role: "admin" }).where(eq(users.id, userId)));
    }
  });

  it("takes the activity off and forgets the phone when it is turned off", async () => {
    configured();
    const sent = apple();
    expect((await send("PUT", { ...phone, updateToken: UPDATE })).status).toBe(200);
    await inSpace(() =>
      getDb()
        .update(liveActivityDevices)
        .set({ day: DAY, sent: JSON.stringify({ heading: "Today" }), updateToken: UPDATE }),
    );
    sent.length = 0;
    expect((await send("DELETE", { startToken: START })).status).toBe(200);
    expect(sent.map((m) => [m.token, m.aps.event])).toEqual([[UPDATE, "end"]]);
    expect(await devices()).toEqual([]);
  });
});

describe("the token Apple's push service asks for", () => {
  it("names the key and the team, and is signed with the key as ES256", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const token = providerToken(pem, "K2YKNX96ZH", "8E752HCMRN", Date.UTC(2026, 11, 6, 6));
    const [head, claims, signature] = token.split(".");
    const read = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());
    expect(read(head)).toEqual({ alg: "ES256", kid: "K2YKNX96ZH" });
    expect(read(claims)).toEqual({ iss: "8E752HCMRN", iat: Date.UTC(2026, 11, 6, 6) / 1000 });
    const verified = createVerify("SHA256")
      .update(`${head}.${claims}`)
      .verify({ key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"));
    expect(verified).toBe(true);
  });
});
