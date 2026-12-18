#!/usr/bin/env node
/**
 * Starts a new version of the Mac app: raises `version` in `mobile/macos.json`.
 * The Mac app is built from mobile/, like the iPhone app, but has its own
 * version and its own GitHub Releases, tagged `macos-v<version>`: once the
 * change is on main, the "Mac build" workflow builds that version and releases it.
 *
 *   bun run release:mac          0.1.0 -> 0.1.1
 *   bun run release:mac minor    0.1.0 -> 0.2.0
 *   bun run release:mac major    0.1.0 -> 1.0.0
 *   bun run release:mac 0.3.0    that version exactly
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const file = path.join("mobile", "macos.json");
const text = readFileSync(file, "utf8");
const current = JSON.parse(text).version;
const parts = current.split(".").map(Number);
if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part) || part < 0)) {
  console.error(`${file} has version "${current}"; expected three numbers, like 0.1.0.`);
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
  console.error(`"${asked}" is not patch, minor, major or a version like 0.2.0.`);
  process.exit(1);
}
const order = next.split(".").map(Number);
const differs = order.findIndex((part, at) => part !== parts[at]);
if (differs === -1 || order[differs] < parts[differs]) {
  console.error(`${next} is not higher than the current version, ${current}.`);
  process.exit(1);
}

const written = text.replace(/("version"\s*:\s*")[^"]+(")/, `$1${next}$2`);
if (JSON.parse(written).version !== next) {
  console.error(`Could not write the version in ${file}.`);
  process.exit(1);
}
writeFileSync(file, written);
console.log(`${file}  ${current} -> ${next}`);
console.log(
  "\nNext: commit it. Once it is on main, the Mac build workflow builds and releases macos-v" + next + ".",
);
