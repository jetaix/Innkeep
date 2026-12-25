import { canAuthenticate } from "@exact/local-auth";
import { acknowledge, getDetails, purchasesStatus, unfinishedPurchases } from "local/purchases";
import { storeReviewStatus } from "local/store-review";
import { appIcon } from "local/app-icon";
import { powerState } from "local/power";
import { identityCapabilities, openSignInPage, signInWithApple } from "local/identity";
import { getExpoPushTokenAsync } from "./push-expo.ts";
import type { Args, Result, Source, Store, TypeScriptSources } from "./app.contract.d.ts";
import { appNative, keptStore } from "./kept.ts";
import manifest from "./app.json";

/*
 * The data module: every request the screens make to the host's own Innkeep
 * (the API in `web/server`). The view never sees the session: it is kept in
 * the phone's keychain and sent as a bearer token.
 *
 * The app signs in to the hosted Innkeep unless the host types the address
 * of their own: any https origin, or http for one on the home network.
 */
const SESSION = "session";
/** This installation's id, kept so Expo's push token stays the same when Apple's changes. */
const INSTALLATION = "installation";
/** The Expo project that sends the alerts (Exact 2 read it from app.json `extra`, which Exact 3 refuses). */
const EAS_PROJECT = "28502d83-c21e-4aec-bd36-5cdbadf24249";
/** The Innkeep's address, kept beside the session so that the widget, which has no screen state, can ask it. */
const SERVER = "server";
/** The phone's Expo push token, as the Innkeep was given it: kept so that turning alerts off, or signing out, can take it back. */
const PUSH = "push";
/** Apple's token to start the day's Live Activity, as the Innkeep was given it: kept to take it back the same way. */
const LIVE = "live";
/** The Live Activity's `kind` in app.json, and the layout of its state the Innkeep must write (`TodayState`). */
const LIVE_KIND = "today";
const LIVE_LAYOUT = 2;
/**
 * Whether this build registers with Apple's push sandbox: a simulator or a development profile sets
 * APNS_SANDBOX=1. TestFlight and App Store builds are signed for production and leave it unset.
 */
const APNS_SANDBOX = import.meta.env.APNS_SANDBOX ?? "";
/** Where Google's sign-in (through Clerk) sends the app back: the address Clerk allows for this app. */
const CLERK_CALLBACK = "club.innkeep.main://callback";
/** The hosted Innkeep's Sign in with Apple client (Clerk's Apple connection); natively the token is for the app. */
const APPLE_CLIENT = "club.innkeep.web";
/** The hosted Innkeep's monthly subscription in App Store Connect, sold through RevenueCat. */
export const MONTHLY = "club.innkeep.hosted.monthly";
export const grants = [
  "net.fetch https:",
  "net.fetch http:",
  `secret.keep ${SESSION}`,
  `secret.keep ${SERVER}`,
  `secret.keep ${PUSH}`,
  `secret.keep ${LIVE}`,
  `secret.keep ${INSTALLATION}`,
  // Told when a booking arrives or is cancelled: the Innkeep sends it through Expo's push service.
  "device.notifications purpose.notifications",
  "device.push",
  // The welcome's light follows how the phone is held.
  "device.motion purpose.motion",
  // The lock the host may ask for: Face ID, Touch ID or the phone's passcode.
  "device.local-auth purpose.unlock",
  // Signing in to the hosted Innkeep (Clerk): Apple's own sheet, and Google's page in the system
  // browser, which comes back to the app's own address.
  `auth.apple ${APPLE_CLIENT}`,
  "auth.session https://accounts.google.com",
  "auth.session https://clerk.innkeep.club",
  `auth.callback ${CLERK_CALLBACK}`,
].join("\n");

/**
 * The Innkeep run for hosts who do not run their own: where the app signs in unless told otherwise.
 * It is the address that answers, not one that sends on to it: see `settled`.
 */
export const HOSTED = "https://www.innkeep.club";
/** The same Innkeep under the address the app used to keep, which only redirects to it. */
const HOSTED_BEFORE = "https://innkeep.club";

const API = "/api/app";

/** Why a read failed, for the view to put in words: `failure(x).code`. */
class Refused extends Error {
  constructor(readonly reason: "signed-out" | "server" | "answer") {
    super(reason);
  }
}

type Json = Record<string, unknown>;
const record = (value: unknown): Json => (value !== null && typeof value === "object" ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(record) : []);
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
/** An amount as a field shows it to be typed again: 123456 minor units is "1234.56", 120000 is "1200". */
const typed = (value: unknown): string => String(count(value) / 100);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: unknown): string => (typeof value === "string" && DAY.test(value) ? value : "");

function ask(server: string, store: Store, path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = store.get(SESSION);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (init.body != null) headers.set("content-type", "application/json");
  // A phone signed in before the app followed redirects kept the address that only sends on.
  const home = server === HOSTED_BEFORE ? HOSTED : server;
  return fetch(`${home}${API}${path}`, { ...init, headers, credentials: "omit", exactTimeout: 15000 });
}

/** A read: the answer's JSON, or a failure the view can name. No connection fails by itself. */
async function read(server: string, store: Store, path: string): Promise<Json> {
  const response = await ask(server, store, path);
  if (response.status === 401) throw new Refused("signed-out");
  if (!response.ok) throw new Refused("server");
  const body: unknown = await response.json().catch(() => null);
  if (body === null || typeof body !== "object") throw new Refused("answer");
  return body as Json;
}

/** Why a write was refused, in a word the view translates. */
const reason = (status: number) =>
  status === 401 ? "signed-out" : status === 400 ? "input" : status === 403 ? "demo" : "server";

/**
 * RevenueCat's Customer Center over the app, signed in as the space (modules/apple/CustomerCenter.swift):
 * answers once it is closed. Not shown (the web, a build without it), the view opens Apple's page.
 */
export async function customerCenterShown(native: Native, key: string, customer: string, locale: string) {
  if (!native?.available || !key || !customer) return false;
  try {
    const shown = record(
      await native.later({ ask: "customer-center", key, customer, locale: locale === "fr" ? "fr" : "en" }),
    );
    return shown.ok === true;
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return false;
  }
}

/**
 * Floats the film of the Safari steps and opens Safari on `url` under it: the phone's own module
 * does both (modules/apple/Safari.swift). Whether Safari opened; elsewhere there is none to open.
 */
export async function guideShown(
  native: { available: boolean; later(request: Json): Promise<unknown> } | null | undefined,
  url: string,
  locale: string,
): Promise<boolean> {
  if (!native?.available) return false;
  try {
    const shown = record(await native.later({ ask: "guide", url, locale: locale === "fr" ? "fr" : "en" }));
    return shown.ok === true;
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return false;
  }
}

/** Opens one of the host's own pages in Safari itself (modules/apple/Safari.swift), never in the platform's app. */
export async function pageShown(
  native: { available: boolean; later(request: Json): Promise<unknown> } | null | undefined,
  url: string,
): Promise<boolean> {
  if (!native?.available) return false;
  try {
    return record(await native.later({ ask: "page", url })).ok === true;
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return false;
  }
}

/** How long the platforms' reservations go unread before Today offers to bring the guest names in. */
export const NAMES_AFTER_MS = 12 * 60 * 60_000;

/** The calendar links: whether all are current, and whether one fails or has gone unread for 12 hours. */
export function calendarLinks(sources: Json[], now: number) {
  // A listing with no calendar link has nothing to read.
  const links = sources.filter((row) => row.kind === "calendar" && record(row.action).type !== "blocked");
  const at = links.length ? Math.min(...links.map((row) => count(row.at))) : 0;
  const failing = links.some((row) => text(row.error) !== "");
  return {
    calendarsFresh: links.length > 0 && links.every((row) => row.state === "fresh"),
    calendarsLate: links.length > 0 && (failing || now - at >= NAMES_AFTER_MS),
    calendarsAt: at,
  };
}

/**
 * The coming stays a calendar link brought in with no guest name, on platforms the extension
 * could read and has not for 12 hours. Booking.com's link calls every booking a closed period:
 * one that appeared since the last read may be a guest's, one already there then is the host's own.
 */
export function missingNames(sources: Json[], stays: Json[], now: number, today: string) {
  const of = (channel: string) => {
    const source = sources.find((row) => row.kind === "reservations" && row.channel === channel);
    const at = count(source?.at);
    if (!source || record(source.action).type === "blocked" || now - at < NAMES_AFTER_MS)
      return { at, stays: 0 };
    const nameless = stays.filter(
      (stay) =>
        stay.source === channel &&
        text(stay.guestName) === "" &&
        day(stay.checkOut) > today &&
        (stay.kind !== "block" || (channel === "booking" && count(stay.createdAt) > at)),
    );
    return { at, stays: nameless.length };
  };
  const airbnb = of("airbnb");
  const booking = of("booking");
  return {
    count: airbnb.stays + booking.stays,
    airbnb: airbnb.stays > 0,
    booking: booking.stays > 0,
    airbnbAt: airbnb.at,
    bookingAt: booking.at,
  };
}

type Native =
  | { available: boolean; call(request: Json): unknown; later(request: Json): Promise<unknown> }
  | null
  | undefined;

/** Asks the phone's own module for a step of the delete wave (modules/apple/DeleteWave.swift). */
async function wave(native: Native, ask: "wave-before" | "wave") {
  if (!native?.available) return;
  try {
    await native.later({ ask });
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
  }
}

/**
 * Whether this copy of the app is its App Clip: the one an invitation link opens on a phone
 * without the app, from the App Store, with no download (modules/apple/Safari.swift asks the
 * bundle). Elsewhere (the full app, the web, a scripted drive) it is not.
 */
async function inClip(native: Native): Promise<boolean> {
  if (!native?.available) return false;
  try {
    return record(await native.later({ ask: "clip" })).clip === true;
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return false;
  }
}

/** Why the Innkeep refused an invitation, from its answer's words: used up, the address taken, or what was typed. */
export const joinRefusal = (message: string) =>
  message.includes('"invitation"') ? "invitation" : message.includes('"email"') ? "taken" : "input";

/**
 * A deletion, under the colourful wave of the web app: the screen is pictured
 * with the item, and once the server has deleted it the wave carries that
 * picture into the screen without it. The wave is laid before the answer comes
 * back, so the item never vanishes ahead of it.
 */
async function erase(native: Native, server: string, store: Store, path: string) {
  await wave(native, "wave-before");
  const done = await write(server, store, path, "DELETE");
  if (done.ok) await wave(native, "wave");
  return done;
}

/** A write: done, or the reason in a word the view translates. */
async function write(server: string, store: Store, path: string, method: string, body?: unknown) {
  try {
    const response = await ask(server, store, path, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.ok) return { ok: true, error: "" };
    // A member whose role does not reach this is told so; a visitor of the demo, that nothing is saved.
    if (response.status === 403 && store.get(SESSION)) return { ok: false, error: "role" };
    return { ok: false, error: reason(response.status) };
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return { ok: false, error: "unreachable" };
  }
}

/** Takes the phone's push token back from the Innkeep. Best effort: a phone gone quiet is forgotten by the Innkeep anyway. */
async function forgetPushToken(server: string, store: Store) {
  const token = store.get(PUSH);
  if (!token) return;
  const done = await write(server, store, "/push-device", "DELETE", { token });
  if (done.ok || done.error !== "unreachable") store.forget(PUSH);
}

/** Takes the day's Live Activity back from the Innkeep, which ends the one on screen. Best effort, like the push token. */
async function forgetLiveToken(server: string, store: Store) {
  const startToken = store.get(LIVE);
  if (!startToken) return;
  const done = await write(server, store, "/live-activity", "DELETE", { startToken });
  if (done.ok || done.error !== "unreachable") store.forget(LIVE);
}

/**
 * What the Innkeep needs to start and update the day's Live Activity on this phone, from what
 * the phone says of its activities: Apple's token to start one, what this version of the app
 * draws, and the token of the one on screen when there is one. Null until Apple has given the
 * first token and the app has published what it draws, just after it starts.
 */
export function liveRegistration(activities: unknown, locale: string, sandbox: boolean) {
  const facts = record(activities);
  const startToken = text(facts.pushToStartToken);
  const entry = list(facts.pushToStartActivities).find((item) => item.kind === LIVE_KIND);
  if (!startToken || !entry || !text(entry.generation) || !text(entry.shape)) return null;
  const shown = list(facts.activities).find(
    (item) =>
      item.kind === LIVE_KIND &&
      (item.activityState === "active" || item.activityState === "stale") &&
      text(item.token) !== "",
  );
  return {
    startToken,
    updateToken: shown ? text(shown.token) : null,
    generation: text(entry.generation),
    shape: text(entry.shape),
    layout: LIVE_LAYOUT,
    locale: locale === "fr" ? "fr" : "en",
    sandbox,
  };
}

