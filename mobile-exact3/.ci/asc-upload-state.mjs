// Waits for App Store Connect to finish processing an uploaded build, and fails
// with Apple's own errors when it refuses it. `eas submit --wait` stops once the
// file is uploaded; Apple's checks (entitlements, App Clip rules, privacy) run
// afterwards and only show in App Store Connect, under the build's upload.
//
//   node .ci/asc-upload-state.mjs --bundle club.innkeep.main --version 0.1.13 --build 54
//
// Needs ASC_API_KEY_ID, ASC_API_ISSUER_ID and ASC_API_KEY_P8 (the .p8's text,
// or ASC_API_KEY_PATH for its file), as the "iPhone build" workflow has them.
// Uses the App Store Connect API's build uploads (GET /v1/apps/{id}/buildUploads,
// API 4.1): state AWAITING_UPLOAD, PROCESSING, FAILED or COMPLETE, with errors.
import { sign } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    bundle: { type: "string" },
    version: { type: "string" },
    build: { type: "string" },
    timeout: { type: "string", default: "60" },
  },
});
const { ASC_API_KEY_ID: keyId, ASC_API_ISSUER_ID: issuer } = process.env;
const p8 =
  process.env.ASC_API_KEY_P8 ||
  (process.env.ASC_API_KEY_PATH && readFileSync(process.env.ASC_API_KEY_PATH, "utf8"));
if (!values.bundle || !values.version || !values.build) {
  console.error(
    "Usage: node .ci/asc-upload-state.mjs --bundle <id> --version <x.y.z> --build <n> [--timeout <minutes>]",
  );
  process.exit(2);
}
if (!keyId || !issuer || !p8) {
  say(
    "::warning::No App Store Connect API key (ASC_API_KEY_ID, ASC_API_ISSUER_ID, ASC_API_KEY_P8): Apple's processing was not checked. Look in App Store Connect, TestFlight.",
  );
  process.exit(0);
}

/** Says it in the log and in the run's summary on GitHub. */
function say(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line.replace(/^::\w+::/, "")}\n`);
}

const base64url = (data) => Buffer.from(data).toString("base64url");
function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = base64url(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" }));
  const body = base64url(
    JSON.stringify({ iss: issuer, iat: now, exp: now + 15 * 60, aud: "appstoreconnect-v1" }),
  );
  const signature = sign("sha256", Buffer.from(`${head}.${body}`), { key: p8, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${base64url(signature)}`;
}
async function get(path) {
  const response = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!response.ok)
    throw new Error(
      `App Store Connect answered ${response.status} to ${path}: ${(await response.text()).slice(0, 500)}`,
    );
  return response.json();
}

const apps = await get(
  `/v1/apps?filter[bundleId]=${encodeURIComponent(values.bundle)}&fields[apps]=bundleId&limit=1`,
);
const app = apps.data?.[0]?.id;
if (!app) throw new Error(`No app with the bundle identifier ${values.bundle} in App Store Connect`);

const query = new URLSearchParams({
  "filter[cfBundleShortVersionString]": values.version,
  "filter[cfBundleVersion]": values.build,
  "filter[platform]": "IOS",
  "fields[buildUploads]": "cfBundleShortVersionString,cfBundleVersion,state,uploadedDate",
  sort: "-uploadedDate",
  limit: "1",
});
const name = `${values.version} (${values.build})`;
const deadline = Date.now() + Number(values.timeout) * 60_000;
for (;;) {
  const upload = (await get(`/v1/apps/${app}/buildUploads?${query}`)).data?.[0];
  const state = upload?.attributes?.state;
  const now = state?.state ?? "not listed yet";
  console.log(`${new Date().toISOString()} build ${name}: ${now}`);
  for (const warning of state?.warnings ?? [])
    console.log(`::warning::${warning.code}: ${warning.description}`);
  if (now === "COMPLETE") {
    say(`App Store Connect accepted ${name}: it shows in TestFlight.`);
    process.exit(0);
  }
  if (now === "FAILED") {
    say(`::error::App Store Connect refused ${name} after the upload:`);
    for (const error of state?.errors ?? []) say(`::error::${error.code}: ${error.description}`);
    process.exit(1);
  }
  if (Date.now() > deadline) {
    say(
      `::warning::App Store Connect had not finished with ${name} after ${values.timeout} minutes. Look in App Store Connect, TestFlight.`,
    );
    process.exit(0);
  }
  await new Promise((done) => setTimeout(done, 30_000));
}
