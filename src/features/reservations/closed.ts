import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { type getDb, reservations, type Reservation } from "@/db";
import type { ISODate } from "@/lib/dates";

/**
 * Booking.com's calendar feed gives one event for every run of closed nights,
 * so a booking and the nights the host closed right after it (or a second
 * booking) arrive as a single range. Once the reservations page has told us
 * which of those nights the guest booked, the stay keeps those dates and the
 * nights around it stay closed in rows of their own, named after the feed
 * event: "<uid>#before" and "<uid>#after".
 */

type Db = ReturnType<typeof getDb>;
/** The database, or a transaction on it. */
type Writer = Pick<Db, "select" | "insert" | "update" | "delete">;
type Range = { start: ISODate; end: ISODate };

/** Whether the reservations page gave this stay dates inside the nights the feed closes. */
export function keepsOwnDates(stay: Reservation, closed: Range): boolean {
  return (
    stay.source === "booking" &&
    stay.kind === "reservation" &&
    stay.externalCode != null &&
    stay.checkIn < stay.checkOut &&
    stay.checkIn >= closed.start &&
    stay.checkOut <= closed.end
  );
}

/** The words the reservations page puts on a booking that is off, in the languages the extension reads (extension/parse.js). */
const CANCELLED = /annul|cancel|storn|geannul|declin|refus|rifiut|abgelehnt|no[- ]?show/i;

/** Whether a status, as the page words it, says the booking is off. */
export const saysCancelled = (status: string | null | undefined) => CANCELLED.test(status ?? "");

/** Whether the reservations page itself said this booking is cancelled, not only the feed by dropping it. */
export function cancelledOnPage(stay: Reservation): boolean {
  return stay.source === "booking" && stay.externalCode != null && saysCancelled(stay.channelStatus);
}

/**
 * Booking.com names closed nights after their dates, so the same nights closed
 * again come back under the name a cancelled booking had. They are someone
 * else's, or the host's: the cancelled guest gives the name up and stays
 * cancelled. Not when another guest's stay is kept beside it under that name.
 */
export async function releaseCancelled(db: Writer, stay: Reservation): Promise<boolean> {
  if (!stay.externalUid || !cancelledOnPage(stay)) return false;
  const guests = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(
      and(
        eq(reservations.propertyId, stay.propertyId),
        eq(reservations.source, stay.source),
        eq(reservations.status, "confirmed"),
        isNotNull(reservations.externalCode),
        startsWith(`${stay.externalUid}#`),
      ),
    );
  if (guests.length > 0) return false;
  await db
    .update(reservations)
    .set({ externalUid: null, status: "cancelled" })
    .where(eq(reservations.id, stay.id));
  return true;
}

const startsWith = (prefix: string) => sql`strpos(${reservations.externalUid}, ${prefix}) = 1`;

/** The nights the feed closes around a stay: its own and those kept beside it. */
export async function closedAround(db: Writer, stay: Reservation): Promise<Range> {
  const range = { start: stay.checkIn, end: stay.checkOut };
  if (!stay.externalUid) return range;
  const beside = await db
    .select({ checkIn: reservations.checkIn, checkOut: reservations.checkOut })
    .from(reservations)
    .where(
      and(
        eq(reservations.propertyId, stay.propertyId),
        eq(reservations.source, stay.source),
        eq(reservations.status, "confirmed"),
        startsWith(`${stay.externalUid}#`),
      ),
    );
  for (const row of beside) {
    if (row.checkIn < range.start) range.start = row.checkIn;
    if (row.checkOut > range.end) range.end = row.checkOut;
  }
  return range;
}

/**
 * Makes a stay and the rows beside it cover exactly the nights the feed
 * closes. A stay with dates of its own inside them keeps those; any other
 * takes them all. Returns the feed names of every row still in use.
 */
export async function fitClosedDates(db: Writer, stay: Reservation, closed: Range): Promise<string[]> {
  const uid = stay.externalUid;
  if (!uid) return [];
  const own = keepsOwnDates(stay, closed);
  const checkIn = own ? stay.checkIn : closed.start;
  const checkOut = own ? stay.checkOut : closed.end;
  if (checkIn !== stay.checkIn || checkOut !== stay.checkOut) {
    await db.update(reservations).set({ checkIn, checkOut }).where(eq(reservations.id, stay.id));
  }

  const used = [uid];
  const sides = [
    { name: `${uid}#before`, start: closed.start, end: checkIn },
    { name: `${uid}#after`, start: checkOut, end: closed.end },
  ];
  for (const side of sides) {
    const here = and(eq(reservations.propertyId, stay.propertyId), eq(reservations.source, stay.source));
    if (side.start >= side.end) {
      // Nothing closed on this side any more. A booking found there is kept: the feed import cancels it.
      await db
        .delete(reservations)
        .where(and(here, startsWith(side.name), isNull(reservations.externalCode)));
      continue;
    }
    const stored = await db
      .select()
      .from(reservations)
      .where(and(here, eq(reservations.externalUid, side.name)))
      .then((rows) => rows[0]);
    const known = stored && (await releaseCancelled(db, stored)) ? undefined : stored;
    const beside = known
      ? known.status === "confirmed"
        ? known
        : await db
            .update(reservations)
            .set({ status: "confirmed" })
            .where(eq(reservations.id, known.id))
            .returning()
            .then((rows) => rows[0])
      : await db
          .insert(reservations)
          .values({
            propertyId: stay.propertyId,
            source: stay.source,
            kind: "block",
            externalUid: side.name,
            checkIn: side.start,
            checkOut: side.end,
            channelInfo: stay.channelInfo,
            createdAt: Date.now(),
          })
          .returning()
          .then((rows) => rows[0]);
    used.push(...(await fitClosedDates(db, beside, side)));
  }
  return used;
}
