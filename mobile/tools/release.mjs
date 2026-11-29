#!/usr/bin/env bun
/**
 * A new version for the stores: names it, then asks Expo to build the signed
 * apps and send each to its store (App Store Connect, where it waits in
 * TestFlight, and Google Play's internal track). Putting a version in front
 * of the public stays a decision made in each store. Run from this folder:
 *
 *   bun run release patch            0.1.0 becomes 0.1.1 (or `minor`, `major`, or a version such as 1.0.0)
 *   bun run release                  the same version again: only the build number goes up
 *   bun run release minor ios        one platform (`ios` or `android`; both when left out)
 *   bun run release --no-submit      build, and send nothing to the stores
 *   bun run release patch --no-build name the version and stop there
 *
 * The version is written in two places that must agree: `EXACT_VERSION` in
 * eas.json, which the build bakes into the app, and `version` in
 * store.config.json, which the App Store listing is pushed under. The build
 * number is Expo's to count: it goes up by one at each store build.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const BUMPS = ["patch", "minor", "major"];
const PLATFORMS = ["ios", "android"];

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
  const words = args.filter((arg) => arg !== "--no-build" && arg !== "--no-submit");
  const platform = words.find((word) => PLATFORMS.includes(word));
  const asked = words.find((word) => !PLATFORMS.includes(word));
  if (words.length > (platform ? 1 : 0) + (asked ? 1 : 0)) {
    fail("Usage: bun run release [patch|minor|major|<version>] [ios|android] [--no-submit] [--no-build]");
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
  if (!build) return;
  console.log(
    submit
      ? "Building, then sending to the stores. Follow it at the address below."
      : "Building only: nothing is sent to the stores.",
  );

  // Expo is sent this folder as it is now, the new version included, committed or not.
  const run = spawnSync(
    "eas",
    [
      "workflow:run",
      ".eas/workflows/release.yml",
      "-F",
      `platform=${platform ?? "all"}`,
      "-F",
      `submit=${submit ? "yes" : "no"}`,
    ],
    // eas reads its inputs from standard input when that is not a keyboard, and waits there
    // for good when the script is started by another program: it is given none to read.
    { cwd: here, stdio: ["ignore", "inherit", "inherit"] },
  );
  if (run.error) fail("Could not start eas. Run `bun install` in this folder first.");
  process.exit(run.status ?? 1);
}

if (import.meta.main) main(process.argv.slice(2));
