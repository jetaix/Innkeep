import { describe, expect, it } from "vitest";
import { type Sortable, sortSources, toggleSourceSort } from "./sort";

type Row = Sortable & { id: string; name: string; from: string };
const rows: Row[] = [
  { id: "a", name: "Réservations", from: "Airbnb", at: 300, state: "fresh" },
  { id: "b", name: "Calendrier", from: "Booking.com", at: 100, state: "stale" },
  { id: "c", name: "Avis", from: "Airbnb", at: null, state: "never" },
  { id: "d", name: "Conseils", from: "Claude", at: 200, state: "fresh", error: "Timed out" },
  { id: "e", name: "calendrier", from: "Airbnb", at: 300, state: "fresh" },
];
const labels = { name: (row: Row) => row.name, from: (row: Row) => row.from };
const ids = (sort: Parameters<typeof sortSources>[1]) =>
  sortSources(rows, sort, labels, "fr").map((row) => row.id);

describe("sorting the Data tables", () => {
  it("keeps the listed order until a column is chosen", () => {
    expect(ids(null)).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("sorts data and source names A to Z, ignoring case, ties in the listed order", () => {
    expect(ids({ key: "name", dir: "asc" })).toEqual(["c", "b", "e", "d", "a"]);
    expect(ids({ key: "from", dir: "asc" })).toEqual(["a", "c", "e", "b", "d"]);
    expect(ids({ key: "from", dir: "desc" })).toEqual(["d", "b", "a", "c", "e"]);
  });

  it("sorts by last read, never read counting as the oldest", () => {
    expect(ids({ key: "read", dir: "asc" })).toEqual(["c", "b", "d", "a", "e"]);
    expect(ids({ key: "read", dir: "desc" })).toEqual(["a", "e", "d", "b", "c"]);
  });

  it("puts what needs a hand first: failed, out of date, never read, then up to date", () => {
    expect(ids({ key: "state", dir: "asc" })).toEqual(["d", "b", "c", "a", "e"]);
    expect(ids({ key: "state", dir: "desc" })).toEqual(["a", "e", "c", "b", "d"]);
  });

  it("starts a new column ascending and turns it round on a second click", () => {
    expect(toggleSourceSort(null, "read")).toEqual({ key: "read", dir: "asc" });
    expect(toggleSourceSort({ key: "read", dir: "asc" }, "read")).toEqual({ key: "read", dir: "desc" });
    expect(toggleSourceSort({ key: "read", dir: "desc" }, "state")).toEqual({ key: "state", dir: "asc" });
  });
});
