import "server-only";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import {
  appState,
  currentSpace,
  getDb,
  isDemo,
  MAIN_STORE,
  properties,
  pushDevices,
  reservationEvents,
  reservations,
} from "@/db";
import { type DayPlan, dayPlans } from "@/features/reservations/day";
import { getProperties, getStays } from "@/features/reservations/queries";
import { createFormat } from "@/i18n/format";
import { MESSAGES } from "@/i18n/messages";
import { addDays } from "@/lib/dates";
import type { ExpoMessage } from "./compute";
import { type DigestKind, digestDue, digestMessage, digestTimeZone, localClock } from "./digest";
import { forgetFormerAdmins, phonesByLocale, sendAndForgetGone } from "./push";

const DAY_MS = 24 * 60 * 60_000;
/** How far back each summary looks when it has never been sent: a day, or a week. */
const SPAN_MS: Record<DigestKind, number> = { daily: DAY_MS, weekly: 7 * DAY_MS };

/** What was last sent, per summary: the host's date it was sent on, and when, to start the next one from. */
type Sent = { on: string; at: number };
const key = (kind: DigestKind) => `digest-${kind}`;

/** The spaces whose summaries are being sent right now. */
const sending = new Set<string>();

async function lastSent(kind: DigestKind): Promise<Sent | null> {
  const row = await getDb()
    .select()
    .from(appState)
    .where(eq(appState.key, key(kind)))
    .get();
  if (!row) return null;
  try {
    const sent = JSON.parse(row.value) as Partial<Sent>;
    return typeof sent.on === "string" && typeof sent.at === "number" ? { on: sent.on, at: sent.at } : null;
  } catch {
    return null;
  }
}

async function setSent(kind: DigestKind, sent: Sent | null) {
  const db = getDb();
  if (!sent) {
    await db
      .delete(appState)
      .where(eq(appState.key, key(kind)))
      .run();
    return;
  }
  const value = JSON.stringify(sent);
  await db
    .insert(appState)
    .values({ key: key(kind), value })
    .onConflictDoUpdate({ target: appState.key, set: { value } })
    .run();
}

/** The new and cancelled stays recorded after `since`, the oldest first. */
async function eventsSince(since: number) {
  const rows = await getDb()
    .select({
      kind: reservationEvents.kind,
      guestName: reservations.guestName,
      checkIn: reservations.checkIn,
      checkOut: reservations.checkOut,
      property: properties.name,
      propertyId: reservations.propertyId,
      source: reservations.source,
      stayKind: reservations.kind,
    })
    .from(reservationEvents)
    .innerJoin(reservations, eq(reservations.id, reservationEvents.reservationId))
    .innerJoin(properties, eq(properties.id, reservations.propertyId))
    .where(and(gt(reservationEvents.at, since), inArray(reservationEvents.kind, ["new", "cancelled"])))
    .orderBy(asc(reservationEvents.id))
    .all();
  return rows.map(({ stayKind, ...row }) => ({ ...row, unsure: stayKind === "block" }));
}

/**
 * Sends one summary to every phone of this space. Answers how many messages
 * Expo took. It is noted as sent before it goes, so two runs that meet send it
 * once; when Expo refuses it, the note is taken back and the next run tries again.
 */
async function sendDigest(kind: DigestKind, now: number, today: string): Promise<number> {
  const before = await lastSent(kind);
  await setSent(kind, { on: today, at: now });
  try {
    await forgetFormerAdmins();
    const devices = await getDb().select().from(pushDevices).all();
    if (devices.length === 0) return 0;

    // The morning's summary starts where the last one ended; the week's covers the last seven days.
    const since = kind === "daily" && before ? before.at : now - SPAN_MS[kind];
    const events = await eventsSince(since);
    // The morning's also tells today at each place: who leaves, who arrives, who is staying.
    const plans: DayPlan[] =
      kind === "daily"
        ? dayPlans({
            today,
            properties: await getProperties(),
            // A stay that ends today is its departure.
            stays: await getStays(addDays(today, -1)),
            schedule: [],
          })
        : [];
    const messages: ExpoMessage[] = [];
    for (const [locale, tokens] of phonesByLocale(devices)) {
      const t = MESSAGES[locale].notifications;
      const { title, body } = digestMessage(
        kind,
        events,
        { ...t.digest, dates: t.dates },
        createFormat(locale).date,
        plans,
      );
      for (const to of tokens)
        messages.push({ to, title, body, sound: "default", data: { navigate: "/stays" } });
    }
    await sendAndForgetGone(messages);
    return messages.length;
  } catch (cause) {
    await setSent(kind, before);
    throw cause;
  }
}

/**
 * The morning's summary at 9:00 and the Sunday one at 10:00, in the host's
 * time zone (`NOTIFY_TIME_ZONE`, Paris by default), each once. Called on every
 * run of the background work: whichever run comes first in the hour sends it.
 */
export async function sendDigests(
  now = Date.now(),
): Promise<{ daily: number | null; weekly: number | null }> {
  const space = currentSpace()?.store ?? MAIN_STORE;
  const result = { daily: null as number | null, weekly: null as number | null };
  if ((await isDemo()) || sending.has(space)) return result;
  sending.add(space);
  try {
    const clock = localClock(now, digestTimeZone());
    for (const kind of ["daily", "weekly"] as const) {
      if (digestDue(kind, clock, (await lastSent(kind))?.on ?? null)) {
        result[kind] = await sendDigest(kind, now, clock.date);
      }
    }
    return result;
  } finally {
    sending.delete(space);
  }
}
