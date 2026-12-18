import { describe, expect, it } from "vitest";
import {
  airbnbSearchLink,
  compare,
  DEFAULT_RENTAL_SORT,
  defaultStay,
  type Rental,
  sortRentals,
  stayProblem,
  toggleRentalSort,
} from "./compute";

const rental = (externalId: string, nightly: number, more: Partial<Rental> = {}): Rental => ({
  externalId,
  title: "Apartment in Lyon",
  name: "",
  total: nightly * 2,
  original: null,
  rating: null,
  reviews: null,
  bedrooms: null,
  position: Number(externalId),
  ...more,
});
const stay = { checkIn: "2027-01-08", checkOut: "2027-01-10", bedrooms: 1 };
const five = [80, 90, 100, 110, 120].map((nightly, index) => rental(String(index + 1), nightly * 100));

describe("the search a property is compared with", () => {
  it("asks Airbnb for whole homes around the address, for the stay, guests and bedrooms", () => {
    const link = new URL(
      airbnbSearchLink(
        { origin: "https://www.airbnb.fr", place: "12 rue Mercière, Lyon", guests: 3, bedrooms: 1 },
        "2027-01-08",
        "2027-01-10",
      ),
    );
    expect(link.origin).toBe("https://www.airbnb.fr");
    expect(decodeURIComponent(link.pathname)).toBe("/s/12 rue Mercière, Lyon/homes");
    expect(Object.fromEntries(link.searchParams)).toEqual({
      checkin: "2027-01-08",
      checkout: "2027-01-10",
      adults: "3",
      min_bedrooms: "1",
      "room_types[]": "Entire home/apt",
    });
  });

  it("asks for no bedroom count for a studio", () => {
    const link = airbnbSearchLink(
      { origin: "https://www.airbnb.com", place: "Lyon", guests: 2, bedrooms: 0 },
      "2027-01-08",
      "2027-01-10",
    );
    expect(link).not.toContain("min_bedrooms");
  });

  it("starts from a weekend two weeks on", () => {
    // 2026-11-29 is a Sunday: two weeks on is Sunday 13 December, and the Friday after is the 18th.
    expect(defaultStay("2026-11-29")).toEqual({ checkIn: "2026-12-18", checkOut: "2026-12-20" });
    expect(defaultStay("2026-12-04")).toEqual({ checkIn: "2026-12-18", checkOut: "2026-12-20" });
  });

  it("refuses a stay that is past, backwards or too long", () => {
    expect(stayProblem("2026-11-01", "2026-11-03", "2026-11-29")).toBe("past");
    expect(stayProblem("2026-12-03", "2026-12-03", "2026-11-29")).toBe("order");
    expect(stayProblem("2026-12-01", "2027-02-01", "2026-11-29")).toBe("long");
    expect(stayProblem("2026-12-01", "2026-12-03", "2026-11-29")).toBeNull();
  });
});

describe("where a price stands among similar rentals", () => {
  it("works out a night's price and the spread from what each stay costs", () => {
    const result = compare({ ...stay, rentals: five, ownId: null, own: { total: 20000, basis: "calendar" } });
    expect(result.nights).toBe(2);
    expect(result.spread).toEqual({ low: 8000, q1: 9000, median: 10000, q3: 11000, high: 12000 });
    expect(result.own).toMatchObject({ nightly: 10000, basis: "calendar", position: null });
    expect(result.cheaper).toBe(2);
    expect(result.standing).toBe("within");
    expect(result.room).toBeNull();
  });

  it("says there is room when the price is under most, and by how much to the median", () => {
    const result = compare({ ...stay, rentals: five, ownId: null, own: { total: 14000, basis: "quote" } });
    expect(result.standing).toBe("below");
    expect(result.room).toBe(3000);
    expect(result.cheaper).toBe(0);
  });

  it("says when the price is over most", () => {
    const result = compare({ ...stay, rentals: five, ownId: null, own: { total: 30000, basis: "base" } });
    expect(result.standing).toBe("above");
    expect(result.cheaper).toBe(5);
  });

  it("takes the host's own listing out of the figures, and its price from the search", () => {
    const rentals = [...five, rental("77", 7000, { position: 3 })];
    const result = compare({ ...stay, rentals, ownId: "77", own: { total: 99900, basis: "base" } });
    expect(result.counted).toBe(5);
    expect(result.own).toMatchObject({ nightly: 7000, basis: "search", position: 3 });
    expect(result.rentals[0]).toMatchObject({ externalId: "77", own: true });
    expect(result.standing).toBe("below");
  });

  it("sets aside rentals whose card gives another number of bedrooms", () => {
    const rentals = [...five, rental("9", 40000, { bedrooms: 3 }), rental("10", 10500, { bedrooms: 1 })];
    const result = compare({ ...stay, rentals, ownId: null, own: null });
    expect(result.counted).toBe(6);
    expect(result.setAside).toBe(1);
    expect(result.spread?.high).toBe(12000);
    expect(result.standing).toBe("unpriced");
  });

  it("says nothing about a price from a handful of rentals", () => {
    const result = compare({
      ...stay,
      rentals: five.slice(0, 3),
      ownId: null,
      own: { total: 10000, basis: "base" },
    });
    expect(result.standing).toBe("few");
    expect(result.spread).not.toBeNull();
    expect(compare({ ...stay, rentals: [], ownId: null, own: null }).spread).toBeNull();
  });
});

describe("sorting the rentals table", () => {
  const rentals = compare({
    ...stay,
    ownId: null,
    own: null,
    rentals: [
      rental("1", 9000, { name: "zèbre", rating: 4.8, reviews: 10 }),
      rental("2", 6000, { name: "Arbre", rating: null }),
      rental("3", 12000, { name: "", title: "Maison à Lyon", rating: 4.8, reviews: 40 }),
      rental("4", 7000, { name: "Écrin", rating: 4.5, reviews: 200 }),
    ],
  }).rentals;
  const ids = (sort: Parameters<typeof sortRentals>[1]) =>
    sortRentals(rentals, sort, "fr").map((r) => r.externalId);

  it("opens cheapest first, as the comparison lists them", () => {
    expect(ids(DEFAULT_RENTAL_SORT)).toEqual(["2", "4", "1", "3"]);
    expect(ids({ key: "nightly", dir: "desc" })).toEqual(["3", "1", "4", "2"]);
    expect(ids({ key: "total", dir: "desc" })).toEqual(["3", "1", "4", "2"]);
  });

  it("sorts names alphabetically, ignoring case and accents, falling back on the title", () => {
    expect(ids({ key: "name", dir: "asc" })).toEqual(["2", "4", "3", "1"]);
    expect(ids({ key: "name", dir: "desc" })).toEqual(["1", "3", "4", "2"]);
  });

  it("puts the best rated first, more reviews breaking a tie, and new rentals last either way", () => {
    expect(ids({ key: "rating", dir: "desc" })).toEqual(["3", "1", "4", "2"]);
    expect(ids({ key: "rating", dir: "asc" })).toEqual(["4", "1", "3", "2"]);
  });

  it("starts a new column the useful way round and turns it round on a second click", () => {
    expect(toggleRentalSort(DEFAULT_RENTAL_SORT, "rating")).toEqual({ key: "rating", dir: "desc" });
    expect(toggleRentalSort(DEFAULT_RENTAL_SORT, "name")).toEqual({ key: "name", dir: "asc" });
    expect(toggleRentalSort(DEFAULT_RENTAL_SORT, "nightly")).toEqual({ key: "nightly", dir: "desc" });
  });
});
