import { describe, expect, it } from "vitest";
import { problem, subjectOf } from "./commit-message.mjs";

describe("a commit's first line", () => {
  it("is a type, an optional scope, and what changed", () => {
    expect(problem("feat: a stay can be split in two")).toBe("");
    expect(problem("fix(mobile): today opens on the right month")).toBe("");
    expect(problem("docs(readme): how to back the data up (#12)")).toBe("");
  });

  it("marks a breaking change with a bang before the colon", () => {
    expect(problem("feat(api)!: amounts are sent in minor units")).toBe("");
    expect(problem("refactor!: drop the v1 calendar feed")).toBe("");
  });

  it("refuses a line with no type, or a type nobody agreed on", () => {
    expect(problem("Mobile: the Safari extension inside the iPhone app")).not.toBe("");
    expect(problem("update stuff")).not.toBe("");
    expect(problem("feature(web): a new page")).toContain("`feature` is not a type");
    expect(problem("fix(web):no space")).not.toBe("");
    expect(problem("fix(): an empty scope")).not.toBe("");
    expect(problem("fix: ")).not.toBe("");
  });

  it("lets through what git writes itself", () => {
    expect(problem("Merge branch 'main' into feat/slabs")).toBe("");
    expect(problem('Revert "feat: a stay can be split in two"')).toBe("");
    expect(problem("fixup! feat: a stay can be split in two")).toBe("");
  });

  it("is read past the blank lines and git's own comments", () => {
    expect(subjectOf("\n# Please enter the commit message\nfix: one\n\nbody")).toBe("fix: one");
    expect(subjectOf("# only comments\n")).toBe("");
  });
});
