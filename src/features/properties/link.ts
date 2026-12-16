import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Listing, listings, OTA_CHANNELS, type OtaChannel } from "@/db";

/**
 * Whether two addresses are the same public Booking.com page. The language
 * in the file name ("….fr.html", "….en-gb.html") and anything after the path
 * do not count: the host may have pasted one and be reading another.
 */
export function samePublicPage(a: string, b: string): boolean {
  const page = (address: string) => {
    if (!URL.canParse(address)) return null;
    const url = new URL(address);
    if (url.hostname !== "www.booking.com") return null;
    return url.pathname.toLowerCase().replace(/(\.[a-z]{2}(-[a-z]{2})?)?\.html$/, "");
  };
  const [left, right] = [page(a), page(b)];
  return left !== null && left === right;
}

/**
 * An Airbnb listing's number, read from any of the host's own addresses that
 * carry it: the public page ("/rooms/123"), the calendar link Airbnb exports
 * ("/calendar/ical/123.ics"), the listing editor or the calendar. Null for
 * any other address, such as a custom "/h/name" link.
 */
export function airbnbListingId(address: string): string | null {
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  if (!/(^|\.)airbnb\.[a-z.]+$/.test(url.hostname)) return null;
  const match =
    /^\/(?:rooms|multicalendar|hosting\/listings(?:\/editor)?)\/(\d{3,20})(?:\/|$)/.exec(url.pathname) ??
    /^\/calendar\/ical\/(\d{3,20})\.ics$/.exec(url.pathname);
  return match?.[1] ?? null;
}

/**
 * The listing a public page belongs to. Normally Innkeep already knows the
 * platform's number for it. Booking.com only reveals that number on the
 * extranet's reservations page, so a host who has not read that page yet has
 * a listing with an address and no number: it is then recognised by the
 * address the host saved, and the number is remembered from there on.
 * Anyone else's page matches nothing and is refused by the caller.
 */
export async function findListingForPage(
  source: OtaChannel,
  listingId: string,
  pageUrl?: string | null,
): Promise<Listing | undefined> {
  const db = getDb();
  const known = await db
    .select()
    .from(listings)
    .where(and(eq(listings.channel, source), eq(listings.externalId, listingId)))
    .then((rows) => rows[0]);
  if (known || source !== "booking") return known;

  const unlinked = await db
    .select()
    .from(listings)
    .where(and(eq(listings.channel, source), isNull(listings.externalId)));
  const candidates = pageUrl
    ? unlinked.filter((listing) => samePublicPage(listing.listingUrl, pageUrl))
    : // An extension that does not say which page it read: only when there is no doubt.
      unlinked.filter((listing) => samePublicPage(listing.listingUrl, listing.listingUrl));
  if (candidates.length !== 1) return undefined;

  const [match] = candidates;
  await db.update(listings).set({ externalId: listingId }).where(eq(listings.id, match.id));
  return { ...match, externalId: listingId };
}

export const identifySchema = z.object({
  source: z.enum(OTA_CHANNELS),
  /** Every listing the page names: one on Booking.com's extranet, all of the host's on Airbnb's calendar. */
  listings: z
    .array(
      z.object({
        listingId: z
          .string()
          .trim()
          .regex(/^\d{3,25}$/),
        /** Booking.com: the public page the extranet links to. */
        publicUrl: z.url().max(500).nullish(),
      }),
    )
    .min(1)
    .max(50),
});

/**
 * A page of the host's own account that names their listings and nothing
 * else: the extranet home on Booking.com, the calendar on Airbnb. Innkeep
 * learns from it the platform's number for a listing it has none for yet,
 * and Booking.com's public page address, so every other page can be read
 * without the host first reading their reservations or pasting an address.
 * It never guesses: a number is only given to a listing when the page names
 * one listing and Innkeep has exactly one on that platform without a number.
 */
export async function identifyListings(
  input: z.input<typeof identifySchema>,
): Promise<{ ok: true; linked: number } | { ok: false; error: string }> {
  const { source, listings: named } = identifySchema.parse(input);
  const db = getDb();
  const all = await db.select().from(listings).where(eq(listings.channel, source));
  let linked = 0;

  for (const item of named) {
    const known = all.find((listing) => listing.externalId === item.listingId);
    if (known) {
      if (item.publicUrl && !known.listingUrl && isPublicPage(source, item.publicUrl)) {
        await db.update(listings).set({ listingUrl: item.publicUrl }).where(eq(listings.id, known.id));
        linked++;
      }
    }
  }

  const unknown = named.filter((item) => !all.some((listing) => listing.externalId === item.listingId));
  const unlinked = all.filter((listing) => !listing.externalId);
  if (named.length === 1 && unknown.length === 1 && unlinked.length === 1) {
    const [item] = unknown;
    const [listing] = unlinked;
    const listingUrl =
      !listing.listingUrl && item.publicUrl && isPublicPage(source, item.publicUrl)
        ? item.publicUrl
        : listing.listingUrl;
    await db
      .update(listings)
      .set({ externalId: item.listingId, listingUrl })
      .where(and(eq(listings.id, listing.id), isNull(listings.externalId)));
    linked++;
  }
  if (linked === 0 && unknown.length > 0 && unlinked.length > 0) {
    return { ok: false, error: "Innkeep could not tell which of your listings this is." };
  }
  return { ok: true, linked };
}

/** A listing's own public page on the platform, without the tracking part of the address. */
function isPublicPage(source: OtaChannel, address: string): boolean {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return source === "booking"
    ? url.hostname === "www.booking.com" && /^\/hotel\/[a-z]{2}\/[\w-]+(\.[a-z-]+)?\.html$/.test(url.pathname)
    : false;
}
