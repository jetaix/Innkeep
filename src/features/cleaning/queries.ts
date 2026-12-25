import "server-only";
import { asc } from "drizzle-orm";
import { cleanerAssignments, cleaners, cleanings, getDb, reservations } from "@/db";
import { getProperties } from "@/features/reservations/queries";
import { addDays, today } from "@/lib/dates";
import { buildSchedule, scheduleDays } from "./compute";

/**
 * How far ahead Telegram is told about cleanings. The schedule itself runs to the last
 * booked departure, however far it is, so every upcoming stay has its cleaning.
 */
export const AHEAD_DAYS = 120;
const BEHIND_DAYS = 3;

export async function getCleaning() {
  const db = getDb();
  const now = today();
  const properties = await getProperties();
  const allCleaners = await db.select().from(cleaners).orderBy(asc(cleaners.name));
  const assignments = await db.select().from(cleanerAssignments);
  const stays = await db.select().from(reservations);
  const schedule = buildSchedule({
    from: addDays(now, -BEHIND_DAYS),
    days: scheduleDays(now, stays, AHEAD_DAYS) + BEHIND_DAYS,
    properties,
    stays,
    records: await db.select().from(cleanings),
    cleaners: allCleaners,
    assignments,
  });
  return { today: now, properties, cleaners: allCleaners, assignments, schedule };
}
