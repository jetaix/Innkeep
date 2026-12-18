import { describe, expect, it } from "vitest";
import { platformStats } from "./platforms";

const stay = (
  source: "airbnb" | "booking" | "direct",
  checkIn: string,
  checkOut: string,
  extra: { kind?: "reservation" | "block"; status?: "confirmed" | "cancelled" } = {},
) => ({ source, checkIn, checkOut, kind: extra.kind ?? "reservation", status: extra.status ?? "confirmed" });

describe("platformStats", () => {
  it("shares the reservations between the platforms and averages their nights", () => {
    const stats = platformStats([
      stay("airbnb", "2027-01-01", "2027-01-03"),
      stay("airbnb", "2027-01-10", "2027-01-14"),
      stay("booking", "2027-02-01", "2027-02-08"),
      stay("direct", "2027-03-01", "2027-03-04"),
    ]);
    expect(stats.rows).toEqual([
      { source: "airbnb", stays: 2, share: 0.5, nights: 6, averageNights: 3 },
      { source: "booking", stays: 1, share: 0.25, nights: 7, averageNights: 7 },
      { source: "direct", stays: 1, share: 0.25, nights: 3, averageNights: 3 },
    ]);
    expect(stats.total).toEqual({ stays: 4, nights: 16, averageNights: 4 });
  });

  it("leaves out closed periods, cancelled stays and platforms with none", () => {
    const stats = platformStats([
      stay("booking", "2027-01-01", "2027-03-01", { kind: "block" }),
      stay("booking", "2027-04-01", "2027-04-05", { status: "cancelled" }),
      stay("airbnb", "2027-05-01", "2027-05-03"),
    ]);
    expect(stats.rows.map((row) => row.source)).toEqual(["airbnb"]);
    expect(stats.total).toEqual({ stays: 1, nights: 2, averageNights: 2 });
  });

  it("is empty without a reservation", () => {
    expect(platformStats([])).toEqual({ rows: [], total: { stays: 0, nights: 0, averageNights: 0 } });
  });
});
