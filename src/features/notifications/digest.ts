import { diffDays } from "@/lib/dates";
import type { EventKind } from "./compute";

/**
 * The phone's two summaries of the bookings: every morning, what arrived and
 * what was cancelled since the morning before; every Sunday, the same for the
 * week. Both are sent at the host's own hour, so the clock they read is the
 * host's time zone, not the server's (UTC on Vercel), and summer time moves
 * nothing for the host.
 */

/** The host's time zone, unless `NOTIFY_TIME_ZONE` names another one. */
export const DEFAULT_TIME_ZONE = "Europe/Paris";

export type DigestKind = "daily" | "weekly";

/** When each summary is due, in the host's time zone. `weekday` counts from Sunday, 0. */
export const DIGEST_AT = {
  daily: { hour: 9 },
  weekly: { weekday: 0, hour: 10 },
} as const;

/**
 * Hours after the due hour in which a summary is still sent. A scheduler that
 * runs late, or a server that restarts at 9:20, still sends it; one that
 * wakes up in the evening does not send the morning's.
 */
const LATE_HOURS = 3;

/** What the host's wall clock shows at `now`. */
export type LocalClock = { date: string; hour: number; weekday: number };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The time zone the summaries follow: `NOTIFY_TIME_ZONE`, when it names one the runtime knows. */
export function digestTimeZone(asked = process.env.NOTIFY_TIME_ZONE): string {
  const zone = asked?.trim();
  if (!zone) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

export function localClock(now: number, timeZone: string): LocalClock {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    })
      .formatToParts(new Date(now))
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    weekday: WEEKDAYS.indexOf(parts.weekday),
  };
}

/**
 * Whether the summary is due at `clock`: its hour has come, not long ago, and
 * it was not already sent on this date (`sentOn`).
 */
export function digestDue(kind: DigestKind, clock: LocalClock, sentOn: string | null): boolean {
  if (sentOn === clock.date) return false;
  const at = DIGEST_AT[kind];
  if ("weekday" in at && clock.weekday !== at.weekday) return false;
  return clock.hour >= at.hour && clock.hour < at.hour + LATE_HOURS;
}

/**
 * Whether a scheduler's call meant for `kind`'s hour came at that hour. A
 * scheduler that only knows UTC (Vercel's) is asked at both hours that can be
 * the host's, winter and summer, and the call that is not is let go.
 */
export function atDigestHour(kind: DigestKind, clock: LocalClock): boolean {
  const at = DIGEST_AT[kind];
  if ("weekday" in at && clock.weekday !== at.weekday) return false;
  return clock.hour === at.hour;
}

/** One booking event the summary counts. */
export type DigestEvent = {
  kind: EventKind;
  guestName: string | null;
  checkIn: string;
  checkOut: string;
  property: string;
};

export type DigestCounts = { booked: number; nights: number; cancelled: number };

export function digestCounts(events: DigestEvent[]): DigestCounts {
  let booked = 0;
  let nights = 0;
  let cancelled = 0;
  for (const event of events) {
    if (event.kind === "new") {
      booked++;
      nights += Math.max(0, diffDays(event.checkIn, event.checkOut));
    } else if (event.kind === "cancelled") cancelled++;
  }
  return { booked, nights, cancelled };
}

/** The words a summary is made of, already in the host's language. */
export type DigestWords = {
  title: Record<DigestKind, string>;
  /** "2 new reservations (9 nights), 1 cancellation" for the counts, or the line for a quiet period. */
  counts: (counts: DigestCounts, kind: DigestKind) => string;
  booked: string;
  cancelled: string;
  dates: (from: string, to: string) => string;
};

/** The stays a summary names, under its counts; the rest are in the app. */
const NAMED = 3;

/**
 * The summary's title and text: the counts, then the first few stays by name
 * ("New · Inès · 12 Mar to 15 Mar · Flat by the port"). `date` words one ISO date.
 */
export function digestMessage(
  kind: DigestKind,
  events: DigestEvent[],
  words: DigestWords,
  date: (iso: string) => string,
): { title: string; body: string } {
  const counted = events.filter((event) => event.kind === "new" || event.kind === "cancelled");
  const lines = [words.counts(digestCounts(counted), kind)];
  if (kind === "daily") {
    for (const event of counted.slice(0, NAMED)) {
      lines.push(
        [
          event.kind === "new" ? words.booked : words.cancelled,
          event.guestName?.trim(),
          words.dates(date(event.checkIn), date(event.checkOut)),
          event.property,
        ]
          .filter(Boolean)
          .join(" · "),
      );
    }
  }
  return { title: words.title[kind], body: lines.join("\n") };
}
