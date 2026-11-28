import "server-only";
import { and, asc, desc, eq, gt, lt } from "drizzle-orm";
import { getDb, properties, reservations, type Reservation } from "@/db";
import { rangesOverlap, type ISODate } from "@/lib/dates";

export async function getProperties() {
  return await getDb().select().from(properties).orderBy(asc(properties.createdAt)).all();
}

/** Confirmed stays and blocks that overlap [from, to). Omit `to` for everything still ahead. */
export async function getStays(from: ISODate, to?: ISODate): Promise<Reservation[]> {
  return await (await getDb())
    .select()
    .from(reservations)
    .where(
      and(
        eq(reservations.status, "confirmed"),
        gt(reservations.checkOut, from),
        to ? lt(reservations.checkIn, to) : undefined,
      ),
    )
    .orderBy(asc(reservations.checkIn))
    .all();
}

/**
 * Guest stays that were cancelled and would have ended after `from`, the latest arrival first.
 * Kept for the record: they block nothing and earn nothing.
 */
export async function getCancelledStays(from: ISODate): Promise<Reservation[]> {
  return await (await getDb())
    .select()
    .from(reservations)
    .where(
      and(
        eq(reservations.status, "cancelled"),
        eq(reservations.kind, "reservation"),
        gt(reservations.checkOut, from),
      ),
    )
    .orderBy(desc(reservations.checkIn))
    .all();
}

/** Ids of stays that share a night with another stay on the same property. */
export function findConflicts(stays: Reservation[]): Set<number> {
  const conflicts = new Set<number>();
  for (const [index, a] of stays.entries()) {
    for (const b of stays.slice(index + 1)) {
      if (a.propertyId === b.propertyId && rangesOverlap(a, b)) conflicts.add(a.id).add(b.id);
    }
  }
  return conflicts;
}
