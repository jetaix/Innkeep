/*
 * For Expo's build service only. Exact reads `app.json`; EAS reads this file
 * to know which project, bundle identifier and package a build belongs to.
 * Keep the two identifiers the same as `app.id` in `app.json`.
 *
 * EAS_PROJECT_ID is the id of the project on expo.dev (Project settings),
 * EXPO_OWNER the account it lives under. Neither is a secret.
 */
const ID = "club.innkeep.main";
/**
 * What the app and its "This month" widget share: the widget reads the address
 * and the session the app keeps. Expo turns the capability on for both App IDs
 * and makes each its own profile.
 */
const SHARED = { "com.apple.security.application-groups": [`group.${ID}`] };

/**
 * A trial: the Safari extension grafted into the device build (.ci/graft-safari.sh). Only the build
 * profile that makes it (`development-device-safari`) asks Expo for its credentials.
 */
const SAFARI =
  process.env.INNKEEP_SAFARI === "1"
    ? [{ targetName: "InnkeepSafari", bundleIdentifier: `${ID}.safari` }]
    : [];

module.exports = {
  name: "Innkeep",
  slug: process.env.EXPO_SLUG || "inkeepclub",
  owner: process.env.EXPO_OWNER || "j3studio",
  // One place names the version: the build profiles in eas.json (`bun run release` writes it).
  version: process.env.EXACT_VERSION || require("./eas.json").build.base.env.EXACT_VERSION,
  ios: { bundleIdentifier: ID, infoPlist: { ITSAppUsesNonExemptEncryption: false }, entitlements: SHARED },
  android: { package: ID },
  extra: {
    eas: {
      projectId: process.env.EAS_PROJECT_ID || "28502d83-c21e-4aec-bd36-5cdbadf24249",
      // The widget extension Exact builds beside the app: a device build asks Expo for its credentials too.
      build: {
        experimental: {
          ios: {
            appExtensions: [
              { targetName: "InnkeepWidgets", bundleIdentifier: `${ID}.widgets`, entitlements: SHARED },
              ...SAFARI,
            ],
          },
        },
      },
    },
  },
};
