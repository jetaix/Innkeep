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
 * Apple sign-in: EAS talks to Apple with the App Store Connect API key, never
 * an Apple ID password (eas-cli's Apple ID login fails with "Could not find
 * password"). The key's .p8 is looked for, in order, at EXPO_ASC_API_KEY_PATH,
 * then ~/.appstoreconnect/private_keys/, ~/.appstoreconnect/,
 * ~/.private_keys/ and ~/private_keys/ (never in the repository: it is public).
 * Its ID comes from EXPO_ASC_KEY_ID or the file name (AuthKey_<ID>.p8). With
 * a key, capability sync is skipped too (EXPO_NO_CAPABILITY_SYNC=1). Without
 * one, EAS falls back to asking for the Apple ID.
 *
 * `--no-submit` stops after the build. Run it from a clean checkout of the
 * commit to ship: the update stream of the build starts there (README,
 * "Updates without the store").
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

/** Not secrets: they name the team and the key, the .p8 is the secret. */
export const APPLE_TEAM_ID = "8E752HCMRN";
export const ASC_KEY_ID = "3M95A8H4L8";
export const ASC_ISSUER_ID = "69a6de83-8483-47e3-e053-5b8c7c11a4d1";

/** The folders searched for AuthKey_<ID>.p8, the ones Apple's tools use. */
export function keyFolders(home = homedir()) {
  return [
    path.join(home, ".appstoreconnect", "private_keys"),
    path.join(home, ".appstoreconnect"),
    path.join(home, ".private_keys"),
    path.join(home, "private_keys"),
  ];
}

/**
 * The environment that lets EAS sign in to Apple with the API key, or null
 * when no .p8 is found. `env` wins over the defaults; `list` reads a folder.
 */
export function ascKeyEnv(env, folders, list = safeList) {
  let keyPath = env.EXPO_ASC_API_KEY_PATH;
  let keyId = env.EXPO_ASC_KEY_ID;
  if (keyPath && !list(path.dirname(keyPath)).includes(path.basename(keyPath))) {
    throw new Error(`EXPO_ASC_API_KEY_PATH points to ${keyPath}, which does not exist.`);
  }
  if (!keyPath) {
    const wanted = keyId ?? ASC_KEY_ID;
    for (const folder of folders) {
      const files = list(folder);
      const name = files.includes(`AuthKey_${wanted}.p8`)
        ? `AuthKey_${wanted}.p8`
        : !keyId && files.find((file) => /^AuthKey_[A-Z0-9]+\.p8$/.test(file));
      if (name) {
        keyPath = path.join(folder, name);
        break;
      }
    }
  }
  if (!keyPath) return null;
  keyId ??= /^AuthKey_([A-Z0-9]+)\.p8$/.exec(path.basename(keyPath))?.[1] ?? ASC_KEY_ID;
  return {
    EXPO_ASC_API_KEY_PATH: keyPath,
    EXPO_ASC_KEY_ID: keyId,
    EXPO_ASC_ISSUER_ID: env.EXPO_ASC_ISSUER_ID ?? ASC_ISSUER_ID,
    EXPO_APPLE_TEAM_ID: env.EXPO_APPLE_TEAM_ID ?? APPLE_TEAM_ID,
    EXPO_NO_CAPABILITY_SYNC: env.EXPO_NO_CAPABILITY_SYNC ?? "1",
  };
}

function safeList(folder) {
  try {
    return existsSync(folder) ? readdirSync(folder) : [];
  } catch {
    return [];
  }
}

function main(argv) {
  const submit = !argv.includes("--no-submit");

  if (process.platform !== "darwin") {
    console.error("An iPhone build needs a Mac with Xcode.");
    process.exit(1);
  }

  let apple;
  try {
    apple = ascKeyEnv(process.env, keyFolders());
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  if (apple) {
    console.log(
      `Signing in to Apple with the App Store Connect API key ${apple.EXPO_ASC_KEY_ID} (${apple.EXPO_ASC_API_KEY_PATH}).\n`,
    );
  } else {
    console.warn(
      `No App Store Connect API key found, so EAS will ask for your Apple ID.\n` +
        `Put AuthKey_${ASC_KEY_ID}.p8 in ~/.appstoreconnect/private_keys/ (or set EXPO_ASC_API_KEY_PATH) to skip that.\n`,
    );
  }
  const env = { ...process.env, ...apple };
  const eas = (args) =>
    spawnSync(process.execPath, ["run", "eas", ...args], { stdio: "inherit", env }).status ?? 1;

  const changed = spawnSync("git", ["status", "--porcelain", "--", "."], { encoding: "utf8" }).stdout.trim();
  if (changed) console.warn(`Uncommitted changes in mobile/ go into this build:\n${changed}\n`);

  mkdirSync("build", { recursive: true });
  const ipa = `build/innkeep-${new Date().toISOString().replace(/[:.]/g, "-")}.ipa`;

  const built = eas(["build", "--platform", "ios", "--profile", "production", "--local", "--output", ipa]);
  if (built !== 0) process.exit(built);
  console.log(`\nBuilt ${ipa}`);

  if (!submit) process.exit(0);
  process.exit(eas(["submit", "--platform", "ios", "--profile", "production", "--path", ipa]));
}

if (import.meta.main) main(process.argv.slice(2));