/**
 * The Safari extension the iPhone app carries: whether this build has it, and whether it has
 * said it is on. The phone's own module answers (modules/apple/Safari.swift), from the moment
 * the extension leaves in the group it shares with the app. Elsewhere there is none to ask.
 */
export function safariOn(native: { available: boolean; call(request: Json): unknown } | null | undefined): {
  carried: boolean;
  safari: boolean;
} {
  if (!native?.available) return { carried: false, safari: false };
  try {
    const seen = record(native.call({ ask: "safari" }));
    return { carried: seen.carried === true, safari: seen.carried === true && count(seen.seenAt) > 0 };
  } catch (e) {
    // The build compiles no answer for this: the phone is asked when the app runs.
    if ((e as { code?: string }).code === "bake") throw e;
    return { carried: false, safari: false };
  }
}

/** What was typed, as an origin: `innkeep.example.com` is https, an address with a scheme keeps it. */
export function origin(typed: string): string | null {
  const value = typed.trim();
  // An address has no spaces; some engines would encode them into a host that exists nowhere.
  if (value === "" || /\s/.test(value)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** The day bar on Today runs from 08:00 to 22:00. */
const BAR_FROM = 8 * 60;
const BAR_TO = 22 * 60;
const SOURCES = ["airbnb", "booking", "direct"];

/** "HH:MM" as minutes into the day, or -1. */
const minutesOf = (time: string): number => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : -1;
};

/** Where a minute of the day falls along the bar, in percent: -1 outside its hours. */
export function along(minutes: number): number {
  if (minutes < BAR_FROM || minutes > BAR_TO) return -1;
  return Math.round(((minutes - BAR_FROM) / (BAR_TO - BAR_FROM)) * 1000) / 10;
}

/**
 * One place's day as the bar draws it: the glass of the guest who leaves, the window to clean
 * in, the glass of the guest who arrives; or one sheet from end to end when nobody moves.
 * A check-out or check-in near the bar's ends still gets room for a name: the hours are
 * written under the bar, so the bar may give a little.
 */
export function turnOf(place: Json, today: string) {
  const id = String(count(place.propertyId));
  const guest = (value: unknown) => {
    const stay = record(value);
    const source = text(stay.source);
    return day(stay.checkIn) === ""
      ? null
      : {
          id: String(count(stay.id)),
          name: text(stay.guest),
          tone: SOURCES.includes(source) ? source : "direct",
          checkOut: day(stay.checkOut),
        };
  };
  const leaving = guest(place.leaving);
  const arriving = guest(place.arriving);
  const staying = guest(place.staying);
  const clash = place.clash === true;
  const closed = place.closed === true;
  const cleaning = record(place.cleaning);
  const planned = place.cleaning != null && leaving !== null;
  const outTime = text(place.checkOutTime);
  const inTime = text(place.checkInTime);
  const outAt = Math.min(40, Math.max(18, along(minutesOf(outTime))));
  const inAt = Math.max(60, Math.min(82, along(minutesOf(inTime)) < 0 ? 100 : along(minutesOf(inTime))));
  const tonight = (tone: string) => (clash ? "clash" : tone);

  const segs: { key: string; tone: string; from: number; to: number; label: string; stay: string }[] = [];
  if (staying) {
    segs.push({
      key: "stay",
      tone: tonight(staying.tone),
      from: 0,
      to: 100,
      label: staying.name,
      stay: staying.id,
    });
  } else {
    if (leaving)
      segs.push({
        key: "out",
        tone: leaving.tone,
        from: 0,
        to: outAt,
        label: leaving.name,
        stay: leaving.id,
      });
    if (planned && !closed)
      segs.push({ key: "clean", tone: "clean", from: outAt, to: arriving ? inAt : 100, label: "", stay: "" });
    if (arriving) {
      segs.push({
        key: "in",
        tone: tonight(arriving.tone),
        from: inAt,
        to: 100,
        label: arriving.name,
        stay: arriving.id,
      });
    } else if (closed) {
      segs.push({ key: "closed", tone: "block", from: leaving ? outAt : 0, to: 100, label: "", stay: "" });
    }
  }

  const done = cleaning.status === "done";
  const waiting = planned && cleaning.status === "pending";
  return {
    id,
    place: text(place.name),
    state: staying
      ? "stay"
      : leaving && arriving
        ? "turnover"
        : leaving
          ? "departure"
          : arriving
            ? "arrival"
            : closed
              ? "closed"
              : "free",
    // What the day asks of the host, the most pressing first.
    pill: clash
      ? "clash"
      : waiting && arriving
        ? "clean"
        : waiting
          ? "toClean"
          : planned && done
            ? "cleaned"
            : "calm",
    segs,
    outTime,
    inTime,
    // The view has the clock: past this minute, a cleaning still to do is late.
    inMinutes: minutesOf(inTime),
    outGuest: leaving && !staying ? leaving.name : "",
    inGuest: arriving && !staying ? arriving.name : "",
    guest: staying ? staying.name : "",
    until: staying ? staying.checkOut : "",
    cleaner: planned ? text(cleaning.cleaner) : "",
    cleaningKey: planned ? `${id}-${today}` : "",
  };
}

/**
 * A cleaning as the same bar: the glass of the guest who left, the window to clean in, and
 * the glass of the next guest when they arrive that very day. With nobody due, the window
 * runs to the end of the day.
 */
export function cleaningSegs(item: Json, checkInTime: string) {
  const tone = (stay: Json) => (SOURCES.includes(text(stay.source)) ? text(stay.source) : "direct");
  const after = item.after == null ? null : record(item.after);
  const next = item.sameDay === true && item.next != null ? record(item.next) : null;
  const left = along(minutesOf(text(item.from)));
  const outAt = after ? Math.min(40, Math.max(18, left)) : 0;
  const due = along(minutesOf(checkInTime));
  const inAt = next ? Math.max(60, Math.min(82, due < 0 ? 100 : due)) : 100;
  const segs: { key: string; tone: string; from: number; to: number; label: string; stay: string }[] = [];
  if (after)
    segs.push({ key: "out", tone: tone(after), from: 0, to: outAt, label: text(after.guestName), stay: "" });
  segs.push({ key: "clean", tone: "clean", from: outAt, to: inAt, label: "", stay: "" });
  if (next)
    segs.push({ key: "in", tone: tone(next), from: inAt, to: 100, label: text(next.guestName), stay: "" });
  return segs;
}

/** The share of a month's income its costs take, in percent; -1 when nothing came in. */
export function costShare(costs: number, income: number): number {
  return income > 0 ? Math.round(Math.min(1, Math.max(0, costs / income)) * 100) : -1;
}

/**
 * The last finished month ("YYYY-MM", before `current`) when it left money after costs and had
 * at least one arrival; empty when that month lost money, had nobody, or there is none.
 */
export function goodMonth(summaries: Json[], current: string): string {
  const last = summaries
    .filter((month) => text(month.month) !== "" && text(month.month) < current)
    .sort((a, b) => (text(a.month) < text(b.month) ? 1 : -1))[0];
  return last && count(last.net) > 0 && count(last.arrivals) > 0 ? text(last.month) : "";
}

/** Nights between two day keys. */
export function nights(checkIn: string, checkOut: string): number {
  const span = Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  return Number.isFinite(span) && span > 0 ? Math.round(span / 86_400_000) : 0;
}

/** Minor units as money, in the language on screen. Whole amounts drop their cents. */
/** "2026-12-07" as "7 déc. 2026", "2026-12" as "décembre 2026", in the phone's language. */
export function reviewedOn(value: string, locale: string): string {
  const [year, month, date] = value.split("-").map(Number);
  if (!year || !month) return value;
  const at = new Date(Date.UTC(year, month - 1, date || 1));
  return new Intl.DateTimeFormat(
    locale,
    date
      ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }
      : { month: "long", year: "numeric", timeZone: "UTC" },
  ).format(at);
}

export function money(minor: number, currency: string, locale: string): string {
  const cents = minor % 100 !== 0;
  const digits = cents ? 2 : 0;
  try {
    return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(minor / 100);
  } catch {
    return `${(minor / 100).toFixed(digits)} ${currency}`;
  }
}

/**
 * An amount in thousands, for the round Lock Screen widget: "€12k", "€1.2k", "12k €".
 * Under a thousand it is the whole amount.
 */
export function compactMoney(minor: number, currency: string, locale: string): string {
  const units = Math.round(minor / 100);
  if (Math.abs(units) < 1000) return money(units * 100, currency, locale);
  const thousands = units / 1000;
  const digits = Math.abs(thousands) < 10 ? 1 : 0;
  try {
    const amount = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-GB", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: digits,
    }).format(thousands);
    // The k goes after the last digit, wherever the currency's sign sits.
    return amount.replace(/(\d)(?!.*\d)/, "$1k");
  } catch {
    return `${thousands.toFixed(digits)}k ${currency}`;
  }
}

/** Where the request to the cleaner can stand, as the web stores it. */
const REQUESTS = ["none", "asked", "waiting", "confirmed", "refused"];

/**
 * The message a host sends to ask the cleaner to confirm a cleaning, as the web app writes it
 * (src/i18n/messages/cleaning.ts `request`), with the place always named: the day in full and the
 * time there is, never a guest's name. `until` is the next arrival's time when it is that same day.
 */
export function cleaningAsk(
  input: { cleaner: string; place: string; date: string; from: string; until: string },
  lang: string,
): string {
  const fr = lang === "fr";
  const [year, month, date] = input.date.split("-").map(Number);
  const day = new Intl.DateTimeFormat(fr ? "fr-FR" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, (month || 1) - 1, date || 1)));
  // "10:00" se dit "10 h", "10:30" se dit "10 h 30".
  const time = (clock: string) =>
    fr
      ? clock.replace(/^0?(\d{1,2}):(\d{2})$/, (_, hour, minute) =>
          minute === "00" ? `${hour} h` : `${hour} h ${minute}`,
        )
      : clock;
  const greeting = fr
    ? input.cleaner
      ? `Bonjour ${input.cleaner},`
      : "Bonjour,"
    : input.cleaner
      ? `Hello ${input.cleaner},`
      : "Hello,";
  const question = fr
    ? input.until
      ? `Pouvez-vous me confirmer qu’il vous est possible de faire le ménage le ${day}, entre ${time(input.from)} et ${time(input.until)}, dans le logement ${input.place} ?`
      : `Pouvez-vous me confirmer qu’il vous est possible de faire le ménage le ${day}, à partir de ${time(input.from)}, dans le logement ${input.place} ?`
    : input.until
      ? `Could you confirm that you can clean ${input.place} on ${day}, between ${input.from} and ${input.until}?`
      : `Could you confirm that you can clean ${input.place} on ${day}, from ${input.from}?`;
  return [greeting, "", question, "", fr ? "Merci !" : "Thank you!"].join("\n");
}

/** Messages, opened on a new message to `phone` (to nobody yet without one) with `body` written in. */
export function smsLink(phone: string, body: string): string {
  return `sms:${phone.replace(/[^\d+]/g, "")}&body=${encodeURIComponent(body)}`;
}

/** The widget's words, in the phone's language: a widget reads no strings of its own. */
const WIDGET = {
  en: {
    after: "after costs",
    booked: (share: string) => `${share} of nights booked`,
    signIn: "Open Innkeep to connect it",
    unavailable: "Open Innkeep to see it",
  },
  fr: {
    after: "après charges",
    booked: (share: string) => `${share} des nuits réservées`,
    signIn: "Ouvrez Innkeep pour le connecter",
    unavailable: "Ouvrez Innkeep pour le voir",
  },
};

function phoneLocale(): string {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().locale || "en";
  } catch {
    return "en";
  }
}

