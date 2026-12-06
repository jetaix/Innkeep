import type { Source } from "@/db";

/**
 * What Innkeep posts to an address the host chose when a booking arrives: a
 * sentence ready to be read out or shown, beside the stay's facts for whoever
 * wants to word it differently. The receiver is the host's own: a home
 * automation that speaks it on a speaker, a chat, a script.
 */
export type WebhookStay = {
  id: number;
  source: Source;
  /** The channel's name, as people say it. */
  channel: string;
  /** Booking.com's calendar cannot tell a booking from closed dates: then this is false. */
  certain: boolean;
  guest: string | null;
  property: string;
  checkIn: string;
  checkOut: string;
  nights: number;
};

export type WebhookEvent = "reservation.new" | "test";

export type WebhookPayload = {
  event: WebhookEvent;
  /** One sentence, in the language the address was saved in. */
  text: string;
  reservation: WebhookStay | null;
  sentAt: string;
};

export type WebhookWords = {
  title: (channel: string) => string;
  unsure: (channel: string) => string;
  hint: string;
  nights: (count: number) => string;
  sentence: (parts: { title: string; guest: string; nights: string; place: string; dates: string }) => string;
};

/** The sentence for a booking that just arrived; `dates` is already worded, as "12 March to 22 March". */
export function webhookText(stay: WebhookStay, words: WebhookWords, dates: string): string {
  const said = words.sentence({
    title: (stay.certain ? words.title : words.unsure)(stay.channel),
    guest: stay.guest?.trim() ?? "",
    nights: words.nights(stay.nights),
    place: stay.property,
    dates,
  });
  return stay.certain || !words.hint ? said : `${said} ${words.hint}`;
}

export function webhookPayload(
  event: WebhookEvent,
  text: string,
  reservation: WebhookStay | null,
  now: number,
): WebhookPayload {
  return { event, text, reservation, sentAt: new Date(now).toISOString() };
}

/** The longest address kept. */
const MAX_ADDRESS = 2000;

/**
 * The address as typed, when it is one Innkeep can post to: http or https,
 * and no name and password in front of the host, which would end up in logs.
 */
export function readAddress(input: string): URL | null {
  const typed = input.trim();
  if (!typed || typed.length > MAX_ADDRESS) return null;
  let url: URL;
  try {
    url = new URL(typed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || !url.hostname) return null;
  return url;
}

const v4 = (ip: string): number[] | null => {
  const parts = ip.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return null;
  const bytes = parts.map(Number);
  return bytes.every((byte) => byte <= 255) ? bytes : null;
};

/**
 * Whether an IP address is one only this machine or its own network can
 * reach: loopback, a home or office network, a link-local address (where
 * cloud hosts keep their credentials), or anything that is not a plain public
 * address. An Innkeep that serves several hosts must not post there for them.
 */
export function privateAddress(ip: string): boolean {
  const bytes = v4(ip);
  if (bytes) {
    const [a, b] = bytes;
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const text = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (!text.includes(":")) return true;
  // An IPv4 address written inside an IPv6 one is judged as the IPv4 it is.
  const inner = text.match(/(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1];
  if (inner) return privateAddress(inner);
  if (/^[0:]+$/.test(text) || /^[0:]+:1$/.test(text)) return true;
  if (text.startsWith("::ffff:") || text.startsWith("64:ff9b:")) return true;
  const first = Number.parseInt(text.split(":")[0] || "0", 16);
  // fc00::/7 is a private network, fe80::/10 one link, ff00::/8 a group.
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00;
}
