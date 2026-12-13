import "server-only";
import { lookup } from "node:dns/promises";
import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { CHANNELS } from "@/channels";
import {
  appState,
  currentSpace,
  getDb,
  inHostSpace,
  isDemo,
  MAIN_STORE,
  properties,
  reservationEvents,
  reservations,
} from "@/db";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { createFormat } from "@/i18n/format";
import { MESSAGES } from "@/i18n/messages";
import { diffDays } from "@/lib/dates";
import { latestEventId } from "./queries";
import {
  privateAddress,
  readAddress,
  type WebhookPayload,
  type WebhookStay,
  webhookPayload,
  webhookText,
} from "./webhook-message";

/**
 * The host's own webhook: an address Innkeep posts a sentence to when a
 * booking arrives, for a home automation to say on a speaker, or anything
 * else that takes a web request. The events are the ones the phones are told
 * about (`reservation_events`); the last one posted is kept, so each is
 * posted once, and one the address refused is tried again on the next run.
 */
const KEY = "reservation-webhook";
/** The last event the address was told about. */
const CURSOR = "webhook-sent";
/** A booking this old is no longer news: an address that was down for days is not flooded when it returns. */
const NEWS_MS = 24 * 60 * 60_000;
/** The most posts in one run. */
const MOST = 20;

export type Webhook = { url: string; locale: Locale };

async function state(key: string): Promise<string | null> {
  return (
    (
      await getDb()
        .select()
        .from(appState)
        .where(eq(appState.key, key))
        .then((rows) => rows[0])
    )?.value ?? null
  );
}

async function keep(key: string, value: string) {
  await getDb()
    .insert(appState)
    .values({ key, value })
    .onConflictDoUpdate({ target: appState.key, set: { value } });
}

export async function getWebhook(): Promise<Webhook | null> {
  const value = await state(KEY);
  if (!value) return null;
  try {
    const kept = JSON.parse(value) as Partial<Webhook>;
    if (typeof kept.url !== "string" || !readAddress(kept.url)) return null;
    return { url: kept.url, locale: isLocale(kept.locale) ? kept.locale : DEFAULT_LOCALE };
  } catch {
    return null;
  }
}

/** Keeps the address, and starts from now: the bookings already there are not announced. */
export async function saveWebhook(webhook: Webhook) {
  await keep(KEY, JSON.stringify(webhook));
  await keep(CURSOR, String(await latestEventId()));
}

export async function removeWebhook() {
  await getDb()
    .delete(appState)
    .where(inArray(appState.key, [KEY, CURSOR]));
}

/**
 * Whether this Innkeep may post to an address of its own network. Only on a
 * machine of the host's own, for the host's own space: that is where a home
 * automation lives. A hosted Innkeep, or a space someone signed up for, could
 * otherwise be made to reach what only the server can.
 */
export const privateAllowed = (): boolean => !process.env.VERCEL && inHostSpace();

/** Looks a name up; its own object so a test can answer in its place. */
export const resolver = {
  async addresses(hostname: string): Promise<string[]> {
    return (await lookup(hostname, { all: true })).map((found) => found.address);
  },
};

export type WebhookFailure =
  /** Not an address Innkeep can post to. */
  | { kind: "address" }
  /** An address of the server's own network, which this Innkeep does not post to. */
  | { kind: "private" }
  /** Nothing answered: a wrong name, a machine that is off, or one too slow. */
  | { kind: "unreachable" }
  /** It answered, and not with a yes. */
  | { kind: "status"; status: number };

/** What is wrong with posting to `address`, or null when Innkeep may. */
export async function refusal(address: string): Promise<WebhookFailure | null> {
  const url = readAddress(address);
  if (!url) return { kind: "address" };
  if (privateAllowed()) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // A name is judged by every address it leads to.
  const literal = /^[\d.]+$/.test(host) || host.includes(":");
  const found = literal ? [host] : await resolver.addresses(host).catch(() => []);
  if (found.length === 0) return { kind: "unreachable" };
  return found.some(privateAddress) ? { kind: "private" } : null;
}

