import { describe, expect, it } from "vitest";
import { stayParts } from "./stay";

describe("stayParts", () => {
  it("reads Booking.com's line in French and in English alike", () => {
    const expected = [
      { kind: "nights", nights: 4, month: "2025-12" },
      { kind: "trip", trip: "couple" },
    ];
    expect(stayParts("4 nuits, décembre 2025, Couple")).toEqual(expected);
    expect(stayParts("4 nights, December 2025, Couple")).toEqual(expected);
    expect(stayParts("1 nuit · avril 2026 · Voyageur individuel")).toEqual([
      { kind: "nights", nights: 1, month: "2026-04" },
      { kind: "trip", trip: "solo" },
    ]);
    expect(stayParts("2 nights, Group of friends")).toEqual([
      { kind: "nights", nights: 2, month: null },
      { kind: "trip", trip: "friends" },
    ]);
    expect(stayParts("Famille, Voyageur d’affaires")).toEqual([
      { kind: "trip", trip: "family" },
      { kind: "trip", trip: "business" },
    ]);
  });

  it("reads Airbnb's kind of trip", () => {
    expect(stayParts("Séjour d'environ une semaine")).toEqual([{ kind: "trip", trip: "aboutWeek" }]);
    expect(stayParts("Stayed about a week")).toEqual([{ kind: "trip", trip: "aboutWeek" }]);
    expect(stayParts("Stayed a few nights")).toEqual([{ kind: "trip", trip: "fewNights" }]);
    expect(stayParts("Séjour de plus d’une semaine")).toEqual([{ kind: "trip", trip: "overWeek" }]);
    expect(stayParts("Group trip")).toEqual([{ kind: "trip", trip: "group" }]);
    expect(stayParts("Stayed with kids")).toEqual([{ kind: "trip", trip: "kids" }]);
  });

  it("keeps what it does not recognise as written", () => {
    expect(stayParts("3 noches, diciembre 2025")).toEqual([
      { kind: "text", text: "3 noches" },
      { kind: "text", text: "diciembre 2025" },
    ]);
    expect(stayParts("mars 2026")).toEqual([{ kind: "month", month: "2026-03" }]);
    expect(stayParts("")).toEqual([]);
  });
});
