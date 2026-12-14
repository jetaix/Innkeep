#!/usr/bin/env bun
/**
 * For a device build or a store build: turns the signing credentials Expo keeps for the app
 * (`eas credentials`, or the first `eas build`, makes them) into the files
 * `.ci/sign-ios.sh` reads. Run as
 *
 *   bun .ci/eas-credentials.mjs <job credentials, as JSON> <directory>
 *
 * It writes `identity.p12`, `password`, `profile.mobileprovision` (the app's),
 * `widgets.mobileprovision` (the widget extension's) and, when Expo keeps them,
 * `safari.mobileprovision` (the Safari extension's) and `clip.mobileprovision`
 * (the App Clip's, club.innkeep.main.Clip) in the directory and
 * exits 0, or exits 3 when Expo handed the build none, or none for the
 * extension, so the build can fall back on the secret files of its
 * environment. It prints nothing that is secret.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [, , source, directory] = process.argv;

/**
 * The job's credentials, by build target: the app's, and its widget extension's
 * profile (the target `app.config.js` names under `appExtensions`), signed with
 * the same certificate. Null when there are none for the app.
 */
export function signingOf(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const targets = Object.entries(parsed).filter(
    ([, target]) => target?.distributionCertificate?.dataBase64 && target?.provisioningProfileBase64,
  );
  if (targets.length === 0) return null;
  // The app itself, when Expo names several targets (an extension has its own profile).
  const [name, target] = targets.find(([key]) => /^innkeep$/i.test(key)) ?? targets[0];
  const widgets = targets.find(([key]) => key !== name && /widgets$/i.test(key))?.[1];
  // The Safari extension's, grafted into the app once Exact has built it (.ci/graft-safari.sh).
  const safari = targets.find(([key]) => key !== name && /safari$/i.test(key))?.[1];
  // The App Clip's, which Exact signs inside the app (app.json `host.ios.appClip`).
  const clip = targets.find(([key]) => key !== name && /clip$/i.test(key))?.[1];
  return {
    name,
    certificate: target.distributionCertificate.dataBase64,
    password: target.distributionCertificate.password ?? "",
    profile: target.provisioningProfileBase64,
    widgetsProfile: widgets?.provisioningProfileBase64 ?? null,
    safariProfile: safari?.provisioningProfileBase64 ?? null,
    clipProfile: clip?.provisioningProfileBase64 ?? null,
  };
}

if (import.meta.main) {
  const signing = signingOf(readFileSync(source, "utf8"));
  if (!signing) process.exit(3);
  if (!signing.widgetsProfile) {
    console.log(
      "Expo keeps credentials for the app but none for its widget extension: start this build from a computer once (`bun run eas build`, with this build's profile), so that it makes them.",
    );
    process.exit(3);
  }
  const write = (file, data) => writeFileSync(path.join(directory, file), data, { mode: 0o600 });
  write("identity.p12", Buffer.from(signing.certificate, "base64"));
  write("password", signing.password);
  write("profile.mobileprovision", Buffer.from(signing.profile, "base64"));
  write("widgets.mobileprovision", Buffer.from(signing.widgetsProfile, "base64"));
  if (signing.safariProfile) write("safari.mobileprovision", Buffer.from(signing.safariProfile, "base64"));
  if (signing.clipProfile) write("clip.mobileprovision", Buffer.from(signing.clipProfile, "base64"));
  console.log(
    `Signing with the credentials Expo keeps for the app (target ${signing.name}) and its widget extension.`,
  );
}
