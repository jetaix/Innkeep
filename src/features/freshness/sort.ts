import type { Freshness } from "./state";

/** A column of the Data tables that sorts them. */
export type SourceSortKey = "name" | "from" | "read" | "state";
export type SourceSort = { key: SourceSortKey; dir: "asc" | "desc" };

/** What a row needs to be sorted: the same fields the Data page shows. */
export type Sortable = {
  at: number | null;
  state: Freshness;
  error?: string | null;
};

/** Failed first, then out of date, never read, and up to date last: what needs a hand comes first. */
const URGENCY: Record<Freshness | "failed", number> = { failed: 0, stale: 1, never: 2, fresh: 3 };

/** A second click on the same column turns its order round; a new column starts ascending. */
export function toggleSourceSort(sort: SourceSort | null, key: SourceSortKey): SourceSort {
  if (sort?.key === key) return { key, dir: sort.dir === "asc" ? "desc" : "asc" };
  return { key, dir: "asc" };
}

/**
 * The rows in the order asked for, or as listed when nothing is asked.
 * Ascending means: data A to Z, source A to Z, oldest read first (never read
 * before anything), and what needs updating first. Ties keep the listed order.
 */
export function sortSources<T extends Sortable>(
  rows: T[],
  sort: SourceSort | null,
  labels: { name: (row: T) => string; from: (row: T) => string },
  locale?: string,
): T[] {
  if (!sort) return rows;
  const sign = sort.dir === "asc" ? 1 : -1;
  const names = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  const compare = (a: T, b: T): number => {
    switch (sort.key) {
      case "name":
        return names.compare(labels.name(a), labels.name(b));
      case "from":
        return names.compare(labels.from(a), labels.from(b));
      case "read": {
        const x = a.at ?? Number.NEGATIVE_INFINITY;
        const y = b.at ?? Number.NEGATIVE_INFINITY;
        return x === y ? 0 : x < y ? -1 : 1;
      }
      case "state":
        return URGENCY[a.error ? "failed" : a.state] - URGENCY[b.error ? "failed" : b.state];
    }
  };
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => compare(a.row, b.row) * sign || a.index - b.index)
    .map(({ row }) => row);
}
