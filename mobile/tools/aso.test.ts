import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The rules of docs/store/ASO.md that a machine can check, on store.config.json.
const store = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "store.config.json"), "utf8"));
const BRAND = "Innkeep Club";
// Other companies' names, even inside a longer word.
const COMPANIES = ["airbnb", "vrbo", "abritel", "hospitable"];
// Words that never help a search, as whole words ("appartement" is fine). "com" catches Booking.com.
const WASTED = ["app", "apps", "iphone", "innkeep", "club", "com"];

const words = (text: string) =>
  text
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}-]+/u)
    .filter(Boolean);

describe.each(Object.entries(store.apple.info) as [string, Record<string, unknown>][])(
  "the App Store search fields in %s",
  (_language, info) => {
    const title = info.title as string;
    const subtitle = info.subtitle as string;
    const keywords = info.keywords as string[];

    it("fit Apple's limits", () => {
      expect([...title].length).toBeLessThanOrEqual(30);
      expect([...subtitle].length).toBeLessThanOrEqual(30);
      expect([...keywords.join(",")].length).toBeLessThanOrEqual(100);
    });

    it("put a keyword before the brand in the name", () => {
      expect(title.endsWith(BRAND)).toBe(true);
      expect(title.length).toBeGreaterThan(BRAND.length);
    });

    it("use most of the keywords field, one word each, without spaces", () => {
      expect([...keywords.join(",")].length).toBeGreaterThanOrEqual(90);
      for (const keyword of keywords) expect(keyword).toMatch(/^[\p{Ll}\p{N}-]+$/u);
    });

    it("never repeat a word between the name, subtitle and keywords", () => {
      const all = [...words(title.replace(BRAND, "")), ...words(subtitle), ...keywords];
      expect(all.length).toBe(new Set(all).size);
    });

    it("name no other company and waste no word", () => {
      const all = [...words(title.replace(BRAND, "")), ...words(subtitle), ...keywords];
      for (const word of all) {
        expect(COMPANIES.some((name) => word.includes(name))).toBe(false);
        expect(WASTED).not.toContain(word);
      }
    });
  },
);
