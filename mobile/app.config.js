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
 * What the app shares with its extensions. The "This month" widget reads the
 * address and the session the app keeps; the Safari extension leaves the moment
 * it was last on, which the setup checklist reads. Expo turns the capability on
 * for each App ID and makes each its own profile.
 */
const SHARED = { "com.apple.security.application-groups": [`group.${ID}`] };
/**
 * Sign in with Apple stays on for the App ID although the app signs in through
 * Clerk: the website's Services ID (club.innkeep.web, Clerk's "Continue with
 * Apple") is grouped under it, and Apple refuses to turn it off. Left out here,
 * Expo tries to, and every build stops before it starts.
 */
const KEEP = { "com.apple.developer.applesignin": ["Default"] };
/**
 * The app alone is sent notifications (`@exact/push`). Expo makes each App ID's
 * capabilities match what is written here whenever it sets up credentials: left
 * out, Push Notifications is turned off again in the Apple Developer portal, the
 * next profile lacks it and the archive is refused. Expo reads only that the key
 * is there; the build writes the value it signs with.
 */
/**
 * Member invitations (https://www.innkeep.club/join?token=…) open the app, and
 * on a phone without it, its App Clip. The site says which in its
 * apple-app-site-association (web/server/apple-links.ts).
 * Credentials are set up with EXPO_NO_CAPABILITY_SYNC=1 (the App Clip's App ID
 * can't be synced through Apple's API), so Associated Domains must be turned on
 * by hand for club.innkeep.main and club.innkeep.main.Clip in the Apple
 * Developer portal before their profiles are made: a profile without it gets
 * the build refused by App Store Connect (ITMS-90163, 0.1.12 (53)).
 */
const LINKS = "www.innkeep.club";
const APP = {
  ...SHARED,
  "aps-environment": "production",
  ...KEEP,
  "com.apple.developer.associated-domains": [`applinks:${LINKS}`, `appclips:${LINKS}`],
};
/**
 * The App Clip Exact builds beside the app (app.json `host.ios.appClip`): the
 * same app under `<id>.Clip`, opened by an invitation link. Its App ID is an
 * App Clip's (on-demand install, the app as its parent), and it shares the
 * app's group, so the session it keeps is the full app's once installed.
 */
const CLIP = {
  ...SHARED,
  "com.apple.developer.on-demand-install-capable": true,
  "com.apple.developer.parent-application-identifiers": [`$(AppIdentifierPrefix)${ID}`],
  "com.apple.developer.associated-domains": [`appclips:${LINKS}`],
};

module.exports = {
  name: "Innkeep",
  slug: process.env.EXPO_SLUG || "inkeepclub",
  owner: process.env.EXPO_OWNER || "j3studio",
  // One place names the version: the build profiles in eas.json (`bun run release` writes it).
  version: process.env.EXACT_VERSION || require("./eas.json").build.base.env.EXACT_VERSION,
  ios: { bundleIdentifier: ID, infoPlist: { ITSAppUsesNonExemptEncryption: false }, entitlements: APP },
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
              // The Safari extension, which Exact does not build: .ci/graft-safari.sh adds it to the
              // signed builds, with the profile Expo makes for this target.
              { targetName: "InnkeepSafari", bundleIdentifier: `${ID}.safari`, entitlements: SHARED },
              // The App Clip Exact builds from the same app (app.json `host.ios.appClip`).
              { targetName: "InnkeepClip", bundleIdentifier: `${ID}.Clip`, entitlements: CLIP },
            ],
          },
        },
      },
    },
  },
};
