#!/usr/bin/env node
/**
 * Makes each merge to main a release, with no one running a command: run by
 * .github/workflows/releases.yml on every push to main.
 *
 * 1. Looks at what was merged since each app's last release: the commits of
 *    main since the tag `web-v<version>` that touched the web app and server,
 *    and since `extension-v<version>` that touched the browser extension.
 *    A `feat` raises the minor version, anything else the patch version
 *    (`docs`, `test`, `ci` and `style` alone release nothing).
 * 2. Raises the versions on a branch, as `bun run release:web` and
 *    `bun run release:extension` would (package.json and CHANGELOG.md's
 *    "Unreleased", extension/manifest.json), and opens a pull request
 *    "chore(release): …" for it.
 * 3. main only takes a pull request whose checks have passed. With a
 *    person's token (RELEASE_TOKEN, PULL_REQUEST_CHECKS=true) the pull request
 *    starts CI and the browser tests like any other; with GitHub Actions' own
 *    token nothing starts by pushing, so this starts them on the branch
 *    itself. It waits for them and squash-merges.
 *    If main moved in the meantime, it starts over from the new main.
 * 4. Tags the merged commit and makes the GitHub Releases
 *    (scripts/github-release.mjs).
 *
 * A version raised by hand in a pull request (`bun run release:web minor`)
 * is released as it is: nothing is raised again.
 *
 *   node scripts/auto-release.mjs            do it (needs GH_TOKEN, GITHUB_REPOSITORY)
 *   node scripts/auto-release.mjs --dry-run  say what it would raise, change nothing
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { nextVersion } from "./release-web.mjs";

/** What each app is made of: a commit touching one of these is part of its next version. */
export const APPS = {
  web: {
    paths: ["web", "src", "package.json", "bun.lock", "Dockerfile", "vercel.json"],
    file: "package.json",
  },
  extension: { paths: ["extension"], file: "extension/manifest.json" },
};

/** Commits that change no one's experience on their own. */
const SILENT = /^(docs|test|ci|style)(\(|!?:)/;
/** The commits this script makes: never a reason for another release. */
const RELEASE = /^chore\(release\)/;

/** The checks main requires before a merge (Settings › Branches). */
const REQUIRED = (process.env.REQUIRED_CHECKS ?? "Format, lint, types, tests, build;Tests in a browser")
  .split(";")
  .map((name) => name.trim())
  .filter(Boolean);
/** The workflows that run those checks, started on the release branch. */
const WORKFLOWS = ["ci.yml", "e2e.yml"];

/**
 * How far to raise a version for these commit subjects: `minor` if one is a
 * new feature (or says it breaks something: before 1.0 that is a minor
 * version too), `patch` if one changes anything else, nothing otherwise.
 */
export function bumpFor(subjects) {
  const counted = subjects.filter((subject) => !RELEASE.test(subject) && !SILENT.test(subject));
  if (counted.length === 0) return null;
  return counted.some((subject) => /^feat(\(|!?:)/.test(subject) || /^\w+(\([^)]*\))?!:/.test(subject))
    ? "minor"
    : "patch";
}

/** The changelog ready to roll: an empty "Unreleased" gets the merged commits' titles. */
export function withNotes(changelog, subjects) {
  const heading = "## Unreleased";
  const at = changelog.indexOf(`\n${heading}\n`);
  if (at === -1) return changelog;
  const start = at + heading.length + 2;
  const next = changelog.indexOf("\n## ", start);
  if (changelog.slice(start, next === -1 ? undefined : next).trim()) return changelog;
  const lines = subjects
    .filter((subject) => !RELEASE.test(subject))
    .map(
      (subject) => `- ${subject.replace(/^\w+(\([^)]*\))?!?:\s*/, "").replace(/^./, (c) => c.toUpperCase())}`,
    );
  return `${changelog.slice(0, start)}\n### Changed\n\n${lines.join("\n")}\n${changelog.slice(start)}`;
}

function run(command, args, { quiet = false, allowFail = false } = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", quiet ? "pipe" : "inherit"],
  });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFail) {
    throw new Error(`${command} ${args.join(" ")} failed: ${result.stderr ?? ""}`);
  }
  return { ok: result.status === 0, out: (result.stdout ?? "").trim() };
}

const git = (...args) => run("git", args, { quiet: true }).out;
const api = (...args) => JSON.parse(run("gh", ["api", ...args], { quiet: true }).out || "null");

function versionOf(app) {
  return JSON.parse(readFileSync(APPS[app].file, "utf8")).version;
}

