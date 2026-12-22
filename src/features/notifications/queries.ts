import "server-only";
import { and, asc, desc, eq, gt, inArray } from "drizzle-orm";
import { CHANNELS } from "@/channels";
import { getDb, properties, reservationEvents, reservations } from "@/db";
import { type EventKind, notificationBody } from "./compute";
import type { Locale } from "@/i18n/config";
import { createFormat } from "@/i18n/format";
import { MESSAGES } from "@/i18n/messages";

/** The newest event there is, so a browser that just switched notifications on starts from now. */
export async function latestEventId(): Promise<number> {
  const row = await getDb()
    .select({ id: reservationEvents.id })
    .from(reservationEvents)
    .orderBy(desc(reservationEvents.id))
    .limit(1)
    .then((rows) => rows[0]);
  return row?.id ?? 0;
}

/** A few at a time: a first calendar import can bring a season of stays. */
const MAX_SHOWN = 3;

/** `stayId` is the stay it is about; 0 for the line that stands in for many. */
export type BrowserNotification = { id: number; title: string; body: string; stayId: number };

const EVERY_KIND: EventKind[] = ["new", "cancelled", "changed"];

/**
 * The notifications to show for what happened after event `after`, worded in
 * `locale`; only events of `kinds`, when given. `named` puts the guest's name
 * in the line: not for a phone, whose Lock Screen anyone can read.
 */
export async function notificationsAfter(
  after: number,
  locale: Locale,
  { kinds = EVERY_KIND, named = true }: { kinds?: EventKind[]; named?: boolean } = {},
) {
  const rows = await getDb()
    .select({
      id: reservationEvents.id,
      stayId: reservationEvents.reservationId,
      kind: reservationEvents.kind,
      detail: reservationEvents.detail,
      source: reservations.source,
      stayKind: reservations.kind,
      guestName: reservations.guestName,
      checkIn: reservations.checkIn,
      checkOut: reservations.checkOut,
      property: properties.name,
    })
    .from(reservationEvents)
    .innerJoin(reservations, eq(reservations.id, reservationEvents.reservationId))
    .innerJoin(properties, eq(properties.id, reservations.propertyId))
    .where(and(gt(reservationEvents.id, after), inArray(reservationEvents.kind, kinds)))
    .orderBy(asc(reservationEvents.id))
    .limit(200);

  const t = MESSAGES[locale].notifications;
  const words = { dates: t.dates, was: t.was, nights: MESSAGES[locale].common.count.nights };
  const fmt = createFormat(locale);

  const shown: BrowserNotification[] = rows.slice(0, MAX_SHOWN).map((row) => {
    const channel = row.source === "direct" ? "" : CHANNELS[row.source].label;
    const unsure = row.stayKind === "block";
    return {
      id: row.id,
      stayId: row.stayId,
      title: (unsure ? t.unsure : t.title)[row.kind](channel),
      body: notificationBody(
        named ? row : { ...row, guestName: null },
        words,
        fmt.date,
        unsure ? t.unsure.hint[row.kind] : "",
      ),
    };
  });
  const more = rows.length - shown.length;
  if (more > 0) {
    shown.push({ id: rows[rows.length - 1].id, title: t.many.title(more), body: t.many.body, stayId: 0 });
  }
  return { last: rows.at(-1)?.id ?? after, notifications: shown };
}
