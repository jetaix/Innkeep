import type { OtaChannel, Reservation } from "@/db";
import type { ISODate } from "@/lib/dates";
import type { DataSource } from "./sources";

/**
 * What the sync button at the top of the web's pages says: how old the dates
 * are, and which coming stays still have no guest name. Pure, and the same
 * rules as the iPhone app's (`calendarLinks` and `missingNames` in
 * mobile/app.ts): change them together.
 */

/** How long a calendar link, or a platform's reservations page, may go unread before Innkeep says so. */
const LATE_MS = 12 * 60 * 60_000;

/** The calendar links: when the oldest was read, and whether one fails or has gone unread for 12 hours. */
export function calendarDates(sources: DataSource[], now: number) {
  // A listing with no calendar link has nothing to read.
  const links = sources.filter((source) => source.kind === "calendar" && source.action.type !== "blocked");
  const at = links.length ? Math.min(...links.map((source) => source.at ?? 0)) : 0;
  return {
    linked: links.length,
    at: at || null,
    late: links.length > 0 && (now - at >= LATE_MS || links.some((source) => Boolean(source.error))),
  };
}

type Stay = Pick<Reservation, "source" | "guestName" | "checkOut" | "kind" | "createdAt">;

/**
 * Coming stays a calendar link brought in with no guest name, on platforms the
 * extension could read and has not for 12 hours. Booking.com's link calls every
 * booking a closed period: one that appeared since the last read may be a
 * guest's, one already there then is the host's own.
 */
export function namelessStays(sources: DataSource[], stays: Stay[], now: number, today: ISODate) {
  const of = (channel: OtaChannel) => {
    const source = sources.find((row) => row.kind === "reservations" && row.channel === channel);
    const at = source?.at ?? 0;
    if (!source || source.action.type === "blocked" || now - at < LATE_MS) return 0;
    return stays.filter(
      (stay) =>
        stay.source === channel &&
        !stay.guestName &&
        stay.checkOut > today &&
        (stay.kind !== "block" || (channel === "booking" && stay.createdAt > at)),
    ).length;
  };
  return { airbnb: of("airbnb"), booking: of("booking") };
}
