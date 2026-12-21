# Innkeep for iPhone and Android

Innkeep on a phone: today at each place (who leaves, the window to clean in, who
arrives, as one bar from morning to night) with the month's figures, the stays to add and change (as a list
or a month calendar), the cleanings to tick off, and under More the
properties, reviews, revenue and costs, prices, suggestions, members and the
account. A host signs in with their account, on innkeep.club or at the address
of their own Innkeep, or creates an account from the welcome screen; the session
is kept in the phone's keychain.

Built with [Exact](https://github.com/expo/exact), Expo's framework that
draws each platform's own controls from one source. Exact is pre-1.0 and has
no packaged release: the app builds against a checkout of it, pinned to one
commit (`EXACT_REF` in [eas.json](eas.json)).

Exact's documentation, <https://exact.expo.dev/docs>, is the reference for
every change here; [docs/EXACT.md](docs/EXACT.md) sums it up for this app:
the checks before a pull request, what ships over the air and what needs a
new build, and the status of the app's workarounds.

| File                                                 | What it is                                                                                                            |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [app.contract](app.contract)                         | The screens, in Exact's Contract language                                                                             |
| [app.forma](app.forma)                               | Its own colours: the welcome, where a night was booked, and the ground, panels and glass every screen shares          |
| [PrivacyInfo.xcprivacy](PrivacyInfo.xcprivacy)       | Why the app's own native code reads user defaults: the App Group shared with its Safari extension                     |
| [assets/FunnelDisplay.ttf](assets/FunnelDisplay.ttf) | The display face, for the month's figure (SIL Open Font License)                                                      |
| [assets/guide-en.mp4](assets/guide-en.mp4)           | The film of the Safari extension's steps, and its French twin; made by [tools/guide-video.mjs](tools/guide-video.mjs) |
| [app.ts](app.ts)                                     | Every request to the Innkeep API (`web/server`)                                                                       |
| [strings/](strings)                                  | Every word, in English and French                                                                                     |
| [app.test.contract](app.test.contract)               | The tests, run against canned answers                                                                                 |
| [tools/safe-areas.test.ts](tools/safe-areas.test.ts) | Keeps every full-screen page clear of the status bar and home indicator (`bun run test` at the root; docs/EXACT.md)   |
| [app.json](app.json)                                 | The app's name, identifier, icon and platforms                                                                        |

## Work on it

Once: install [Rust](https://rustup.rs) and Bun 1.4.2, clone Exact next to
this repository, and let it set itself up.

```bash
git clone https://github.com/expo/exact.git ../../exact
```

```bash
bun ../../exact/scripts/exact.mjs setup
```

Then, from this folder:

```bash
bun install
```

```bash
bun exact.mjs web
```

That serves the app in a browser and reloads on save. To see it against real
data, run the API (`bun run dev:api` in `web/`), choose Sign In, then Use Your
Own Innkeep, and type `http://127.0.0.1:3001`. A browser refuses that request
unless the API allows the page's origin; a phone has no such rule.

Before you finish:

```bash
bun exact.mjs verify web
```

It compiles, runs the tests, and checks each screen in light and dark, at
two widths and at the largest text size. The last lines about a relaunch
failing to fetch are expected: the tests' Innkeep, `inn.test`, does not exist.

On a phone: `bun exact.mjs ios --run` needs Xcode 27.1 or later;
`bun ../../exact/scripts/exact.mjs setup --check --platform ios` names what is
missing. The app is for iPhone only for now: Android is left out, and nothing
builds it (see "Android, for later" below).

## Builds, on Expo

[.eas/workflows/mobile.yml](.eas/workflows/mobile.yml) runs on every pull
request and push to `main` that touches this folder: it compiles and tests,
then builds an unsigned iPhone archive. It needs no Apple account. Link the repository to the Expo project (expo.dev, Project
settings, GitHub) with `mobile` as the base directory, and set
`EAS_PROJECT_ID` in [app.config.js](app.config.js).

Expo's command line is not a dependency here: `bun run eas <command>` fetches
the version [package.json](package.json) names and runs it, and
[eas.json](eas.json) refuses an older one. The script also tells it not to
warn about Expo Go, which this app does not use.

### Upgrading Expo's command line

Every run prints "eas-cli@… is now available" and suggests
`npm install -g eas-cli` once a newer version is out. Don't follow it: a
global install is not what `bun run eas` runs, so the notice stays and the
build goes on with the pinned version, which is fine. To move to the newer
one, change the version here, in a pull request of its own:

1. In [package.json](package.json), the number in the `eas` script
   (`bunx eas-cli@<version>`). This is the one that decides what runs.
2. In [eas.json](eas.json), `cli.version` (`>= <version>`), so that nobody
   builds with an older one.
3. Read [eas-cli's changelog](https://github.com/expo/eas-cli/blob/main/CHANGELOG.md)
   between the two versions, the breaking changes of a new major first.
4. Check it runs and still reads the project:

   ```bash
   bun run eas --version
   ```

   ```bash
   bun run eas config --profile production --platform ios
   ```

5. Look for the old number in this folder's docs (`grep -rn "eas-cli" docs`):
   a workaround written for it, such as the age rating in
   [docs/APP-STORE.md](docs/APP-STORE.md), may no longer be needed.

Nothing else names the version: the other scripts, `bun run release`
included, go through `bun run eas`.

To try the app before a release, two scripts ask Expo for a build each:

| Script                     | What it builds                                |
| -------------------------- | --------------------------------------------- |
| `bun run build:dev:ios`    | A development build for the iOS Simulator     |
| `bun run build:device:ios` | The app for your own iPhones, signed for them |

The device build also runs from the repository's root, under the same name.

The first needs no Apple account. For the Simulator, unpack the archive and
drag `Innkeep.app` onto a running simulator (it runs on Xcode 26's simulators
too).

The iPhone build is signed like the store's, with an ad hoc profile that
lists your phones in place of the App Store's. Expo makes and keeps that
profile and its certificate, as in its guide to
[a build for devices](https://docs.expo.dev/tutorial/eas/ios-development-build-for-devices/).
Once per phone, then once per computer:

```bash
bun run eas device:create
```

```bash
bun run build:device:ios
```

The first registers a phone: open the link it gives on that phone and install
the profile it offers. The second, run from a computer the first time, signs in
to your Apple account, makes the certificate and the ad hoc profile, and asks
which phones the build is for. After that a build can be started from
anywhere. The build's log names the profile and the end of each phone's
identifier; the phones install it from the build's page, with Developer Mode
on (Settings, Privacy & Security). To add a phone later, register it and
build again.

### The Safari extension inside the iPhone app

The app carries Innkeep's browser extension for Safari on the phone, so a host
can send their Airbnb and Booking.com reservations without a computer. Exact
builds a fixed set of extensions, and Safari's is not one of them, so the
device build and the store build add it afterwards:
[.ci/graft-safari.sh](.ci/graft-safari.sh) compiles it from `../safari` and
`../extension`, places it in the archive Exact made as
`club.innkeep.main.safari`, signs it with a profile of its own and signs the
app again. Expo makes that profile beside the app's: after adding the
extension to an app built before it, run each build from a computer once more
(`bun run build:device:ios`, and the store build below), so that it can. The
unsigned archive of a pull request and the Simulator build do not carry it.

A host turns it on under Settings, Apps, Safari, Extensions, allows it on
Airbnb and Booking.com from the page menu in Safari, and connects it as in
[extension/README.md](../extension/README.md).

More › Safari Extension is the same help after setup: the extension's status
(from the Innkeep's `/api/app/extension`, and this phone's App Group), the film
(`showGuide`, the same native call as the first steps) and the steps. More ›
Widgets lists the widgets and Apple's steps to add them.

More › App Icon (iPhone only) switches the Home Screen icon with
`@exact/app-icon`. The icons are `alternate_icons` in `app.json` (Night,
Sunrise), each an Icon Composer project and a flat 1024 px PNG drawn by
`node mobile/tools/icon.mjs`. Adding, renaming or redrawing one needs a new
build, never an over-the-air update.

iOS does not tell an app whether its Safari extension is turned on, so the
extension says so itself. Each time Safari starts it, its background script
calls its native half
([SafariWebExtensionHandler.swift](<../safari/Innkeep/Shared (Extension)/SafariWebExtensionHandler.swift>)),
which writes the moment in the App Group the app shares with its extensions.
The app's own Swift module ([modules/apple/Safari.swift](modules/apple/Safari.swift))
reads it for the first steps, which then tick "Or turn it on in Safari on
this iPhone". That row shows only in a build that carries the extension, and
opens nothing by itself, and the extension is an optional step: a calendar
link is what lets the host in. The
graft gives the extension what this takes: the App Group in its entitlements,
the group's name in its `Info.plist`, and the `nativeMessaging` permission in
its copy of the manifest (Chrome's copy does without it). The extension's
profile must grant the group: after this change, run each build from a
computer once more, so that Expo makes the profile again. Until then the
graft warns, and the row stays unticked.

Where the app carries the extension, the first steps also offer "Add the
Extension". The same Swift module then plays a short film of the steps
(`assets/guide-en.mp4`, `assets/guide-fr.mp4`) in picture in picture and opens
Safari itself (`x-safari-https:`) on the Innkeep's extension page, so the
film floats over Safari while the host follows it; it loops without sound
until they close it. Exact has no picture in picture for a video on iOS, hence
AVKit in the module. iOS gives picture in picture only to an app with the
`audio` background mode (`host.ios.backgroundModes` in `app.json`) and a
playing audio session, which the module holds only while the film floats.
The player's picture is kept on top of the app's views, as the system lifts
only a picture that is on screen; should it still refuse, the film keeps
playing and floats as the app leaves for Safari. Where the phone has no
picture in picture, or the film does not float within three seconds, Safari
opens all the same; off the iPhone the guide opens as a link. The Simulator
has no picture in picture: try it on a phone.

The film is made from screenshots of Safari, kept in
[docs/guide/raw](docs/guide/raw): build `../safari`'s "Innkeep (iOS)" scheme
for the Simulator, install it, take the seven screens in each language, then

```bash
bun tools/guide-video.mjs   # needs ffmpeg; writes assets/guide-en.mp4 and guide-fr.mp4
```

The app's "This month" widget is an extension with an App ID of its own,
`club.innkeep.main.widgets`: Expo makes it a profile beside the app's, and
turns on the App Group the two share. After adding the widget to an app built
before it, run the second command from a computer once more, so that it can.

Without credentials kept by Expo, the build falls back on five secrets of
the development environment: `CI_IOS_P12`, `CI_IOS_P12_PASSWORD`,
`EXACT_PROFILE`, `CI_IOS_WIDGETS_PROFILE` and `CI_IOS_SAFARI_PROFILE`, ad hoc
profiles made with that certificate for the app, its widget and its Safari
extension. It is the
optimized app, not a development one: Exact only starts a
development build on a phone once something else has signed it.

[.eas/workflows/release.yml](.eas/workflows/release.yml) builds the signed
apps for the stores, when asked. One script names the new version and starts
it:

```bash
bun run release patch --no-build   # names the version; write its notes, commit and push
bun run release                    # builds it and sends it to App Store Connect
```

`patch` takes 0.1.0 to 0.1.1; `minor`, `major` or a version such as `1.0.0`
work the same. With no word the version stays and only the build number goes
up, which Expo counts. Add `--no-submit` to build without sending anything to
the store, `--no-build` to name the
version and stop there, `--no-github` to send the iPhone app without a GitHub
Release. The version is written in `eas.json`
(`EXACT_VERSION`) and in `store.config.json`: write what is new in that
file's `releaseNotes`, run `bun run release --no-build` again, and commit.
Each run writes the version's whole App Store listing to
`releases/<version>.md`, so every release's pull request shows what the App
Store will be told, and the folder keeps the history of each version's. A
test fails when the page of the current version no longer matches
`store.config.json`. The name, subtitle and keywords follow
[`docs/store/ASO.md`](docs/store/ASO.md), checked by `tools/aso.test.ts`.

Once the iPhone archive is in App Store Connect, the version gets its own
GitHub Release, tagged `ios-v<version>` on the commit it was built from: the
release workflow's last job asks
[ios-release.yml](../.github/workflows/ios-release.yml) for it. Its notes are
the `releaseNotes` in both languages, the commits that touched `mobile/` since
the previous `ios-v` release, and each build sent; a later build of the same
version is added to that list. So a run that sends the iPhone app starts only
from a pushed commit with nothing left to commit in this folder. It needs a
`GITHUB_RELEASE_TOKEN` secret in the production environment on expo.dev: a
fine-grained GitHub token for jetaix/Innkeep alone, with Actions read and
write. Without it the app is still sent, and the job says no release was made.
A build sent some other way can be released by hand: Actions, iPhone release,
Run workflow.

The iPhone archive is signed with the certificate and the App Store profiles
Expo makes and keeps, one each for the app, its widget and its Safari
extension. Start the first
store build from a computer, so that it can sign in to your Apple account and
make them; after that `bun run release` builds from anywhere:

```bash
bun run eas build --profile production --platform ios
```

Without credentials kept by Expo, the builds read these from the project's
production environment on expo.dev (the iPhone build above reads the first
five from the development environment):

| Name                     | Kind        | What                                                           |
| ------------------------ | ----------- | -------------------------------------------------------------- |
| `CI_IOS_P12`             | secret file | Apple distribution certificate with its key                    |
| `CI_IOS_P12_PASSWORD`    | secret      | That file's password                                           |
| `EXACT_PROFILE`          | secret file | App Store provisioning profile for `club.innkeep.main`         |
| `CI_IOS_WIDGETS_PROFILE` | secret file | App Store provisioning profile for `club.innkeep.main.widgets` |
| `CI_IOS_SAFARI_PROFILE`  | secret file | App Store provisioning profile for `club.innkeep.main.safari`  |

Once built, the iPhone archive is sent to App Store Connect, where it waits in
TestFlight. It reaches the internal groups that have automatic distribution
on. What testers should test is written by hand: on Expo's free plan a
workflow can send an archive, not write its TestFlight notes (that takes a
`testflight` job, which a paid plan alone lets start from an Expo build). So
`bun run release` prints the version's English `releaseNotes`: once Apple has
processed the build, paste them in App Store Connect, TestFlight, the build,
"What to Test". Nothing reaches the
public until you say so in the store. Expo
needs an App Store Connect API key for it, kept in the project's credentials
(`bun run eas credentials`).

### Android, for later

Android is left out for now: no workflow builds it and `app.json` does not
name it. Its build profiles (`eas.json`, `.eas/build/android-*.yml`) are kept
for when it comes back. Then it needs, besides the platform in `app.json` and
its jobs in the workflows: a Firebase project with an Android app
`club.innkeep.main`, its `google-services.json` beside `app.json` and its FCM
v1 key on Expo (Exact links Firebase's messaging into any app that uses
`@exact/push`); the Gradle lock files that
`bun exact.mjs build android --write-locks` writes on a computer with the
Android SDK; an upload keystore (`EXACT_KEYSTORE`, `EXACT_KEYSTORE_PASSWORD`,
`EXACT_KEY_ALIAS`, `EXACT_KEY_PASSWORD`) and a Google service account key for
Play; and a `push` handler in the app that shows the notification, as Exact's
"Android Expo push example" does.

## Updates without the store

The iPhone app can take a change to its screens (`app.contract`), its
strings and assets, and `app.ts` without a new store build: Exact's own
signed updates, not Expo's EAS Update, which has nothing to replace in an
app that is not React Native. Native code, a new permission or a newer Exact
still need a store build. [app.json](app.json) says how, under `deploy`:

- `store.ios` is `"A"`: the iPhone build links the update store. A build made
  before that (0.1.4 and earlier) never looks for an update.
- `channels.production` is `"appdrop"`: installed apps ask
  [AppDrop](https://appdrop.app), Expo's host for these updates, which needs
  no account and no server. It is the only channel, so every build is on it.
- `signing` names the public half of the key an update must be signed with.
  The private half is `~/.config/exact/keys/innkeep.pem` on the computer that
  made it (`EXACT_SIGNING_KEY_DIR` names another folder): keep a copy
  somewhere safe and out of the repository. Without it no update can be
  signed, and a new key only reaches builds made after it is named here.

Every build that bakes production trust starts its stream of updates at zero
(`EXACT_UPDATE_GENESIS` in [eas.json](eas.json)); without it Exact refuses to
archive an app that has an update store. An update applies at the launch
after the one that fetched it.

One command, run from this folder on a Mac set up for an iPhone build
(`bun .exact/checkout/scripts/exact.mjs setup --check --platform ios --device`),
with the key above:

```bash
bun run ota          # shows what installed apps would take, then asks before it publishes
bun run ota --yes    # the same without the question
```

It first prints the table and writes nothing; only once you answer yes does it
sign the update and publish it to the production channel. The two steps also
exist on their own: `bun run update` (the table only) and `bun run update:publish`
(publish without the table).

A change that needs a store build (a `binary` row, or the first build after
moving Exact) can be built on the same Mac, without Expo's build quota:

```bash
bun run ios:local              # builds build/innkeep-<time>.ipa, then sends it to TestFlight
bun run ios:local --no-submit  # builds it only
```

It signs in to Apple with the App Store Connect API key, never your Apple ID
password (eas-cli's Apple ID login fails with "Could not find password"). Keep
the key's file, `AuthKey_<key ID>.p8`, outside the repository in
`~/.appstoreconnect/private_keys/` (or `~/.appstoreconnect/`), or point
`EXPO_ASC_API_KEY_PATH` at it. The team ID, key ID and issuer ID are filled in
for Innkeep's key; `EXPO_APPLE_TEAM_ID`, `EXPO_ASC_KEY_ID` and
`EXPO_ASC_ISSUER_ID` override them. With a key it also skips capability sync
(`EXPO_NO_CAPABILITY_SYNC=1`); without one, EAS asks for the Apple ID as before.

```bash
mkdir -p ~/.appstoreconnect/private_keys
mv AuthKey_3M95A8H4L8.p8 ~/.appstoreconnect/private_keys/
```

The same build runs on one of GitHub's Macs, with no computer of ours awake
and no Expo quota: Actions, **iPhone build**, Run workflow, on the commit to
ship ([.github/workflows/ios-build.yml](../.github/workflows/ios-build.yml)).
It sends the archive to TestFlight and names the version in its GitHub
Release. It needs the repository secrets `EXPO_TOKEN` (an expo.dev access
token: the signing credentials and build numbers stay on Expo) and, for the
upload, an App Store Connect API key as `ASC_API_KEY_ID`, `ASC_API_ISSUER_ID`
and `ASC_API_KEY_P8` (the text of the .p8 file).

Before the upload, [.ci/check-ipa.mjs](.ci/check-ipa.mjs) refuses an archive
App Store Connect would refuse: a bundle signed with an entitlement its
profile lacks (ITMS-90163, usually a capability not turned on for that App ID
in the Apple Developer portal), or an App Clip with `UIBackgroundModes` or a
Keychain group. After it, the workflow waits for Apple to process the build
([.ci/asc-upload-state.mjs](.ci/asc-upload-state.mjs), with the same API key)
and fails with Apple's error codes if it is refused, so a green run means the
build is in TestFlight.

It reads this folder as it is, committed or not (it lists any uncommitted file first): check out the commit to
publish first. The table names the stream (the builds that can run
the same update) and what changes; a row that says `binary` needs a store
build instead. A published update reaches everyone on that stream at their
next launches, and nothing takes it back but publishing another.

Two things to know before relying on it:

- **Builds made before Exact `f6ef128ad` cannot take a second update.** At
  the commit pinned before it, the first release of a stream published and
  every one after it stopped on `exact-bake graph: the plan: WrongEntry`: the
  publisher read the "This month" widget's plan as if it were the app's.
  Exact fixed that on 2 December 2026, and `eas.json` now pins that commit, so
  the first store build made from it is the first that can take updates one
  after another.
- **After a store build, publish from its commit.** A new build starts at
  zero again, so on a stream that already has updates it would take the last
  one published, which may be older than what it was built from.

To move to a newer Exact, follow "Moving to a newer Exact" in
[docs/EXACT.md](docs/EXACT.md).

## The App Store

[docs/APP-STORE.md](docs/APP-STORE.md) walks through a submission. The listing
is [store.config.json](store.config.json), in English and French; the privacy
policy is [docs/PRIVACY.md](docs/PRIVACY.md).

## The welcome screen

A film of a rental loops behind one sentence (Airbnb and Booking.com, one
calendar), one quiet line on why it is safe to try, and the ways in. Every word
of that line is true and checkable: 7 days free, data on innkeep.club stored in
the EU (the Supabase project is in eu-west-1, Ireland), and open source. Change
it only with something equally checkable; no member counts, ratings or awards.
No Airbnb or Booking.com logos either (Airbnb's trademark guidelines forbid its
logo without written permission). The ways in: Create an Account (the sign-in
sheet under its sign-up title), I Already Have an Account (the same sheet) and
a demo to look around. There is no waitlist and no request for access.

The film is `assets/welcome.mp4` (silent, 720 x 1560, ten seconds, about
0.3 MB), drawn rather than filmed: `tools/welcome-film/film.html` animates the
app's own screens in the mark's colours over the welcome's night (a month of
stays from Airbnb and Booking.com, cleanings ticking themselves off, the
months' revenue growing). It has no words, so one film serves every language,
no logos, and its last frame is its first, so the loop never jumps. That frame
is `assets/welcome.jpg`, the poster, so the screen is never blank while the
player starts. Under Reduce Motion or Low Power Mode (`@exact/device`'s
`powerState`) the welcome shows that still alone. After changing the page, run
`bun tools/welcome-film.mjs` (Chromium and ffmpeg; CHROME names a Chromium
binary). Exact links its video player into the app only when a screen uses
`video`, so the first version with this welcome needed a new build; a new film
alone ships over the air.

`bun exact.mjs web` shows the app in a browser, with the browser's controls.
On a phone the same source draws the platform's own: UIKit's bars, lists,
sheets, switches, date pickers and glass. Judge the look on a phone or a
simulator, not in the browser.

## What the phone itself does

An admin can be told when a booking arrives or is cancelled (More, New and
Cancelled Bookings, `@exact/push`): the app exchanges the phone's push address
with Expo's push service and hands the token to the Innkeep, which sends
through Expo after each sync (`src/features/notifications/push.ts`). On
iPhone, Expo needs the project's APNs key (`bun run eas credentials`), and
APNS_SANDBOX=1, which the development profile sets, marks a simulator build.
The app's profiles must grant Push Notifications: `app.config.js` names the
entitlement so that Expo turns the capability on for `club.innkeep.main`. After
that change, set the credentials up once more from a computer
(`bun run eas credentials`), so that Expo makes the app's profiles again.

An admin can also put the day on the Lock Screen and in the Dynamic Island
(More, Today on the Lock Screen): a Live Activity, `TodayActivity` in
`app.contract` and `live_activities` in `app.json`. On a day when a guest
leaves or arrives it lists the day's check-outs and check-ins in time order,
with the place and the hour, each ticked off once its hour has passed and the
others counting down by themselves; the evening before a departure, from
18:00, it lists tomorrow's check-outs and whether each cleaning is agreed with
the cleaner. It names places and cleaners, never guests. The Innkeep starts it
from a push, from 8:00 in the morning (in `NOTIFY_TIME_ZONE`), with the app
closed, leaves it an hour once the day's last move has passed, and writes every word of it
(`src/features/notifications/live.ts`); its `TodayState` and `TodayMove` there
and in `app.contract` must list the same fields in the same order, and a change
to them is a new `LIVE_LAYOUT` in both (the Innkeep still writes layout 1, the
three lines of 0.1.10 and before, for older apps). The hosted Innkeep's
schedule calls `/api/cron/live` every quarter of an hour from 8:00 to 21:45
Paris time to tick the moves off; a self-hosted one does it on its sync timer.
Expo's push service does not carry these
pushes: the Innkeep asks Apple's itself, with the team's APNs key in
`APNS_KEY`, `APNS_KEY_ID` and `APNS_TEAM_ID` (the key Expo holds is one; a key
is downloaded once, from the Apple Developer portal, under Keys). Apple gives
the token that updates a started activity only to the app, so the Innkeep can
tick off, change or end one only after the app has been opened that day. Try it on a
phone: the Simulator takes no push from Apple.

Face ID, Touch ID or the passcode can lock the app (More, `@exact/local-auth`);
the session is in the keychain; an invitation goes out through the share
sheet; lists pull to refresh and their rows swipe to delete; dates are the
system's pickers.

## What is left to the web app

What needs a computer or a long form: adding a property and linking its
calendars, editing a listing and its preview, loans, cleaners and who cleans
where, Claude's advice and key, Telegram, the browser extension, sample data
and creating an account. A release build has been
configured from Exact's guide but not yet run; the first one will tell.
