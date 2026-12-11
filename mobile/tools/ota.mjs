#!/usr/bin/env bun
/**
 * `bun run ota`: sends this folder's screens, strings, assets and `app.ts` to the
 * iPhones that already have the app, without a store build.
 *
 * 1. Prints what installed apps would take (Exact's `deploy` table) and writes nothing.
 * 2. Asks before it signs and publishes to the production channel, unless `--yes`.
 *
 * Runs on the Mac that holds the signing key (README, "Updates without the store").
 * A row that says `binary` cannot go over the air: it needs a store build.
 */
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

const yes = process.argv.includes("--yes");
const deploy = ["exact.mjs", "deploy", "--dirty", "--platform", "ios"];
const run = (args) => spawnSync(process.execPath, args, { stdio: "inherit" }).status ?? 1;

const changed = spawnSync("git", ["status", "--porcelain", "--", "."], { encoding: "utf8" }).stdout.trim();
if (changed) {
  console.warn("Uncommitted changes in mobile/ are included in this update:\n" + changed + "\n");
}

console.log("What installed apps would take:\n");
const preview = run(deploy);
if (preview !== 0) process.exit(preview);

if (!yes) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question("\nSign and publish this update to every installed app? [y/N] ")).trim();
  rl.close();
  if (!/^(y|yes|o|oui)$/i.test(answer)) {
    console.log("Nothing published.");
    process.exit(0);
  }
}

process.exit(run([...deploy, "--yes"]));
