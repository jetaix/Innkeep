#!/usr/bin/env bun
/**
 * A new version for the stores: names it, then asks Expo to build the signed
 * iPhone app and send it to App Store Connect, where it waits in TestFlight
 * (Android is left out for now). Putting a version in front of the public
 * stays a decision made in the store. Run from this folder:
 *
 *   bun run release patch            0.1.0 becomes 0.1.1 (or `minor`, `major`, or a version such as 1.0.0)
 *   bun run release                  the same version again: only the build number goes up
 *   bun run release minor ios        the same: `ios` is the only platform for now
 *   bun run release --no-submit      build, and send nothing to the stores
 *   bun run release patch --no-build name the version and stop there
 *   bun run release --no-github      send to App Store Connect without a GitHub Release
 *
 * Once the iPhone archive is in App Store Connect, the version gets its GitHub
 * Release (ios-v<version>), at the commit this folder is. So a run that sends
 * the iPhone app starts only from a commit that is pushed, with nothing left
 * to commit in this folder: name a new version with `--no-build`, write its
 * notes, commit, push, then run `bun run release`. What TestFlight testers
 * are told to test is written by hand in App Store Connect: on Expo's free
 * plan no job can write it. The run prints the version's English releaseNotes
 * to paste there.
 *
 * The version is written in two places that must agree: `EXACT_VERSION` in
 * eas.json, which the build bakes into the app, and `version` in
 * store.config.json, which the App Store listing is pushed under. Each run
 * also writes the listing of that version to releases/<version>.md
 * (tools/store-sheet.mjs), to commit with it: the history of what each version
 * told the App Store. The build
 * number is Expo's to count: it goes up by one at each store build.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sheetPath, writeStoreSheet } from "./store-sheet.mjs";

const BUMPS = ["patch", "minor", "major"];
const PLATFORMS = ["ios"];

/** The version after `current`: one step up, or `asked` itself when it is a version. Null when it is neither. */
export function nextVersion(current, asked) {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(current)?.slice(1).map(Number);
  if (!parts) return null;
  const [major, minor, patch] = parts;
  if (asked === "major") return `${major + 1}.0.0`;
  if (asked === "minor") return `${major}.${minor + 1}.0`;
  if (asked === "patch") return `${major}.${minor}.${patch + 1}`;
  const wanted = /^(\d+)\.(\d+)\.(\d+)$/.exec(asked)?.slice(1).map(Number);
  if (!wanted) return null;
  // The stores refuse a version lower than the one they have.
  const lower = wanted.findIndex((n, i) => n !== parts[i]);
  return lower !== -1 && wanted[lower] < parts[lower] ? null : asked;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function git(args) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

/** The commit this folder is, for the GitHub Release; or why it cannot be named. */
export function releasedCommit(here) {
  const sha = git(["-C", here, "rev-parse", "HEAD"]);
  if (!sha) return { why: "this folder is not in a git repository" };
  if (git(["-C", here, "status", "--porcelain", "--", "."]))
    return { why: "this folder has changes not committed" };
  if (!git(["-C", here, "branch", "--remotes", "--contains", sha]))
    return { why: `${sha.slice(0, 7)} is not pushed` };
  return { sha };
}

/** TestFlight's "What to Test" takes 4000 characters at most. */
export const TESTFLIGHT_NOTES_LIMIT = 4000;

/** What to paste as TestFlight's "What to Test" for this version: its English App Store notes, cut to TestFlight's limit. */
export function testflightNotes(store) {
  const notes = (store.apple?.info?.["en-US"]?.releaseNotes ?? "").trim();
  if (notes.length <= TESTFLIGHT_NOTES_LIMIT) return notes;
  return `${notes.slice(0, TESTFLIGHT_NOTES_LIMIT - 1).trimEnd()}…`;
}

function rewrite(file, field, version) {
  const text = readFileSync(file, "utf8");
  if (!field.test(text)) fail(`${path.basename(file)} names no version to change.`);
  writeFileSync(file, text.replace(field, `$1${version}"`));
}

function main(args) {
  const here = path.dirname(import.meta.dirname);
  const easFile = path.join(here, "eas.json");
  const storeFile = path.join(here, "store.config.json");
  const eas = JSON.parse(readFileSync(easFile, "utf8"));
  const store = JSON.parse(readFileSync(storeFile, "utf8"));
  const current = eas.build.base.env.EXACT_VERSION;

  const build = !args.includes("--no-build");
  const submit = !args.includes("--no-submit");
  const github = !args.includes("--no-github");
  const words = args.filter((arg) => !["--no-build", "--no-submit", "--no-github"].includes(arg));
  const platform = words.find((word) => PLATFORMS.includes(word));
  const asked = words.find((word) => !PLATFORMS.includes(word));
  if (words.length > (platform ? 1 : 0) + (asked ? 1 : 0)) {
    fail(
      "Usage: bun run release [patch|minor|major|<version>] [ios] [--no-submit] [--no-build] [--no-github]",
    );
  }

  let version = current;
  if (asked) {
    version = nextVersion(current, asked);
    if (!version) {
      fail(`"${asked}" is not ${BUMPS.join(", ")} or a version from ${current} up, written like 1.2.3.`);
    }
  }
  if (version !== current || store.apple.version !== version) {
    // Only the number changes: the files keep their layout.
    rewrite(easFile, /("EXACT_VERSION":\s*")[^"]*"/, version);
    rewrite(storeFile, /("version":\s*")[^"]*"/, version);
    console.log(`Version ${current} is now ${version}, in eas.json and store.config.json.`);
    console.log('Write what is new in "releaseNotes" (store.config.json, both languages), then commit.');
  } else {
    console.log(`Version ${version}, as before: only the build number goes up.`);
  }
  // The version's App Store listing, kept in releases/ and committed with it.
  if (writeStoreSheet(here)) {
    console.log(`Wrote ${path.relative(here, sheetPath(here, version))}: commit it with the version.`);
  }
  if (!build) return;

  // The iPhone app's GitHub Release names the commit it was built from: it has to be that commit.
  let commit = "";
  if (submit && github) {
    const named = releasedCommit(here);
    if (named.why) {
      fail(
        `No GitHub Release can name this build: ${named.why}. Commit and push, then run \`bun run release\` again` +
          " (or add --no-github to send it without one).",
      );
    }
    commit = named.sha;
  }
  console.log(
    submit
      ? "Building, then sending to the stores. Follow it at the address below."
      : "Building only: nothing is sent to the stores.",
  );

  if (submit) {
    // Read again: this run may have just written the new version's notes.
    const notes = testflightNotes(JSON.parse(readFileSync(storeFile, "utf8")));
    if (notes) {
      console.log(
        'Once Apple has processed the build, paste this as its "What to Test" (App Store Connect, TestFlight):',
      );
      console.log(`\n${notes}\n`);
    }
  }

  // Expo is sent this folder as it is now, the new version included, committed or not.
  // `bun run eas` is the one place that names the version of eas-cli (package.json).
  const run = spawnSync(
    "bun",
    [
      "run",
      "eas",
      "workflow:run",
      ".eas/workflows/release.yml",
      "-F",
      `platform=${platform ?? "all"}`,
      "-F",
      `submit=${submit ? "yes" : "no"}`,
      "-F",
      `commit=${commit}`,
    ],
    // eas reads its inputs from standard input when that is not a keyboard, and waits there
    // for good when the script is started by another program: it is given none to read.
    { cwd: here, stdio: ["ignore", "inherit", "inherit"] },
  );
  if (run.error) fail("Could not start eas: bun is not on the path.");
  process.exit(run.status ?? 1);
}

if (import.meta.main) main(process.argv.slice(2));
