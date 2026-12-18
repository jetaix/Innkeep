import { describe, expect, it } from "vitest";
import { bumpFor, withNotes } from "./auto-release.mjs";

describe("bumpFor", () => {
  it("raises the minor version for a feature", () => {
    expect(bumpFor(["fix(web): a", "feat(extension): b"])).toBe("minor");
  });
  it("raises the minor version for a breaking change before 1.0", () => {
    expect(bumpFor(["refactor(web)!: c"])).toBe("minor");
  });
  it("raises the patch version for anything else", () => {
    expect(bumpFor(["fix(web): a", "chore(deps): b", "docs: c"])).toBe("patch");
  });
  it("releases nothing for docs, tests, CI, style or its own commits", () => {
    expect(
      bumpFor(["docs: a", "test(web): b", "ci: c", "style: d", "chore(release): web 0.4.0 (#1)"]),
    ).toBeNull();
    expect(bumpFor([])).toBeNull();
  });
});

describe("withNotes", () => {
  const head = "# Changelog\n\nIntro.\n";
  it("keeps notes someone wrote", () => {
    const text = `${head}\n## Unreleased\n\n### Fixed\n\n- A thing.\n\n## 0.3.0 - 2026-12-16\n\n- Old.\n`;
    expect(withNotes(text, ["fix(web): other"])).toBe(text);
  });
  it("lists the merged titles when nobody wrote any", () => {
    const text = `${head}\n## Unreleased\n\n## 0.3.0 - 2026-12-16\n\n- Old.\n`;
    expect(withNotes(text, ["fix(web): the menu opens Data (#2)", "chore(release): web 0.3.0"])).toBe(
      `${head}\n## Unreleased\n\n### Changed\n\n- The menu opens Data (#2)\n\n## 0.3.0 - 2026-12-16\n\n- Old.\n`,
    );
  });
});
