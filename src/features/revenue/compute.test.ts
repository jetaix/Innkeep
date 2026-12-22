import { describe, expect, it } from "vitest";
import { parseMoney } from "@/lib/money";
import { addMonths, bookedWithin, keptWithin, summariseMonth, summariseYear, combineMonths } from "./compute";

const rates = [{ id: 1, basePrice: 100 }];
const stay = (checkIn: string, checkOut: string, extra = {}) => ({
  propertyId: 1,
  source: "airbnb" as const,
  checkIn,
  checkOut,
  amount: null,
  ...extra,
});
const charge = (extra: object) => ({
  id: 1,
  propertyId: null,
  label: "Charge",
  category: "other" as const,
  frequency: "monthly" as const,
  amount: 0,
  appliesTo: "all" as const,
  startsOn: "2027-01-01",
  endsOn: null,
  ...extra,
});

describe("summariseMonth", () => {
  it("estimates unknown payouts from the nightly rate and uses entered ones as they are", () => {
    const summary = summariseMonth(
      "2027-03",
      [stay("2027-03-01", "2027-03-04"), stay("2027-03-10", "2027-03-12", { amount: 45_000 })],
      [],
      rates,
    );
    expect(summary.gross).toBe(30_000 + 45_000);
    expect(summary.estimated).toBe(30_000);
    expect(summary.bookedNights).toBe(5);
    expect(summary.occupancy).toBeCloseTo(5 / 31);
  });

  it("splits a stay that crosses a month boundary by night", () => {
    const crossing = stay("2027-03-30", "2027-04-03", { amount: 40_000 });
    expect(summariseMonth("2027-03", [crossing], [], rates).gross).toBe(20_000);
    expect(summariseMonth("2027-04", [crossing], [], rates).gross).toBe(20_000);
    expect(summariseMonth("2027-04", [crossing], [], rates).arrivals).toBe(0);
  });

  it("applies each kind of charge", () => {
    const stays = [
      stay("2027-03-01", "2027-03-03"), // airbnb, 200.00
      stay("2027-03-10", "2027-03-14", { source: "booking" }), // booking, 400.00
    ];
    const lines = summariseMonth(
      "2027-03",
      stays,
      [
        charge({ id: 1, label: "Internet", frequency: "monthly", amount: 3_500 }),
        charge({ id: 2, label: "Insurance", frequency: "yearly", amount: 24_000 }),
        charge({ id: 3, label: "Cleaning", frequency: "per_stay", amount: 5_000 }),
        charge({ id: 4, label: "Linen", frequency: "per_night", amount: 300 }),
        charge({
          id: 5,
          label: "Booking commission",
          frequency: "percent",
          amount: 1_500,
          appliesTo: "booking",
        }),
        charge({ id: 6, label: "Plumber", frequency: "once", amount: 12_000, startsOn: "2027-03-20" }),
        charge({
          id: 7,
          label: "Last year's repair",
          frequency: "once",
          amount: 99_000,
          startsOn: "2026-03-20",
        }),
        charge({ id: 8, label: "Other property", frequency: "per_stay", amount: 5_000, propertyId: 2 }),
      ],
      rates,
    ).chargeLines;

    expect(Object.fromEntries(lines.map((line) => [line.label, line.amount]))).toEqual({
      Internet: 3_500,
      Insurance: 2_000,
      Cleaning: 10_000,
      Linen: 1_800,
      "Booking commission": 6_000,
      Plumber: 12_000,
    });
  });

  it("stops recurring charges after their end date", () => {
    const ended = charge({ frequency: "monthly", amount: 1_000, endsOn: "2027-02-15" });
    expect(summariseMonth("2027-02", [], [ended], rates).charges).toBe(1_000);
    expect(summariseMonth("2027-03", [], [ended], rates).charges).toBe(0);
  });
});

describe("helpers", () => {
  it("adds months across year boundaries", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });

  it("parses money typed in common formats", () => {
    expect(parseMoney("1250")).toBe(125_000);
    expect(parseMoney("1 250,50 €")).toBe(125_050);
    expect(parseMoney("1,250.5")).toBe(125_050);
    expect(parseMoney("1.250")).toBe(125_000);
    expect(parseMoney("abc")).toBeNull();
  });
});

describe("summariseYear", () => {
  it("adds up the twelve months, splitting a stay across New Year by night", () => {
    const stays = [
      stay("2027-03-01", "2027-03-04", { amount: 30_000 }),
      stay("2027-12-30", "2028-01-03", { amount: 40_000 }),
    ];
    const year = summariseYear("2027", stays, [charge({ amount: 1_000 })], rates);
    expect(year).toMatchObject({
      month: "2027",
      gross: 50_000,
      charges: 12_000,
      net: 38_000,
      bookedNights: 5,
      availableNights: 365,
      arrivals: 2,
    });
    expect(year.chargeLines).toEqual([expect.objectContaining({ id: 1, amount: 12_000 })]);
    expect(summariseYear("2028", stays, [], rates)).toMatchObject({ gross: 20_000, bookedNights: 2 });
  });
});

