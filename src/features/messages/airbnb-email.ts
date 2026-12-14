/**
 * Reads the email Airbnb sends a host when a guest writes ("Nouveau message",
 * template MESSAGING_NEW_MESSAGE_EMAIL_DIGEST): who wrote, what they wrote
 * (and the original, when Airbnb translated it), the stay it is about, and the
 * address a reply goes to. Airbnb passes an email reply to that address on to
 * the guest, as its footer says ("Vous pouvez également répondre directement à
 * cet e-mail").
 *
 * Pure: it takes the parts of the email and returns what it found, or null
 * when the email is not a guest message. The French layout is checked against
 * a real email; the English words are Airbnb's usual ones and are matched the
 * same way.
 */

export type AirbnbMessage = {
  author: string;
  /** How Airbnb labels the author: "Responsable de la réservation", "Hôte"… */
  role: string;
  /** The message as the host reads it (Airbnb's translation when there is one). */
  text: string;
  /** What the guest wrote, when Airbnb translated it; otherwise null. */
  original: string | null;
  /** Written by the host or a co-host, as a digest also repeats those. */
  fromHost: boolean;
};

export type AirbnbMessageEmail = {
  /** Airbnb's conversation number, from the "Reply" link. */
  threadId: string;
  /** The address a reply goes to, one per conversation: …@reply.airbnb.com. */
  replyTo: string;
  /** The listing's number on Airbnb (`/rooms/<id>`), when the email shows it. */
  listingId: string | null;
  /** The guest's first name as Airbnb shows it; null when only the host or a co-host wrote. */
  guestName: string | null;
  checkIn: string | null;
  checkOut: string | null;
  messages: AirbnbMessage[];
};

export type EmailParts = {
  from: string;
  replyTo: string | null;
  text: string;
  /** The X-Template header, when the email still has it. */
  template?: string | null;
};

const REPLY_DOMAIN = /@reply\.airbnb\.com$/i;
const REPLY_LABEL = /^(Répondre|Reply|Responder|Rispondi|Antworten|Responder ao)$/i;
const TRANSLATED =
  /^(Traduit automatiquement|Translated automatically|Automatically translated|Traducido automáticamente|Tradotto automaticamente|Automatisch übersetzt)/i;
const HOST_ROLE =
  /^(Hôte|Co-hôte|Host|Co-host|Coanfitrión|Anfitrión|Gastgeber|Co-Gastgeber|Host \/ Co-host)$/i;
const CHECK_IN_LABEL = /^(Arrivée|Check-in|Llegada|Arrivo|Check-in-Datum|Anreise)\b/i;

const MONTHS: Record<string, number> = {
  janv: 1,
  janvier: 1,
  jan: 1,
  january: 1,
  févr: 2,
  février: 2,
  fevr: 2,
  feb: 2,
  february: 2,
  mars: 3,
  mar: 3,
  march: 3,
  avr: 4,
  avril: 4,
  apr: 4,
  april: 4,
  mai: 5,
  may: 5,
  juin: 6,
  jun: 6,
  june: 6,
  juil: 7,
  juillet: 7,
  jul: 7,
  july: 7,
  août: 8,
  aout: 8,
  aug: 8,
  august: 8,
  sept: 9,
  septembre: 9,
  sep: 9,
  september: 9,
  oct: 10,
  octobre: 10,
  october: 10,
  nov: 11,
  novembre: 11,
  november: 11,
  déc: 12,
  décembre: 12,
  dec: 12,
  december: 12,
};

const iso = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** Every date in a line: "1 mai 2027   4 mai 2027", "Sat, May 1, 2027" → ["2027-05-01", …]. */
export function readDates(line: string): string[] {
  const text = line.toLowerCase().replace(/\./g, "");
  const found: { at: number; date: string }[] = [];
  for (const m of text.matchAll(/\b(\d{1,2})(?:er)? ([a-zéû]+),? (\d{4})\b/g)) {
    if (MONTHS[m[2]]) found.push({ at: m.index, date: iso(+m[3], MONTHS[m[2]], +m[1]) });
  }
  for (const m of text.matchAll(/\b([a-zéû]+) (\d{1,2}),? (\d{4})\b/g)) {
    if (MONTHS[m[1]]) found.push({ at: m.index, date: iso(+m[3], MONTHS[m[1]], +m[2]) });
  }
  return found.sort((a, b) => a.at - b.at).map((d) => d.date);
}

