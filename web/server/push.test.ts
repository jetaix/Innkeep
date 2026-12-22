import { beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, properties, pushDevices, reservations, users, withData, withSpace } from "../../src/db";
import { recordReservationEvent } from "../../src/features/notifications/record";
import { sendReservationPushes } from "../../src/features/notifications/push";
import { addDays, today } from "../../src/lib/dates";
import { app } from "./app";
import { signedUp } from "./testing";
import { eq } from "drizzle-orm";

const PHONE = "ExponentPushToken[the-hosts-phone-0001]";
const OTHER = "ExponentPushToken[the-hosts-tablet-002]";

let session = "";
let space = { id: 0, store: "" };
let userId = 0;
const send = (method: string, body: unknown, cookie = session) =>
  app.request("/api/app/push-device", {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
const inSpace = <T>(work: () => Promise<T>) => withData("real", () => withSpace(space, work));
const devices = () => inSpace(() => getDb().select().from(pushDevices));

/** Expo's answer to each message: ok, or the error named for the given phones. */
function expo(gone: string[] = []) {
  const sent: { to: string; title: string; body: string; data: { navigate: string } }[] = [];
  const fetched = vi.fn(async (_url: string, init: RequestInit) => {
    const messages = JSON.parse(String(init.body)) as typeof sent;
    sent.push(...messages);
    return Response.json({
      data: messages.map((m) =>
        gone.includes(m.to)
          ? { status: "error", details: { error: "DeviceNotRegistered" } }
          : { status: "ok" },
      ),
    });
  });
  vi.stubGlobal("fetch", fetched);
  return { sent, fetched };
}

/** A new booking on Airbnb, as a calendar sync records it. */
async function book(guestName: string, status: "confirmed" | "cancelled" = "confirmed") {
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
    const checkIn = addDays(today(), 10);
    const checkOut = addDays(today(), 13);
    const stay = await db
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
    const snapshot = { kind: "reservation" as const, status: "confirmed" as const, checkIn, checkOut };
    await recordReservationEvent(db, stay, null, snapshot, today());
    if (status === "cancelled") {
      await recordReservationEvent(db, stay, snapshot, { ...snapshot, status }, today());
    }
    return stay.id;
  });
}

describe("push notifications to the phone app", () => {
  beforeAll(async () => {
    const host = await signedUp();
    session = host.cookie;
    space = host.space;
    userId = host.user.id;
  });

  it("keeps a phone's Expo token, and refuses anything else", async () => {
    expect((await send("PUT", { token: "not a token" })).status).toBe(400);
    expect((await send("PUT", { token: PHONE, locale: "fr" })).status).toBe(200);
    // Registering again changes the language, not the number of phones.
    expect((await send("PUT", { token: PHONE, locale: "en" })).status).toBe(200);
    expect(await devices()).toMatchObject([{ token: PHONE, locale: "en", userId, sound: "default" }]);
  });

  it("keeps the sound picked in the app, and refuses one the app does not carry", async () => {
    expect((await send("PUT", { token: PHONE, locale: "en", sound: "../../x" })).status).toBe(400);
    expect((await send("PUT", { token: PHONE, locale: "en", sound: "keys" })).status).toBe(200);
    expect(await devices()).toMatchObject([{ token: PHONE, sound: "keys" }]);
  });

  it("refuses a visitor of the demo", async () => {
    process.env.PUBLIC_DEMO = "1";
    try {
      expect((await send("PUT", { token: OTHER }, "")).status).toBe(403);
    } finally {
      delete process.env.PUBLIC_DEMO;
    }
  });

  it("starts from now, then tells each phone about new and cancelled bookings", async () => {
    await book("Before the phone");
    const first = expo();
    expect(await inSpace(sendReservationPushes)).toEqual({ sent: 0 });
    expect(first.fetched).not.toHaveBeenCalled();

    const stayId = await book("Ana");
    await book("Bruno", "cancelled");
    const { sent } = expo();
    expect(await inSpace(sendReservationPushes)).toEqual({ sent: 3 });
    expect(sent.map((m) => [m.to, m.title, m.data.navigate])).toEqual([
      [PHONE, "New reservation on Airbnb", `/stays/${stayId}`],
      [PHONE, "New reservation on Airbnb", expect.stringMatching(/^\/stays\/\d+$/)],
      [PHONE, "Reservation cancelled on Airbnb", expect.stringMatching(/^\/stays\/\d+$/)],
    ]);
    // The Lock Screen shows it to anyone: never the guest's name.
    expect(sent.map((m) => m.body).join()).not.toMatch(/Ana|Bruno/);
    // The sound picked in the app, by its file in the app.
    expect(sent.map((m) => (m as { sound?: string }).sound)).toEqual(["keys.wav", "keys.wav", "keys.wav"]);

    // Each once.
    const again = expo();
    expect(await inSpace(sendReservationPushes)).toEqual({ sent: 0 });
    expect(again.fetched).not.toHaveBeenCalled();
  });

  it("sends again what Expo refused", async () => {
    await book("Chloé");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 503 })),
    );
    await expect(inSpace(sendReservationPushes)).rejects.toThrow(/503/);
    const { sent } = expo();
    await inSpace(sendReservationPushes);
    expect(sent.map((m) => m.title)).toEqual(["New reservation on Airbnb"]);
  });

  it("forgets a phone Expo no longer reaches, and one whose owner is no longer an admin", async () => {
    await send("PUT", { token: OTHER });
    await book("Dan");
    expo([OTHER]);
    await inSpace(sendReservationPushes);
    expect((await devices()).map((d) => d.token)).toEqual([PHONE]);

    await withData("real", () => getDb().update(users).set({ role: "visitor" }).where(eq(users.id, userId)));
    try {
      await book("Eva");
      const { sent } = expo();
      await inSpace(sendReservationPushes);
      expect(sent).toEqual([]);
      expect(await devices()).toEqual([]);
    } finally {
      await withData("real", () => getDb().update(users).set({ role: "admin" }).where(eq(users.id, userId)));
    }
  });

  it("forgets the phone when its owner turns notifications off", async () => {
    await send("PUT", { token: PHONE });
    expect((await send("DELETE", { token: PHONE })).status).toBe(200);
    expect(await devices()).toEqual([]);
  });
});
