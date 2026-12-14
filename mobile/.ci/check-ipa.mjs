// Checks an App Store archive for what App Store Connect refuses once it has
// been uploaded, so the build stops here, with the reason, instead of looking
// green and failing later in App Store Connect. Run on a Mac, after the
// archive is made: `node .ci/check-ipa.mjs out.ipa`.
//
// What it checks, for the app and every bundle inside it (widgets, Safari
// extension, App Clip):
// - each entitlement the bundle is signed with is one its provisioning profile
//   allows (ITMS-90163: "The bundle contains a key that is not included in the
//   provisioning profile"). The usual cause is a capability turned on in
//   app.config.js but not on the App ID in the Apple Developer portal, so the
//   profile Expo made lacks it.
// - the App Clip has no UIBackgroundModes (ITMS-90836) and no
//   keychain-access-groups entitlement (ITMS-90833).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const ipa = process.argv[2];
if (!ipa) {
  console.error("Usage: node .ci/check-ipa.mjs <archive.ipa>");
  process.exit(2);
}

const run = (command, args) =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const work = mkdtempSync(join(tmpdir(), "check-ipa-"));
const plist = (xml) => {
  const file = join(work, "read.plist");
  writeFileSync(file, xml);
  return JSON.parse(run("plutil", ["-convert", "json", "-o", "-", file]));
};

/** Every .app and .appex in the archive, the outermost first. */
function bundles(directory) {
  const found = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (!statSync(path).isDirectory()) continue;
    if (name.endsWith(".app") || name.endsWith(".appex")) found.push(path);
    found.push(...bundles(path));
  }
  return found;
}

const problems = [];
try {
  run("unzip", ["-q", "-o", ipa, "-d", work]);
  const all = bundles(join(work, "Payload"));
  if (!all.length) throw new Error(`${ipa} has no app in Payload/`);
  for (const bundle of all) {
    const name = relative(work, bundle);
    const info = JSON.parse(run("plutil", ["-convert", "json", "-o", "-", join(bundle, "Info.plist")]));
    const clip = !!info.NSAppClip;
    const signed = plist(
      run("codesign", ["-d", "--entitlements", ":-", bundle]) || '<plist version="1.0"><dict/></plist>',
    );
    const embedded = join(bundle, "embedded.mobileprovision");
    if (!existsSync(embedded)) {
      problems.push(`${name}: no embedded.mobileprovision`);
      continue;
    }
    const profile = plist(run("security", ["cms", "-D", "-i", embedded]));
    const allowed = profile.Entitlements ?? {};
    const missing = Object.keys(signed).filter((key) => !(key in allowed));
    console.log(`${name} (${info.CFBundleIdentifier}${clip ? ", App Clip" : ""}): profile "${profile.Name}"`);
    for (const key of missing) {
      problems.push(
        `${name}: signed with ${key}, which its profile "${profile.Name}" does not allow (ITMS-90163). ` +
          `Turn the capability on for ${info.CFBundleIdentifier} in the Apple Developer portal ` +
          `(Certificates, Identifiers & Profiles > Identifiers), then make its profile again with \`eas credentials\`.`,
      );
    }
    if (clip && info.UIBackgroundModes) {
      problems.push(`${name}: the App Clip's Info.plist has UIBackgroundModes (ITMS-90836)`);
    }
    if (clip && signed["keychain-access-groups"]) {
      problems.push(`${name}: the App Clip is signed with keychain-access-groups (ITMS-90833)`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (problems.length) {
  for (const problem of problems) console.log(`::error::${problem}`);
  console.error(`App Store Connect would refuse this archive: ${problems.length} problem(s) above.`);
  process.exit(1);
}
console.log("The archive's entitlements match its profiles, and the App Clip keeps Apple's rules.");
