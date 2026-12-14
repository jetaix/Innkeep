import type { Source } from "@/db";
import { diffDays } from "@/lib/dates";

export type EventKind = "new" | "cancelled" | "changed";

/**
 * About how far ahead the platforms take bookings. Past it they close every
 * night, and that run of closed nights moves on by a day each morning:
 * Booking.com's feed showed 11 Dec 2027 to 10 Jun 2028 on 10 Dec 2026.
 */
export const HORIZON_DAYS = 330;

/** What matters about a stay when deciding whether the host should be told. */
export type Snapshot = {
  kind: "reservation" | "block";
  status: "confirmed" | "cancelled";
  checkIn: string;
  checkOut: string;
};

/**
 * What to tell the host when a stay goes from `before` to `after`, or null
 * when there is nothing to say. Only stays that are not over count, so a
 * first import of past bookings stays quiet. Dates the host closed by hand on
 * Airbnb are their own doing. On Booking.com the calendar cannot tell a
 * booking from closed dates, so closed dates are announced too.
 */
export function reservationEvent(
  source: Source,
  before: Snapshot | null,
  after: Snapshot,
  today: string,
): { kind: EventKind; detail: string } | null {
  if (source === "direct" || after.checkOut <= today) return null;
  if (after.kind === "block" && source !== "booking") return null;
  // Closed dates out at the edge of the booking window are the platform's, not the host's.
  if (after.kind === "block" && diffDays(today, after.checkIn) > HORIZON_DAYS) return null;
  if (after.status === "cancelled") {
    return before?.status === "confirmed" ? { kind: "cancelled", detail: "" } : null;
  }
  if (!before || before.status === "cancelled") return { kind: "new", detail: "" };
  if (before.checkIn !== after.checkIn || before.checkOut !== after.checkOut) {
    // The dates it had, for "was 12 to 15 March".
    return { kind: "changed", detail: `${before.checkIn}/${before.checkOut}` };
  }
  return null;
}

/** The words a notification's line is made of, already in the host's language. */
export type BodyWords = {
  dates: (from: string, to: string) => string;
  was: (dates: string) => string;
  nights: (count: number) => string;
};

/**
 * The line under a notification's title: who, when (and when it was, for a
 * change), how many nights, where, and a hint when the channel cannot tell a
 * booking from closed dates. `date` words one ISO date.
 */
export function notificationBody(
  stay: { guestName: string | null; checkIn: string; checkOut: string; property: string; detail: string },
  words: BodyWords,
  date: (iso: string) => string,
  hint = "",
): string {
  const range = (from: string, to: string) => words.dates(date(from), date(to));
  const [wasIn, wasOut] = stay.detail.split("/");
  const nights = diffDays(stay.checkIn, stay.checkOut);
  return [
    stay.guestName?.trim(),
    range(stay.checkIn, stay.checkOut) + (wasIn && wasOut ? ` (${words.was(range(wasIn, wasOut))})` : ""),
    nights > 0 ? words.nights(nights) : "",
    stay.property,
    hint,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The sounds the iPhone app carries (mobile/assets/sounds, copied into the
 * app's bundle), then the phone's own sound and none at all. A phone keeps the
 * one its owner picked; one that never picked (an app from before the choice)
 * gets the phone's own.
 */
export const BUNDLED_SOUNDS = [
  "doorbell",
  "desk-bell",
  "keys",
  "cha-ching",
  "chime",
  "bubble",
  "morning",
  "wave",
] as const;
export const PUSH_SOUNDS = [...BUNDLED_SOUNDS, "default", "none"] as const;
export type PushSound = (typeof PUSH_SOUNDS)[number];

/**
 * What Expo is told to play: a bundled file by its name with its extension, the
 * phone's own sound, or nothing (no `sound` at all, so the alert arrives quietly).
 * https://developer.apple.com/documentation/usernotifications/unnotificationsound
 */
export function soundFile(choice: string | null | undefined): string | undefined {
  if (choice === "none") return undefined;
  return (BUNDLED_SOUNDS as readonly string[]).includes(choice ?? "") ? `${choice}.wav` : "default";
}

/** A phone to tell, and the sound it plays. */
export type Phone = { token: string; sound?: string | null };

/** What Expo's push service takes for one phone: https://docs.expo.dev/push-notifications/sending-notifications/ */
export type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  /** Left out for a phone that wants no sound. */
  sound?: string;
  /** Read by the app: a tap opens this screen. */
  data: { navigate: string };
};

/** Expo's answer for one message, in the order they were sent. */
export type ExpoTicket = { status: "ok" | "error"; details?: { error?: string } };

/**
 * One message per notification for each phone, with its sound. A tap opens the stay it is
 * about, or the list of stays for the line that stands in for many.
 */
export function expoMessages(
  notifications: { title: string; body: string; stayId: number }[],
  phones: Phone[],
): ExpoMessage[] {
  return phones.flatMap((phone) =>
    notifications.map(({ title, body, stayId }) =>
      expoMessage(phone, title, body, stayId > 0 ? `/stays/${stayId}` : "/stays"),
    ),
  );
}

/** One message for one phone, with the sound its owner picked. */
export function expoMessage(phone: Phone, title: string, body: string, navigate: string): ExpoMessage {
  const sound = soundFile(phone.sound);
  return { to: phone.token, title, body, ...(sound ? { sound } : {}), data: { navigate } };
}

/** The phones Expo says will never take a push again: the app was removed, or its token replaced. */
export function goneTokens(messages: { to: string }[], tickets: ExpoTicket[]): string[] {
  const gone = new Set<string>();
  tickets.forEach((ticket, index) => {
    const to = messages[index]?.to;
    if (to && ticket?.status === "error" && ticket.details?.error === "DeviceNotRegistered") gone.add(to);
  });
  return [...gone];
}

/** An Expo push token, as the app gets it from Expo. */
export const EXPO_TOKEN = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/;