/** This month at the Innkeep the phone is connected to, as the widget shows it. Never throws. */
export async function monthFigures(store: Store, now: number, locale = phoneLocale()) {
  // The app's two languages, written as the screens write them.
  const lang = /^fr\b/i.test(locale) ? "fr" : "en";
  const tag = lang === "fr" ? "fr-FR" : "en-GB";
  const words = WIDGET[lang];
  const heading = (month: Date) => {
    const name = new Intl.DateTimeFormat(tag, { month: "long" }).format(month);
    return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
  };
  const empty = (message: string) => ({
    heading: heading(new Date(now)),
    net: "—",
    netLabel: "",
    occupancy: 0,
    occupancyLabel: message,
    ready: false,
  });
  const server = store.get(SERVER);
  if (!server) return empty(words.signIn);
  try {
    const body = await read(server, store, "/month");
    const [year, month] = text(body.month).split("-").map(Number);
    const share = Math.min(1, Math.max(0, count(body.occupancy)));
    return {
      heading: heading(year && month ? new Date(year, month - 1, 1) : new Date(now)),
      // Whole units: a widget is read at a glance.
      net: money(Math.round(count(body.net) / 100) * 100, text(body.currency) || "EUR", lang),
      netLabel: words.after,
      occupancy: share,
      occupancyLabel: words.booked(
        new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 }).format(share),
      ),
      ready: true,
    };
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return empty(e instanceof Refused && e.reason === "signed-out" ? words.signIn : words.unavailable);
  }
}

/** The words of the two widgets about bookings, in the phone's language. */
const BOOKINGS = {
  en: {
    booked: "Booked now",
    free: "Free now",
    guestsUntil: (date: string) => `Guests until ${date}`,
    noGuests: "No guests tonight",
    nextArrival: "Next arrival",
    none: "No booking ahead",
    today: "today",
    tomorrow: "tomorrow",
    inDays: (days: number) => `in ${days} days`,
    nights: (nights: number) => (nights === 1 ? "1 night" : `${nights} nights`),
    ahead: "Next 12 months",
    alreadyBooked: "already booked",
    months: "12 mo",
    inline: (total: string) => `${total} booked · 12 mo`,
    stays: (nights: number, stays: number) =>
      `${nights === 1 ? "1 night" : `${nights} nights`} · ${stays === 1 ? "1 stay" : `${stays} stays`}`,
  },
  fr: {
    booked: "Occupé",
    free: "Libre",
    guestsUntil: (date: string) => `Voyageurs jusqu’au ${date}`,
    noGuests: "Personne ce soir",
    nextArrival: "Prochaine arrivée",
    none: "Aucune réservation à venir",
    today: "aujourd’hui",
    tomorrow: "demain",
    inDays: (days: number) => `dans ${days} jours`,
    nights: (nights: number) => (nights === 1 ? "1 nuit" : `${nights} nuits`),
    ahead: "12 prochains mois",
    alreadyBooked: "déjà réservés",
    months: "12 mois",
    inline: (total: string) => `${total} réservés · 12 mois`,
    stays: (nights: number, stays: number) =>
      `${nights === 1 ? "1 nuit" : `${nights} nuits`} · ${stays === 1 ? "1 séjour" : `${stays} séjours`}`,
  },
};

const widgetLang = (locale: string) => (/^fr\b/i.test(locale) ? "fr" : "en");
/** The phone's own day at `at`, as the Innkeep writes days: the widget turns over at the host's midnight. */
const localDay = (at: number) => {
  const date = new Date(at);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** What the "Next booking" widget shows on `date`, from the stays the Innkeep listed. */
function nextOn(
  date: string,
  stays: { property: string; checkIn: string; checkOut: string }[],
  places: number,
  lang: "en" | "fr",
) {
  const words = BOOKINGS[lang];
  const tag = lang === "fr" ? "fr-FR" : "en-GB";
  const shown = (iso: string) =>
    new Intl.DateTimeFormat(tag, {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${iso}T00:00:00Z`));
  // With two places, say which one: with one, its name is noise.
  const where = (property: string) => (places > 1 && property ? ` · ${property}` : "");
  const now = stays.find((stay) => stay.checkIn <= date && date < stay.checkOut);
  const next = stays.find((stay) => stay.checkIn > date);
  const away = next ? daysBetween(date, next.checkIn) : 0;
  return {
    heading: now ? words.booked : words.free,
    status: now ? `${words.guestsUntil(shown(now.checkOut))}${where(now.property)}` : words.noGuests,
    nextLabel: words.nextArrival,
    next: next ? shown(next.checkIn) : "—",
    nextDetail: next
      ? `${away === 0 ? words.today : away === 1 ? words.tomorrow : words.inDays(away)} · ${words.nights(
          daysBetween(next.checkIn, next.checkOut),
        )}${where(next.property)}`
      : words.none,
    booked: Boolean(now),
    ready: true,
  };
}

/**
 * The "Next booking" widget's timeline: one entry now and one at each of the phone's next
 * seven midnights, so it turns over on its own when a guest leaves or arrives. Never throws.
 */
export async function nextFigures(store: Store, now: number, locale = phoneLocale()) {
  const lang = widgetLang(locale);
  const words = WIDGET[lang];
  const empty = (message: string) => [
    {
      date: now,
      props: {
        heading: BOOKINGS[lang].nextArrival,
        status: message,
        nextLabel: "",
        next: "—",
        nextDetail: "",
        booked: false,
        ready: false,
      },
    },
  ];
  const server = store.get(SERVER);
  if (!server) return empty(words.signIn);
  try {
    const body = await read(server, store, "/next");
    const stays = list(body.stays)
      .map((stay) => ({
        property: text(stay.property),
        checkIn: day(stay.checkIn),
        checkOut: day(stay.checkOut),
      }))
      .filter((stay) => stay.checkIn && stay.checkOut > stay.checkIn)
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    const places = count(body.properties);
    const midnights = Array.from({ length: 7 }, (_, i) => {
      const at = new Date(now);
      at.setHours(0, 0, 0, 0);
      at.setDate(at.getDate() + i + 1);
      return at.getTime();
    });
    return [now, ...midnights].map((at) => ({ date: at, props: nextOn(localDay(at), stays, places, lang) }));
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return empty(e instanceof Refused && e.reason === "signed-out" ? words.signIn : words.unavailable);
  }
}

/** What the stays already booked bring in over the next twelve months, as the widget shows it. Never throws. */
export async function aheadFigures(store: Store, locale = phoneLocale()) {
  const lang = widgetLang(locale);
  const words = BOOKINGS[lang];
  const empty = (message: string) => ({
    heading: words.ahead,
    total: "—",
    label: message,
    detail: "",
    short: "—",
    months: words.months,
    inline: message,
    ready: false,
  });
  const server = store.get(SERVER);
  if (!server) return empty(WIDGET[lang].signIn);
  try {
    const body = await read(server, store, "/ahead");
    const currency = text(body.currency) || "EUR";
    // Whole units: a widget is read at a glance.
    const total = money(Math.round(count(body.gross) / 100) * 100, currency, lang);
    return {
      heading: words.ahead,
      total,
      label: words.alreadyBooked,
      detail: words.stays(count(body.nights), count(body.stays)),
      short: compactMoney(count(body.gross), currency, lang),
      months: words.months,
      inline: words.inline(total),
      ready: true,
    };
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return empty(
      e instanceof Refused && e.reason === "signed-out" ? WIDGET[lang].signIn : WIDGET[lang].unavailable,
    );
  }
}

/** The three steps from what the platforms pay out to what is left once everything is paid. */
export type KeptStep = "payout" | "costs" | "loan";

/**
 * The words of the three "what you keep" widgets. Each one writes out its own sum, so the
 * figure explains itself: what it starts from, and what it takes off.
 */
const KEPT = {
  en: {
    period: "next 12 months",
    months: "12 mo",
    top: "after",
    outdated: "Update your Innkeep to see it",
    // The round widget has room for two words when there is no figure.
    roundOpen: ["Open", "Innkeep"],
    roundOutdated: ["Update", "Innkeep"],
    payout: {
      heading: "Payouts",
      line: "after platform fees",
      round: "fees",
      inline: (total: string) => `${total} payouts · 12 mo`,
    },
    costs: {
      heading: "After costs",
      line: "payouts less costs",
      round: "costs",
      inline: (total: string) => `${total} after costs · 12 mo`,
    },
    loan: {
      heading: "After loan",
      line: "less costs and loan",
      round: "loan",
      inline: (total: string) => `${total} after loan · 12 mo`,
    },
    fees: "After platform fees.",
    unpriced: (stays: number) =>
      stays === 1 ? " 1 stay has no payout yet." : ` ${stays} stays have no payout yet.`,
    missing: (stays: number) => (stays === 1 ? "1 stay without payout" : `${stays} stays without payout`),
    lessCosts: (payout: string, costs: string) => `${payout} payouts − ${costs} costs`,
    noCosts: (payout: string) => `${payout} payouts, no costs added`,
    lessLoan: (left: string, loan: string) => `${left} after costs − ${loan} loan`,
    noLoan: (left: string) => `${left} after costs, no loan added`,
  },
  fr: {
    period: "12 prochains mois",
    months: "12 mois",
    top: "après",
    outdated: "Mettez votre Innkeep à jour pour le voir",
    roundOpen: ["Ouvrez", "Innkeep"],
    roundOutdated: ["Innkeep", "pas à jour"],
    payout: {
      heading: "Versements",
      line: "commissions déduites",
      round: "commission",
      inline: (total: string) => `${total}/an de versements`,
    },
    costs: {
      heading: "Après charges",
      line: "charges déduites",
      round: "charges",
      inline: (total: string) => `${total}/an après charges`,
    },
    loan: {
      heading: "Après crédit",
      line: "charges et crédit déduits",
      round: "crédit",
      inline: (total: string) => `${total}/an après crédit`,
    },
    fees: "Commissions déduites.",
    unpriced: (stays: number) =>
      stays === 1 ? " 1 séjour encore sans montant." : ` ${stays} séjours encore sans montant.`,
    missing: (stays: number) => (stays === 1 ? "1 séjour sans montant" : `${stays} séjours sans montant`),
    lessCosts: (payout: string, costs: string) => `${payout} de versements − ${costs} de charges`,
    noCosts: (payout: string) => `${payout} de versements, aucune charge ajoutée`,
    lessLoan: (left: string, loan: string) => `${left} après charges − ${loan} de crédit`,
    noLoan: (left: string) => `${left} après charges, aucun crédit ajouté`,
  },
};

/**
 * What the stays booked over the next twelve months leave the host, at one of three steps:
 * the payouts, then less the charges, then less the loan. Never throws.
 */
export async function keptFigures(store: Store, step: KeptStep, locale = phoneLocale()) {
  const lang = widgetLang(locale);
  const words = KEPT[lang];
  const own = words[step];
  const empty = (message: string, [top, round] = words.roundOpen) => ({
    heading: own.heading,
    total: "—",
    period: message,
    months: words.months,
    detail: "",
    line: message,
    short: "—",
    top,
    round,
    inline: message,
    ready: false,
  });
  const server = store.get(SERVER);
  if (!server) return empty(WIDGET[lang].signIn);
  try {
    const body = await read(server, store, "/ahead");
    const kept = record(body.kept);
    // An Innkeep from before these widgets says nothing of them: that is not zero.
    if (typeof kept.payout !== "number") return empty(words.outdated, words.roundOutdated);
    const currency = text(body.currency) || "EUR";
    // Whole units, rounded before the sums, so what is written adds up on every widget.
    const whole = (minor: unknown) => Math.round(count(minor) / 100) * 100;
    const shown = (minor: number) => money(minor, currency, lang);
    const [payout, costs, loan] = [whole(kept.payout), whole(kept.charges), whole(kept.loan)];
    const left = payout - costs;
    const amount = { payout, costs: left, loan: left - loan }[step];
    const unpriced = count(kept.unpriced);
    // Payouts still to come: the small sizes, which have no room for the sentence, say so too.
    const missing = step === "payout" && unpriced > 0;
    const atLeast = missing ? "+" : "";
    const detail = {
      payout: `${words.fees}${unpriced > 0 ? words.unpriced(unpriced) : ""}`,
      costs: costs === 0 ? words.noCosts(shown(payout)) : words.lessCosts(shown(payout), shown(costs)),
      loan: loan === 0 ? words.noLoan(shown(left)) : words.lessLoan(shown(left), shown(loan)),
    }[step];
    return {
      heading: own.heading,
      total: shown(amount),
      period: words.period,
      months: words.months,
      detail,
      line: missing ? words.missing(unpriced) : own.line,
      short: `${compactMoney(amount, currency, lang)}${atLeast}`,
      top: words.top,
      round: own.round,
      inline: own.inline(`${shown(amount)}${atLeast}`),
      ready: true,
    };
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return empty(
      e instanceof Refused && e.reason === "signed-out" ? WIDGET[lang].signIn : WIDGET[lang].unavailable,
    );
  }
}

/** Bytes as base64url, without padding (a PKCE verifier and its challenge). */
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const refused = (error: string) => ({ ok: false, error, server: "", role: "" });
/** Something that could be an email address: the server decides the rest. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const post = (server: string, path: string, body: unknown, redirect: RequestRedirect = "follow") =>
  fetch(`${server}${API}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    credentials: "omit",
    redirect,
    exactTimeout: 15000,
  });

/**
 * The hosted Innkeep's Clerk, as a native app speaks to it: no cookies, the client's token in
 * `Authorization` both ways (Clerk's Native API, as its iOS SDK does: `_is_native`).
 */
const CLERK = "https://clerk.innkeep.club";
type ClerkAnswer = { ok: boolean; device: string; response: Record<string, unknown>; errors: string[] };

async function clerkCall(
  device: string,
  path: string,
  form: Record<string, string> | null,
  nonce = "",
): Promise<ClerkAnswer> {
  const url = new URL(`${CLERK}/v1${path}`);
  url.searchParams.set("_is_native", "true");
  if (nonce !== "") url.searchParams.set("rotating_token_nonce", nonce);
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (device !== "") headers.authorization = device;
  const answer = await fetch(url.toString(), {
    method: form ? "POST" : "GET",
    headers,
    body: form ? new URLSearchParams(form).toString() : undefined,
    credentials: "omit",
    exactTimeout: 15000,
  });
  const body = record(await answer.json().catch(() => null));
  return {
    ok: answer.ok,
    device: answer.headers.get("authorization") || device,
    // A session's token comes back bare; everything else under `response`.
    response: body.response === undefined ? body : record(body.response),
    errors: list(body.errors).map((e) => text(record(e).code)),
  };
}

/**
 * Apple's own sheet (Face ID), then Clerk: its ID token signs in the account it names, or makes
 * one, keeping the name Apple gives the first time only (Clerk's Native API, `oauth_token_apple`).
 */
async function withApple(store: Store) {
  // Asked at once, nothing awaited before it, as Apple's sheet needs the press.
  const nonce = base64url(crypto.getRandomValues(new Uint8Array(16)));
  let idToken = "";
  const name = { firstName: "", lastName: "" };
  try {
    const credential = await signInWithApple({ nonce });
    idToken = credential.idToken;
    name.firstName = credential.firstName;
    name.lastName = credential.lastName;
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    const code = (e as { code?: string; name?: string }).code ?? (e as { name?: string }).name ?? "";
    // Closed by the person, or replaced by another press: nothing to say.
    return refused(
      ["NetworkError", "NotAllowedError", "AbortError", "Cancelled", "canceled"].includes(code)
        ? ""
        : "server",
    );
  }
  if (idToken === "") return refused("server");
  try {
    let call = await clerkCall("", "/client/sign_ins", { strategy: "oauth_token_apple", token: idToken });
    if (text(record(call.response.first_factor_verification).status) === "transferable")
      call = await clerkCall(call.device, "/client/sign_ups", {
        transfer: "true",
        ...(text(name.firstName) ? { first_name: text(name.firstName) } : {}),
        ...(text(name.lastName) ? { last_name: text(name.lastName) } : {}),
      });
    return await innkeepFromClerk(call, store);
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return refused("unreachable");
  }
}

/**
 * Google, through Clerk: Google's page in the system browser (Google refuses sign-in inside an
 * app's own views), back to the app, then Clerk's session traded for the Innkeep's.
 */
async function withGoogle(store: Store) {
  const state = crypto.randomUUID();
  try {
    let call = await clerkCall("", "/client/sign_ins", {
      strategy: "oauth_google",
      redirect_url: `${CLERK_CALLBACK}?state=${state}`,
    });
    const page = text(record(call.response.first_factor_verification).external_verification_redirect_url);
    if (!call.ok || page === "") return refused("server");
    let returned: URL;
    try {
      returned = new URL(await openSignInPage({ url: page, callback: CLERK_CALLBACK }));
      if (returned.searchParams.get("state") !== state) return refused("server");
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      // Closed by the person: nothing to say.
      const code = (e as { code?: string; name?: string }).code ?? (e as { name?: string }).name ?? "";
      return refused(/cancel/i.test(code) ? "" : "unreachable");
    }
    const nonce = returned.searchParams.get("rotating_token_nonce") ?? "";
    call = await clerkCall(call.device, `/client/sign_ins/${text(call.response.id)}`, null, nonce);
    // Someone new: Clerk hands Google's account over to a sign-up.
    if (text(record(call.response.first_factor_verification).status) === "transferable")
      call = await clerkCall(call.device, "/client/sign_ups", { transfer: "true" });
    return await innkeepFromClerk(call, store);
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return refused("unreachable");
  }
}

/** Clerk's refusal, as the app says it. */
const clerkError = (codes: string[]) =>
  codes.includes("form_code_incorrect")
    ? "code"
    : codes.includes("verification_expired") || codes.includes("verification_failed")
      ? "code-expired"
      : codes.includes("form_param_format_invalid") || codes.includes("form_identifier_not_found")
        ? "email"
        : codes.includes("too_many_requests")
          ? "too-many"
          : "server";

/**
 * A finished Clerk sign-in or sign-up, traded for the Innkeep's own session: Clerk's session token
 * is handed to the Innkeep with a PKCE challenge, and the code it answers opens only with the
 * verifier kept here (web/server/clerk.ts).
 */
async function innkeepFromClerk(done: ClerkAnswer, store: Store) {
  if (!done.ok) return refused(clerkError(done.errors));
  const session = text(done.response.created_session_id);
  if (text(done.response.status) !== "complete" || session === "") return refused("server");
  const minted = await clerkCall(done.device, `/client/sessions/${session}/tokens`, {});
  const jwt = text(minted.response.jwt);
  if (!minted.ok || jwt === "") return refused("server");
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))),
  );
  const handed = await post(HOSTED, "/session/clerk/handoff", { token: jwt, challenge });
  const code = text(record(await handed.json().catch(() => null)).code);
  if (handed.status === 403) return refused("no-access");
  if (!handed.ok || code === "") return refused("server");
  const answer = await post(HOSTED, "/session/clerk/redeem", { code, verifier });
  const body = record(await answer.json().catch(() => null));
  const token = text(body.token);
  if (!answer.ok || token === "") return refused("server");
  store.set(SESSION, token);
  store.set(SERVER, HOSTED);
  return { ok: true, error: "", server: HOSTED, role: text(body.role) || "admin" };
}

