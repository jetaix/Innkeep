import { describe, expect, it } from "vitest";
import { TESTFLIGHT_NOTES_LIMIT, nextVersion, testflightNotes } from "./release.mjs";

describe("the version a release takes", () => {
  it("goes one step up, and starts the smaller numbers again", () => {
    expect(nextVersion("0.1.9", "patch")).toBe("0.1.10");
    expect(nextVersion("0.1.9", "minor")).toBe("0.2.0");
    expect(nextVersion("0.1.9", "major")).toBe("1.0.0");
  });

  it("is the one asked for, unless the stores already have a later one", () => {
    expect(nextVersion("0.1.9", "1.0.0")).toBe("1.0.0");
    expect(nextVersion("0.1.9", "0.1.9")).toBe("0.1.9");
    expect(nextVersion("0.1.9", "0.1.8")).toBeNull();
    expect(nextVersion("1.2.0", "0.9.9")).toBeNull();
  });

  it("is refused when it is not a version", () => {
    expect(nextVersion("0.1.9", "next")).toBeNull();
    expect(nextVersion("0.1.9", "1.0")).toBeNull();
  });
});

describe("what TestFlight testers are told", () => {
  const store = (notes?: string) => ({ apple: { info: { "en-US": { releaseNotes: notes } } } });

  it("is the version's English notes", () => {
    expect(testflightNotes(store("• A new look.\n"))).toBe("• A new look.");
  });

  it("is nothing when the version has no notes", () => {
    expect(testflightNotes(store())).toBe("");
    expect(testflightNotes({})).toBe("");
  });

  it("is cut to what TestFlight takes", () => {
    const notes = testflightNotes(store("a".repeat(TESTFLIGHT_NOTES_LIMIT + 10)));
    expect(notes).toHaveLength(TESTFLIGHT_NOTES_LIMIT);
    expect(notes.endsWith("…")).toBe(true);
  });
});