describe("revenue per platform", () => {
  const stays = [
    stay("2027-03-01", "2027-03-04", { amount: 30_000 }),
    stay("2027-03-10", "2027-03-12", { source: "booking" as const, amount: 40_000 }),
    stay("2027-03-20", "2027-03-21", { source: "direct" as const }),
  ];
  const costs = [
    charge({ id: 1, label: "Commission", frequency: "percent", amount: 1500, appliesTo: "booking" }),
    charge({ id: 2, label: "Cleaning", frequency: "per_stay", amount: 5_000 }),
    charge({ id: 3, label: "Loan", frequency: "monthly", amount: 60_000 }),
  ];

  it("splits a month by where each stay came from, the largest first", () => {
    const { bySource, gross } = summariseMonth("2027-03", stays, costs, rates);
    expect(bySource.map((line) => line.source)).toEqual(["booking", "airbnb", "direct"]);
    expect(bySource.reduce((sum, line) => sum + line.gross, 0)).toBe(gross);
    expect(bySource[0]).toEqual({
      source: "booking",
      gross: 40_000,
      estimated: 0,
      // Its commission and its one cleaning; the loan belongs to no platform.
      costs: 6_000 + 5_000,
      net: 29_000,
      nights: 2,
      arrivals: 1,
    });
    expect(bySource[1]).toMatchObject({ source: "airbnb", gross: 30_000, costs: 5_000, nights: 3 });
    expect(bySource[2]).toMatchObject({ source: "direct", gross: 10_000, estimated: 10_000, costs: 5_000 });
  });

  it("leaves out a platform with no night in the period, and adds a year up from its months", () => {
    expect(summariseMonth("2027-04", stays, costs, rates).bySource).toEqual([]);
    const year = summariseYear(
      "2027",
      [...stays, stay("2027-06-01", "2027-06-03", { amount: 20_000 })],
      costs,
      rates,
    );
    expect(year.bySource.find((line) => line.source === "airbnb")).toMatchObject({
      gross: 50_000,
      costs: 10_000,
      nights: 5,
      arrivals: 2,
    });
  });
});

describe("combineMonths", () => {
  it("adds up each platform over the months, so one missing from a month still shows", () => {
    const stays = [
      stay("2027-03-10", "2027-03-12", { source: "booking", amount: 20_000 }),
      stay("2027-04-10", "2027-04-13", { source: "airbnb", amount: 30_000 }),
    ];
    const months = ["2027-03", "2027-04"].map((month) => summariseMonth(month, stays, [], rates));
    const period = combineMonths("last", months);
    expect(period.month).toBe("last");
    expect(period.gross).toBe(50_000);
    expect(period.bySource.map((line) => [line.source, line.gross, line.nights])).toEqual([
      ["airbnb", 30_000, 3],
      ["booking", 20_000, 2],
    ]);
  });
});

describe("bookedWithin", () => {
  it("counts each stay's nights inside the window, its payout split by night", () => {
    const booked = bookedWithin(
      [
        // Began before the window: 2 of its 4 nights are inside.
        stay("2026-12-09", "2026-12-13", { amount: 40000 }),
        // Inside: 3 nights at the nightly rate, an estimate.
        stay("2027-02-01", "2027-02-04"),
        // Runs past the end: 1 of its 2 nights.
        stay("2027-12-10", "2027-12-12", { amount: 30000 }),
        // After the window: nothing.
        stay("2027-12-20", "2027-12-22", { amount: 99900 }),
      ],
      rates,
      "2026-12-11",
      "2027-12-11",
    );
    expect(booked).toEqual({ gross: 20000 + 30000 + 15000, estimated: 30000, nights: 6, stays: 3 });
  });
});

describe("keptWithin", () => {
  const FROM = "2026-12-22";
  const loan = { category: "loan" as const, frequency: "monthly" as const, startsOn: "2025-02-01" };

  it("takes the charges, then the loan, off the known payouts", () => {
    const kept = keptWithin(
      [
        // 10 of its 20 nights are left, and its cleaning was counted when it arrived.
        stay("2026-12-12", "2027-01-01", { amount: 200_000 }),
        stay("2027-03-01", "2027-03-05", { amount: 40_000 }),
        // No payout yet: nothing brought in, but it will be cleaned.
        stay("2027-04-01", "2027-04-03"),
      ],
      [
        charge({ frequency: "monthly", amount: 3_000, startsOn: "2026-11-01" }),
        charge({ id: 2, frequency: "per_stay", amount: 5_000, startsOn: "2026-11-01" }),
        charge({ id: -1, amount: 90_600, ...loan }),
      ],
      FROM,
    );
    expect(kept).toEqual({
      payout: 140_000,
      charges: 12 * 3_000 + 2 * 5_000,
      loan: 12 * 90_600,
      afterCharges: 94_000,
      afterLoan: 94_000 - 1_087_200,
      unpriced: 1,
    });
  });

  it("counts a commission and a tax per night on the nights inside the window alone", () => {
    const kept = keptWithin(
      // 2 of its 4 nights fall before the window's end.
      [stay("2027-12-20", "2027-12-24", { amount: 40_000 })],
      [
        charge({ frequency: "percent", amount: 1_000 }),
        charge({ id: 2, frequency: "per_night", amount: 200 }),
      ],
      FROM,
    );
    expect(kept).toMatchObject({ payout: 20_000, charges: 2_000 + 400 });
  });

  it("counts twelve monthly payments on any day, fewer once a loan ends", () => {
    const monthly = [charge({ amount: 100, ...loan })];
    for (const day of ["2026-12-01", "2026-12-22", "2026-12-31", "2027-03-02", "2028-02-29"])
      expect(keptWithin([], monthly, day).loan).toBe(1_200);
    expect(keptWithin([], [charge({ amount: 100, ...loan, endsOn: "2027-03-01" })], FROM).loan).toBe(300);
  });

  it("counts a one-off charge on its date, and a yearly one once", () => {
    const once = (startsOn: string) => charge({ frequency: "once", amount: 700, startsOn });
    const costs = [once("2026-12-20"), once("2026-12-28"), once("2027-12-21"), once("2027-12-22")];
    expect(keptWithin([], costs, FROM).charges).toBe(1_400);
    const yearly = charge({ frequency: "yearly", amount: 24_000, startsOn: "2026-01-01" });
    expect(keptWithin([], [yearly], FROM).charges).toBe(24_000);
  });
});
