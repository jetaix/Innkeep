import { describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = ":memory:";
vi.mock("server-only", () => ({}));

import { type DataSource, oldReservations } from "./sources";

const source = (extra: Partial<DataSource>): DataSource => ({
  id: "x",
  kind: "adminPages",
  propertyId: 1,
  channel: "booking",
  at: null,
  state: "never",
  automatic: false,
  action: { type: "run", sourceId: "x", lookup: false },
  ...extra,
});
describe("oldReservations", () => {
  const now = Date.parse("2027-03-10T12:00:00Z");
  const days = (n: number) => now - n * 86_400_000;

  it("keeps reservation pages read seven days ago or more", () => {
    const old = oldReservations(
      [
        source({ id: "week", kind: "reservations", at: days(7) }),
        source({ id: "month", kind: "reservations", at: days(30) }),
        source({ id: "six days", kind: "reservations", at: days(6.9) }),
      ],
      now,
    );
    expect(old.map((entry) => entry.id)).toEqual(["week", "month"]);
  });

  it("leaves out other data, pages never read and pages that cannot be read yet", () => {
    const old = oldReservations(
      [
        source({ id: "admin", at: days(30) }),
        source({ id: "never", kind: "reservations" }),
        source({
          id: "blocked",
          kind: "reservations",
          at: days(30),
          action: { type: "blocked", reason: "extension" },
        }),
      ],
      now,
    );
    expect(old).toEqual([]);
  });
});
