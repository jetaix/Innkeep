import { describe, expect, it } from "vitest";
import { nextVersion } from "./release.mjs";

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
