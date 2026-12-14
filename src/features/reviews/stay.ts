/**
 * The line a platform writes about a guest's stay ("4 nuits, décembre 2025,
 * Couple", "Stayed about a week") is copied in the language the page was read
 * in, which need not be the host's. These are the parts Innkeep recognises in
 * English and French, so the card can say them again in the host's language.
 * A part it does not recognise is kept as written. Pure, so it is unit tested.
 */

export const TRIPS = [
  "oneNight",
  "fewNights",
  "aboutWeek",
  "overWeek",
  "couple",
  "family",
  "kids",
  "friends",
  "group",
  "solo",
  "business",
  "pet",
] as const;
export type Trip = (typeof TRIPS)[number];

export type StayPart =
  | { kind: "nights"; nights: number; month: string | null }
  | { kind: "month"; month: string }
  | { kind: "trip"; trip: Trip }
  | { kind: "text"; text: string };

const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  janvier: 1,
  janv: 1,
  february: 2,
  feb: 2,
  février: 2,
  fevrier: 2,
  févr: 2,
  fevr: 2,
  march: 3,
  mar: 3,
  mars: 3,
  april: 4,
  apr: 4,
  avril: 4,
  avr: 4,
  may: 5,
  mai: 5,
  june: 6,
  jun: 6,
  juin: 6,
  july: 7,
  jul: 7,
  juillet: 7,
  juil: 7,
  august: 8,
  aug: 8,
  août: 8,
  aout: 8,
  september: 9,
  sep: 9,
  sept: 9,
  septembre: 9,
  october: 10,
  oct: 10,
  octobre: 10,
  november: 11,
  nov: 11,
  novembre: 11,
  december: 12,
  dec: 12,
  décembre: 12,
  decembre: 12,
  déc: 12,
};

// Checked in order: the first that matches names the part.
const TRIP_WORDS: [Trip, RegExp][] = [
  ["oneNight", /^(stayed )?(one|1) night$|^séjour d'une nuit$|^une nuit$/],
  ["fewNights", /\b(a few nights|quelques nuits)\b/],
  ["overWeek", /\b(more than|over) a week\b|\bplus d'une semaine\b/],
  ["aboutWeek", /\babout a week\b|\benviron une semaine\b/],
  ["kids", /\bwith (kids|children)\b|\bavec (des|ses) enfants\b/],
  ["pet", /\bwith a pet\b|\bavec un animal\b/],
  ["friends", /\b(group of )?friends\b|\bgroupe d'amis\b|\bentre amis\b/],
  ["group", /^(group|group trip|groupe|voyage en groupe|en groupe)$/],
  ["family", /^(family|famille|en famille)\b/],
  ["couple", /^(couple|en couple)$/],
  ["solo", /\bsolo\b|\bvoyageu(r|se) (individuel(le)?|seul(e)?)\b/],
  ["business", /\bbusiness\b|\baffaires\b/],
];

/** "décembre 2025", "Dec 2025" → "2025-12"; null when the text is not a month and a year. */
function monthYear(text: string): string | null {
  const match = /^(\p{L}+)\.?\s+((?:19|20)\d{2})$/u.exec(text);
  const month = match ? MONTHS[match[1]] : undefined;
  return match && month ? `${match[2]}-${String(month).padStart(2, "0")}` : null;
}

export function stayParts(stay: string): StayPart[] {
  const parts: StayPart[] = [];
  for (const raw of stay.split(/\s*[,·]\s*/)) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const plain = text.toLowerCase().replace(/[’‘]/g, "'");
    const nights = /^(\d{1,3}) (nights?|nuits?)$/.exec(plain);
    const month = monthYear(plain);
    const trip = TRIP_WORDS.find(([, words]) => words.test(plain))?.[0];
    const last = parts.at(-1);
    if (nights) parts.push({ kind: "nights", nights: Number(nights[1]), month: null });
    // "4 nights, December 2025" reads as one part: "4 nights in December 2025".
    else if (month && last?.kind === "nights" && !last.month) last.month = month;
    else if (month) parts.push({ kind: "month", month });
    else if (trip) parts.push({ kind: "trip", trip });
    else parts.push({ kind: "text", text });
  }
  return parts;
}
