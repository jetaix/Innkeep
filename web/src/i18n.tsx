import { use, useSyncExternalStore } from "react";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, LOCALES, type Locale } from "@/i18n/config";
import { createFormat, type Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { common } from "@/i18n/messages/common";
import { demo } from "@/i18n/messages/demo";
import { withFrenchSpaces } from "@/i18n/typography";

/**
 * The words of the interface, in the host's language.
 *
 * The language is the host's own choice if they made one (a cookie, so the
 * server can read it too), otherwise the first language their browser asks
 * for that Innkeep speaks.
 *
 * The shell's words come with the app. Every other area of
 * `src/i18n/messages` is downloaded the first time a page asks for it, so
 * the calendar's text is not paid for on the overview. A route names its
 * areas twice: in its loader with `loadMessages`, so the text downloads
 * beside the data, and in its components with `useI18n`.
 */
const AREAS = {
  overview: () => import("@/i18n/messages/overview").then((file) => file.overview),
  calendar: () => import("@/i18n/messages/calendar").then((file) => file.calendar),
  reservations: () => import("@/i18n/messages/reservations").then((file) => file.reservations),
  cleaning: () => import("@/i18n/messages/cleaning").then((file) => file.cleaning),
  revenue: () => import("@/i18n/messages/revenue").then((file) => file.revenue),
  pricing: () => import("@/i18n/messages/pricing").then((file) => file.pricing),
  insights: () => import("@/i18n/messages/insights").then((file) => file.insights),
  assistant: () => import("@/i18n/messages/assistant").then((file) => file.assistant),
  reviews: () => import("@/i18n/messages/reviews").then((file) => file.reviews),
  properties: () => import("@/i18n/messages/properties").then((file) => file.properties),
  preview: () => import("@/i18n/messages/preview").then((file) => file.preview),
  similar: () => import("@/i18n/messages/similar").then((file) => file.similar),
  setup: () => import("@/i18n/messages/setup").then((file) => file.setup),
  settings: () => import("@/i18n/messages/settings").then((file) => file.settings),
  data: () => import("@/i18n/messages/data").then((file) => file.data),
  extension: () => import("@/i18n/messages/extension").then((file) => file.extension),
  auth: () => import("@/i18n/messages/auth").then((file) => file.auth),
  marketing: () => import("@/i18n/messages/marketing").then((file) => file.marketing),
  alternatives: () => import("@/i18n/messages/alternatives").then((file) => file.alternatives),
  guides: () => import("@/i18n/messages/guides").then((file) => file.guides),
  ai: () => import("@/i18n/messages/ai").then((file) => file.ai),
  design: () => import("@/i18n/messages/design").then((file) => file.design),
  privacy: () => import("@/i18n/messages/privacy").then((file) => file.privacy),
  mobile: () => import("@/i18n/messages/mobile").then((file) => file.mobile),
  handoff: () => import("@/i18n/messages/handoff").then((file) => file.handoff),
  billing: () => import("@/i18n/messages/billing").then((file) => file.billing),
  messages: () => import("@/i18n/messages/messages").then((file) => file.messages),
  shortcuts: () => import("@/i18n/messages/shortcuts").then((file) => file.shortcuts),
} satisfies { [A in keyof Messages]?: () => Promise<Record<Locale, Messages[A]>> };

/** An area that is downloaded when first needed. */
export type Area = keyof typeof AREAS;
type Both<A extends Area> = Record<Locale, Messages[A]>;

const ready = new Map<Area, Both<Area>>();
const loading = new Map<Area, Promise<Both<Area>>>();

function load<A extends Area>(area: A): Promise<Both<A>> {
  let promise = loading.get(area);
  if (!promise) {
    promise = (AREAS[area]() as Promise<Both<Area>>).then((loaded) => {
      const both = withFrenchSpaces(loaded);
      ready.set(area, both);
      return both;
    });
    loading.set(area, promise);
  }
  return promise as Promise<Both<A>>;
}

/** Starts downloading the text of these areas. Call it from a route's loader. */
export function loadMessages(...areas: Area[]): Promise<unknown> {
  return Promise.all(areas.map(load));
}

/**
 * The words of areas that have finished loading, for code outside a
 * component: a route's `head`, which runs after its loader has waited for
 * `loadMessages`.
 */
export function readMessages<A extends Area>(...areas: A[]): Pick<Messages, A> {
  const locale = currentLocale();
  const m: Record<string, unknown> = {};
  for (const area of areas) {
    const both = ready.get(area);
    if (!both) throw new Error(`The "${area}" texts are not loaded: wait for loadMessages("${area}") first`);
    m[area] = both[locale];
  }
  return m as Pick<Messages, A>;
}

const listeners = new Set<() => void>();

/** The language in use right now, for code outside a component (a route's loader). */
export function currentLocale(): Locale {
  // The static pages are written in the default language; the browser then switches if it must.
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  const chosen = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]+)`))?.[1];
  if (isLocale(chosen)) return chosen;
  for (const tag of navigator.languages) {
    const match = LOCALES.find((locale) => locale === tag.slice(0, 2).toLowerCase());
    if (match) return match;
  }
  return DEFAULT_LOCALE;
}

/** Remembers the host's language for a year and redraws the page in it. */
export function setLocale(locale: Locale) {
  // oxlint-disable-next-line unicorn/no-document-cookie -- the Cookie Store API is not in every browser Innkeep supports
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  document.documentElement.lang = locale;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, currentLocale, () => DEFAULT_LOCALE);
}

const formats = new Map<Locale, Format>();
function formatFor(locale: Locale): Format {
  let format = formats.get(locale);
  if (!format) {
    format = createFormat(locale);
    formats.set(locale, format);
  }
  return format;
}

type Shell = Pick<Messages, "common" | "demo">;
const shell = { common: withFrenchSpaces(common), demo: withFrenchSpaces(demo) };

/**
 * Everything a component needs to speak the host's language: `m` holds the
 * words (the shell's, plus the areas named), `fmt` writes dates and amounts.
 * Waits, inside the nearest `<Suspense>`, for an area that is still on its way.
 */
export function useI18n<A extends Area = never>(
  ...areas: A[]
): { locale: Locale; fmt: Format; m: Shell & Pick<Messages, A> } {
  const locale = useLocale();
  const m: Record<string, unknown> = { common: shell.common[locale], demo: shell.demo[locale] };
  for (const area of areas) {
    const both = (ready.get(area) ?? use(load(area))) as Both<A>;
    m[area] = both[locale];
  }
  return { locale, fmt: formatFor(locale), m: m as Shell & Pick<Messages, A> };
}

// The page's own language, for assistive technology and hyphenation.
if (typeof document !== "undefined") document.documentElement.lang = currentLocale();
