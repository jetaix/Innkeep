import { addDays, dayOfWeek, diffDays, type ISODate } from "@/lib/dates";

/**
 * Setting a property's price against rentals like it, for one stay. Pure: the
 * rentals come from a platform's search, read by the browser extension (see
 * ./ingest.ts), and the same figures are worked out on the server and shown
 * in the browser.
 */
type Minor = number;

/** A search needs enough rentals before it says anything about a price. */
export const MIN_RENTALS = 5;
/** The longest stay a search is asked for. */
export const MAX_NIGHTS = 30;

export type SearchTerms = {
  /** The platform's site in the host's country, such as "https://www.airbnb.fr". */
  origin: string;
  place: string;
  guests: number;
  bedrooms: number;
};

/**
 * The address of an Airbnb search for whole homes around `place`, for one
 * stay. Airbnb can only be asked for "at least" so many bedrooms; larger
 * places are set aside afterwards (see `compare`).
 */
export function airbnbSearchLink(terms: SearchTerms, checkIn: ISODate, checkOut: ISODate): string {
  const url = new URL(`/s/${encodeURIComponent(terms.place)}/homes`, terms.origin);
  url.searchParams.set("checkin", checkIn);
  url.searchParams.set("checkout", checkOut);
  url.searchParams.set("adults", String(Math.min(Math.max(terms.guests, 1), 16)));
  if (terms.bedrooms > 0) url.searchParams.set("min_bedrooms", String(terms.bedrooms));
  url.searchParams.append("room_types[]", "Entire home/apt");
  return url.toString();
}

/** A weekend far enough out to still be on sale everywhere: the first Friday two weeks on, for two nights. */
export function defaultStay(today: ISODate): { checkIn: ISODate; checkOut: ISODate } {
  const from = addDays(today, 14);
  const checkIn = addDays(from, (5 - dayOfWeek(from) + 7) % 7);
  return { checkIn, checkOut: addDays(checkIn, 2) };
}

/** Why a stay cannot be searched, or null when it can. */
export function stayProblem(
  checkIn: ISODate,
  checkOut: ISODate,
  today: ISODate,
): "past" | "order" | "long" | null {
  if (checkIn < today) return "past";
  const nights = diffDays(checkIn, checkOut);
  if (nights < 1) return "order";
  return nights > MAX_NIGHTS ? "long" : null;
}

export type Rental = {
  externalId: string;
  title: string;
  name: string;
  /** What a guest pays for the whole stay. */
  total: Minor;
  original: Minor | null;
  rating: number | null;
  reviews: number | null;
  bedrooms: number | null;
  position: number;
};

/** Where the host's own price for the stay was taken from, from the surest to the roughest. */
export type OwnBasis = "search" | "quote" | "calendar" | "base";
export type Own = { total: Minor; basis: OwnBasis };

export type Compared = Rental & {
  nightly: Minor;
  /** The host's own listing, found among the results. */
  own: boolean;
  /** Left out of the figures: its card says it has another number of bedrooms. */
  otherSize: boolean;
};

/** Where the price stands: under most, among them, over most; or not enough to say. */
export type Standing = "below" | "within" | "above" | "few" | "unpriced";

export type Comparison = {
  nights: number;
  rentals: Compared[];
  /** How many rentals the figures count: same size, and not the host's own. */
  counted: number;
  setAside: number;
  /** Nightly prices of the rentals counted: the cheapest, the quarter marks, the dearest. */
  spread: { low: Minor; q1: Minor; median: Minor; q3: Minor; high: Minor } | null;
  own: (Own & { nightly: Minor; position: number | null }) | null;
  /** How many of the rentals counted cost less a night than the host's. */
  cheaper: number | null;
  standing: Standing;
  /** What a night could go up by to reach the median, when the price stands below. */
  room: Minor | null;
};

/** The value a share of the way through a sorted list, between two neighbours when it falls there. */
function quantile(sorted: number[], share: number): number {
  const at = (sorted.length - 1) * share;
  const below = Math.floor(at);
  const above = Math.ceil(at);
  return Math.round(sorted[below] + (sorted[above] - sorted[below]) * (at - below));
}

