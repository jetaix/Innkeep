#!/usr/bin/env bun
/**
 * `bun run ios:local`: builds the iPhone app for the App Store on this Mac and
 * sends it to TestFlight, without spending Expo's build quota.
 *
 * 1. `eas build --profile production --platform ios --local` (the same
 *    `ios-store.yml` steps as Expo's servers), writing build/innkeep-<time>.ipa.
 * 2. `eas submit --profile production --platform ios --path <that .ipa>`, which
 *    uses no build quota either.
 *
 * `--no-submit` stops after the build. Run it from a clean checkout of the
 * commit to ship: the update stream of the build starts there (README,
 * "Updates without the store").
 */
import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const submit = !process.argv.includes("--no-submit");
const eas = (args) => spawnSync(process.execPath, ["run", "eas", ...args], { stdio: "inherit" }).status ?? 1;

if (process.platform !== "darwin") {
  console.error("An iPhone build needs a Mac with Xcode.");
  process.exit(1);
}

const changed = spawnSync("git", ["status", "--porcelain", "--", "."], { encoding: "utf8" }).stdout.trim();
if (changed) console.warn(`Uncommitted changes in mobile/ go into this build:\n${changed}\n`);

mkdirSync("build", { recursive: true });
const ipa = `build/innkeep-${new Date().toISOString().replace(/[:.]/g, "-")}.ipa`;

const built = eas(["build", "--platform", "ios", "--profile", "production", "--local", "--output", ipa]);
if (built !== 0) process.exit(built);
console.log(`\nBuilt ${ipa}`);

if (!submit) process.exit(0);
process.exit(eas(["submit", "--platform", "ios", "--profile", "production", "--path", ipa]));
