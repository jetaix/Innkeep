import "server-only";
import { CHANNELS } from "@/channels";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { getDb, listings, reservations } from "@/db";
import {
  airbnbOrigin,
  calendarLinks,
  publicPageLinks,
  reservationLinks,
  reviewPageLinks,
} from "@/features/reservations/platform-links";
import { getProperties } from "@/features/reservations/queries";
import { getExtensionStatus, olderThan, STAY_PAYOUT_EXTENSION } from "./status";

export type TourStep = { url: string; label: string };

/**
 * Editor sections of an Airbnb listing that describe the place, in the order
 * the editor lists them. The same list as `LISTING_SECTIONS` in the
 * extension, which refuses any other section.
 */
const EDITOR_SECTIONS: ["details" | "arrival", string][] = [
  ["details", "photo-tour"],
  ["details", "property-type"],
  ["details", "sleeping-arrangements"],
  ["details", "pricing"],
  ["details", "discounts"],
  ["details", "availability"],
  ["details", "instant-book"],
  ["details", "amenities"],
  ["details", "accessibility"],
  ["details", "house-rules"],
  ["details", "guest-safety"],
  ["details", "cancellation-policy"],
  ["arrival", "check-in-out"],
];

/** At most this many stay pages in one run: each is a page load on Airbnb. */
const STAY_PAGES = 25;

/**
 * The Airbnb stay pages of the bookings Innkeep has no payout for. Airbnb's
 * Today page lists coming stays without money; each stay's own page says what
 * the host earns. `href` is Innkeep's link to Airbnb reservations, whose origin
 * is the host's Airbnb site.
 */
async function airbnbStaySteps(href: string): Promise<TourStep[]> {
  // An older extension would wait on each of these pages for nothing.
  const status = await getExtensionStatus();
  if (status.state !== "ready" || olderThan(status.version, STAY_PAYOUT_EXTENSION)) return [];
  const origin = new URL(href).origin;
  const rows = await getDb()
    .select({ code: reservations.externalCode })
    .from(reservations)
    .where(
      and(
        eq(reservations.source, "airbnb"),
        eq(reservations.status, "confirmed"),
        isNotNull(reservations.externalCode),
        isNull(reservations.amount),
      ),
    )
    .orderBy(asc(reservations.checkIn))
    .limit(STAY_PAGES);
  return rows
    .filter((row): row is { code: string } => row.code != null && /^[A-Z0-9]{6,12}$/.test(row.code))
    .map((row) => ({ url: `${origin}/hosting/stay/${row.code}`, label: "Airbnb: stay payout" }));
}

/** Innkeep's reservations pages, each followed, for Airbnb, by the stays it has no payout for. */
async function reservationSteps(): Promise<TourStep[]> {
  const steps: TourStep[] = [];
  for (const link of await reservationLinks()) {
    steps.push({ url: link.href, label: `${CHANNELS[link.channel].label}: reservations` });
    if (link.channel === "airbnb") steps.push(...(await airbnbStaySteps(link.href)));
  }
  return steps;
}

/**
 * The pages a run of the extension goes through, in order. Innkeep decides
 * the list, so the extension never has to guess an address: every one is a
 * page of the host's own listings. "reservations" is the quick run; "all"
 * adds calendars, the listing editor, the extranet and the public pages.
 */
export async function tourSteps(scope: "reservations" | "all"): Promise<TourStep[]> {
  const steps = await reservationSteps();
  if (scope === "reservations") return steps;

  const allListings = await getDb().select().from(listings);

  for (const property of await getProperties()) {
    for (const link of await calendarLinks(property.id)) {
      steps.push({ url: link.href, label: `${CHANNELS[link.channel].label}: calendar and prices` });
    }

    const airbnb = allListings.find(
      (listing) => listing.propertyId === property.id && listing.channel === "airbnb" && listing.externalId,
    );
    if (airbnb) {
      const editor = `${airbnbOrigin(airbnb)}/hosting/listings/editor/${airbnb.externalId}`;
      steps.push({ url: `${editor}/details`, label: "Airbnb: listing editor" });
      for (const [tab, section] of EDITOR_SECTIONS) {
        steps.push({ url: `${editor}/${tab}/${section}`, label: `Airbnb: ${section.replaceAll("-", " ")}` });
      }
    }

    const booking = allListings.find(
      (listing) => listing.propertyId === property.id && listing.channel === "booking" && listing.externalId,
    );
    if (booking) {
      // The one extranet page of a run. Its other pages are read when the host opens
      // them: going through them by address signed the host out of Booking.com.
      steps.push({
        url: `https://admin.booking.com/hotel/hoteladmin/extranet_ng/manage/photos.html?hotel_id=${booking.externalId}`,
        label: "Booking.com: photos",
      });
    }

    const pages = await publicPageLinks(property.id);
    const reviews = await reviewPageLinks(property.id);
    for (const channel of ["airbnb", "booking"] as const) {
      const label = CHANNELS[channel].label;
      if (pages[channel]) steps.push({ url: pages[channel], label: `${label}: public listing` });
      if (reviews[channel]) steps.push({ url: reviews[channel], label: `${label}: reviews` });
    }
  }
  return steps;
}

