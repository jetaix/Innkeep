#!/usr/bin/env bun
/**
 * For a device build: turns the signing credentials Expo keeps for the app
 * (`eas credentials`, or the first `eas build`, makes them) into the files
 * `.ci/sign-ios.sh` reads. Run as
 *
 *   bun .ci/eas-credentials.mjs <job credentials, as JSON> <directory>
 *
 * It writes `identity.p12`, `password` and `profile.mobileprovision` in the
 * directory and exits 0, or exits 3 when Expo handed the build none, so the
 * build can fall back on the secret files of its environment. It prints
 * nothing that is secret.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [, , source, directory] = process.argv;

/** The job's credentials, by build target: the app has one. Null when there are none. */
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
  return {
    name,
    certificate: target.distributionCertificate.dataBase64,
    password: target.distributionCertificate.password ?? "",
    profile: target.provisioningProfileBase64,
  };
}

if (import.meta.main) {
  const signing = signingOf(readFileSync(source, "utf8"));
  if (!signing) process.exit(3);
  const write = (file, data) => writeFileSync(path.join(directory, file), data, { mode: 0o600 });
  write("identity.p12", Buffer.from(signing.certificate, "base64"));
  write("password", signing.password);
  write("profile.mobileprovision", Buffer.from(signing.profile, "base64"));
  console.log(`Signing with the credentials Expo keeps for the app (target ${signing.name}).`);
}
