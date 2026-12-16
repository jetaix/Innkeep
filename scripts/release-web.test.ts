import { describe, expect, it } from "vitest";
import { mergeKinds, nextVersion, rollChangelog } from "./release-web.mjs";

describe("nextVersion", () => {
  it("steps patch, minor and major", () => {
    expect(nextVersion("0.3.0")).toBe("0.3.1");
    expect(nextVersion("0.3.4", "minor")).toBe("0.4.0");
    expect(nextVersion("0.3.4", "major")).toBe("1.0.0");
    expect(nextVersion("0.3.4", "0.10.0")).toBe("0.10.0");
  });

  it("refuses a version that is not higher", () => {
    expect(() => nextVersion("0.3.0", "0.3.0")).toThrow(/not higher/);
    expect(() => nextVersion("0.3.0", "0.2.9")).toThrow(/not higher/);
    expect(() => nextVersion("0.3.0", "soon")).toThrow(/not patch/);
  });
});

const CHANGELOG = `# Changelog

Intro.

## Unreleased

### Added

- One.

### Fixed

- Two.

### Added

- Three.

## 0.2.0 - 2026-11-19

### Added

- Zero.
`;

describe("rollChangelog", () => {
  it("names the unreleased part, dates it and leaves an empty one above", () => {
    expect(rollChangelog(CHANGELOG, "0.3.0", "2026-12-16")).toBe(`# Changelog

Intro.

## Unreleased

## 0.3.0 - 2026-12-16

### Added

- One.

- Three.

### Fixed

- Two.

## 0.2.0 - 2026-11-19

### Added

- Zero.
`);
  });

  it("refuses an empty unreleased part and a version already written", () => {
    const empty = CHANGELOG.replace(/## Unreleased[\s\S]*?(?=## 0\.2\.0)/, "## Unreleased\n\n");
    expect(() => rollChangelog(empty, "0.3.0", "2026-12-16")).toThrow(/empty/);
    expect(() => rollChangelog(CHANGELOG, "0.2.0", "2026-12-16")).toThrow(/already/);
  });
});

describe("mergeKinds", () => {
  it("keeps Keep a Changelog's order", () => {
    expect(mergeKinds("### Fixed\n\n- a\n\n### Removed\n\n- b")).toBe(
      "### Removed\n\n- b\n\n### Fixed\n\n- a",
    );
  });
});