/** "JEAN-PIERRE" → "Jean-Pierre"; a name already in mixed case is kept. */
export function properName(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toUpperCase());
}

const isName = (paragraph: string) =>
  paragraph.length <= 60 &&
  !paragraph.includes("\n") &&
  /\p{Lu}/u.test(paragraph) &&
  paragraph === paragraph.toUpperCase();

/** The address alone, from "Name <a@b>" or "a@b". */
export const bareAddress = (value: string) => (value.match(/<([^>]+)>/)?.[1] ?? value).trim().toLowerCase();

/** True for the emails this reader handles, before reading the body. */
export function isAirbnbMessageEmail(parts: Pick<EmailParts, "from" | "replyTo" | "template">): boolean {
  if (parts.template && !parts.template.startsWith("MESSAGING_")) return false;
  return (
    /@airbnb\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/i.test(bareAddress(parts.from)) &&
    REPLY_DOMAIN.test(bareAddress(parts.replyTo ?? ""))
  );
}

/**
 * The paragraphs between Airbnb's safety notice and the "Reply" button: the
 * messages. Airbnb indents them, and a line with only spaces separates them.
 */
function messageParagraphs(lines: string[]): string[] | null {
  const end = lines.findIndex(
    (line, i) => REPLY_LABEL.test(line.trim()) && /\/thread\//.test(lines[i + 1] ?? ""),
  );
  if (end < 0) return null;
  // The notice ends with its link; with no notice, the messages start after the heading.
  let start = -1;
  for (let i = end - 1; i >= 0; i--) {
    if (/help\/article\/\d+/.test(lines[i])) {
      start = i + 1;
      break;
    }
  }
  if (start < 0) return null;
  const paragraphs: string[] = [];
  let current: string[] = [];
  for (const line of lines.slice(start, end)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed === ".") {
      if (current.length) paragraphs.push(current.join("\n"));
      current = [];
    } else current.push(trimmed);
  }
  if (current.length) paragraphs.push(current.join("\n"));
  return paragraphs;
}

export function parseAirbnbMessageEmail(parts: EmailParts): AirbnbMessageEmail | null {
  if (!isAirbnbMessageEmail(parts)) return null;
  const text = parts.text.replace(/\r\n/g, "\n");
  // A host's conversation; one where the host is the traveller links elsewhere and is left alone.
  const threadId = text.match(/\/hosting\/thread\/(\d+)/)?.[1];
  if (!threadId) return null;
  const lines = text.split("\n");
  const paragraphs = messageParagraphs(lines);
  if (!paragraphs) return null;

  const messages: AirbnbMessage[] = [];
  let i = 0;
  while (i < paragraphs.length) {
    if (!isName(paragraphs[i])) {
      i++;
      continue;
    }
    const author = properName(paragraphs[i]);
    const role = paragraphs[i + 1] && !isName(paragraphs[i + 1]) ? paragraphs[i + 1] : "";
    i += role ? 2 : 1;
    const shown: string[] = [];
    const original: string[] = [];
    let translated = false;
    while (
      i < paragraphs.length &&
      !(isName(paragraphs[i]) && paragraphs[i + 1] && !isName(paragraphs[i + 1]))
    ) {
      if (TRANSLATED.test(paragraphs[i])) translated = true;
      else (translated ? original : shown).push(paragraphs[i]);
      i++;
    }
    if (!shown.length) continue;
    messages.push({
      author,
      role,
      text: shown.join("\n\n"),
      original: translated && original.length ? original.join("\n\n") : null,
      fromHost: HOST_ROLE.test(role),
    });
  }
  if (!messages.length) return null;

  const from = lines.findIndex((line) => CHECK_IN_LABEL.test(line.trim()));
  const dates = from < 0 ? [] : lines.slice(from, from + 30).flatMap(readDates);

  return {
    threadId,
    replyTo: bareAddress(parts.replyTo ?? ""),
    listingId: text.match(/\/rooms\/(\d+)/)?.[1] ?? null,
    guestName: messages.find((message) => !message.fromHost)?.author ?? null,
    checkIn: dates[0] ?? null,
    checkOut: dates[1] ?? null,
    messages,
  };
}
