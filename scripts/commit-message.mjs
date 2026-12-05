#!/usr/bin/env node
/**
 * Checks that a commit's first line follows Conventional Commits 1.0.0
 * (https://www.conventionalcommits.org/en/v1.0.0/): `type(scope): description`,
 * the scope optional, a `!` before the colon for a breaking change.
 *
 *   node scripts/commit-message.mjs <file>      the commit-msg hook: git's message file
 *   node scripts/commit-message.mjs --title     a pull request's title, read from PR_TITLE
 *
 * A pull request is squashed into one commit named by its title, so the title
 * follows the same rule.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
];

/** What git writes itself: a merge, a revert, and the commits `rebase --autosquash` folds away. */
const GIT_OWN = /^(Merge |Revert "|fixup! |squash! |amend! )/;
const SUBJECT = /^([a-z]+)(\([^()\s][^()]*\))?(!)?: (\S.*)$/;

/** What is wrong with a commit's first line, in words; "" when it follows the rule. */
export function problem(subject) {
  if (GIT_OWN.test(subject)) return "";
  const match = SUBJECT.exec(subject);
  if (!match)
    return "it is not written as `type(scope): description`, for example `fix(calendar): a stay ends on its last night`";
  if (!TYPES.includes(match[1])) return `\`${match[1]}\` is not a type: use one of ${TYPES.join(", ")}`;
  return "";
}

/** A message's first line that says something: git drops the lines that start with `#`. */
export function subjectOf(message) {
  return (
    message
      .split("\n")
      .map((line) => line.trimEnd())
      .find((line) => line !== "" && !line.startsWith("#")) ?? ""
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const title = process.argv[2] === "--title";
  const subject = title
    ? (process.env.PR_TITLE ?? "").trim()
    : subjectOf(readFileSync(process.argv[2], "utf8"));
  const wrong = subject === "" && !title ? "" : problem(subject);
  if (wrong !== "") {
    console.error(
      `${title ? "This pull request's title" : "This commit message"} does not follow Conventional Commits:`,
    );
    console.error(`  ${subject}`);
    console.error(`  ${wrong}.`);
    console.error(
      "See CONTRIBUTING.md, “Commit messages”, and https://www.conventionalcommits.org/en/v1.0.0/",
    );
    process.exit(1);
  }
}
