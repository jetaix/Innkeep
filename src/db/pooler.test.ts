import { describe, expect, it } from "vitest";
import { POOLER_OPTIONS } from "@/db";

describe("talking to Supabase's pooler", () => {
  it("never pipelines queries, which Supavisor in transaction mode leaves unanswered", () => {
    expect(POOLER_OPTIONS.max_pipeline).toBe(1);
    expect(POOLER_OPTIONS.prepare).toBe(false);
  });

  it("gives up on a query well before the 60 s a request may last", () => {
    expect(POOLER_OPTIONS.query_timeout).toBeGreaterThan(0);
    expect(POOLER_OPTIONS.query_timeout).toBeLessThan(60);
  });
});
