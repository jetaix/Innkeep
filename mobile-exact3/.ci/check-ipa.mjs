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
/** One key of a plist file, as JSON (or as text, with "raw"); null when it isn't there. A whole provisioning
 * profile can't be converted to JSON (its dates and certificates aren't JSON types), one key of it can. */
function extract(file, key, format = "json") {
  try {
    const out = run("plutil", ["-extract", key, format, "-o", "-", file]);
    return format === "json" ? JSON.parse(out) : out.trim();
  } catch {
    return null;
  }
}
const saved = (xml, name) => {
  const file = join(work, name);
  writeFileSync(file, xml);
  return file;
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
    const infoFile = join(bundle, "Info.plist");
    const id = extract(infoFile, "CFBundleIdentifier", "raw");
    const clip = extract(infoFile, "NSAppClip") !== null;
    // A bundle's signed entitlements are strings, booleans and arrays only, which JSON can hold.
    const xml = run("codesign", ["-d", "--entitlements", ":-", bundle]);
    const signed = xml.trim()
      ? JSON.parse(run("plutil", ["-convert", "json", "-o", "-", saved(xml, "signed.plist")]))
      : {};
    const embedded = join(bundle, "embedded.mobileprovision");
    if (!existsSync(embedded)) {
      problems.push(`${name}: no embedded.mobileprovision`);
      continue;
    }
    const profileFile = saved(run("security", ["cms", "-D", "-i", embedded]), "profile.plist");
    const allowed = extract(profileFile, "Entitlements") ?? {};
    const profile = { Name: extract(profileFile, "Name", "raw") };
    const missing = Object.keys(signed).filter((key) => !(key in allowed));
    console.log(`${name} (${id}${clip ? ", App Clip" : ""}): profile "${profile.Name}"`);
    for (const key of missing) {
      problems.push(
        `${name}: signed with ${key}, which its profile "${profile.Name}" does not allow (ITMS-90163). ` +
          `Turn the capability on for ${id} in the Apple Developer portal ` +
          `(Certificates, Identifiers & Profiles > Identifiers), then make its profile again with \`eas credentials\`.`,
      );
    }
    if (clip && extract(infoFile, "UIBackgroundModes") !== null) {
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
