#!/usr/bin/env node
/**
 * Sends Innkeep for Safari to App Store Connect, where it waits in TestFlight:
 * archives the app in `safari/` with its extension, signs it for the App
 * Store with your team, and uploads it. Putting it in front of the public stays
 * a decision made in App Store Connect. Needs a Mac with Xcode signed in to
 * your Apple account (Xcode → Settings → Accounts). Run from the repository's
 * root:
 *
 *   APPLE_TEAM_ID=ABCDE12345 bun run release:safari             the iPhone and iPad app
 *   APPLE_TEAM_ID=ABCDE12345 bun run release:safari macos       the Mac app
 *   APPLE_TEAM_ID=ABCDE12345 bun run release:safari --no-upload sign it into safari/build/export, send nothing
 *
 * The version is the extension's (`version` in extension/manifest.json). The
 * build number is the minutes since 1970, so each upload is higher than the
 * one before it. Steps and the store listing: docs/SAFARI-APP-STORE.md.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const PLATFORMS = {
  ios: { scheme: "Innkeep (iOS)", destination: "generic/platform=iOS" },
  macos: { scheme: "Innkeep (macOS)", destination: "generic/platform=macOS" },
};

if (process.platform !== "darwin") {
  console.error("Innkeep for Safari can only be built on a Mac with Xcode.");
  process.exit(1);
}

const args = process.argv.slice(2);
const upload = !args.includes("--no-upload");
const named = args.filter((arg) => !arg.startsWith("--"));
const platform = named[0] ?? "ios";
if (!PLATFORMS[platform] || named.length > 1) {
  console.error(`Usage: bun run release:safari [ios|macos] [--no-upload]`);
  process.exit(1);
}

const team = process.env.APPLE_TEAM_ID;
if (!team || !/^[A-Z0-9]{10}$/.test(team)) {
  console.error(
    "Set APPLE_TEAM_ID to your Apple Developer team ID (ten letters and digits, under Membership at developer.apple.com/account).",
  );
  process.exit(1);
}

const { version } = JSON.parse(readFileSync(path.join("extension", "manifest.json"), "utf8"));
const build = String(Math.floor(Date.now() / 60_000));
const { scheme, destination } = PLATFORMS[platform];
const out = path.join("safari", "build");
const archive = path.join(out, `Innkeep-${platform}.xcarchive`);
const exported = path.join(out, "export", platform);
const options = path.join(out, `ExportOptions-${platform}.plist`);

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { stdio: "inherit" });
  if (result.error || result.status !== 0) {
    console.error(`${command} ${commandArgs.find((arg) => !arg.startsWith("-")) ?? ""} failed.`);
    process.exit(1);
  }
}

mkdirSync(out, { recursive: true });
rmSync(archive, { recursive: true, force: true });
rmSync(exported, { recursive: true, force: true });

console.log(`Archiving Innkeep for Safari ${version} (${build}) for ${platform}…`);
run("xcodebuild", [
  "-project",
  path.join("safari", "Innkeep", "Innkeep.xcodeproj"),
  "-scheme",
  scheme,
  "-configuration",
  "Release",
  "-destination",
  destination,
  "-archivePath",
  archive,
  "-allowProvisioningUpdates",
  "-quiet",
  `DEVELOPMENT_TEAM=${team}`,
  `MARKETING_VERSION=${version}`,
  `CURRENT_PROJECT_VERSION=${build}`,
  "archive",
]);

writeFileSync(
  options,
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key>
	<string>app-store-connect</string>
	<key>destination</key>
	<string>${upload ? "upload" : "export"}</string>
	<key>teamID</key>
	<string>${team}</string>
	<key>signingStyle</key>
	<string>automatic</string>
	<key>manageAppVersionAndBuildNumber</key>
	<false/>
</dict>
</plist>
`,
);

console.log(upload ? "Signing and uploading to App Store Connect…" : "Signing…");
run("xcodebuild", [
  "-exportArchive",
  "-archivePath",
  archive,
  "-exportPath",
  exported,
  "-exportOptionsPlist",
  options,
  "-allowProvisioningUpdates",
]);

console.log(
  upload
    ? `Uploaded ${version} (${build}). It appears in App Store Connect → TestFlight once Apple has processed it.`
    : `Signed into ${exported}.`,
);