/**
 * Where an address answers, and its answer. An address that sends its visitors on to another
 * (`innkeep.club` to `www.innkeep.club`) is followed here by hand, and the app keeps the address
 * it arrives at: a request redirected to another host loses its `Authorization` header on the
 * way, so every later one would arrive without its session and be shown the demo, or turned away.
 */
export async function settled(
  typed: string,
  send: (server: string, redirect: RequestRedirect) => Promise<Response>,
): Promise<{ server: string; answer: Response }> {
  let server = typed;
  for (let hop = 0; hop < 3; hop++) {
    const answer = await send(server, "manual");
    const moved = answer.status === 0 || (answer.status >= 300 && answer.status < 400);
    if (!moved) return { server, answer };
    const location = answer.headers.get("location") ?? "";
    const next = /^https?:\/\//i.test(location) ? origin(location) : null;
    // A redirect within the same address, or one a browser will not show, is the engine's to follow.
    if (!next || next === server) break;
    server = next;
  }
  return { server, answer: await send(server, "follow") };
}

/** Why an address had no answer for the app: an Innkeep from before accounts, or something else. */
async function kind(server: string): Promise<"outdated" | "not-innkeep"> {
  const seen = await fetch(`${server}${API}/session`, { credentials: "omit", exactTimeout: 15000 });
  const session = record(await seen.json().catch(() => null));
  return seen.status === 401 || typeof session.signedIn === "boolean" ? "outdated" : "not-innkeep";
}

/** Minor units as what a person types in an amount field: "612.50", "450". */
export const plain = (minor: number) => (minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2));