/** What to raise for each app on the commit checked out. */
function plan() {
  const raise = {};
  for (const app of Object.keys(APPS)) {
    const tag = `${app}-v${versionOf(app)}`;
    // Not released yet: raised by hand, released as it is.
    if (
      !run("git", ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}`], { quiet: true, allowFail: true })
        .ok
    ) {
      continue;
    }
    const subjects = git("log", "--format=%s", `${tag}..HEAD`, "--", ...APPS[app].paths)
      .split("\n")
      .filter(Boolean);
    const bump = bumpFor(subjects);
    if (bump) raise[app] = { bump, subjects };
  }
  return raise;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Waits for the required checks of `sha`: true when they all passed. */
async function checksPass(repo, sha) {
  const deadline = Date.now() + 50 * 60_000;
  while (Date.now() < deadline) {
    const { check_runs: runs } = api(`repos/${repo}/commits/${sha}/check-runs?per_page=100`);
    const latest = new Map();
    for (const check of runs) {
      const seen = latest.get(check.name);
      if (!seen || check.id > seen.id) latest.set(check.name, check);
    }
    const states = REQUIRED.map((name) => latest.get(name));
    const failed = states.find((check) => check?.status === "completed" && check.conclusion !== "success");
    if (failed) {
      console.error(`${failed.name}: ${failed.conclusion} (${failed.html_url})`);
      return false;
    }
    if (states.every((check) => check?.conclusion === "success")) return true;
    await sleep(30_000);
  }
  console.error("The checks took more than 50 minutes.");
  return false;
}

/** Raises the versions, merges them through a pull request; the merged commit, or null if main moved. */
async function raiseAndMerge(repo, raise) {
  const names = [];
  if (raise.web) {
    const next = nextVersion(versionOf("web"), raise.web.bump);
    writeFileSync("CHANGELOG.md", withNotes(readFileSync("CHANGELOG.md", "utf8"), raise.web.subjects));
    run("node", ["scripts/release-web.mjs", next]);
    names.push(`web ${next}`);
  }
  if (raise.extension) {
    const next = nextVersion(versionOf("extension"), raise.extension.bump);
    run("node", ["scripts/release-extension.mjs", next]);
    names.push(`extension ${next}`);
  }
  const title = `chore(release): ${names.join(", ")}`;
  const branch = `release/${names.join("-").replaceAll(" ", "-")}`;
  const base = git("rev-parse", "HEAD");

  git("switch", "-C", branch);
  git("add", "package.json", "CHANGELOG.md", "extension/manifest.json");
  git(
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit",
    "-m",
    title,
  );
  git("push", "--force", "origin", `HEAD:refs/heads/${branch}`);
  const sha = git("rev-parse", "HEAD");

  const lines = Object.entries(raise).flatMap(([app, { bump, subjects }]) => [
    `**${app}** (${bump}), from:`,
    ...subjects.filter((subject) => !RELEASE.test(subject)).map((subject) => `- ${subject}`),
    "",
  ]);
  const body = [
    "Made by the Releases workflow (scripts/auto-release.mjs) after a merge to main. It merges itself once CI and the browser tests pass, then tags and publishes the GitHub Releases.",
    "",
    ...lines,
  ].join("\n");
  const open = api(`repos/${repo}/pulls?head=${repo.split("/")[0]}:${branch}&state=open`);
  const pr =
    open[0] ??
    api(
      `repos/${repo}/pulls`,
      "-f",
      `title=${title}`,
      "-f",
      `head=${branch}`,
      "-f",
      "base=main",
      "-f",
      `body=${body}`,
    );
  console.log(`Pull request #${pr.number}: ${title}`);

  for (const workflow of process.env.PULL_REQUEST_CHECKS === "true" ? [] : WORKFLOWS) {
    run(
      "gh",
      ["api", "-X", "POST", `repos/${repo}/actions/workflows/${workflow}/dispatches`, "-f", `ref=${branch}`],
      {
        quiet: true,
      },
    );
  }
  if (!(await checksPass(repo, sha))) {
    throw new Error(`The checks of #${pr.number} did not pass: it is left open for a person to look at.`);
  }

  const main = api(`repos/${repo}/git/ref/heads/main`).object.sha;
  if (main !== base) {
    console.log("main moved while the checks ran: starting over from the new main.");
    api("-X", "PATCH", `repos/${repo}/pulls/${pr.number}`, "-f", "state=closed");
    run("gh", ["api", "-X", "DELETE", `repos/${repo}/git/refs/heads/${branch}`], {
      quiet: true,
      allowFail: true,
    });
    return null;
  }
  const merged = api(
    "-X",
    "PUT",
    `repos/${repo}/pulls/${pr.number}/merge`,
    "-f",
    "merge_method=squash",
    "-f",
    `sha=${sha}`,
    "-f",
    `commit_title=${title} (#${pr.number})`,
  );
  run("gh", ["api", "-X", "DELETE", `repos/${repo}/git/refs/heads/${branch}`], {
    quiet: true,
    allowFail: true,
  });
  console.log(`Merged #${pr.number} as ${merged.sha.slice(0, 7)}.`);
  return merged.sha;
}

function output(name, value) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

async function main(args) {
  const dry = args.includes("--dry-run");
  const repo = process.env.GITHUB_REPOSITORY ?? "jetaix/Innkeep";
  let released = git("rev-parse", "HEAD");

  for (let attempt = 1; ; attempt++) {
    const raise = plan();
    if (dry) {
      console.log(Object.keys(raise).length ? JSON.stringify(raise, null, 2) : "Nothing to raise.");
      return;
    }
    if (Object.keys(raise).length === 0) {
      console.log("Nothing to raise.");
      break;
    }
    const sha = await raiseAndMerge(repo, raise);
    git("fetch", "--tags", "origin", "main");
    git("switch", "--detach", sha ?? "origin/main");
    if (sha) {
      released = sha;
      break;
    }
    if (attempt === 3) throw new Error("main kept moving: giving up for now; the next merge tries again.");
    released = git("rev-parse", "HEAD");
  }

  // Tag what is new on the commit checked out: a version raised here or by hand.
  for (const app of Object.keys(APPS)) {
    run("node", ["scripts/github-release.mjs", app, "--commit", released]);
  }
  output("sha", released);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