/**
 * The page that names the host's listings with their numbers, on a site the
 * host is already signed in to: the extranet home, where Booking.com sends a
 * host of one property straight to it (with the public page linked), and
 * Airbnb's calendar, which carries the number of every listing.
 */
export function lookupStep(
  channel: "airbnb" | "booking",
  listing: { listingUrl: string; icalUrl: string },
): TourStep {
  return channel === "booking"
    ? { url: "https://admin.booking.com/", label: "Booking.com: extranet home" }
    : { url: `${airbnbOrigin(listing)}/multicalendar`, label: "Airbnb: calendar" };
}

export type SourceRun = {
  /** The pages that bring this one row up to date, as far as Innkeep can tell now. */
  steps: TourStep[];
  /** A page is missing until Innkeep learns the listing's number or public page: look it up first. */
  lookup: TourStep | null;
};

/**
 * The pages of one row of the Data page (see `freshness/sources.ts`), so each
 * piece of data can be brought up to date on its own. When the listing's
 * number or public page is not known yet, `lookup` is the one page that
 * teaches it; the run then reads that page, and a second run the pages.
 */
export async function sourceRun(sourceId: string): Promise<SourceRun> {
  const [kind, second, third] = sourceId.split(":");
  const all = await getDb().select().from(listings);

  if (kind === "reservations") {
    const channel = second as "airbnb" | "booking";
    const link = (await reservationLinks()).find((one) => one.channel === channel);
    const listing = all.find((one) => one.channel === channel);
    const label = `${CHANNELS[channel].label}: reservations`;
    if (link) {
      const stays = channel === "airbnb" ? await airbnbStaySteps(link.href) : [];
      return { steps: [{ url: link.href, label }, ...stays], lookup: null };
    }
    return { steps: [], lookup: listing ? lookupStep(channel, listing) : null };
  }

  const propertyId = Number(second);
  const channel = third as "airbnb" | "booking";
  const listing = all.find((one) => one.propertyId === propertyId && one.channel === channel);
  if (!listing) return { steps: [], lookup: null };
  const label = CHANNELS[channel].label;
  const lookup = lookupStep(channel, listing);
  const id = listing.externalId;

  switch (kind) {
    case "prices": {
      const link = (await calendarLinks(propertyId)).find((one) => one.channel === channel);
      return link
        ? { steps: [{ url: link.href, label: `${label}: calendar and prices` }], lookup: null }
        : { steps: [], lookup };
    }
    case "preview": {
      const url = (await publicPageLinks(propertyId))[channel];
      return url
        ? { steps: [{ url, label: `${label}: public listing` }], lookup: null }
        : { steps: [], lookup };
    }
    case "reviews": {
      const url = (await reviewPageLinks(propertyId))[channel];
      return url ? { steps: [{ url, label: `${label}: reviews` }], lookup: null } : { steps: [], lookup };
    }
    case "listingDetails":
    case "adminPages": {
      if (!id) return { steps: [], lookup };
      if (channel === "booking") {
        return {
          steps: [
            {
              url: `https://admin.booking.com/hotel/hoteladmin/extranet_ng/manage/photos.html?hotel_id=${id}`,
              label: "Booking.com: photos",
            },
          ],
          lookup: null,
        };
      }
      const editor = `${airbnbOrigin(listing)}/hosting/listings/editor/${id}`;
      const steps = [{ url: `${editor}/details`, label: "Airbnb: listing editor" }];
      if (kind === "adminPages") {
        for (const [tab, section] of EDITOR_SECTIONS) {
          steps.push({
            url: `${editor}/${tab}/${section}`,
            label: `Airbnb: ${section.replaceAll("-", " ")}`,
          });
        }
      }
      return { steps, lookup: null };
    }
    default:
      return { steps: [], lookup: null };
  }
}
