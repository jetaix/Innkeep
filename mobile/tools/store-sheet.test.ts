import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sheetPath, storeSheet } from "./store-sheet.mjs";

const here = path.join(import.meta.dirname, "..");
const store = JSON.parse(readFileSync(path.join(here, "store.config.json"), "utf8"));

describe("the App Store listing kept for each version", () => {
  it("is committed for the current version, as store.config.json gives it", () => {
    // Out of date: run `bun run release --no-build` in mobile/ and commit releases/.
    expect(readFileSync(sheetPath(here, store.apple.version), "utf8")).toBe(storeSheet(store));
  });

  it("names the version, and counts each text against Apple's limit", () => {
    const sheet = storeSheet(store);
    expect(sheet).toContain(`# Innkeep for iPhone ${store.apple.version}`);
    expect(sheet).toContain(`**Subtitle** (${[...store.apple.info["en-US"].subtitle].length}/30)`);
    expect(sheet).toContain(store.apple.info["fr-FR"].releaseNotes);
  });
});
