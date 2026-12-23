import { and, asc, desc, eq, gt, isNotNull, ne, or, sql } from "drizzle-orm";
import {
  getDb,
  listings,
  properties,
  reservationEvents,
  reservations,
  type OtaChannel,
  type Reservation,
} from "@/db";
import { recordReservationEvent } from "@/features/notifications/record";
import {
  cancelledOnPage,
  fitClosedDates,
  keepsOwnDates,
  releaseCancelled,
} from "@/features/reservations/closed";
import { addDays, today } from "@/lib/dates";
import { parseICal, type CalendarEvent } from "@/lib/ical";
import { CHANNELS, sourceLabel } from "./index";
import { DEMO_SCHEME, demoFeed } from "./demo";

export type SyncResult = { ok: true; imported: number; cancelled: number } | { ok: false; error: string };

/** Stays that ended more than this many days ago are not imported. */
const HISTORY_DAYS = 30;

async function loadFeed(url: string): Promise<string> {
  if (url.startsWith(DEMO_SCHEME)) return demoFeed(url);
  if (!/^https?:\/\//i.test(url)) throw new Error("The iCal URL must start with http:// or https://");

  const response = await fetch(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { "User-Agent": "Innkeep calendar sync", Accept: "text/calendar, text/plain, */*" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`The channel answered ${response.status} ${response.statusText}`);
  return response.text();
}

/**
 * A connection that drops once (wifi waking up, a brief outage) is tried
 * again after a moment, so it does not show up as a failed sync. An answer
 * from the channel, even an error, is final.
 */
async function loadFeedPatiently(url: string): Promise<string> {
  try {
    return await loadFeed(url);
  } catch (cause) {
    const network = cause instanceof TypeError || (cause instanceof Error && cause.name === "TimeoutError");
    if (!network) throw cause;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    return loadFeed(url);
  }
}

/**
 * Imports one listing's iCal feed.
 *
 * - Events are matched to reservations by UID, so changed dates update in place.
 * - A Booking.com stay keeps the dates its reservations page gave when the
 *   feed closes more nights around it; those stay closed beside it.
 * - A booking Booking.com's page says is cancelled stays cancelled, even when
 *   its nights are closed again under the same UID: those are a new row.
 * - Upcoming reservations that disappeared from the feed are marked cancelled.
 * - Guest names and notes typed in Innkeep are never overwritten.
 */
export async function syncListing(listingId: number): Promise<SyncResult> {
  const db = getDb();
  const listing = await db
    .select()
    .from(listings)
    .where(eq(listings.id, listingId))
    .then((rows) => rows[0]);
  if (!listing) return { ok: false, error: "Listing not found" };
  if (!listing.icalUrl) return { ok: false, error: "No iCal URL configured" };

  let events: CalendarEvent[];
  try {
    events = parseICal(await loadFeedPatiently(listing.icalUrl));
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : String(cause);
    await db.update(listings).set({ lastSyncError: error }).where(eq(listings.id, listingId));
    return { ok: false, error };
  }

  const adapter = CHANNELS[listing.channel];
  const now = today();
  const cutoff = addDays(now, -HISTORY_DAYS);
  const relevant = events.filter((event) => event.end > cutoff);
  const seen = new Set(relevant.map((event) => event.uid));
  let cancelled = 0;

  await db.transaction(async (tx) => {
    // How each stay stood before this import, to tell the host what changed.
    const stored = await tx
      .select()
      .from(reservations)
      .where(
        and(
          eq(reservations.propertyId, listing.propertyId),
          eq(reservations.source, listing.channel),
          isNotNull(reservations.externalUid),
        ),
      );
    const before = new Map(stored.map((row) => [row.externalUid, row]));

    // Nights closed under the name of a booking that was cancelled are not that guest's any more.
    // Where they never opened in between, there is nothing new to tell.
    const quiet = new Set<string>();
    for (const was of stored) {
      const uid = was.externalUid;
      if (!uid || uid.includes("#") || !cancelledOnPage(was)) continue;
      // One an earlier import brought back is put right even when the feed has renamed its nights since.
      const broughtBack = was.status === "confirmed" && was.checkOut > now;
      if (!seen.has(uid) && !broughtBack) continue;
      if (await neverOpened(tx, was, listing.lastSyncedAt)) quiet.add(uid);
      if (await releaseCancelled(tx, was)) before.delete(uid);
      else quiet.add(uid);
    }

    // Some feeds name the same nights afresh on each export: Booking.com's closed dates, a
    // window that moves on by a day every morning. A new event over the nights of a stay
    // that is no longer in the feed takes that stay's place, so the host is told about a
    // change of dates, not a cancellation and a new booking.
    const vanished = stored.filter(
      (row) =>
        before.has(row.externalUid) &&
        row.status === "confirmed" &&
        row.checkOut > now &&
        !row.externalUid?.includes("#") &&
        !seen.has(row.externalUid ?? ""),
    );
    for (const event of relevant) {
      if (before.has(event.uid)) continue;
      const { kind } = adapter.classifyEvent(event);
      const match = vanished.find(
        (row) =>
          row.checkIn < event.end &&
          event.start < row.checkOut &&
          (listing.channel === "booking" || row.kind === kind),
      );
      if (!match?.externalUid) continue;
      vanished.splice(vanished.indexOf(match), 1);
      await renameStay(tx, listing.propertyId, listing.channel, match.externalUid, event.uid);
      before.delete(match.externalUid);
      before.set(event.uid, { ...match, externalUid: event.uid });
    }

    for (const event of relevant) {
      const { kind, channelInfo } = adapter.classifyEvent(event);
      // A stay whose dates the reservations page gave keeps them inside the nights this event closes.
      const was = before.get(event.uid);
      const closed = { start: event.start, end: event.end };
      const dates =
        was && keepsOwnDates(was, closed)
          ? { checkIn: was.checkIn, checkOut: was.checkOut }
          : { checkIn: event.start, checkOut: event.end };
      const saved = await tx
        .insert(reservations)
        .values({
          propertyId: listing.propertyId,
          source: listing.channel,
          kind,
          externalUid: event.uid,
          checkIn: event.start,
          checkOut: event.end,
          channelInfo,
          createdAt: Date.now(),
        })
        .onConflictDoUpdate({
          target: [reservations.propertyId, reservations.source, reservations.externalUid],
          set: {
            // A stay the extension confirmed as a reservation stays one.
            kind: sql`CASE WHEN ${reservations.externalCode} IS NOT NULL THEN ${reservations.kind} ELSE ${kind} END`,
            ...dates,
            channelInfo,
            status: "confirmed",
          },
        })
        .returning()
        .then((rows) => rows[0]);
      for (const uid of await fitClosedDates(tx, saved, closed)) seen.add(uid);
      if (!quiet.has(event.uid)) {
        await recordReservationEvent(tx, saved, before.get(event.uid) ?? null, saved, now);
      }
    }

    const upcoming = await tx
      .select({ id: reservations.id, uid: reservations.externalUid })
      .from(reservations)
      .where(
        and(
          eq(reservations.propertyId, listing.propertyId),
          eq(reservations.source, listing.channel),
          eq(reservations.status, "confirmed"),
          isNotNull(reservations.externalUid),
          gt(reservations.checkOut, now),
        ),
      );
    for (const row of upcoming) {
      if (seen.has(row.uid!)) continue;
      await tx.update(reservations).set({ status: "cancelled" }).where(eq(reservations.id, row.id));
      const was = before.get(row.uid);
      if (was) await recordReservationEvent(tx, was, was, { ...was, status: "cancelled" }, now);
      cancelled++;
    }

    await tx
      .update(listings)
      .set({ lastSyncedAt: Date.now(), lastSyncError: null })
      .where(eq(listings.id, listingId));
  });

  return { ok: true, imported: relevant.length, cancelled };
}

/**
 * Whether a cancelled booking's nights have been closed since before it was
 * cancelled: the page said so after the last import, which still had them. A
 * stay still confirmed is one an import brought back by mistake; every "new
 * reservation" noted after its first cancellation is taken back, so no summary
 * repeats it. The one from when it was really booked stays.
 */
async function neverOpened(
  tx: Pick<ReturnType<typeof getDb>, "select" | "delete">,
  stay: Reservation,
  lastSyncedAt: number | null,
): Promise<boolean> {
  const of = (kind: "new" | "cancelled") =>
    and(eq(reservationEvents.reservationId, stay.id), eq(reservationEvents.kind, kind));
  if (stay.status === "confirmed") {
    const first = await tx
      .select({ id: reservationEvents.id })
      .from(reservationEvents)
      .where(of("cancelled"))
      .orderBy(asc(reservationEvents.id))
      .limit(1)
      .then((rows) => rows[0]);
    if (first) await tx.delete(reservationEvents).where(and(of("new"), gt(reservationEvents.id, first.id)));
    return true;
  }
  const told = await tx
    .select({ at: reservationEvents.at })
    .from(reservationEvents)
    .where(of("cancelled"))
    .orderBy(desc(reservationEvents.id))
    .limit(1)
    .then((rows) => rows[0]);
  return told != null && told.at > (lastSyncedAt ?? 0);
}

/** Gives a stay, and the closed nights kept beside it ("<uid>#before", "<uid>#after"), the feed's new name. */
async function renameStay(
  tx: Pick<ReturnType<typeof getDb>, "update">,
  propertyId: number,
  source: OtaChannel,
  from: string,
  to: string,
) {
  await tx
    .update(reservations)
    .set({ externalUid: sql`${to} || substr(${reservations.externalUid}, ${from.length + 1})` })
    .where(
      and(
        eq(reservations.propertyId, propertyId),
        eq(reservations.source, source),
        or(eq(reservations.externalUid, from), sql`strpos(${reservations.externalUid}, ${`${from}#`}) = 1`),
      ),
    );
}

export async function syncAll(): Promise<{ synced: number; failed: number }> {
  const rows = await (
    await getDb()
  )
    .select({ id: listings.id })
    .from(listings)
    .where(ne(listings.icalUrl, ""));
  const results = await Promise.all(rows.map((row) => syncListing(row.id)));
  const failed = results.filter((result) => !result.ok).length;
  return { synced: results.length - failed, failed };
}

/**
 * Builds the feed a channel should import: every confirmed stay on the
 * property that did NOT come from that channel. Excluding the channel's own
 * bookings avoids echoing them back as blocks.
 */
export async function exportEvents(
  propertyId: number,
  forChannel: OtaChannel | "all",
): Promise<CalendarEvent[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(reservations)
    .where(
      and(
        eq(reservations.propertyId, propertyId),
        eq(reservations.status, "confirmed"),
        gt(reservations.checkOut, addDays(today(), -1)),
      ),
    );

  return rows
    .filter((row) => forChannel === "all" || row.source !== forChannel)
    .map((row) => ({
      uid: `innkeep-${row.id}@innkeep`,
      start: row.checkIn,
      end: row.checkOut,
      // Guest names stay private: the URL is unguessable but still a bearer link.
      summary: row.kind === "block" ? "Blocked" : `Reserved (${sourceLabel(row.source)})`,
      description: "",
    }));
}

export async function findPropertyByToken(token: string) {
  return await getDb()
    .select()
    .from(properties)
    .where(eq(properties.icalToken, token))
    .then((rows) => rows[0]);
}
