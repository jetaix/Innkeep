import { describe, expect, it } from "vitest";
import type { Reservation } from "@/db/schema";
import type { ISODate } from "@/lib/dates";
import { comingStays } from "./next";

const stay = (
  source: Reservation["source"],
  kind: Reservation["kind"],
  checkIn: string,
  checkOut: string,
) => ({
  source,
  kind,
  checkIn: checkIn as ISODate,
  checkOut: checkOut as ISODate,
});

describe("comingStays", () => {
  it("lists guest stays and Booking.com's closed periods in date order, not Airbnb's closed dates", () => {
    const shown = comingStays(
      [
        stay("airbnb", "reservation", "2026-01-10", "2026-01-12"),
        stay("booking", "block", "2026-01-04", "2026-01-06"),
        stay("airbnb", "block", "2026-01-02", "2026-01-03"),
        // Over before the day asked about.
        stay("booking", "block", "2025-12-20", "2026-01-01"),
      ],
      "2026-01-01" as ISODate,
    );
    expect(shown.map((s) => [s.source, s.checkIn])).toEqual([
      ["booking", "2026-01-04"],
      ["airbnb", "2026-01-10"],
    ]);
  });
});
