import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(readFileSync(path.join(__dirname, "manifest.json"), "utf8")) as {
  content_scripts: { matches: string[] }[];
};

/**
 * A Chrome match pattern as a regular expression. The path part is compared
 * with the path and the query together, so "/hosting/*" does not match
 * "/hosting?tab=upcoming".
 */
const toRegExp = (pattern: string) =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);

const runs = (url: string) =>
  manifest.content_scripts.some((script) => script.matches.some((pattern) => toRegExp(pattern).test(url)));

describe("the pages the extension runs on", () => {
  it("includes the Airbnb Today page Innkeep opens for reservations, on every Airbnb site it lists", () => {
    for (const origin of ["https://www.airbnb.fr", "https://www.airbnb.com", "https://www.airbnb.co.uk"]) {
      expect(runs(`${origin}/hosting?tab=upcoming`), origin).toBe(true);
      expect(runs(`${origin}/hosting`), origin).toBe(true);
      expect(runs(`${origin}/hosting/listings/editor/123`), origin).toBe(true);
    }
  });
});
