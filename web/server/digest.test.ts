import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, properties, pushDevices, reservations, withData, withSpace } from "../../src/db";
import { recordReservationEvent } from "../../src/features/notifications/record";
import { sendDigests } from "../../src/features/notifications/send-digest";
import { addDays, today } from "../../src/lib/dates";
import { signedUp } from "./testing";

const PHONE = "ExponentPushToken[the-hosts-phone-digest]";

let space = { id: 0, store: "" };
let userId = 0;
const inSpace = <T>(work: () => Promise<T>) => withData("real", () => withSpace(space, work));

/** Expo's answer: every message taken, or a refusal. */
function expo(status = 200) {
  const sent: { to: string; title: string; body: string; data: { navigate: string } }[] = [];
  const fetched = vi.fn(async (_url: string, init: RequestInit) => {
    if (status !== 200) return new Response("down", { status });
    const messages = JSON.parse(String(init.body)) as typeof sent;
    sent.push(...messages);
    return Response.json({ data: messages.map(() => ({ status: "ok" })) });
  });
  vi.stubGlobal("fetch", fetched);
  return { sent, fetched };
}

/** A booking on Airbnb as a calendar sync records it, cancelled afterwards when asked. */
async function book(guestName: string, cancelled = false) {
  await inSpace(async () => {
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
          .values({ name: "Flat by the port", icalToken: "digest", createdAt: 0 })
          .returning()
          .then((rows) => rows[0])
      ).id;
    const checkIn = addDays(today(), 10);
    const checkOut = addDays(today(), 12);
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
    if (cancelled)
      await recordReservationEvent(db, stay, snapshot, { ...snapshot, status: "cancelled" }, today());
  });
}

// A Tuesday and a Sunday in winter, at 9:00 and 10:00 in Paris.
const TUESDAY_9 = Date.parse("2030-12-10T08:00:00Z");
const SUNDAY_10 = Date.parse("2030-12-15T09:00:00Z");
const HOUR = 60 * 60_000;

describe("the phone's morning and Sunday summaries", () => {
  beforeAll(async () => {
    const host = await signedUp();
    space = host.space;
    userId = host.user.id;
    delete process.env.NOTIFY_TIME_ZONE;
  });
  afterEach(() => vi.unstubAllGlobals());
  // The events are stamped with the clock: it is set to the days the test walks through.
  beforeAll(() => vi.useFakeTimers({ toFake: ["Date"] }));
  afterAll(() => vi.useRealTimers());
  const at = (time: number) => {
    vi.setSystemTime(time);
    return time;
  };

  it("sends nothing before 9:00 in Paris, nor to a space without phones", async () => {
    const { fetched } = expo();
    expect(await inSpace(() => sendDigests(at(TUESDAY_9 - HOUR)))).toEqual({ daily: null, weekly: null });
    // No phone yet: the morning counts as done, nobody is told.
    expect(await inSpace(() => sendDigests(at(TUESDAY_9 - 2 * 24 * HOUR)))).toEqual({
      daily: 0,
      weekly: null,
    });
    expect(fetched).not.toHaveBeenCalled();
  });

  it("sends the morning's counts once, at 9:00 Paris time", async () => {
    await inSpace(() =>
      getDb().insert(pushDevices).values({ token: PHONE, userId, locale: "en", createdAt: 0 }),
    );
    at(TUESDAY_9 - HOUR);
    await book("Ana");
    await book("Bruno", true);
    const { sent } = expo();
    expect(await inSpace(() => sendDigests(at(TUESDAY_9)))).toEqual({ daily: 1, weekly: null });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: PHONE, title: "Since yesterday", data: { navigate: "/stays" } });
    expect(sent[0].body.split("\n")[0]).toBe("2 new reservations (4 nights), 1 cancellation.");
    expect(sent[0].body).toContain("Ana");

    // Once a day: a run later in the hour sends nothing more.
    const again = expo();
    expect(await inSpace(() => sendDigests(at(TUESDAY_9 + 20 * 60_000)))).toEqual({
      daily: null,
      weekly: null,
    });
    expect(again.fetched).not.toHaveBeenCalled();
  });

  it("tries again on the next run when Expo refuses", async () => {
    expo(503);
    const wednesday = TUESDAY_9 + 24 * HOUR;
    await expect(inSpace(() => sendDigests(at(wednesday)))).rejects.toThrow(/503/);
    const { sent } = expo();
    expect(await inSpace(() => sendDigests(at(wednesday + 15 * 60_000)))).toEqual({ daily: 1, weekly: null });
    // Nothing happened since Tuesday's summary.
    expect(sent[0].body).toBe("No new reservation or cancellation.");
  });

  it("sends the week's summary on Sunday at 10:00 Paris time", async () => {
    const { sent } = expo();
    // 9:00 on Sunday: the morning's, not yet the week's.
    expect(await inSpace(() => sendDigests(at(SUNDAY_10 - HOUR)))).toEqual({ daily: 1, weekly: null });
    expect(await inSpace(() => sendDigests(at(SUNDAY_10)))).toEqual({ daily: null, weekly: 1 });
    expect(sent.at(-1)).toMatchObject({ title: "Your week" });
    expect(sent.at(-1)?.body).toBe("This week: 2 new reservations (4 nights), 1 cancellation.");
  });

  it("tells the morning who arrives, who is staying and who leaves", async () => {
    const { sent } = expo();
    // Ana's stay, booked on Tuesday, runs from the 20th to the 22nd; Bruno's was cancelled.
    const day = (date: number) => TUESDAY_9 + (date - 10) * 24 * HOUR;
    await inSpace(() => sendDigests(at(day(20))));
    expect(sent.at(-1)?.body.split("\n")).toEqual([
      "Check-in today 15:00 · Ana · Flat by the port",
      "No new reservation or cancellation.",
    ]);
    await inSpace(() => sendDigests(at(day(21))));
    expect(sent.at(-1)?.body.split("\n")[0]).toBe("Staying · Ana · until 22 Dec · Flat by the port");
    await inSpace(() => sendDigests(at(day(22))));
    expect(sent.at(-1)?.body.split("\n")[0]).toMatch(/^Check-out today \d\d:\d\d · Ana · Flat by the port$/);
  });
});
