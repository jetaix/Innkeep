import type { Reservation, Source } from "@/db/schema";
import { diffDays } from "@/lib/dates";

/**
 * The reservations split by the platform they came from: how many each one
 * brought, as a share of all of them, and how long its guests stay on
 * average. Pure: the page passes the stays it already shows.
 */
type Stay = Pick<Reservation, "source" | "checkIn" | "checkOut" | "kind" | "status">;

export type PlatformRow = {
  source: Source;
  stays: number;
  /** Share of all the reservations, 0 to 1. */
  share: number;
  nights: number;
  /** Nights per reservation. */
  averageNights: number;
};

export type PlatformStats = {
  /** Platforms with at least one reservation, in a fixed order. */
  rows: PlatformRow[];
  total: { stays: number; nights: number; averageNights: number };
};

const ORDER: Source[] = ["airbnb", "booking", "direct"];

export function platformStats(stays: Stay[]): PlatformStats {
  // Closed periods and cancelled stays are no guests: they would skew both figures.
  const guests = stays.filter((stay) => stay.kind === "reservation" && stay.status === "confirmed");
  const nightsOf = (list: Stay[]) =>
    list.reduce((sum, stay) => sum + diffDays(stay.checkIn, stay.checkOut), 0);
  const total = guests.length;
  const rows = ORDER.map((source) => {
    const own = guests.filter((stay) => stay.source === source);
    const nights = nightsOf(own);
    return {
      source,
      stays: own.length,
      share: total === 0 ? 0 : own.length / total,
      nights,
      averageNights: own.length === 0 ? 0 : nights / own.length,
    };
  }).filter((row) => row.stays > 0);
  const nights = nightsOf(guests);
  return { rows, total: { stays: total, nights, averageNights: total === 0 ? 0 : nights / total } };
}