/** A month key ("2026-03", or a year "2026") in words. */
export function monthLabel(key: string, locale: string): string {
  const [year, month] = key.split("-").map(Number);
  if (!month) return key;
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** A share of one as a whole percentage. */
const share = (value: unknown) => Math.round(Math.min(1, Math.max(0, count(value))) * 100);

/** A stay as the screens show it. */
function stayOf(stay: Json, places: Map<number, Json>, locale: string, today: string, clashing: Set<number>) {
  const place = places.get(count(stay.propertyId));
  const checkIn = day(stay.checkIn);
  const checkOut = day(stay.checkOut);
  const paid = typeof stay.amount === "number";
  return {
    id: String(count(stay.id)),
    propertyId: String(count(stay.propertyId)),
    kind: stay.kind === "block" ? "block" : "reservation",
    guest: text(stay.guestName),
    property: text(place?.name),
    source: text(stay.source),
    checkIn,
    checkOut,
    nights: nights(checkIn, checkOut),
    guests: count(stay.guests),
    amount: paid ? money(count(stay.amount), text(place?.currency) || "EUR", locale) : "",
    typed: paid ? plain(count(stay.amount)) : "",
    code: text(stay.externalCode),
    notes: text(stay.notes),
    now: checkIn <= today,
    clash: clashing.has(count(stay.id)),
  };
}

/** Days the setup's live calendar shows, today first: four weeks, as on the web. */
export const SETUP_DAYS = 28;

/**
 * The setup's live calendar: the next four weeks from `today`, a lane per platform and a bar
 * per period its calendar brought in (dates and platform only, never a name), with the nights
 * taken counted once where the two overlap.
 */
export function setupCalendar(upcoming: Json[], today: string, locale = "en") {
  const start = DAY.test(today) ? today : dayKey(Date.now());
  const clamp = (n: number) => Math.min(SETUP_DAYS, Math.max(0, n));
  const bars = upcoming
    .map((row, i) => ({
      key: `${text(row.source)}-${text(row.checkIn)}-${i}`,
      lane: text(row.source),
      from: clamp(daysBetween(start, text(row.checkIn))),
      to: clamp(daysBetween(start, text(row.checkOut))),
    }))
    .filter((bar) => (bar.lane === "airbnb" || bar.lane === "booking") && bar.to > bar.from);
  const taken = new Set(
    bars.flatMap((bar) => Array.from({ length: bar.to - bar.from }, (_, i) => bar.from + i)),
  );
  // The first day of each week, as "14 Dec" / "14 déc.": a bare day number is a puzzle.
  const short = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const weeks = [0, 7, 14, 21].map((offset) => {
    const at = Date.parse(`${start}T00:00:00Z`) + offset * DAY_MS;
    return { key: dayKey(at), label: short.format(at) };
  });
  return { bars, nights: taken.size, weeks };
}

/**
 * The setup's months: every coming period the calendar links brought in (dates and platform,
 * never a name), from this month to the last that holds one, two at least. An Innkeep older
 * than this sends only the next four weeks.
 */
export function setupMonths(ahead: Json[], today: string, locale = "en") {
  const stays = ahead
    .map((row, i) => ({
      id: String(i + 1),
      propertyId: "1",
      // Drawn in the colour of where it came from, as the legend above says: Booking.com's link
      // calls its bookings "closed" too.
      kind: "reservation",
      source: text(row.source),
      checkIn: day(row.checkIn),
      checkOut: day(row.checkOut),
    }))
    .filter(
      (stay) => (stay.source === "airbnb" || stay.source === "booking") && stay.checkOut > stay.checkIn,
    );
  const months = monthGrids(stays as unknown as Shown[], today, locale);
  const last = stays.reduce((end, stay) => (stay.checkOut > end ? stay.checkOut : end), "");
  // The month a stay's last night is in: a departure on the 1st ends in the month before.
  const lastNight = last === "" ? "" : dayKey(Date.parse(`${last}T00:00:00Z`) - DAY_MS).slice(0, 7);
  const at = months.findIndex((month) => month.key === lastNight);
  const beyond = lastNight !== "" && months.length > 0 && lastNight > months[months.length - 1].key;
  const shown = beyond ? months.length : Math.max(2, at + 1);
  return months.slice(0, shown);
}

/** Days an invitation's strip shows, today first. */
const STRIP_DAYS = 14;

/**
 * What an invitation's countdown says: how many days until the next guests arrive, or, while
 * guests are staying, until they leave (what a cleaner waits for). Beside it, a two-week strip
 * from `today`, and where each stay lies on it.
 */
export function countdown(
  stays: { property: string; checkIn: string; checkOut: string; nights: number; now: boolean; key: string }[],
  today: string,
) {
  const start = DAY.test(today) ? Date.parse(`${today}T00:00:00Z`) : Date.now();
  const strip = Array.from({ length: STRIP_DAYS }, (_, i) => {
    const key = dayKey(start + i * DAY_MS);
    return { key, label: String(Number(key.slice(8))) };
  });
  const on = strip[0].key;
  const clamp = (n: number) => Math.min(STRIP_DAYS, Math.max(0, n));
  const placed = stays.map((stay) => ({
    ...stay,
    from: clamp(daysBetween(on, stay.checkIn)),
    to: clamp(daysBetween(on, stay.checkOut)),
  }));
  const first = placed[0];
  if (!first) return { stays: placed, soon: -1, leaving: false, soonAt: "", strip };
  const leaving = first.checkIn <= on;
  return {
    stays: placed,
    soon: Math.max(0, daysBetween(on, leaving ? first.checkOut : first.checkIn)),
    leaving,
    soonAt: first.property,
    strip,
  };
}

type Shown = ReturnType<typeof stayOf>;
/** How many months the calendar shows: this one and the twelve after it. */
export const MONTHS_SHOWN = 13;
const DAY_MS = 86_400_000;
const dayKey = (at: number) => new Date(at).toISOString().slice(0, 10);

/**
 * The calendar: this month through the same month next year (thirteen months,
 * as far as Airbnb and Booking.com open their calendars), a cell per day and a mark per
 * place taken that night, named by where it was booked. Weeks start on Monday.
 * Each place also keeps a lane of its own down the months, so a stay reads as one
 * slab across its nights: where it starts, where it ends, and violet where two overlap.
 */
export function monthGrids(stays: Shown[], today: string, locale: string) {
  if (!DAY.test(today)) return [];
  const [year, month] = today.split("-").map(Number);
  const tag = locale === "fr" ? "fr-FR" : "en-GB";
  const narrow = new Intl.DateTimeFormat(tag, { weekday: "narrow", timeZone: "UTC" });
  // 2024-01-01 was a Monday.
  const weekdays = Array.from({ length: 7 }, (_, i) => narrow.format(new Date(Date.UTC(2024, 0, 1 + i))));
  const places = [...new Set(stays.map((stay) => String(stay.propertyId ?? "")))]
    .sort((a, b) => Number(a) - Number(b))
    .slice(0, 4);
  // Who holds a place on a night: nobody, one stay, or two that should not both be there.
  // A year of nights is asked about several times each, so each answer is kept.
  const seen = new Map<string, { who: string; tone: string }>();
  const held = (place: string, date: string) => {
    const at = `${place}|${date}`;
    const known = seen.get(at);
    if (known) return known;
    const answer = holder(place, date);
    seen.set(at, answer);
    return answer;
  };
  const holder = (place: string, date: string) => {
    const there = stays.filter(
      (stay) => String(stay.propertyId ?? "") === place && stay.checkIn <= date && date < stay.checkOut,
    );
    const [only] = there;
    return {
      who: there.map((stay) => stay.id).join("+"),
      tone:
        there.length === 0 ? "" : there.length > 1 ? "clash" : only.kind === "block" ? "block" : only.source,
    };
  };
  const lanesOn = (at: number) =>
    places.map((place) => {
      const night = held(place, dayKey(at));
      return {
        key: place,
        tone: night.tone,
        start: night.tone !== "" && held(place, dayKey(at - DAY_MS)).who !== night.who,
        end: night.tone !== "" && held(place, dayKey(at + DAY_MS)).who !== night.who,
      };
    });
  type Lane = ReturnType<typeof lanesOn>[number];
  return Array.from({ length: MONTHS_SHOWN }, (_, ahead) => {
    const first = Date.UTC(year, month - 1 + ahead, 1);
    const key = dayKey(first).slice(0, 7);
    const lead = (new Date(first).getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(year, month + ahead, 0)).getUTCDate();
    const blanks = Array.from({ length: lead }, (_, i) => ({
      key: `${key}-blank-${i}`,
      day: 0,
      date: "",
      today: false,
      past: false,
      marks: [] as string[],
      lanes: [] as Lane[],
    }));
    const cells = Array.from({ length: days }, (_, i) => {
      const date = dayKey(first + i * DAY_MS);
      return {
        key: date,
        day: i + 1,
        date,
        today: date === today,
        past: date < today,
        marks: stays
          .filter((stay) => stay.checkIn <= date && date < stay.checkOut)
          .map((stay) => (stay.kind === "block" ? "block" : stay.source))
          .slice(0, 4),
        lanes: lanesOn(first + i * DAY_MS),
      };
    });
    return { key, label: monthLabel(key, locale), weekdays, cells: [...blanks, ...cells] };
  });
}

function installation(store: Store): string {
  const kept = store.get(INSTALLATION);
  if (kept) return kept;
  const made = crypto.randomUUID();
  store.set(INSTALLATION, made);
  return made;
}

/** Each source as Exact 2 called it: its arguments as one list, then the store and the native modules. */
type Legacy = {
  [S in Source]: (
    args: Args<S>,
    store: Store,
    storage: unknown,
    native: Native,
  ) => Result<S> | Promise<Result<S>>;
};

const sources: Legacy = {
  // Signing in with an account: the session comes back as a token, kept in the keychain.
  signIn: async ([typed, email, password], store): Promise<Result<"signIn">> => {
    const asked = typed === "" ? HOSTED : origin(typed);
    if (!asked) return refused("address");
    if (!EMAIL.test(email)) return refused("email");
    try {
      const { server, answer } = await settled(asked, (at, redirect) =>
        post(at, "/session/native", { email, password }, redirect),
      );
      if (answer.status === 401) return refused("password");
      if (answer.status === 429) return refused("too-many");
      // An address that answers, but not as an Innkeep with accounts.
      if (answer.status === 404 || answer.status === 405) return refused(await kind(server));
      const body = record(await answer.json().catch(() => null));
      const token = text(body.token);
      if (!answer.ok || token === "") return refused("server");
      store.set(SESSION, token);
      store.set(SERVER, server);
      return { ok: true, error: "", server, role: text(body.role) || "admin" };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return refused("unreachable");
    }
  },

  // Looking around: the sample data an Innkeep shows whoever is not signed in, where it offers any.
  openDemo: async ([typed], store): Promise<Result<"openDemo">> => {
    const asked = typed === "" ? HOSTED : origin(typed);
    if (!asked) return refused("address");
    try {
      const { server, answer: seen } = await settled(asked, (at, redirect) =>
        fetch(`${at}${API}/session`, { credentials: "omit", redirect, exactTimeout: 15000 }),
      );
      const session = record(await seen.json().catch(() => null));
      if (seen.status === 401) return refused("no-demo");
      if (!seen.ok || typeof session.signedIn !== "boolean") return refused("not-innkeep");
      if (session.demo !== true) return refused("no-demo");
      store.forget(SESSION);
      store.set(SERVER, server);
      return { ok: true, error: "", server, role: "demo" };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return refused("unreachable");
    }
  },

  // RevenueCat's Customer Center; where it did not open, the view opens Apple's subscriptions page.
  customerCenter: async (
    [key, customer, locale],
    _store,
    _storage,
    native,
  ): Promise<Result<"customerCenter">> => ({
    ok: await customerCenterShown(native, key, customer, locale),
    error: "",
  }),

  // The phone stops being told about bookings first, while the session still opens the Innkeep.
  // The film of the Safari steps, then Safari. Where nothing opened, the view opens the guide as a link.
  showGuide: async ([url, locale], _store, _storage, native): Promise<Result<"showGuide">> => ({
    ok: await guideShown(native, url, locale),
    error: "",
  }),

  // One of the host's own reservations pages, in Safari. Where nothing opened, the view opens the Innkeep.
  showPage: async ([url], _store, _storage, native): Promise<Result<"showPage">> => ({
    ok: await pageShown(native, url),
    error: "",
  }),

  signOut: async (_args, store): Promise<Result<"signOut">> => {
    const server = store.get(SERVER);
    // Both are best effort and independent: asked together, the wait is one request, not two.
    if (server) await Promise.all([forgetPushToken(server, store), forgetLiveToken(server, store)]);
    store.forget(PUSH);
    store.forget(LIVE);
    store.forget(SESSION);
    store.forget(SERVER);
    return { ok: true, error: "" };
  },

  // Alerts on: the phone's push address, exchanged for Expo's token, handed to the Innkeep.
  registerPush: async (
    [server, deviceToken, sandbox, locale, sound],
    store,
  ): Promise<Result<"registerPush">> => {
    // Not allowed yet, or not a phone: nothing to hand over, and nothing wrong.
    if (!deviceToken) return { ok: false, error: "" };
    const { data: token } = await getExpoPushTokenAsync(
      { apple: { deviceToken, appId: manifest.app.id, installationId: installation(store) } },
      { extra: { eas: { projectId: EAS_PROJECT } } },
      { development: sandbox || APNS_SANDBOX === "1" },
    );
    const sent = await write(server, store, "/push-device", "PUT", {
      token,
      locale: locale === "fr" ? "fr" : "en",
      // The sound picked on this phone (one the app carries, the phone's own, or none).
      sound,
    });
    if (sent.ok) store.set(PUSH, token);
    return sent;
  },

  forgetPush: async ([server], store): Promise<Result<"forgetPush">> => {
    await forgetPushToken(server, store);
    return { ok: true, error: "" };
  },

  // The day on the Lock Screen: the Innkeep is told how to start it here, and again whenever
  // Apple's tokens or the activity on screen change.
  registerLive: async ([server, activities, locale], store): Promise<Result<"registerLive">> => {
    const body = liveRegistration(activities, locale, APNS_SANDBOX === "1");
    // Apple has given no token yet: nothing to hand over, and nothing wrong.
    if (!body) return { ok: false, error: "" };
    // A token Apple replaced: the Innkeep drops the one it had.
    const before = store.get(LIVE);
    if (before && before !== body.startToken) await forgetLiveToken(server, store);
    try {
      const response = await ask(server, store, "/live-activity", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      if (response.ok) {
        store.set(LIVE, body.startToken);
        return { ok: true, error: "" };
      }
      // This Innkeep has no key for Apple's push service; an older one does not know the address.
      if (response.status === 501 || response.status === 404) return { ok: false, error: "unavailable" };
      return { ok: false, error: reason(response.status) };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return { ok: false, error: "unreachable" };
    }
  },

  forgetLive: async ([server], store): Promise<Result<"forgetLive">> => {
    await forgetLiveToken(server, store);
    return { ok: true, error: "" };
  },

  loadOverview: async ([server, locale], store): Promise<Result<"loadOverview">> => {
    const body = await read(server, store, "/overview");
    // A phone signed in before the widget existed: let the widget know where to ask.
    if (store.get(SERVER) !== server) store.set(SERVER, server);
    const currency = text(body.currency) || "EUR";
    const month = list(body.months)[0];
    return {
      server,
      turns: list(body.places).map((place) => turnOf(place, day(body.today))),
      properties: count(body.properties),
      arrivingToday: count(body.arrivingToday),
      occupancy: Math.min(1, Math.max(0, count(body.occupancy))),
      urgent: count(body.urgent),
      net: month ? money(count(month.net), currency, locale) : "",
      upcoming: list(body.upcoming).map((stay) => ({
        id: String(count(stay.id)),
        property: text(stay.property),
        guest: text(stay.guest),
        // A Booking.com closed period, for a host who only linked that calendar: an older Innkeep
        // sends only guest stays.
        source: text(stay.source),
        kind: stay.kind === "block" ? "block" : "reservation",
        checkIn: day(stay.checkIn),
        checkOut: day(stay.checkOut),
      })),
    };
  },

  // What a host must do on a computer before the phone has anything to show: their places, the
  // Chrome extension, and a first read of their bookings. The app waits for all three.
  loadSetup: async ([server, today, locale], store, _storage, native): Promise<Result<"loadSetup">> => {
    const [places, extension, freshness] = await Promise.all([
      read(server, store, "/properties"),
      read(server, store, "/extension"),
      read(server, store, "/freshness"),
    ]);
    const state = text(record(extension.status).state);
    const safari = safariOn(native);
    // The place being set up: the last one added, as on the web's guide.
    const place = list(places.properties).reduce<Json | null>(
      (last, item) => (last === null || count(item.id) > count(last.id) ? item : last),
      null,
    );
    const links = list(places.listings).filter((listing) => text(listing.icalUrl) !== "");
    const linkedOn = (channel: string) =>
      place !== null &&
      links.some((listing) => listing.channel === channel && count(listing.propertyId) === count(place.id));
    // What its calendars brought in. An Innkeep older than the live calendar answers without it.
    const summary =
      place === null
        ? {}
        : record(record(await read(server, store, `/setup/${count(place.id)}`).catch(() => null)).summary);
    return {
      ...safari,
      ...setupCalendar(list(summary.upcoming), today, locale),
      months: setupMonths(list(summary.ahead ?? summary.upcoming), today, locale),
      server,
      places: place !== null,
      place: place === null ? "" : String(count(place.id)),
      placeName: place === null ? "" : text(place.name),
      linked: links.length > 0,
      airbnb: linkedOn("airbnb"),
      booking: linkedOn("booking"),
      airbnbFound: count(record(summary.found).airbnb),
      bookingFound: count(record(summary.found).booking),
      bookingClosed: count(record(summary.closed).booking),
      extension: state === "ready" || state === "outdated",
      synced: list(freshness.sources).some(
        (source) => source.kind === "reservations" && count(source.at) > 0,
      ),
      // Where the guide is on the web, to send to the host's computer.
      guide: `${server === HOSTED_BEFORE ? HOSTED : server}/extension`,
    };
  },

  // New and cancelled reservations since the last ones the host saw on this phone (`after`, counted
  // in the space `seen`). A phone that has seen none of this space gets only where to start from.
  loadNews: async ([server, seen, after, lang], store): Promise<Result<"loadNews">> => {
    const locale = lang === "fr" ? "fr" : "en";
    const at = `${server}#`;
    const since = seen.startsWith(at) ? `&after=${after}&space=${seen.slice(at.length)}` : "";
    const body = await read(server, store, `/news?lang=${locale}${since}`);
    return {
      server,
      space: `${at}${count(body.space)}`,
      last: count(body.last),
      items: list(body.notifications).map((item) => ({
        id: count(item.id),
        kind: text(item.kind),
        dates: item.dates === true,
        gone: item.gone === true,
        title: text(item.title),
        body: text(item.body),
        // A finished stay has no page here any more: its line opens the list of stays.
        stay: count(item.stayId) > 0 && item.over !== true ? String(count(item.stayId)) : "",
      })),
    };
  },

  // The extension's screen under More: what the Innkeep last heard from it, from any browser, and
  // on an iPhone whose app carries it, whether the Safari one has said it is on.
  loadExtension: async ([server], store, _storage, native): Promise<Result<"loadExtension">> => {
    const answer = await read(server, store, "/extension");
    const status = record(answer.status);
    const home = server === HOSTED_BEFORE ? HOSTED : server;
    return {
      ...safariOn(native),
      server,
      state: text(status.state) || "missing",
      at: count(status.at),
      guide: `${home}/extension`,
      // What the extension's settings ask for, to copy now or send to a computer: the Innkeep's
      // public address, and the space's own token (empty where this Innkeep has none).
      address: text(answer.origin) || home,
      token: text(answer.token),
    };
  },

  // Guest names the calendar links could not bring, for Today's sync button. Nothing to say while
  // the Innkeep has not heard from the extension: Today's card for it comes first.
  loadMissingNames: async ([server], store, _storage, native): Promise<Result<"loadMissingNames">> => {
    const [freshness, body] = await Promise.all([
      read(server, store, "/freshness"),
      read(server, store, "/stays"),
    ]);
    const heard = freshness.extension === "ready" || freshness.extension === "outdated";
    const now = Date.now();
    const page = (channel: string) => text(list(body.links).find((link) => link.channel === channel)?.href);
    return {
      ...safariOn(native),
      ...missingNames(heard ? list(freshness.sources) : [], list(body.stays), now, dayKey(now)),
      ...calendarLinks(list(freshness.sources), now),
      server,
      airbnbPage: page("airbnb"),
      bookingPage: page("booking"),
    };
  },

  // The step that cannot be skipped: at least one calendar link, read straight away by the Innkeep.
  // A host with no place yet gets one with the links, under `name`, which they can change later.
  linkCalendars: async ([server, place, name, airbnb, booking], store): Promise<Result<"linkCalendars">> => {
    const sent = { airbnb: airbnb.trim(), booking: booking.trim() };
    if (sent.airbnb === "" && sent.booking === "") return { ok: false, error: "empty" };
    try {
      let id = place;
      if (id === "") {
        const made = await ask(server, store, "/properties", {
          method: "POST",
          body: JSON.stringify({ name }),
        });
        if (!made.ok) return { ok: false, error: reason(made.status) };
        id = String(count(record(await made.json().catch(() => null)).id));
      }
      const response = await ask(server, store, `/setup/${encodeURIComponent(id)}/calendars`, {
        method: "PUT",
        body: JSON.stringify(sent),
      });
      if (!response.ok) return { ok: false, error: reason(response.status) };
      const body = record(await response.json().catch(() => null));
      return body.unreadable === true ? { ok: false, error: "unreadable" } : { ok: true, error: "" };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return { ok: false, error: "unreachable" };
    }
  },

  // Who is signed in here, and as what: decides which screens the app offers.
  loadMe: async ([server], store): Promise<Result<"loadMe">> => {
    const body = await read(server, store, "/session");
    const member = record(body.member);
    const signedIn = body.signedIn === true;
    // Whether this space decides who may sign up: only the host's own does.
    const settings =
      signedIn && body.role === "admin" ? await read(server, store, "/settings").catch(() => ({})) : {};
    return {
      server,
      signedIn,
      role: signedIn ? text(body.role) || "admin" : "demo",
      name: text(member.name),
      email: text(member.email),
      hostSpace: record(settings).hostSpace === true,
    };
  },

  loadStays: async ([server, locale, today], store): Promise<Result<"loadStays">> => {
    const [body, places] = await Promise.all([
      read(server, store, "/stays"),
      read(server, store, "/properties"),
    ]);
    const properties = new Map(list(places.properties).map((place) => [count(place.id), place]));
    const clashing = new Set(Array.isArray(body.conflicts) ? body.conflicts.map(count) : []);
    const items = list(body.stays)
      .filter((stay) => day(stay.checkIn) !== "" && day(stay.checkOut) > today)
      .map((stay) => stayOf(stay, properties, locale, today, clashing));
    return {
      server,
      places: list(places.properties).map((place) => ({
        id: String(count(place.id)),
        name: text(place.name),
      })),
      items,
      months: monthGrids(items, today, locale),
    };
  },

  // Cancelled guest stays of the last year, newest first: kept, and left out of every figure.
  loadCancelled: async ([server, locale, today], store): Promise<Result<"loadCancelled">> => {
    const [body, places] = await Promise.all([
      read(server, store, "/stays/cancelled"),
      read(server, store, "/properties"),
    ]);
    const properties = new Map(list(places.properties).map((place) => [count(place.id), place]));
    return {
      server,
      places: [],
      months: [],
      items: list(body.stays)
        .filter((stay) => day(stay.checkIn) !== "")
        .map((stay) => stayOf(stay, properties, locale, today, new Set()))
        .sort((a, b) => (a.checkIn < b.checkIn ? 1 : -1)),
    };
  },

  loadCleaning: async ([server, lang], store): Promise<Result<"loadCleaning">> => {
    const body = await read(server, store, "/cleaning");
    const today = day(body.today);
    const names = new Map(list(body.properties).map((place) => [count(place.id), text(place.name)]));
    const arrivals = new Map(
      list(body.properties).map((place) => [count(place.id), text(place.checkInTime)]),
    );
    return {
      server,
      today,
      places: list(body.properties)
        .filter((place) => place.cleaningEnabled !== false)
        .map((place) => ({ id: String(count(place.id)), name: text(place.name) })),
      cleaners: list(body.cleaners).map((cleaner) => ({
        id: String(count(cleaner.id)),
        name: text(cleaner.name),
        phone: text(cleaner.phone),
      })),
      items: list(body.schedule)
        // What is left to do, and what was done or skipped from today on: the past is the web app's business.
        .filter((item) => day(item.date) !== "")
        .filter((item) => day(item.date) >= today || item.status === "pending")
        .slice(0, 40)
        .map((item) => {
          const propertyId = count(item.propertyId);
          const date = day(item.date);
          const status = item.status === "done" || item.status === "skipped" ? item.status : "pending";
          const request = REQUESTS.includes(text(item.request)) ? text(item.request) : "none";
          const cleaner = record(item.cleaner);
          const from = text(item.from);
          const ask = cleaningAsk(
            {
              cleaner: text(cleaner.name),
              place: names.get(propertyId) ?? "",
              date,
              from,
              until: item.sameDay === true ? (arrivals.get(propertyId) ?? "") : "",
            },
            lang,
          );
          return {
            key: `${propertyId}-${date}`,
            propertyId: String(propertyId),
            property: names.get(propertyId) ?? "",
            date,
            from,
            sameDay: item.sameDay === true,
            status,
            done: status === "done",
            late: date < today,
            manual: item.kind === "manual",
            cleaner: text(cleaner.name),
            phone: text(cleaner.phone),
            request,
            // The one status the host sees: done, else where the request to the cleaner stands.
            step: status === "done" ? "done" : request,
            ask: smsLink(text(cleaner.phone), ask),
            guest: text(record(item.after).guestName),
            next: text(record(item.next).guestName),
            nextOn: day(record(item.next).checkIn),
            notes: text(item.notes),
            segs: cleaningSegs(item, arrivals.get(propertyId) ?? ""),
          };
        }),
    };
  },

  // The months around this one, the costs counted against them and the loans.
  loadRevenue: async ([server, locale], store): Promise<Result<"loadRevenue">> => {
    const body = await read(server, store, "/revenue?back=2&ahead=3");
    const currency = text(body.currency) || "EUR";
    const current = text(body.current);
    const names = new Map(list(body.properties).map((place) => [count(place.id), text(place.name)]));
    const euros = (value: unknown) => money(count(value), currency, locale);
    return {
      server,
      months: list(body.summaries).map((month) => ({
        key: text(month.month),
        label: monthLabel(text(month.month), locale),
        net: euros(month.net),
        gross: euros(count(month.gross) + count(month.estimated)),
        costs: euros(month.charges),
        // What the costs take out of what came in, for the bar under the two figures.
        costShare: costShare(count(month.charges), count(month.gross) + count(month.estimated)),
        occupancy: share(month.occupancy),
        arrivals: count(month.arrivals),
        current: text(month.month) === current,
        loss: count(month.net) < 0,
      })),
      // The last finished month, when it left money after costs and had guests: the good news
      // the App Store rating prompt waits for (mobile/docs/store/RATINGS.md).
      goodMonth: goodMonth(list(body.summaries), current),
      places: list(body.properties).map((place) => ({ id: String(count(place.id)), name: text(place.name) })),
      costs: list(body.charges).map((charge) => ({
        id: String(count(charge.id)),
        label: text(charge.label),
        frequency: text(charge.frequency),
        property: charge.propertyId == null ? "" : (names.get(count(charge.propertyId)) ?? ""),
        // A percentage is kept in basis points, an amount in cents.
        amount: charge.frequency === "percent" ? `${count(charge.amount) / 100}%` : euros(charge.amount),
        // The cost as its form shows it to be changed: every figure as typed, the rest kept as set.
        category: text(charge.category) || "other",
        typed: typed(charge.amount),
        propertyId: charge.propertyId == null ? "" : String(count(charge.propertyId)),
        appliesTo: text(charge.appliesTo) || "all",
        startsOn: text(charge.startsOn),
        endsOn: text(charge.endsOn),
      })),
      loans: list(body.loans).map((loan) => ({
        id: String(count(loan.id)),
        label: text(loan.label),
        borrowed: euros(loan.principal),
        months: count(loan.months),
        // The loan as its form shows it to be changed, as the web's does: amounts, the rate and the years as typed.
        principal: typed(loan.principal),
        rate: String(count(loan.rate) / 100),
        years: String(Math.round((count(loan.months) / 12) * 1000) / 1000),
        payment: loan.payment == null ? "" : typed(loan.payment),
        insurance: count(loan.insurance) > 0 ? typed(loan.insurance) : "",
        propertyId: loan.propertyId == null ? "" : String(count(loan.propertyId)),
        startsOn: text(loan.startsOn),
      })),
    };
  },

  // What Innkeep's rules say to fix, most pressing first.
  loadTips: async ([server, locale], store): Promise<Result<"loadTips">> => {
    const body = await read(server, store, `/suggestions?locale=${locale === "fr" ? "fr" : "en"}`);
    return {
      server,
      dismissed: count(body.dismissed),
      items: list(body.active).map((tip) => ({
        key: text(tip.key),
        title: text(tip.title),
        body: text(tip.body),
        urgent: tip.severity === "urgent",
      })),
    };
  },

  // Each place, and how its calendars on the platforms are doing.
  loadPlaces: async ([server, locale], store): Promise<Result<"loadPlaces">> => {
    const body = await read(server, store, "/properties");
    const feeds = list(body.listings);
    return {
      server,
      items: list(body.properties).map((place) => ({
        id: String(count(place.id)),
        name: text(place.name),
        address: text(place.address),
        guests: count(place.maxGuests),
        bedrooms: count(place.bedrooms),
        bathrooms: count(place.bathrooms),
        // The base price is whole units of the currency, not cents.
        price: money(count(place.basePrice) * 100, text(place.currency) || "EUR", locale),
        checkIn: text(place.checkInTime),
        checkOut: text(place.checkOutTime),
        rules: text(place.houseRules),
        feeds: feeds
          .filter((feed) => count(feed.propertyId) === count(place.id) && text(feed.icalUrl) !== "")
          .map((feed) => ({
            channel: text(feed.channel),
            syncedAt: count(feed.lastSyncedAt),
            error: text(feed.lastSyncError),
          })),
      })),
    };
  },

  // What guests wrote, newest first.
  loadReviews: async ([server, locale], store): Promise<Result<"loadReviews">> => {
    const [body, places] = await Promise.all([
      read(server, store, "/reviews"),
      read(server, store, "/properties"),
    ]);
    const names = new Map(list(places.properties).map((place) => [count(place.id), text(place.name)]));
    return {
      server,
      items: list(body.reviews)
        .map((review) => ({
          id: String(count(review.id)),
          author: text(review.author),
          property: names.get(count(review.propertyId)) ?? "",
          source: text(review.source),
          rating:
            typeof review.rating === "number"
              ? `${new Intl.NumberFormat(locale).format(review.rating)} / ${count(review.scale) || 5}`
              : "",
          score: typeof review.rating === "number" ? new Intl.NumberFormat(locale).format(review.rating) : "",
          scale: String(count(review.scale) || 5),
          on: text(review.reviewedOn),
          when: reviewedOn(text(review.reviewedOn), locale),
          title: text(review.title),
          body: text(review.body),
          // The server sends the row as stored, where it is `negative`.
          disliked: text(review.negative) || text(review.dislike),
        }))
        .sort((a, b) => (a.on < b.on ? 1 : -1)),
    };
  },

  // The nightly prices each platform shows for one place, where they have been read.
  loadPricing: async ([server, propertyId, locale], store): Promise<Result<"loadPricing">> => {
    const places = list((await read(server, store, "/properties")).properties);
    const chosen = places.find((place) => String(count(place.id)) === propertyId) ?? places[0];
    const options = places.map((place) => ({ id: String(count(place.id)), name: text(place.name) }));
    if (!chosen) return { server, propertyId: "", places: options, airbnb: "", booking: "", nights: [] };
    const body = record((await read(server, store, `/pricing?property=${count(chosen.id)}`)).pricing);
    const currency = text(chosen.currency) || "EUR";
    const price = (value: unknown) => (typeof value === "number" ? money(value, currency, locale) : "");
    const summary = record(body.summary);
    return {
      server,
      propertyId: String(count(chosen.id)),
      places: options,
      airbnb: price(record(summary.airbnb).average),
      booking: price(record(summary.booking).average),
      nights: list(body.nights)
        .filter((night) => typeof night.airbnb === "number" || typeof night.booking === "number")
        .slice(0, 60)
        .map((night) => ({
          date: day(night.date),
          airbnb: price(night.airbnb),
          booking: price(night.booking),
          gap: typeof night.gap === "number" && night.gap !== 0 ? price(Math.abs(night.gap)) : "",
        })),
    };
  },

  // Who has access, who was invited and, in the host's own space, who asked for an account.
  loadPeople: async ([server], store): Promise<Result<"loadPeople">> => {
    const [body, session] = await Promise.all([
      read(server, store, "/members"),
      read(server, store, "/session"),
    ]);
    const mine = count(record(session.member).id);
    return {
      server,
      members: list(body.members).map((member) => ({
        id: String(count(member.id)),
        name: text(member.name),
        email: text(member.email),
        role: text(member.role),
        me: count(member.id) === mine,
      })),
      invites: list(body.invitations).map((invite) => ({
        id: String(count(invite.id)),
        email: text(invite.email),
        role: text(invite.role),
      })),
    };
  },

  setCleaning: ([server, propertyId, date, status], store): Promise<Result<"setCleaning">> =>
    write(server, store, `/cleanings/${encodeURIComponent(propertyId)}/${encodeURIComponent(date)}`, "PUT", {
      status,
    }),

  // A cleaning's one status, as the web stores it: done keeps the request; any other step is
  // where the request stands, and the cleaning is still to do.
  setStep: ([server, propertyId, date, step], store): Promise<Result<"setStep">> =>
    write(
      server,
      store,
      `/cleanings/${encodeURIComponent(propertyId)}/${encodeURIComponent(date)}`,
      "PUT",
      step === "done" ? { status: "done" } : { status: "pending", request: step },
    ),

  // Where the request to the cleaner stands: not asked, message sent, waiting, confirmed or refused.
  setRequest: ([server, propertyId, date, request], store): Promise<Result<"setRequest">> =>
    write(server, store, `/cleanings/${encodeURIComponent(propertyId)}/${encodeURIComponent(date)}`, "PUT", {
      request,
    }),

  // A cleaning no departure asks for: after an owner's stay, before a first guest.
  addCleaning: ([server, propertyId, date, notes], store): Promise<Result<"addCleaning">> =>
    write(server, store, "/cleanings", "POST", { propertyId: Number(propertyId), date, notes }),

  removeCleaning: ([server, propertyId, date], store, _storage, native): Promise<Result<"removeCleaning">> =>
    erase(native, server, store, `/cleanings/${encodeURIComponent(propertyId)}/${encodeURIComponent(date)}`),

  // A stay or blocked dates the host adds, or changes. A platform's booking keeps its dates.
  saveStay: (
    [server, id, propertyId, kind, guestName, checkIn, checkOut, amount, notes],
    store,
  ): Promise<Result<"saveStay">> =>
    id === ""
      ? write(server, store, "/stays", "POST", {
          propertyId: Number(propertyId),
          kind,
          guestName,
          checkIn,
          checkOut,
          amount,
          notes,
        })
      : write(server, store, `/stays/${encodeURIComponent(id)}`, "PUT", {
          guestName,
          checkIn,
          checkOut,
          amount,
          notes,
        }),

  deleteStay: ([server, id], store, _storage, native): Promise<Result<"deleteStay">> =>
    erase(native, server, store, `/stays/${encodeURIComponent(id)}`),

  // A cost added, or changed: what the form does not show (the channels, the dates) goes back as it was.
  saveCost: (
    [server, id, label, category, frequency, amount, propertyId, appliesTo, startsOn, endsOn],
    store,
  ): Promise<Result<"saveCost">> => {
    const fields = { label, category, frequency, amount, appliesTo, propertyId, startsOn, endsOn };
    return id === ""
      ? write(server, store, "/charges", "POST", fields)
      : write(server, store, `/charges/${encodeURIComponent(id)}`, "PUT", fields);
  },

  deleteCost: ([server, id], store, _storage, native): Promise<Result<"deleteCost">> =>
    erase(native, server, store, `/charges/${encodeURIComponent(id)}`),

  // A loan added, or its terms changed. A bank's table imported on the web stays as it is.
  saveLoan: (
    [server, id, label, principal, rate, years, payment, insurance, propertyId, startsOn],
    store,
  ): Promise<Result<"saveLoan">> => {
    const fields = { label, principal, rate, years, payment, insurance, propertyId, startsOn };
    return id === ""
      ? write(server, store, "/loans", "POST", fields)
      : write(server, store, `/loans/${encodeURIComponent(id)}`, "PUT", fields);
  },

  deleteLoan: ([server, id], store, _storage, native): Promise<Result<"deleteLoan">> =>
    erase(native, server, store, `/loans/${encodeURIComponent(id)}`),

  dismissTip: ([server, key], store): Promise<Result<"dismissTip">> =>
    write(server, store, "/suggestions/dismiss", "POST", { key }),

  restoreTips: ([server], store): Promise<Result<"restoreTips">> =>
    write(server, store, "/suggestions/restore", "POST", {}),

  // Reads the calendar links again: all of them now, or only when the last read is over ten minutes old.
  readCalendars: async ([server, force], store): Promise<Result<"readCalendars">> => {
    try {
      const response = await ask(server, store, "/sync", {
        method: "POST",
        body: JSON.stringify({ onlyIfStale: !force }),
      });
      if (!response.ok) return { ok: false, error: reason(response.status), synced: false };
      return { ok: true, error: "", synced: record(await response.json().catch(() => null)).synced === true };
    } catch {
      return { ok: false, error: "server", synced: false };
    }
  },

  // Reads every calendar link again, now.
  syncNow: ([server], store): Promise<Result<"syncNow">> => write(server, store, "/sync", "POST", {}),

  // An invitation is a link the host sends themselves: Innkeep sends no email.
  invite: async ([server, email, role], store): Promise<Result<"invite">> => {
    try {
      const response = await ask(server, store, "/invitations", {
        method: "POST",
        body: JSON.stringify({ email, role }),
      });
      const token = text(record(await response.json().catch(() => null)).token);
      if (!response.ok || token === "") return { ok: false, error: reason(response.status), link: "" };
      return { ok: true, error: "", link: `${server}/join?token=${encodeURIComponent(token)}` };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return { ok: false, error: "unreachable", link: "" };
    }
  },

  revokeInvite: ([server, id], store, _storage, native): Promise<Result<"revokeInvite">> =>
    erase(native, server, store, `/invitations/${encodeURIComponent(id)}`),

  setRole: ([server, id, role], store): Promise<Result<"setRole">> =>
    write(server, store, `/members/${encodeURIComponent(id)}`, "PUT", { role }),

  removeMember: ([server, id], store, _storage, native): Promise<Result<"removeMember">> =>
    erase(native, server, store, `/members/${encodeURIComponent(id)}`),

  // Signing in to the hosted Innkeep with Apple or Google, through Clerk: the provider's own sheet
  // opens over the app (Google's in the system browser, as Google asks), then Clerk's session is
  // traded for the Innkeep's.
  signInWithProvider: async ([provider], store): Promise<Result<"signInWithProvider">> =>
    provider === "apple" ? withApple(store) : withGoogle(store),

  // A 6-digit code by e-mail: Clerk signs in the address it knows, and makes an account for one it
  // does not. What comes back is kept by the sheet until the code is typed.
  sendSignInCode: async ([typed]): Promise<Result<"sendSignInCode">> => {
    const email = typed.trim();
    const no = (error: string) => ({ ok: false, error, attempt: "" });
    if (!EMAIL.test(email)) return no("email");
    try {
      const signIn = await clerkCall("", "/client/sign_ins", { identifier: email });
      if (signIn.ok) {
        const factor = list(signIn.response.supported_first_factors)
          .map(record)
          .find((f) => f.strategy === "email_code");
        if (!factor) return no("server");
        const id = text(signIn.response.id);
        const sent = await clerkCall(signIn.device, `/client/sign_ins/${id}/prepare_first_factor`, {
          strategy: "email_code",
          email_address_id: text(factor.email_address_id),
        });
        if (!sent.ok) return no(clerkError(sent.errors));
        return { ok: true, error: "", attempt: JSON.stringify({ kind: "in", id, device: sent.device }) };
      }
      if (!signIn.errors.includes("form_identifier_not_found")) return no(clerkError(signIn.errors));
      const signUp = await clerkCall(signIn.device, "/client/sign_ups", { email_address: email });
      if (!signUp.ok) return no(clerkError(signUp.errors));
      const id = text(signUp.response.id);
      const sent = await clerkCall(signUp.device, `/client/sign_ups/${id}/prepare_verification`, {
        strategy: "email_code",
      });
      if (!sent.ok) return no(clerkError(sent.errors));
      return { ok: true, error: "", attempt: JSON.stringify({ kind: "up", id, device: sent.device }) };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return no("unreachable");
    }
  },

  checkSignInCode: async ([attempt, code], store): Promise<Result<"checkSignInCode">> => {
    const kept = record(JSON.parse(attempt || "{}"));
    const id = text(kept.id);
    if (id === "") return refused("server");
    try {
      const call = await clerkCall(
        text(kept.device),
        kept.kind === "up"
          ? `/client/sign_ups/${id}/attempt_verification`
          : `/client/sign_ins/${id}/attempt_first_factor`,
        { strategy: "email_code", code: code.trim() },
      );
      if (!call.ok) return refused(clerkError(call.errors));
      return await innkeepFromClerk(call, store);
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return refused("unreachable");
    }
  },

  // Where this phone runs the app: the system browser's sign-in and the App Store are the phone's.
  // The App Clip is the same app under another name: it sells nothing and offers the full app.
  appHost: async (_args, _store, _storage, native): Promise<Result<"appHost">> => ({
    // Exact 3 has no exactHost(): the web build runs the data code beside a document, a phone does not.
    native: typeof document === "undefined",
    clip: await inClip(native),
  }),

  // What an invitation link offers: a place in a space and its role, or a new password for the
  // member it names. Always the hosted Innkeep's: it is the only address the app and its App Clip
  // open links for (web/server/apple-links.ts).
  loadInvitation: async ([token]): Promise<Result<"loadInvitation">> => {
    const none = { token, ok: false, error: "", role: "", email: "", reset: "", ...countdown([], "") };
    if (token === "") return { ...none, error: "invitation" };
    const at = `${HOSTED}${API}/invitations/${encodeURIComponent(token)}`;
    let offer: Response;
    let shown: Response | null;
    try {
      // The link's next two stays come beside it: the rental and the dates, never a guest's name.
      [offer, shown] = await Promise.all([
        fetch(at, { credentials: "omit", exactTimeout: 15000 }),
        fetch(`${at}/stays`, { credentials: "omit", exactTimeout: 15000 }).catch(() => null),
      ]);
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return { ...none, error: "unreachable" };
    }
    if (offer.status === 404) return { ...none, error: "invitation" };
    if (offer.status === 429) return { ...none, error: "too-many" };
    const body = record(await offer.json().catch(() => null));
    if (!offer.ok) return { ...none, error: "server" };
    const read = shown?.ok ? record(await shown.json().catch(() => null)) : {};
    const stays = list(read.stays)
      .filter((stay) => day(stay.checkIn) !== "" && day(stay.checkOut) !== "")
      .slice(0, 2)
      .map((stay) => ({
        key: `${day(stay.checkIn)}-${text(stay.property)}`,
        property: text(stay.property),
        checkIn: day(stay.checkIn),
        checkOut: day(stay.checkOut),
        nights: count(stay.nights),
        now: stay.now === true,
      }));
    return {
      token,
      ok: true,
      error: "",
      role: text(body.role) === "admin" ? "admin" : "visitor",
      // An admin may leave the address out, or write a name there: only an address is offered.
      email: EMAIL.test(text(body.email)) ? text(body.email) : "",
      reset: text(record(body.reset).name),
      // The server's day, so the count agrees with the stays it read; the phone's if it sent none.
      ...countdown(stays, day(read.today) || localDay(Date.now())),
    };
  },

  // Following the link: the invitation becomes a member (or the member has a new password), and
  // the session comes back as a token, kept in the keychain as a sign-in keeps it. Kept by the
  // App Clip, it is the full app's too once that is installed (Apple shares the clip's keychain).
  acceptInvite: async ([token, name, email, password], store): Promise<Result<"acceptInvite">> => {
    try {
      const answer = await post(HOSTED, `/invitations/${encodeURIComponent(token)}/native`, {
        ...(name === "" && email === "" ? {} : { name, email }),
        password,
      });
      if (answer.status === 429) return refused("too-many");
      const body = record(await answer.json().catch(() => null));
      if (answer.status === 400) return refused(joinRefusal(text(body.error)));
      const session = text(body.token);
      if (!answer.ok || session === "") return refused("server");
      store.set(SESSION, session);
      store.set(SERVER, HOSTED);
      return { ok: true, error: "", server: HOSTED, role: text(body.role) || "visitor" };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return refused("unreachable");
    }
  },

  // The App Store's offer of the full app, over the App Clip (SKOverlay). Nowhere else to show it.
  showFullApp: async (_args, _store, _storage, native): Promise<Result<"showFullApp">> => {
    if (!native?.available) return { ok: false, error: "" };
    try {
      return { ok: record(await native.later({ ask: "full-app" })).ok === true, error: "" };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return { ok: false, error: "" };
    }
  },

  // The hosted Innkeep's subscription: free on an Innkeep that runs its own, else a trial, paid or over.
  loadPlan: async ([server], store): Promise<Result<"loadPlan">> => {
    const body = await read(server, store, "/billing");
    const state = text(body.state);
    return {
      server,
      enabled: body.enabled === true,
      state: ["free", "trial", "paid", "expired"].includes(state) ? state : "free",
      daysLeft: count(body.daysLeft),
      paidUntil: count(body.paidUntil) > 0 ? dayKey(count(body.paidUntil)) : "",
      through: text(body.paidThrough),
      ending: body.ending === true,
      storeKey: text(record(body.appStore).key),
      customer: text(record(body.appStore).customer),
    };
  },

  // What the App Store sold, handed to the Innkeep and only then finished: Apple hands an
  // unfinished one over again at every launch, so a purchase made offline still arrives.
  deliverPurchases: async ([server], store): Promise<Result<"deliverPurchases">> => {
    let delivered = 0;
    let error = "";
    for (const bought of await unfinishedPurchases()) {
      if (bought.purchaseState !== "purchased") continue;
      const jws = bought.apple?.jwsRepresentation ?? "";
      if (bought.itemId !== MONTHLY || jws === "") {
        // Nothing this app sells: finished so it stops coming back.
        await acknowledge({ purchaseToken: bought.purchaseToken }).catch(() => undefined);
        continue;
      }
      const sent = await write(server, store, "/billing/apple", "POST", { jws });
      if (!sent.ok) {
        error = sent.error;
        continue;
      }
      await acknowledge({ purchaseToken: bought.purchaseToken }).catch(() => undefined);
      delivered += 1;
    }
    return { ok: error === "", error, delivered };
  },

  // A new password signs the session again: the new token replaces the one in the keychain.
  changePassword: async ([server, current, password], store): Promise<Result<"changePassword">> => {
    try {
      const response = await ask(server, store, "/account/password/native", {
        method: "PUT",
        body: JSON.stringify({ current, password }),
      });
      const token = text(record(await response.json().catch(() => null)).token);
      if (response.status === 400) return { ok: false, error: "current" };
      if (response.status === 404) return { ok: false, error: "outdated" };
      if (!response.ok || token === "") return { ok: false, error: reason(response.status) };
      store.set(SESSION, token);
      return { ok: true, error: "" };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return { ok: false, error: "unreachable" };
    }
  },

  // The store, the lock and the rating prompt: module operations the screens read as resources.
  storeProducts: async (): Promise<Result<"storeProducts">> => await getDetails({ itemIds: [MONTHLY] }),
  shopStatus: async (): Promise<Result<"shopStatus">> => await purchasesStatus(),
  purchaseQueue: async (): Promise<Result<"purchaseQueue">> => await unfinishedPurchases(),
  reviewStatus: async (): Promise<Result<"reviewStatus">> => await storeReviewStatus(),
  lockAbility: async (): Promise<Result<"lockAbility">> => await canAuthenticate(),
  identityStatus: async (): Promise<Result<"identityStatus">> => await identityCapabilities(),
  iconStatus: async (): Promise<Result<"iconStatus">> => await appIcon(),
  powerStatus: async (): Promise<Result<"powerStatus">> => await powerState(),
  // Exact 3 asks for leave only when alerts are turned on, and cannot say beforehand.
  pushPermission: async (): Promise<Result<"pushPermission">> => ({ available: true, state: "prompt" }),
};

/** Exact 3 calls one named export per source, with its arguments as they are. */
function exported<S extends Source>(source: S): TypeScriptSources[S] {
  const legacy = sources[source] as (
    args: unknown[],
    store: Store,
    storage: unknown,
    native: Native,
  ) => unknown;
  return ((...args: unknown[]) => legacy(args, keptStore(), null, appNative())) as TypeScriptSources[S];
}

// The Home and Lock Screen widgets' refreshes (app.json `widgets[].refresh`).
export const monthWidget = async (date: number) => [{ date, props: await monthFigures(keptStore(), date) }];
export const nextWidget = async (date: number) => await nextFigures(keptStore(), date);
export const aheadWidget = async (date: number) => [{ date, props: await aheadFigures(keptStore()) }];
export const payoutWidget = async (date: number) => [
  { date, props: await keptFigures(keptStore(), "payout") },
];
export const afterCostsWidget = async (date: number) => [
  { date, props: await keptFigures(keptStore(), "costs") },
];
export const afterLoanWidget = async (date: number) => [
  { date, props: await keptFigures(keptStore(), "loan") },
];

export const acceptInvite = exported("acceptInvite");
export const addCleaning = exported("addCleaning");
export const appHost = exported("appHost");
export const changePassword = exported("changePassword");
export const customerCenter = exported("customerCenter");
export const deleteCost = exported("deleteCost");
export const deleteLoan = exported("deleteLoan");
export const deleteStay = exported("deleteStay");
export const deliverPurchases = exported("deliverPurchases");
export const dismissTip = exported("dismissTip");
export const forgetLive = exported("forgetLive");
export const forgetPush = exported("forgetPush");
export const invite = exported("invite");
export const linkCalendars = exported("linkCalendars");
export const loadCancelled = exported("loadCancelled");
export const loadCleaning = exported("loadCleaning");
export const loadExtension = exported("loadExtension");
export const loadInvitation = exported("loadInvitation");
export const loadMe = exported("loadMe");
export const loadOverview = exported("loadOverview");
export const loadPeople = exported("loadPeople");
export const loadPlaces = exported("loadPlaces");
export const loadPlan = exported("loadPlan");
export const loadPricing = exported("loadPricing");
export const loadRevenue = exported("loadRevenue");
export const loadReviews = exported("loadReviews");
export const loadSetup = exported("loadSetup");
export const loadStays = exported("loadStays");
export const loadTips = exported("loadTips");
export const lockAbility = exported("lockAbility");
export const checkSignInCode = exported("checkSignInCode");
export const loadMissingNames = exported("loadMissingNames");
export const loadNews = exported("loadNews");
export const readCalendars = exported("readCalendars");
export const sendSignInCode = exported("sendSignInCode");
export const setStep = exported("setStep");
export const showPage = exported("showPage");
export const signInWithProvider = exported("signInWithProvider");
export const identityStatus = exported("identityStatus");
export const iconStatus = exported("iconStatus");
export const powerStatus = exported("powerStatus");
export const openDemo = exported("openDemo");
export const purchaseQueue = exported("purchaseQueue");
export const pushPermission = exported("pushPermission");
export const registerLive = exported("registerLive");
export const registerPush = exported("registerPush");
export const removeCleaning = exported("removeCleaning");
export const removeMember = exported("removeMember");
export const restoreTips = exported("restoreTips");
export const reviewStatus = exported("reviewStatus");
export const revokeInvite = exported("revokeInvite");
export const saveCost = exported("saveCost");
export const saveLoan = exported("saveLoan");
export const saveStay = exported("saveStay");
export const setCleaning = exported("setCleaning");
export const setRequest = exported("setRequest");
export const setRole = exported("setRole");
export const shopStatus = exported("shopStatus");
export const showFullApp = exported("showFullApp");
export const showGuide = exported("showGuide");
export const signIn = exported("signIn");
export const signInWithClerk = exported("signInWithClerk");
export const signOut = exported("signOut");
export const storeProducts = exported("storeProducts");
export const syncNow = exported("syncNow");
