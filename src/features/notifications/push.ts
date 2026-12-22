import "server-only";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { appState, central, currentSpace, getDb, isDemo, MAIN_STORE, pushDevices, users } from "@/db";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { type ExpoMessage, type ExpoTicket, expoMessages, goneTokens, type Phone } from "./compute";
import { latestEventId, notificationsAfter } from "./queries";

/**
 * Push notifications to the phones that asked for them, through Expo's push
 * service, when a booking arrives or is cancelled. The events are the ones the
 * browser extension reads (`reservation_events`); the last one sent is kept,
 * so each is sent once, and one Expo refused is sent again on the next run.
 *
 * `EXPO_ACCESS_TOKEN` is needed only when the Expo project requires it
 * ("Enhanced security for push notifications").
 */
const SEND = "https://exp.host/--/api/v2/push/send";
/** Expo takes at most 100 messages a request. */
const CHUNK = 100;
/** The last event the phones were told about. */
const CURSOR = "push-sent";

/** The spaces whose phones are being told right now. */
const sending = new Set<string>();

async function cursor(): Promise<number | null> {
  const row = await getDb()
    .select()
    .from(appState)
    .where(eq(appState.key, CURSOR))
    .then((rows) => rows[0]);
  const value = Number(row?.value);
  return row && Number.isFinite(value) ? value : null;
}

async function setCursor(id: number) {
  const value = String(id);
  await getDb()
    .insert(appState)
    .values({ key: CURSOR, value })
    .onConflictDoUpdate({ target: appState.key, set: { value } });
}

/**
 * Phones are only for the space's admins: someone removed, or now a visitor
 * (who sees the cleanings, not the bookings), is no longer told.
 */
export async function forgetFormerAdmins() {
  const spaceId = currentSpace()?.id;
  if (spaceId == null) return;
  const admins = await central(() =>
    getDb()
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.spaceId, spaceId), eq(users.role, "admin"))),
  );
  await getDb()
    .delete(pushDevices)
    .where(
      notInArray(
        pushDevices.userId,
        admins.map((admin) => admin.id),
      ),
    );
}

export async function sendToExpo(messages: ExpoMessage[]): Promise<ExpoTicket[]> {
  const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json" };
  const token = process.env.EXPO_ACCESS_TOKEN;
  if (token) headers.authorization = `Bearer ${token}`;
  const tickets: ExpoTicket[] = [];
  for (let start = 0; start < messages.length; start += CHUNK) {
    const response = await fetch(SEND, {
      method: "POST",
      headers,
      body: JSON.stringify(messages.slice(start, start + CHUNK)),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new Error(`Expo refused the push notifications (${response.status}) ${detail}`);
    }
    const body = (await response.json().catch(() => null)) as { data?: ExpoTicket[] } | null;
    tickets.push(...(Array.isArray(body?.data) ? body.data : []));
  }
  return tickets;
}

/** Each language the phones read, with the phones (and the sound each plays). */
export function phonesByLocale(
  devices: { token: string; locale: string; sound?: string | null }[],
): Map<Locale, Phone[]> {
  const byLocale = new Map<Locale, Phone[]>();
  for (const device of devices) {
    const locale = isLocale(device.locale) ? device.locale : DEFAULT_LOCALE;
    byLocale.set(locale, [...(byLocale.get(locale) ?? []), { token: device.token, sound: device.sound }]);
  }
  return byLocale;
}

/** Forgets the phones Expo says the app is gone from. */
export async function sendAndForgetGone(messages: ExpoMessage[]): Promise<void> {
  if (messages.length === 0) return;
  const gone = goneTokens(messages, await sendToExpo(messages));
  if (gone.length > 0) await getDb().delete(pushDevices).where(inArray(pushDevices.token, gone));
}

/**
 * Tells every phone of this space about the bookings that arrived or were
 * cancelled since the last run. Answers how many messages Expo took.
 */
export async function sendReservationPushes(): Promise<{ sent: number }> {
  // One run at a time for each space: the timer and an upload from the extension can meet.
  const space = currentSpace()?.store ?? MAIN_STORE;
  if ((await isDemo()) || sending.has(space)) return { sent: 0 };
  sending.add(space);
  try {
    const db = getDb();
    await forgetFormerAdmins();
    const devices = await db.select().from(pushDevices);
    const from = await cursor();
    // No phone yet, or the first run: start from now, so nobody gets a season of old bookings.
    if (devices.length === 0 || from == null) {
      await setCursor(await latestEventId());
      return { sent: 0 };
    }

    const byLocale = phonesByLocale(devices);
    const messages: ExpoMessage[] = [];
    let last = from;
    for (const [locale, phones] of byLocale) {
      const found = await notificationsAfter(from, locale, { kinds: ["new", "cancelled"], named: false });
      last = Math.max(last, found.last);
      messages.push(...expoMessages(found.notifications, phones));
    }
    await sendAndForgetGone(messages);
    // Events of other kinds come after `last` too; they are never pushed, so the next run skips them again.
    await setCursor(Math.max(last, from));
    return { sent: messages.length };
  } finally {
    sending.delete(space);
  }
}
