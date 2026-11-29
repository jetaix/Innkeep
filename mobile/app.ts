import type { Answer, Result, Sources, Store } from "./app.contract.d.ts";

/*
 * The data module: every request the screens make to the host's own Innkeep
 * (the API in `web/server`). The view never sees the session: it is kept in
 * the phone's keychain and sent as a bearer token.
 *
 * Innkeep is self-hosted, so its address is typed by the host: any https
 * origin, or http for one on the home network.
 */
const SESSION = "session";
/** The Innkeep's address, kept beside the session so that the widget, which has no screen state, can ask it. */
const SERVER = "server";
export const grants = [
  "net.fetch https:",
  "net.fetch http:",
  `secret.keep ${SESSION}`,
  `secret.keep ${SERVER}`,
].join("\n");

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
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: unknown): string => (typeof value === "string" && DAY.test(value) ? value : "");

function ask(server: string, store: Store, path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = store.get(SESSION);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (init.body != null) headers.set("content-type", "application/json");
  return fetch(`${server}${API}${path}`, { ...init, headers, credentials: "omit", exactTimeout: 15000 });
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

/** A write: done, or the reason in a word the view translates. */
async function write(server: string, store: Store, path: string, method: string, body: unknown) {
  try {
    const response = await ask(server, store, path, { method, body: JSON.stringify(body) });
    if (response.ok) return { ok: true, error: "" };
    return {
      ok: false,
      error: response.status === 401 ? "signed-out" : response.status === 403 ? "demo" : "server",
    };
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return { ok: false, error: "unreachable" };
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

/** Nights between two day keys. */
export function nights(checkIn: string, checkOut: string): number {
  const span = Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  return Number.isFinite(span) && span > 0 ? Math.round(span / 86_400_000) : 0;
}

/** Minor units as money, in the language on screen. Whole amounts drop their cents. */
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

/** The widget's words, in the phone's language: a widget reads no strings of its own. */
const WIDGET = {
  en: {
    after: "after costs",
    booked: (share: string) => `${share} of nights booked`,
    signIn: "Open Innkeep to connect it",
    unavailable: "Open Innkeep to see it",
  },
  fr: {
    after: "après frais",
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
  const words = /^fr\b/i.test(locale) ? WIDGET.fr : WIDGET.en;
  const heading = (month: Date) => {
    const name = new Intl.DateTimeFormat(locale, { month: "long" }).format(month);
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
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
      net: money(Math.round(count(body.net) / 100) * 100, text(body.currency) || "EUR", locale),
      netLabel: words.after,
      occupancy: share,
      occupancyLabel: words.booked(
        new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(share),
      ),
      ready: true,
    };
  } catch (e) {
    if ((e as { code?: string }).code === "bake") throw e;
    return empty(e instanceof Refused && e.reason === "signed-out" ? words.signIn : words.unavailable);
  }
}

const sources: Sources = {
  // Signing in: is an Innkeep there, and are these the email and password of an account on it.
  signIn: async ([typed, email, password], store): Promise<Result<"signIn">> => {
    const refused = (error: string) => ({ ok: false, error, server: "" });
    const server = origin(typed);
    if (!server) return refused("address");
    try {
      const seen = await fetch(`${server}${API}/session`, { credentials: "omit", exactTimeout: 15000 });
      const session = record(await seen.json().catch(() => null));
      // With no demo offered, an Innkeep answers 401 here: it is one all the same.
      if (seen.status !== 401 && typeof session.signedIn !== "boolean") return refused("not-innkeep");
      // Nothing typed: a public demo, where one is offered, opens to read.
      if (email === "" && password === "" && session.demo === true) {
        store.forget(SESSION);
        store.set(SERVER, server);
        return { ok: true, error: "", server };
      }
      if (email === "" || password === "") return refused("password-needed");
      const answer = await fetch(`${server}${API}/session/native`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "omit",
        exactTimeout: 15000,
      });
      if (answer.status === 401) return refused("password");
      if (answer.status === 429) return refused("too-many");
      if (answer.status === 404) return refused("outdated");
      const token = text(record(await answer.json().catch(() => null)).token);
      if (!answer.ok || token === "") return refused("server");
      store.set(SESSION, token);
      store.set(SERVER, server);
      return { ok: true, error: "", server };
    } catch (e) {
      if ((e as { code?: string }).code === "bake") throw e;
      return refused("unreachable");
    }
  },

  signOut: (_args, store): Result<"signOut"> => {
    store.forget(SESSION);
    store.forget(SERVER);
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
      properties: count(body.properties),
      arrivingToday: count(body.arrivingToday),
      occupancy: Math.min(1, Math.max(0, count(body.occupancy))),
      urgent: count(body.urgent),
      net: month ? money(count(month.net), currency, locale) : "",
      upcoming: list(body.upcoming).map((stay) => ({
        id: String(count(stay.id)),
        property: text(stay.property),
        guest: text(stay.guest),
        checkIn: day(stay.checkIn),
        checkOut: day(stay.checkOut),
      })),
    };
  },

  loadStays: async ([server, locale, today], store): Promise<Result<"loadStays">> => {
    const [body, places] = await Promise.all([
      read(server, store, "/stays"),
      read(server, store, "/properties"),
    ]);
    const properties = new Map(list(places.properties).map((place) => [count(place.id), place]));
    const clashing = new Set(Array.isArray(body.conflicts) ? body.conflicts.map(count) : []);
    return {
      server,
      items: list(body.stays)
        .filter(
          (stay) => stay.kind === "reservation" && day(stay.checkIn) !== "" && day(stay.checkOut) > today,
        )
        .map((stay) => {
          const place = properties.get(count(stay.propertyId));
          const checkIn = day(stay.checkIn);
          const checkOut = day(stay.checkOut);
          return {
            id: String(count(stay.id)),
            guest: text(stay.guestName),
            property: text(place?.name),
            source: text(stay.source),
            checkIn,
            checkOut,
            nights: nights(checkIn, checkOut),
            guests: count(stay.guests),
            amount:
              typeof stay.amount === "number"
                ? money(stay.amount, text(place?.currency) || "EUR", locale)
                : "",
            code: text(stay.externalCode),
            notes: text(stay.notes),
            now: checkIn <= today,
            clash: clashing.has(count(stay.id)),
          };
        }),
    };
  },

  loadCleaning: async ([server], store): Promise<Result<"loadCleaning">> => {
    const body = await read(server, store, "/cleaning");
    const today = day(body.today);
    const names = new Map(list(body.properties).map((place) => [count(place.id), text(place.name)]));
    return {
      server,
      items: list(body.schedule)
        // What is left to do, and what was done today: the past is the web app's business.
        .filter((item) => item.status !== "skipped" && day(item.date) !== "")
        .filter((item) => day(item.date) >= today || item.status === "pending")
        .slice(0, 40)
        .map((item) => {
          const propertyId = count(item.propertyId);
          const date = day(item.date);
          return {
            key: `${propertyId}-${date}`,
            propertyId: String(propertyId),
            property: names.get(propertyId) ?? "",
            date,
            from: text(item.from),
            sameDay: item.sameDay === true,
            done: item.status === "done",
            late: date < today,
            cleaner: text(record(item.cleaner).name),
            guest: text(record(item.after).guestName),
          };
        }),
    };
  },

  monthWidget: async ([date], store): Promise<Result<"monthWidget">> => [
    { date, props: await monthFigures(store, date) },
  ],

  setCleaned: ([server, propertyId, date, done], store): Promise<Result<"setCleaned">> =>
    write(server, store, `/cleanings/${encodeURIComponent(propertyId)}/${encodeURIComponent(date)}`, "PUT", {
      status: done ? "done" : "pending",
    }),
};

export const answer: Answer = (source, args, store, storage, native) =>
  sources[source](args, store, storage, native);
