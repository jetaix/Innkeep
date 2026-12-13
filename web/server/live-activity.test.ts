import { createVerify, generateKeyPairSync } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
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
import { sendTodayActivities } from "../../src/features/notifications/live-activity";
import { addDays, today } from "../../src/lib/dates";
import { app } from "./app";
import { signedUp } from "./testing";

const START = "5a".repeat(32);
const UPDATE = "7b".repeat(32);
const phone = { startToken: START, generation: "g3n", shape: "sh4pe", layout: 1, locale: "en" };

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
const MORNING = new Date(2026, 11, 6, 7);
const NIGHT = new Date(2026, 11, 6, 1);
const run = (at = MORNING) => inSpace(() => sendTodayActivities(at));

type Aps = { event: string; "content-state": { shape: string; state: Record<string, string> } };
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

/** A guest at the host's flat, arriving or leaving today. */
async function stay(guestName: string, checkIn: string, checkOut: string) {
  return inSpace(async () => {
    const db = getDb();
    const propertyId =
      (
        await db
          .select()
          .from(properties)
          .then((rows) => rows[0])
      )?.id ??
      (
        await db
          .insert(properties)
          .values({ name: "Flat by the port", icalToken: "p", createdAt: 0 })
          .returning()
          .then((rows) => rows[0])
      ).id;
    const row = await db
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
      .returning()
      .then((rows) => rows[0]);
    return row.id;
  });
}

describe("the day's Live Activity on the phone app", () => {
  beforeAll(async () => {
    const host = await signedUp();
    session = host.cookie;
    space = host.space;
    userId = host.user.id;
  });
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
      { startToken: START, updateToken: null, locale: "en", userId, sandbox: false, layout: 1 },
    ]);
  });

  it("starts nothing on a day when nobody leaves or arrives", async () => {
    configured();
    const sent = apple();
    expect(await run()).toEqual({ sent: 0 });
    expect(sent).toEqual([]);
  });

  it("starts the activity in the morning, once, on a day when a guest arrives", async () => {
    configured();
    await stay("Camille", today(), addDays(today(), 3));
    const sent = apple();
    // Not in the middle of the night.
    expect(await run(NIGHT)).toEqual({ sent: 0 });
    expect(await run()).toEqual({ sent: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ token: START, sandbox: false, aps: { event: "start" } });
    expect(sent[0].aps["content-state"]).toMatchObject({
      shape: "sh4pe",
      state: {
        heading: "Today",
        insLabel: "1 arrival",
        first: "15:00 Check-in · Camille · Flat by the port",
      },
    });
    expect(await run()).toEqual({ sent: 0 });
    expect(await devices()).toMatchObject([{ day: today(), updateToken: null }]);
  });

  it("updates it once the app has handed over the activity's token, when the day changes", async () => {
    configured();
    const sent = apple();
    await stay("Inès", addDays(today(), -2), today());
    // Without the token there is no way to reach the activity.
    expect(await run()).toEqual({ sent: 0 });
    expect((await send("PUT", { ...phone, updateToken: UPDATE })).status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ token: UPDATE, aps: { event: "update" } });
    expect(sent[0].aps["content-state"].state).toMatchObject({
      outsLabel: "1 departure",
      first: "11:00 Check-out · Inès · Flat by the port",
    });
    expect(await run()).toEqual({ sent: 0 });
  });

  it("ends it when a cancellation empties the day", async () => {
    configured();
    const sent = apple();
    await inSpace(() => getDb().update(reservations).set({ status: "cancelled" }));
    expect(await run()).toEqual({ sent: 1 });
    expect(sent[0]).toMatchObject({ token: UPDATE, aps: { event: "end" } });
    expect(await devices()).toMatchObject([{ updateToken: null }]);
    // And does not start it again the same day.
    await stay("Priya", today(), addDays(today(), 2));
    expect(await run()).toEqual({ sent: 0 });
  });

  it("forgets a phone Apple no longer knows, and one whose owner is no longer an admin", async () => {
    configured();
    await inSpace(() => getDb().update(liveActivityDevices).set({ day: "" }));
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
    // Whatever the hour this runs at: an activity is on screen, started this morning.
    await inSpace(() =>
      getDb()
        .update(liveActivityDevices)
        .set({ day: today(), sent: JSON.stringify({ heading: "Today" }), updateToken: UPDATE }),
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
