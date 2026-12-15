import type { Reservation } from "@/db/schema";
import type { ISODate } from "@/lib/dates";

type Stay = Pick<Reservation, "kind" | "source" | "checkIn" | "checkOut">;

/**
 * The stays the dashboard lists as coming, in date order: every guest stay,
 * and Booking.com's closed periods. Booking.com's calendar link says
 * "closed" for a booking and for dates the host closed alike, so until the
 * extension has named the guest, those periods are the bookings a host who
 * only linked that calendar has: without them the dashboard would look
 * empty. Airbnb's closed dates are the host's own, and stay out.
 */
export function comingStays<T extends Stay>(stays: readonly T[], from: ISODate): T[] {
  return stays
    .filter((stay) => stay.checkOut > from)
    .filter((stay) => stay.kind === "reservation" || stay.source === "booking")
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
}
