#!/usr/bin/env node
/**
 * Starts a new version of the browser extension: raises `version` in
 * `extension/manifest.json`, then builds the file to upload to the Chrome
 * Web Store (see `package-extension.mjs`).
 *
 *   bun run release:extension          0.17.0 -> 0.17.1
 *   bun run release:extension minor    0.17.0 -> 0.18.0
 *   bun run release:extension major    0.17.0 -> 1.0.0
 *   bun run release:extension 0.20.0   that version exactly
 *
 * The Chrome Web Store only accepts a version higher than the one it has.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const file = path.join("extension", "manifest.json");
const text = readFileSync(file, "utf8");
const current = JSON.parse(text).version;
const parts = current.split(".").map(Number);
if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 0)) {
  console.error(`${file} has version "${current}"; expected three numbers, like 0.17.0.`);
  process.exit(1);
}

const [major, minor, patch] = parts;
const asked = process.argv[2] ?? "patch";
const steps = {
  patch: `${major}.${minor}.${patch + 1}`,
  minor: `${major}.${minor + 1}.0`,
  major: `${major + 1}.0.0`,
};
const next = steps[asked] ?? asked;

if (!/^\d+\.\d+\.\d+$/.test(next)) {
  console.error(`"${asked}" is not patch, minor, major or a version like 0.18.0.`);
  process.exit(1);
}
const order = next.split(".").map(Number);
const differs = order.findIndex((part, at) => part !== parts[at]);
const higher = differs !== -1 && order[differs] > parts[differs];
if (!higher) {
  console.error(`${next} is not higher than the current version, ${current}.`);
  process.exit(1);
}

// Only the version changes: the rest of the file keeps its layout.
const written = text.replace(/("version"\s*:\s*")[^"]+(")/, `$1${next}$2`);
if (JSON.parse(written).version !== next) {
  console.error(`Could not write the version in ${file}.`);
  process.exit(1);
}
writeFileSync(file, written);
console.log(`${file}  ${current} -> ${next}`);

const packed = spawnSync(process.execPath, [path.join("scripts", "package-extension.mjs")], {
  stdio: "inherit",
});
if (packed.status !== 0) process.exit(packed.status ?? 1);

console.log(`\nNext: commit ${file}, then upload the zip under Package in the Chrome Web Store dashboard.`);
