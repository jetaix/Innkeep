#!/usr/bin/env node
/**
 * Gives each version of the iPhone app and of the browser extension its own
 * GitHub Release, tagged `ios-v<version>` or `extension-v<version>`, so the
 * history of each can be read on GitHub apart from the other:
 *
 *   node scripts/github-release.mjs ios         mobile/eas.json's EXACT_VERSION
 *   node scripts/github-release.mjs extension   extension/manifest.json's version
 *   ... --dry-run                               print the release, create nothing
 *
 * Does nothing when that version already has its release: run it after each
 * change on main (`.github/workflows/releases.yml` does), and it names a new
 * version once, on the commit that brought it. The notes list the commits
 * that touched the app since its previous release; the iPhone app's also carry
 * what the App Store is told is new. An extension release holds the ZIP for
 * the Chrome Web Store and the folder to load unpacked.
 *
 * Needs `gh`, signed in (GH_TOKEN), and the history of the repository (a
 * checkout with `fetch-depth: 0`).
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const APPS = {
  ios: {
    title: "iPhone app",
    paths: ["mobile"],
    version: () => readJson("mobile/eas.json").build.base.env.EXACT_VERSION,
    intro: () => {
      const info = readJson("mobile/store.config.json").apple.info;
      return [
        "## What's new (App Store)",
        "",
        info["en-US"].releaseNotes,
        "",
        `> ${info["fr-FR"].releaseNotes}`,
        "",
        "Built by Expo and sent to App Store Connect with `cd mobile && bun run release`; the app itself is on the App Store, not here.",
      ];
    },
    assets: () => [],
  },
  extension: {
    title: "Browser extension",
    paths: ["extension"],
    version: () => readJson("extension/manifest.json").version,
    intro: (version) => [
      "## Files",
      "",
      `- \`innkeep-extension-${version}.zip\`: the package for the Chrome Web Store.`,
      '- `innkeep-extension.zip`: a single `innkeep-extension` folder to unzip and choose in Chrome\'s "Load unpacked" (see extension/README.md).',
    ],
    assets: (version) => {
      run("node", ["scripts/package-extension.mjs"]);
      run("node", ["scripts/zip-extension.mjs"]);
      return [`dist/innkeep-extension-${version}.zip`, "web/public/innkeep-extension.zip"];
    },
  },
};

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function run(command, args, { quiet = false } = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", quiet ? "pipe" : "inherit"],
  });
  if (result.error) throw result.error;
  return { ok: result.status === 0, out: result.stdout.trim() };
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function main(args) {
  const kind = args.find((arg) => !arg.startsWith("--"));
  const dryRun = args.includes("--dry-run");
  const app = APPS[kind];
  if (!app) fail(`Usage: node scripts/github-release.mjs ${Object.keys(APPS).join("|")} [--dry-run]`);

  const version = app.version();
  if (!/^\d+\.\d+\.\d+$/.test(version ?? ""))
    fail(`The ${app.title} has no version like 1.2.3 ("${version}").`);
  const tag = `${kind}-v${version}`;

  if (!dryRun && run("gh", ["release", "view", tag], { quiet: true }).ok) {
    console.log(`${tag} already has its release: nothing to do.`);
    return;
  }

  // The previous release of this app, by version: its tag is where the list of changes starts.
  const previous = run("git", ["tag", "--list", `${kind}-v*`, "--sort=-v:refname"])
    .out.split("\n")
    .find((name) => name && name !== tag);
  const range = previous ? [`${previous}..HEAD`] : [];
  const commits = run("git", ["log", "--no-merges", "--format=- %s (%h)", ...range, "--", ...app.paths]).out;

  const notes = [
    ...app.intro(version),
    "",
    previous ? `## Changes since ${previous}` : "## Changes",
    "",
    commits || "- No change to its files since the previous release.",
  ].join("\n");
  const title = `${app.title} ${version}`;

  if (dryRun) {
    console.log(`${tag}: ${title}\n\n${notes}`);
    return;
  }

  const assets = app.assets(version);
  const notesFile = path.join(os.tmpdir(), `${tag}-notes.md`);
  writeFileSync(notesFile, notes);
  const sha = run("git", ["rev-parse", "HEAD"]).out;
  const created = spawnSync(
    "gh",
    ["release", "create", tag, ...assets, "--title", title, "--notes-file", notesFile, "--target", sha],
    { stdio: "inherit" },
  );
  if (created.status !== 0) fail(`Could not create the release ${tag}.`);
  console.log(`Released ${title} as ${tag}.`);
}

main(process.argv.slice(2));
