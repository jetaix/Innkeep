#!/usr/bin/env node
/**
 * Gives each version of the web app, the iPhone app, the Mac app and the browser
 * extension its own GitHub Release, tagged `web-v<version>`, `ios-v<version>`,
 * `macos-v<version>` or `extension-v<version>`, so the history of each can be read on GitHub apart
 * from the others. Each app shows its version with a link to its release.
 *
 *   node scripts/github-release.mjs web
 *     on main, after a change to the version in package.json (`bun run release:web`,
 *     .github/workflows/releases.yml): that version, if it has no release yet. Its
 *     notes are that version's part of CHANGELOG.md.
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
 *   node scripts/github-release.mjs macos --asset <zip>
 *     on main, once .github/workflows/mac-build.yml has built the version in
 *     mobile/macos.json (`bun run release:mac`), if it has no release yet: the zipped app.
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
  web: {
    title: "Innkeep",
    // What a version of the web app and server is made of; the commits listed under its notes.
    paths: ["web", "src", "package.json", "bun.lock", "Dockerfile", "vercel.json"],
    version: (commit) => readJson(commit, "package.json").version,
    // Before its first tag, the changes start at the date of the changelog's previous version.
    since: (commit, version) => {
      const dates = run("git", ["show", `${commit}:CHANGELOG.md`])
        .out.split("\n")
        .filter(
          (line) => /^## \d+\.\d+\.\d+ - \d{4}-\d{2}-\d{2}$/.test(line) && !line.startsWith(`## ${version} `),
        )
        .map((line) => line.slice(-10));
      return dates[0];
    },
    intro: (commit, version) => [
      ...changelogPart(commit, version),
      "",
      "The web app and server: innkeep.club runs this version, and a self-hosted server",
      "built from this tag does too. The iPhone app and the browser extension have their",
      "own releases (`ios-v…`, `extension-v…`).",
    ],
    assets: () => [],
  },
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
  macos: {
    title: "Mac app",
    // Built from the same folder as the iPhone app.
    paths: ["mobile"],
    version: (commit) => readJson(commit, "mobile/macos.json").version,
    intro: (_commit, version) => [
      "## Files",
      "",
      `- \`Innkeep-${version}.zip\`: the Mac app (Apple silicon, macOS 14 or later). Unzip it and move Innkeep to Applications.`,
      "",
      "Built from mobile/, the same code as the iPhone app, by the Mac build workflow.",
    ],
    assets: (_version, args) => {
      const asset = option(args, "asset");
      if (!asset) fail("A Mac release needs --asset, the zipped app the Mac build made.");
      return [asset];
    },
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

/** The part of CHANGELOG.md, as at `commit`, under `## <version> - <date>`, without its heading. */
function changelogPart(commit, version) {
  const shown = run("git", ["show", `${commit}:CHANGELOG.md`]);
  if (!shown.ok) fail(`CHANGELOG.md is not in ${commit}.`);
  const lines = shown.out.split("\n");
  const start = lines.findIndex((line) => line.startsWith(`## ${version} `) || line === `## ${version}`);
  if (start === -1) fail(`CHANGELOG.md has no part for ${version}: run \`bun run release:web\`.`);
  const end = lines.findIndex((line, at) => at > start && line.startsWith("## "));
  // Its headings move down one step, under the release's own title.
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .map((line) => (line.startsWith("### ") ? line.slice(1) : line))
    .join("\n")
    .trim()
    .split("\n");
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
      "Usage: node scripts/github-release.mjs web|extension [--dry-run]\n" +
        "       node scripts/github-release.mjs ios --version <1.2.3> --build <n> --commit <sha> [--dry-run]\n" +
        "       node scripts/github-release.mjs macos --asset <zip> [--dry-run]",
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
  const since = previous ? undefined : app.since?.(sha, version);
  const range = previous ? [`${previous}..${sha}`] : since ? [`--since=${since}`, sha] : [sha];
  const commits = run("git", ["log", "--no-merges", "--format=- %s (%h)", ...range, "--", ...app.paths]).out;

  const notes = [
    ...app.intro(sha, version),
    "",
    previous ? `## Changes since ${previous}` : since ? `## Changes since ${since}` : "## Changes",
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
      ...app.assets(version, args),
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
