import { afterEach, expect, it, vi } from "vitest";
import { loadStays } from "./innkeep";

// The Contract tests answer Stays with nine months (a reply there holds 64 KiB); the year ahead is
// checked here.
afterEach(() => vi.unstubAllGlobals());

it("the stays calendar runs from this month through the same month next year", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ stays: [], conflicts: [], links: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ),
  );
  const read = loadStays as unknown as (
    s: string,
    l: string,
    t: string,
  ) => Promise<{ months: { key: string }[] }>;
  const stays = await read("https://inn.test", "en", "2026-01-01");
  expect(stays.months.map((m) => m.key)).toHaveLength(13);
  expect(stays.months.at(0)?.key).toBe("2026-01");
  expect(stays.months.at(12)?.key).toBe("2027-01");
});
