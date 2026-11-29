import "server-only";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import {
  getDb,
  guestQuotes,
  listings,
  nightlyPrices,
  type Property,
  similarListings,
  similarSearches,
} from "@/db";
import { diffDays, today } from "@/lib/dates";
import { compare, defaultStay, type Own, type SearchTerms } from "./compute";

/**
 * What the host charges for a stay, from the surest source Innkeep has: what
 * a guest was shown on the public page, else the nights of the platform's
 * calendar, else the nightly rate typed on the property.
 */
async function ownPrice(property: Property, checkIn: string, checkOut: string): Promise<Own> {
  const db = getDb();
  const quote = await db
    .select()
    .from(guestQuotes)
    .where(
      and(
        eq(guestQuotes.propertyId, property.id),
        eq(guestQuotes.source, "airbnb"),
        eq(guestQuotes.checkIn, checkIn),
        eq(guestQuotes.checkOut, checkOut),
      ),
    )
    .get();
  if (quote) return { total: quote.total, basis: "quote" };

  const nights = diffDays(checkIn, checkOut);
  const prices = await db
    .select()
    .from(nightlyPrices)
    .where(
      and(
        eq(nightlyPrices.propertyId, property.id),
        eq(nightlyPrices.source, "airbnb"),
        gte(nightlyPrices.date, checkIn),
        lt(nightlyPrices.date, checkOut),
      ),
    )
    .all();
  if (prices.length === nights) {
    return { total: prices.reduce((sum, price) => sum + price.amount, 0), basis: "calendar" };
  }
  return { total: property.basePrice * 100 * nights, basis: "base" };
}

/** A property set against rentals like it: the stays compared so far, and one of them in full. */
export async function getSimilar(property: Property, wanted?: number) {
  const db = getDb();
  const airbnb = await db
    .select()
    .from(listings)
    .where(and(eq(listings.propertyId, property.id), eq(listings.channel, "airbnb")))
    .get();
  const terms: SearchTerms = {
    // The host's own country site, so prices come in their currency and language.
    origin: URL.canParse(airbnb?.listingUrl ?? "")
      ? new URL(airbnb!.listingUrl).origin
      : "https://www.airbnb.com",
    place: property.address.trim(),
    guests: property.maxGuests,
    bedrooms: property.bedrooms,
  };

  const now = today();
  const searches = await db
    .select()
    .from(similarSearches)
    .where(and(eq(similarSearches.propertyId, property.id), eq(similarSearches.source, "airbnb")))
    .orderBy(asc(similarSearches.checkIn), asc(similarSearches.checkOut))
    .all();
  // A stay that has started can no longer be priced: only the ones ahead are shown.
  const ahead = searches.filter((search) => search.checkIn >= now);
  // The one the host touched last: just asked for, or just read.
  const touched = (search: (typeof ahead)[number]) => Math.max(search.readAt ?? 0, search.requestedAt);
  const latest = [...ahead].sort((a, b) => touched(b) - touched(a));
  const chosen = ahead.find((search) => search.id === wanted) ?? latest[0] ?? null;

  const rentals = chosen
    ? await db
        .select()
        .from(similarListings)
        .where(eq(similarListings.searchId, chosen.id))
        .orderBy(desc(similarListings.seenAt))
        .all()
    : [];

  return {
    terms,
    suggested: defaultStay(now),
    today: now,
    currency: property.currency,
    searches: ahead.map((search) => ({
      id: search.id,
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      readAt: search.readAt,
    })),
    current: chosen && {
      id: chosen.id,
      checkIn: chosen.checkIn,
      checkOut: chosen.checkOut,
      place: chosen.place,
      guests: chosen.guests,
      bedrooms: chosen.bedrooms,
      readAt: chosen.readAt,
      comparison: compare({
        checkIn: chosen.checkIn,
        checkOut: chosen.checkOut,
        bedrooms: chosen.bedrooms,
        rentals,
        ownId: airbnb?.externalId ?? null,
        own: await ownPrice(property, chosen.checkIn, chosen.checkOut),
      }),
    },
  };
}