async function post(address: string, payload: WebhookPayload): Promise<WebhookFailure | null> {
  const refused = await refusal(address);
  if (refused) return refused;
  try {
    const response = await fetch(address, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "Innkeep" },
      body: JSON.stringify(payload),
      // A redirect could lead where `refusal` would not have let the post go.
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    // What the address answers is never read: only whether it said yes.
    await response.body?.cancel().catch(() => undefined);
    return response.ok ? null : { kind: "status", status: response.status };
  } catch {
    return { kind: "unreachable" };
  }
}

export type WebhookTest = { sent: boolean; failure: WebhookFailure | null };

/** Posts a sentence that says it is a test, so the host hears their set-up work. */
export async function sendWebhookTest(): Promise<WebhookTest> {
  const webhook = await getWebhook();
  if (!webhook) return { sent: false, failure: { kind: "address" } };
  const text = MESSAGES[webhook.locale].notifications.webhook.test;
  const failure = await post(webhook.url, webhookPayload("test", text, null, Date.now()));
  return { sent: !failure, failure };
}

/** The spaces whose address is being posted to right now. */
const sending = new Set<string>();

/**
 * Posts every booking that arrived since the last run to the host's address.
 * Answers how many it took.
 */
export async function sendReservationWebhooks(): Promise<{ sent: number }> {
  // One run at a time for each space: the timer and an upload from the extension can meet.
  const space = currentSpace()?.store ?? MAIN_STORE;
  if ((await isDemo()) || sending.has(space)) return { sent: 0 };
  sending.add(space);
  try {
    const webhook = await getWebhook();
    if (!webhook) return { sent: 0 };
    const kept = await state(CURSOR);
    const from = kept == null ? Number.NaN : Number(kept);
    if (!Number.isFinite(from)) {
      await keep(CURSOR, String(await latestEventId()));
      return { sent: 0 };
    }
    const rows = await getDb()
      .select({
        event: reservationEvents.id,
        at: reservationEvents.at,
        id: reservations.id,
        source: reservations.source,
        kind: reservations.kind,
        guest: reservations.guestName,
        checkIn: reservations.checkIn,
        checkOut: reservations.checkOut,
        property: properties.name,
      })
      .from(reservationEvents)
      .innerJoin(reservations, eq(reservations.id, reservationEvents.reservationId))
      .innerJoin(properties, eq(properties.id, reservations.propertyId))
      .where(and(gt(reservationEvents.id, from), eq(reservationEvents.kind, "new")))
      .orderBy(asc(reservationEvents.id))
      .limit(MOST);

    const t = MESSAGES[webhook.locale].notifications;
    const fmt = createFormat(webhook.locale);
    const day = (date: string) => fmt.date(date, { day: "numeric", month: "long" });
    const words = {
      title: t.title.new,
      unsure: t.unsure.new,
      hint: t.unsure.hint.new,
      nights: t.webhook.nights,
      sentence: t.webhook.sentence,
    };
    let last = from;
    let sent = 0;
    for (const row of rows) {
      if (row.at >= Date.now() - NEWS_MS) {
        const stay: WebhookStay = {
          id: row.id,
          source: row.source,
          channel: row.source === "direct" ? "" : CHANNELS[row.source].label,
          certain: row.kind !== "block",
          guest: row.guest || null,
          property: row.property,
          checkIn: row.checkIn,
          checkOut: row.checkOut,
          nights: diffDays(row.checkIn, row.checkOut),
        };
        const text = webhookText(stay, words, t.dates(day(row.checkIn), day(row.checkOut)));
        const failure = await post(webhook.url, webhookPayload("reservation.new", text, stay, Date.now()));
        if (failure) {
          // Tried again on the next run, from this booking on.
          console.error("[innkeep] the webhook did not take a booking", failure);
          break;
        }
        sent += 1;
      }
      last = row.event;
    }
    if (last !== from) await keep(CURSOR, String(last));
    return { sent };
  } finally {
    sending.delete(space);
  }
}