export function compare(input: {
  checkIn: ISODate;
  checkOut: ISODate;
  /** The property's own bedrooms. */
  bedrooms: number;
  rentals: Rental[];
  /** The platform's id of the host's own listing, to recognise it among the results. */
  ownId: string | null;
  /** The host's price for the stay when the search did not show their listing. */
  own: Own | null;
}): Comparison {
  const nights = Math.max(diffDays(input.checkIn, input.checkOut), 1);
  const rentals: Compared[] = input.rentals
    .map((rental) => ({
      ...rental,
      nightly: Math.round(rental.total / nights),
      own: input.ownId != null && rental.externalId === input.ownId,
      otherSize: rental.bedrooms != null && rental.bedrooms !== input.bedrooms,
    }))
    .sort((a, b) => a.nightly - b.nightly || a.position - b.position);

  const shown = rentals.find((rental) => rental.own);
  const counted = rentals.filter((rental) => !rental.own && !rental.otherSize);
  const prices = counted.map((rental) => rental.nightly);
  const spread =
    prices.length > 0
      ? {
          low: prices[0],
          q1: quantile(prices, 0.25),
          median: quantile(prices, 0.5),
          q3: quantile(prices, 0.75),
          high: prices.at(-1)!,
        }
      : null;

  // The search itself is the surest source: the same page, the same fees, the same moment.
  const price: Own | null = shown ? { total: shown.total, basis: "search" } : input.own;
  const own = price && {
    ...price,
    nightly: Math.round(price.total / nights),
    position: shown?.position ?? null,
  };
  const enough = spread != null && prices.length >= MIN_RENTALS;
  const standing: Standing = !enough
    ? "few"
    : !own
      ? "unpriced"
      : own.nightly < spread.q1
        ? "below"
        : own.nightly > spread.q3
          ? "above"
          : "within";

  return {
    nights,
    rentals,
    counted: counted.length,
    setAside: rentals.filter((rental) => rental.otherSize && !rental.own).length,
    spread,
    own,
    cheaper: own && spread ? prices.filter((nightly) => nightly < own.nightly).length : null,
    standing,
    room: standing === "below" && own && spread ? spread.median - own.nightly : null,
  };
}

/** A column the rentals table can be sorted by. */
export type RentalSortKey = "name" | "rating" | "nightly" | "total";
export type RentalSort = { key: RentalSortKey; dir: "asc" | "desc" };

/** The table opens cheapest first, as the comparison lists them. */
export const DEFAULT_RENTAL_SORT: RentalSort = { key: "nightly", dir: "asc" };

/** A new column starts the useful way round (best rated first, A to Z, cheapest first); the same column again turns it round. */
export function toggleRentalSort(sort: RentalSort, key: RentalSortKey): RentalSort {
  if (sort.key === key) return { key, dir: sort.dir === "asc" ? "desc" : "asc" };
  return { key, dir: key === "rating" ? "desc" : "asc" };
}

/**
 * The rentals in the order asked for. A rental with no rating yet stays at the
 * bottom whichever way ratings are sorted; equal ratings go to the one with more
 * reviews. Ties keep the cheapest first, then the search's own order.
 */
export function sortRentals<T extends Compared>(rentals: T[], sort: RentalSort, locale?: string): T[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  const names = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  const label = (rental: T) => (rental.name || rental.title).trim();
  const tie = (a: T, b: T) => a.nightly - b.nightly || a.position - b.position;
  return [...rentals].sort((a, b) => {
    switch (sort.key) {
      case "name":
        return names.compare(label(a), label(b)) * sign || tie(a, b);
      case "rating": {
        if (a.rating == null || b.rating == null) {
          return (a.rating == null ? 1 : 0) - (b.rating == null ? 1 : 0) || tie(a, b);
        }
        return (a.rating - b.rating || (a.reviews ?? 0) - (b.reviews ?? 0)) * sign || tie(a, b);
      }
      case "nightly":
        return (a.nightly - b.nightly) * sign || a.position - b.position;
      case "total":
        return (a.total - b.total) * sign || a.position - b.position;
    }
  });
}
