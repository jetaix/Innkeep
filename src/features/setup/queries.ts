import "server-only";
import { and, desc, eq, gt, ne } from "drizzle-orm";
import { getDb, listings, OTA_CHANNELS, type OtaChannel, properties, reservations } from "@/db";
import { getExtensionStatus, getLastUpdate } from "@/features/extension/status";
import { HORIZON_DAYS } from "@/features/notifications/compute";
import { addDays, today } from "@/lib/dates";

/** How many days the calendar beside the calendar step shows. */
export const PREVIEW_DAYS = 28;

/** The property being set up, with the calendar links saved so far. */
export async function getSetupProperty(id: number) {
  const db = getDb();
  const property = await db
    .select()
    .from(properties)
    .where(eq(properties.id, id))
    .then((rows) => rows[0]);
  if (!property) return null;
  return { property, listings: await db.select().from(listings).where(eq(listings.propertyId, id)) };
}

/** What Innkeep knows about the property at the end of the guide: its coming stays, and how many have a name. */
export async function getSetupSummary(id: number) {
  const rows = await getDb()
    .select({
      kind: reservations.kind,
      guestName: reservations.guestName,
      source: reservations.source,
      checkIn: reservations.checkIn,
      checkOut: reservations.checkOut,
    })
    .from(reservations)
    .where(
      and(
        eq(reservations.propertyId, id),
        eq(reservations.status, "confirmed"),
        gt(reservations.checkOut, today()),
      ),
    );
  const stays = rows.filter((row) => row.kind === "reservation");
  /*
   * What each calendar link brought in, said under its field once it reads:
   * the bookings, and apart from them the nights Booking.com shows closed
   * without saying why. Its link says "closed" for a booking and for dates the
   * host closed alike, until the extension names the booking. Closed nights
   * out at the edge of the booking window are the platform's, not the host's,
   * so they are left out.
   */
  const horizon = addDays(today(), HORIZON_DAYS);
  const taken = (channel: OtaChannel) =>
    rows.filter(
      (row) =>
        row.source === channel &&
        (row.kind === "reservation" || (channel === "booking" && row.checkIn <= horizon)),
    );
  const count = (channel: OtaChannel, kind: "reservation" | "block") =>
    taken(channel).filter((row) => row.kind === kind).length;
  const found = Object.fromEntries(
    OTA_CHANNELS.map((channel) => [channel, count(channel, "reservation")]),
  ) as Record<OtaChannel, number>;
  const closed = Object.fromEntries(
    OTA_CHANNELS.map((channel) => [channel, count(channel, "block")]),
  ) as Record<OtaChannel, number>;
  // The next four weeks, for the calendar drawn beside the step: dates and platform only, never a name.
  const end = addDays(today(), PREVIEW_DAYS);
  const upcoming = OTA_CHANNELS.flatMap(taken)
    .filter((row) => row.checkIn < end)
    .map(({ source, checkIn, checkOut }) => ({ source, checkIn, checkOut }));
  // Every coming period the links brought in, for the months drawn on the step after: dates,
  // platform and whether it is a booking, never a name.
  const ahead = OTA_CHANNELS.flatMap(taken)
    .map(({ source, kind, checkIn, checkOut }) => ({ source, kind, checkIn, checkOut }))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  return {
    stays: stays.length,
    named: stays.filter((stay) => stay.guestName).length,
    found,
    closed,
    upcoming,
    ahead,
  };
}

/**
 * Asked every few seconds by a waiting step: has the extension connected, and
 * when did it last read each platform's reservations? A platform whose pages
 * are not read while the extension runs is one the host is not signed in to.
 */
export async function getSetupProgress() {
  const [{ state }, ...last] = await Promise.all([
    getExtensionStatus(),
    ...OTA_CHANNELS.map((channel) => getLastUpdate(channel)),
  ]);
  const read = Object.fromEntries(
    OTA_CHANNELS.map((channel, index) => [channel, last[index]?.at ?? 0]),
  ) as Record<OtaChannel, number>;
  return { extension: state === "ready", readAt: Math.max(0, ...Object.values(read)), read };
}

/**
 * Whether this space still has to connect its first calendar. A new host
 * is held in the guide until one Airbnb or Booking.com calendar link is
 * saved: without one, nothing comes in. A space that already has stays
 * (read by the extension, or the sample data) is never held back.
 * `property` is the place the guide was left on, to start again at its
 * calendars rather than at a second name.
 */
export async function getOnboarding(): Promise<{ property: number | null } | null> {
  const db = getDb();
  const [linked, stay] = await Promise.all([
    db.select({ id: listings.id }).from(listings).where(ne(listings.icalUrl, "")).limit(1),
    db.select({ id: reservations.id }).from(reservations).limit(1),
  ]);
  if (linked.length || stay.length) return null;
  const [last] = await db
    .select({ id: properties.id })
    .from(properties)
    .orderBy(desc(properties.id))
    .limit(1);
  return { property: last?.id ?? null };
}
