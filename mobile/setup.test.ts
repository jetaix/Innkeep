import { describe, expect, it } from "vitest";
import { SETUP_DAYS, setupCalendar } from "./app";

describe("setupCalendar", () => {
  it("places each period on the next four weeks and counts the nights taken once", () => {
    const shown = setupCalendar(
      [
        { source: "airbnb", checkIn: "2026-01-03", checkOut: "2026-01-06" },
        { source: "booking", checkIn: "2026-01-05", checkOut: "2026-01-07" },
        // Before today, after the four weeks, or from another source: not drawn.
        { source: "airbnb", checkIn: "2025-12-20", checkOut: "2025-12-24" },
        { source: "booking", checkIn: "2026-03-01", checkOut: "2026-03-04" },
        { source: "direct", checkIn: "2026-01-10", checkOut: "2026-01-12" },
        // Running past the four weeks: cut at their end.
        { source: "airbnb", checkIn: "2026-01-27", checkOut: "2026-02-03" },
      ],
      "2026-01-01",
    );
    expect(shown.bars.map(({ lane, from, to }) => [lane, from, to])).toEqual([
      ["airbnb", 2, 5],
      ["booking", 4, 6],
      ["airbnb", 26, SETUP_DAYS],
    ]);
    // Jan 3, 4, 5 and 6 (Jan 5 on both), then Jan 27 and 28.
    expect(shown.nights).toBe(6);
    expect(shown.weeks.map((w) => w.label)).toEqual(["1 Jan", "8 Jan", "15 Jan", "22 Jan"]);
    expect(setupCalendar([], "2026-01-01", "fr").weeks[0].label).toBe("1 janv.");
  });

  it("draws nothing before a calendar has brought anything in", () => {
    expect(setupCalendar([], "2026-01-01")).toMatchObject({ bars: [], nights: 0 });
  });
});
