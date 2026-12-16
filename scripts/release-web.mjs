#!/usr/bin/env node
/**
 * Starts a new version of Innkeep's web app and server (the site, the
 * dashboard, the API, and what a self-hosted server runs): raises `version`
 * in `package.json` and turns the "Unreleased" part of `CHANGELOG.md` into
 * that version's part, dated today, with an empty "Unreleased" above it.
 *
 *   bun run release:web          0.3.0 -> 0.3.1
 *   bun run release:web minor    0.3.0 -> 0.4.0
 *   bun run release:web major    0.3.0 -> 1.0.0
 *   bun run release:web 0.5.0    that version exactly
 *
 * Commit both files on a branch and merge its pull request: on main,
 * .github/workflows/releases.yml tags the commit `web-v<version>` and makes
 * its GitHub Release, whose notes are that part of the changelog
 * (scripts/github-release.mjs). The app shows the version it was built with
 * and links to that release.
 */
import { readFileSync, writeFileSync } from "node:fs";

const PACKAGE = "package.json";
const CHANGELOG = "CHANGELOG.md";
const UNRELEASED = "## Unreleased";

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** The version after `current`, from `patch`, `minor`, `major` or a version written out. */
export function nextVersion(current, asked = "patch") {
  const parts = current.split(".").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 0)) {
    throw new Error(`${PACKAGE} has version "${current}"; expected three numbers, like 0.3.0.`);
  }
  const [major, minor, patch] = parts;
  const steps = {
    patch: `${major}.${minor}.${patch + 1}`,
    minor: `${major}.${minor + 1}.0`,
    major: `${major + 1}.0.0`,
  };
  const next = steps[asked] ?? asked;
  if (!/^\d+\.\d+\.\d+$/.test(next)) {
    throw new Error(`"${asked}" is not patch, minor, major or a version like 0.4.0.`);
  }
  const order = next.split(".").map(Number);
  const differs = order.findIndex((part, at) => part !== parts[at]);
  if (differs === -1 || order[differs] < parts[differs]) {
    throw new Error(`${next} is not higher than the current version, ${current}.`);
  }
  return next;
}

/** Keep a Changelog's order of the kinds of change. */
const KINDS = ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"];

/**
 * One heading per kind of change, in Keep a Changelog's order: entries added
 * over time under a second "### Added" join the first one.
 */
export function mergeKinds(body) {
  const intro = [];
  /** Each kind's runs of lines, one per heading it had. */
  const kinds = new Map();
  let current = intro;
  for (const line of body.split("\n")) {
    const heading = /^### (.+)$/.exec(line);
    if (heading) {
      const name = heading[1].trim();
      if (!kinds.has(name)) kinds.set(name, []);
      current = [];
      kinds.get(name).push(current);
      continue;
    }
    current.push(line);
  }
  const at = (name) => (KINDS.includes(name) ? KINDS.indexOf(name) : KINDS.length);
  const names = [...kinds.keys()].sort((a, b) => at(a) - at(b));
  const trim = (lines) => lines.join("\n").trim();
  return [
    trim(intro),
    ...names.map((name) => `### ${name}\n\n${kinds.get(name).map(trim).filter(Boolean).join("\n\n")}`),
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** The changelog with its "Unreleased" part named `version` and dated `day`, and a new empty "Unreleased". */
export function rollChangelog(text, version, day) {
  const at = text.indexOf(`\n${UNRELEASED}\n`);
  if (at === -1) throw new Error(`${CHANGELOG} has no "${UNRELEASED}" heading.`);
  if (text.includes(`\n## ${version} `)) throw new Error(`${CHANGELOG} already has a part for ${version}.`);
  const start = at + UNRELEASED.length + 2;
  const nextPart = text.indexOf("\n## ", start);
  const body = text.slice(start, nextPart === -1 ? undefined : nextPart).trim();
  if (!body) throw new Error(`"${UNRELEASED}" in ${CHANGELOG} is empty: say what changed before releasing.`);
  const rest = nextPart === -1 ? "" : text.slice(nextPart);
  return `${text.slice(0, at)}\n${UNRELEASED}\n\n## ${version} - ${day}\n\n${mergeKinds(body)}\n${rest}`;
}

function main(args) {
  const pkgText = readFileSync(PACKAGE, "utf8");
  const current = JSON.parse(pkgText).version;
  try {
    const next = nextVersion(current, args[0]);
    const day = new Date().toISOString().slice(0, 10);
    const changelog = rollChangelog(readFileSync(CHANGELOG, "utf8"), next, day);
    // Only the version changes: the rest of the file keeps its layout.
    const written = pkgText.replace(/("version"\s*:\s*")[^"]+(")/, `$1${next}$2`);
    if (JSON.parse(written).version !== next) fail(`Could not write the version in ${PACKAGE}.`);
    writeFileSync(PACKAGE, written);
    writeFileSync(CHANGELOG, changelog);
    console.log(`${PACKAGE}  ${current} -> ${next}`);
    console.log(`${CHANGELOG}  "Unreleased" is now "${next} - ${day}"`);
    console.log(`Commit both on a branch and merge it: main then releases web-v${next}.`);
  } catch (error) {
    fail(error.message);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
