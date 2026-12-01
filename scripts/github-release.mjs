#!/usr/bin/env node
/**
 * Gives each version of the iPhone app and of the browser extension its own
 * GitHub Release, tagged `ios-v<version>` or `extension-v<version>`, so the
 * history of each can be read on GitHub apart from the other.
 *
 *   node scripts/github-release.mjs extension
 *     on main, after each change to the extension (.github/workflows/releases.yml):
 *     the version in extension/manifest.json, if it has no release yet
 *
 *   node scripts/github-release.mjs ios --version 0.1.4 --build 12 --commit <sha>
 *     once Expo has sent a build to App Store Connect (mobile/.eas/workflows/release.yml
 *     asks .github/workflows/ios-release.yml): the version, at the commit it was built from.
 *     A version that already has its release gets the new build added to its notes.
 *
 *   ... --dry-run   print the release, change nothing
 *
 * The notes list the commits that touched the app since its previous release;
 * the iPhone app's also carry what the App Store is told is new, and the
 * builds sent to App Store Connect. An extension release holds the ZIP for
 * the Chrome Web Store and the folder to load unpacked.
 *
 * Needs `gh`, signed in (GH_TOKEN), and the history of the repository (a
 * checkout with `fetch-depth: 0`).
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Where an iPhone release lists the builds sent to App Store Connect: always the end of its notes. */
const BUILDS = "## Sent to App Store Connect";

const APPS = {
  ios: {
    title: "iPhone app",
    paths: ["mobile"],
    version: (commit) => readJson(commit, "mobile/eas.json").build.base.env.EXACT_VERSION,
    intro: (commit, version) => {
      const info = readJson(commit, "mobile/store.config.json").apple.info;
      // The whole listing of this version, as committed with it (mobile/tools/store-sheet.mjs).
      const sheet = `mobile/releases/${version}.md`;
      const listing = run("git", ["cat-file", "-e", `${commit}:${sheet}`], { quiet: true }).ok
        ? [
            `The whole App Store listing of this version: [${sheet}](https://github.com/jetaix/Innkeep/blob/${commit}/${sheet}).`,
            "",
          ]
        : [];
      return [
        "## What's new (App Store)",
        "",
        info["en-US"].releaseNotes,
        "",
        `> ${info["fr-FR"].releaseNotes}`,
        "",
        ...listing,
        "Built by Expo and sent to App Store Connect with `cd mobile && bun run release`; the app itself is on the App Store, not here.",
      ];
    },
    assets: () => [],
  },
  extension: {
    title: "Browser extension",
    paths: ["extension"],
    version: (commit) => readJson(commit, "extension/manifest.json").version,
    intro: (_commit, version) => [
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

function run(command, args, { quiet = false } = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", quiet ? "pipe" : "inherit"],
  });
  if (result.error) throw result.error;
  return { ok: result.status === 0, out: result.stdout.trim() };
}

/** A file as it is at `commit`, so the notes describe what was built, not what main holds now. */
function readJson(commit, file) {
  const shown = run("git", ["show", `${commit}:${file}`]);
  if (!shown.ok) fail(`${file} is not in ${commit}.`);
  return JSON.parse(shown.out);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** The value after `--name`, if given. */
function option(args, name) {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
}

function writeNotes(tag, notes) {
  const file = path.join(os.tmpdir(), `${tag}-notes.md`);
  writeFileSync(file, notes);
  return file;
}

function main(args) {
  const kind = args[0];
  const dryRun = args.includes("--dry-run");
  const app = APPS[kind];
  if (!app) {
    fail(
      "Usage: node scripts/github-release.mjs extension [--dry-run]\n" +
        "       node scripts/github-release.mjs ios --version <1.2.3> --build <n> --commit <sha> [--dry-run]",
    );
  }

  const commit = run("git", ["rev-parse", "--verify", `${option(args, "commit") ?? "HEAD"}^{commit}`]);
  if (!commit.ok) fail(`"${option(args, "commit")}" is not a commit of this repository.`);
  const sha = commit.out;

  const version = app.version(sha);
  if (!/^\d+\.\d+\.\d+$/.test(version ?? ""))
    fail(`The ${app.title} has no version like 1.2.3 ("${version}").`);
  const tag = `${kind}-v${version}`;

  // An iPhone release names the build Expo sent, and only a version that was built from that commit.
  let build = "";
  if (kind === "ios") {
    const built = option(args, "version");
    const number = option(args, "build");
    if (!dryRun && (!built || !number))
      fail("An iPhone release needs --version and --build, from the build Expo sent.");
    if (built && built !== version)
      fail(`Expo built ${built}, but ${sha.slice(0, 7)} names version ${version}.`);
    if (number && !/^\d+$/.test(number)) fail(`"${number}" is not a build number.`);
    const day = new Date().toISOString().slice(0, 10);
    build = `- ${version} (${number ?? "?"}), built from ${sha.slice(0, 7)}, sent on ${day}`;
  }

  const existing = dryRun
    ? { ok: false }
    : run("gh", ["release", "view", tag, "--json", "body", "-q", ".body"]);
  if (existing.ok) {
    if (!build) {
      console.log(`${tag} already has its release: nothing to do.`);
      return;
    }
    const number = option(args, "build");
    if (existing.out.includes(`- ${version} (${number}),`)) {
      console.log(`${tag} already names build ${number}: nothing to do.`);
      return;
    }
    const body = existing.out.includes(BUILDS) ? existing.out : `${existing.out}\n\n${BUILDS}\n`;
    const edited = spawnSync(
      "gh",
      ["release", "edit", tag, "--notes-file", writeNotes(tag, `${body}\n${build}`)],
      {
        stdio: "inherit",
      },
    );
    if (edited.status !== 0) fail(`Could not add build ${number} to the release ${tag}.`);
    console.log(`Added build ${number} to ${tag}.`);
    return;
  }

  // The previous release of this app, by version: its tag is where the list of changes starts.
  const previous = run("git", ["tag", "--list", `${kind}-v*`, "--sort=-v:refname"])
    .out.split("\n")
    .find((name) => name && name !== tag);
  const range = previous ? [`${previous}..${sha}`] : [sha];
  const commits = run("git", ["log", "--no-merges", "--format=- %s (%h)", ...range, "--", ...app.paths]).out;

  const notes = [
    ...app.intro(sha, version),
    "",
    previous ? `## Changes since ${previous}` : "## Changes",
    "",
    commits || "- No change to its files since the previous release.",
    ...(build ? ["", BUILDS, "", build] : []),
  ].join("\n");
  const title = `${app.title} ${version}`;

  if (dryRun) {
    console.log(`${tag}: ${title}, at ${sha.slice(0, 7)}\n\n${notes}`);
    return;
  }

  const created = spawnSync(
    "gh",
    [
      "release",
      "create",
      tag,
      ...app.assets(version),
      "--title",
      title,
      "--notes-file",
      writeNotes(tag, notes),
      "--target",
      sha,
    ],
    { stdio: "inherit" },
  );
  if (created.status !== 0) fail(`Could not create the release ${tag}.`);
  console.log(`Released ${title} as ${tag}.`);
}

main(process.argv.slice(2));
