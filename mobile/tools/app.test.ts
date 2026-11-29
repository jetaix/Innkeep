import { describe, expect, it } from "vitest";
import { money, monthGrids, monthLabel, nights, origin, plain } from "../app";

describe("the address a host types", () => {
  it("is https unless it says otherwise, and keeps only the origin", () => {
    expect(origin("innkeep.example.com")).toBe("https://innkeep.example.com");
    expect(origin("  https://innkeep.example.com/overview?x=1 ")).toBe("https://innkeep.example.com");
    expect(origin("http://192.168.1.20:3000/")).toBe("http://192.168.1.20:3000");
  });

  it("is refused when it is not one", () => {
    expect(origin("")).toBeNull();
    expect(origin("not an address")).toBeNull();
    expect(origin("ftp://innkeep.example.com")).toBeNull();
  });
});

describe("a stay's figures", () => {
  it("counts nights between two days, across a month's end", () => {
    expect(nights("2026-01-30", "2026-02-02")).toBe(3);
    expect(nights("2026-03-28", "2026-03-30")).toBe(2);
    expect(nights("2026-01-03", "2026-01-03")).toBe(0);
    expect(nights("", "2026-01-03")).toBe(0);
  });

  it("writes minor units as money, without cents when there are none", () => {
    expect(money(123400, "EUR", "en")).toBe("€1,234");
    expect(money(61250, "EUR", "en")).toBe("€612.50");
    expect(money(61250, "EUR", "fr")).toMatch(/^612,50\s€$/);
  });
});

describe("what a person types and reads", () => {
  it("writes an amount back as it would be typed", () => {
    expect(plain(45000)).toBe("450");
    expect(plain(61250)).toBe("612.50");
  });

  it("names a month in the language on screen", () => {
    expect(monthLabel("2026-03", "en")).toBe("March 2026");
    expect(monthLabel("2026-03", "fr")).toBe("mars 2026");
    expect(monthLabel("2026", "en")).toBe("2026");
  });
});

describe("the calendar", () => {
  const stay = (source: string, kind: string, checkIn: string, checkOut: string) =>
    ({ source, kind, checkIn, checkOut }) as Parameters<typeof monthGrids>[0][number];

  it("lays three months out in weeks that start on Monday", () => {
    const months = monthGrids([], "2026-01-15", "en");
    expect(months.map((month) => month.key)).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(months[0].weekdays).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
    // 1 January 2026 is a Thursday: three blanks before it.
    expect(months[0].cells.slice(0, 4).map((cell) => cell.day)).toEqual([0, 0, 0, 1]);
    expect(months[0].cells.filter((cell) => cell.day > 0)).toHaveLength(31);
    expect(months[1].cells.filter((cell) => cell.day > 0)).toHaveLength(28);
    expect(months[0].cells.find((cell) => cell.today)?.date).toBe("2026-01-15");
  });

  it("carries the year over, and marks a night by where it was booked, not the day of departure", () => {
    const months = monthGrids(
      [
        stay("airbnb", "reservation", "2026-12-30", "2027-01-02"),
        stay("direct", "block", "2027-01-01", "2027-01-03"),
      ],
      "2026-12-01",
      "en",
    );
    expect(months.map((month) => month.key)).toEqual(["2026-12", "2027-01", "2027-02"]);
    const marks = (date: string) =>
      months.flatMap((month) => month.cells).find((cell) => cell.date === date)?.marks;
    expect(marks("2026-12-29")).toEqual([]);
    expect(marks("2026-12-31")).toEqual(["airbnb"]);
    expect(marks("2027-01-01")).toEqual(["airbnb", "block"]);
    expect(marks("2027-01-02")).toEqual(["block"]);
    expect(marks("2027-01-03")).toEqual([]);
  });
});
