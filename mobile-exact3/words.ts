/*
 * Dates, numbers and money in the app's two languages, written out by hand: the iPhone's
 * TypeScript runtime under Exact 3 has no `Intl`. Each function gives what `Intl` gave for
 * en-GB and fr-FR before, so the screens and widgets read the same.
 */

export type Lang = "en" | "fr";

/** French puts a narrow no-break space between thousands and before `%`, `€` and the like. */
const THIN = "\u202f";
const NBSP = "\u00a0";

const MONTHS_LONG = {
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  fr: [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
  ],
} as const;
const MONTHS_SHORT = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
} as const;
// Monday first, as both languages' calendars are laid out.
const WEEKDAYS_LONG = {
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  fr: ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"],
} as const;
const WEEKDAYS_SHORT = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  fr: ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."],
} as const;
const WEEKDAYS_NARROW = {
  en: ["M", "T", "W", "T", "F", "S", "S"],
  fr: ["L", "M", "M", "J", "V", "S", "D"],
} as const;

/** "fr", "fr-FR", "fr_CA" are French; anything else is English. */
export const langOf = (locale: string): Lang => (/^fr\b/i.test(locale) ? "fr" : "en");

/** A UTC instant's parts: the app's dates are days, kept at midnight UTC. */
function parts(at: number | Date) {
  const d = typeof at === "number" ? new Date(at) : at;
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    weekday: (d.getUTCDay() + 6) % 7,
  };
}

const pick = <T>(list: readonly T[], i: number): T => list.at(i) as T;

export const monthLong = (lang: Lang, month: number) =>
  pick(lang === "fr" ? MONTHS_LONG.fr : MONTHS_LONG.en, month);
export const monthShort = (lang: Lang, month: number) =>
  pick(lang === "fr" ? MONTHS_SHORT.fr : MONTHS_SHORT.en, month);
export const weekdayNarrow = (lang: Lang, weekday: number) =>
  pick(lang === "fr" ? WEEKDAYS_NARROW.fr : WEEKDAYS_NARROW.en, weekday);
const weekdayLong = (lang: Lang, weekday: number) =>
  pick(lang === "fr" ? WEEKDAYS_LONG.fr : WEEKDAYS_LONG.en, weekday);
const weekdayShort = (lang: Lang, weekday: number) =>
  pick(lang === "fr" ? WEEKDAYS_SHORT.fr : WEEKDAYS_SHORT.en, weekday);

/** "7 Dec 2026" / "7 déc. 2026". */
export function dayMonthYear(lang: Lang, at: number | Date): string {
  const p = parts(at);
  return `${p.day} ${monthShort(lang, p.month)} ${p.year}`;
}

/** "December 2026" / "décembre 2026". */
export function monthYear(lang: Lang, at: number | Date): string {
  const p = parts(at);
  return `${monthLong(lang, p.month)} ${p.year}`;
}

/** "14 Dec" / "14 déc.". */
export function dayMonth(lang: Lang, at: number | Date): string {
  const p = parts(at);
  return `${p.day} ${monthShort(lang, p.month)}`;
}

/** "Monday 7 December" / "lundi 7 décembre". */
export function weekdayDayMonthLong(lang: Lang, at: number | Date): string {
  const p = parts(at);
  return `${weekdayLong(lang, p.weekday)} ${p.day} ${monthLong(lang, p.month)}`;
}

/** "Mon 7 Dec" / "lun. 7 déc.". */
export function weekdayDayMonth(lang: Lang, at: number | Date): string {
  const p = parts(at);
  return `${weekdayShort(lang, p.weekday)} ${p.day} ${monthShort(lang, p.month)}`;
}

/** A number with grouped thousands and at most `maxDigits` decimals (at least `minDigits`). */
export function number(value: number, lang: Lang, maxDigits = 3, minDigits = 0): string {
  const negative = value < 0;
  const scale = 10 ** maxDigits;
  const rounded = Math.round(Math.abs(value) * scale) / scale;
  let [whole, fraction = ""] = rounded.toFixed(maxDigits).split(".");
  fraction = fraction.replace(/0+$/, "");
  while (fraction.length < minDigits) fraction += "0";
  const group = lang === "fr" ? THIN : ",";
  whole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const shown = fraction ? `${whole}${lang === "fr" ? "," : "."}${fraction}` : whole;
  return negative && rounded !== 0 ? `-${shown}` : shown;
}

/** 0.42 as "42%" / "42 %" (a no-break space before %, as fr-FR writes it). */
export const percent = (share: number, lang: Lang) =>
  `${number(Math.round(share * 100), lang, 0)}${lang === "fr" ? `${NBSP}%` : "%"}`;

const SIGNS = new Map<string, { en: string; fr: string }>([
  ["EUR", { en: "€", fr: "€" }],
  ["GBP", { en: "£", fr: "£GB" }],
  ["USD", { en: "US$", fr: "$US" }],
]);

/** An amount in a currency: "€1,234.50" / "1 234,50 €"; `digits` decimals at most. */
export function currency(
  value: number,
  code: string,
  lang: Lang,
  digits: number,
  minDigits = digits,
): string {
  const upper = code.toUpperCase();
  const signs = SIGNS.get(upper);
  const sign = signs ? (lang === "fr" ? signs.fr : signs.en) : upper;
  const amount = number(Math.abs(value), lang, digits, minDigits);
  const minus = value < 0 && amount.replace(/[^1-9]/g, "") !== "" ? "-" : "";
  if (lang === "fr") return `${minus}${amount}${NBSP}${sign}`;
  return /^[A-Z]{3}$/.test(sign) ? `${minus}${sign}${NBSP}${amount}` : `${minus}${sign}${amount}`;
}
