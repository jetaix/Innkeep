# Innkeep for iPhone and Android

What a host checks away from the desk: today's figures, the stays, and the
cleanings to tick off. It connects to the host's own Innkeep by its address, with
the host's email and password, and keeps the session in the phone's keychain.

Built with [Exact](https://github.com/expo/exact), Expo's framework that
draws each platform's own controls from one source. Exact is pre-1.0 and has
no packaged release: the app builds against a checkout of it, pinned to one
commit (`EXACT_REF` in [eas.json](eas.json)).

| File                                       | What it is                                      |
| ------------------------------------------ | ----------------------------------------------- |
| [app.contract](app.contract)               | The screens, in Exact's Contract language       |
| [assets/welcome.wgsl](assets/welcome.wgsl) | The welcome screen's light, a GPU shader        |
| [app.ts](app.ts)                           | Every request to the Innkeep API (`web/server`) |
| [strings/](strings)                        | Every word, in English and French               |
| [app.test.contract](app.test.contract)     | The tests, run against canned answers           |
| [app.json](app.json)                       | The app's name, identifier, icon and platforms  |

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
data, run the API (`bun run dev:api` in `web/`) and connect to
`http://127.0.0.1:3001`.

Before you finish:

```bash
bun exact.mjs verify web
```

It compiles, runs the tests, and checks each screen in light and dark, at
two widths and at the largest text size. The last lines about a relaunch
failing to fetch are expected: the tests' Innkeep, `inn.test`, does not exist.

On a phone: `bun exact.mjs android --run` needs the Android SDK platform
37.2 and NDK 27.1; `bun exact.mjs ios --run` needs Xcode 27.1 or later.
`bun ../../exact/scripts/exact.mjs setup --check --platform android` (or
`ios`) names what is missing.

## Builds, on Expo

[.eas/workflows/mobile.yml](.eas/workflows/mobile.yml) runs on every pull
request and push to `main` that touches this folder: it compiles and tests,
then builds an Android APK and an unsigned iPhone archive. It needs no Apple
or Google account. Link the repository to the Expo project (expo.dev, Project
settings, GitHub) with `mobile` as the base directory, and set
`EAS_PROJECT_ID` in [app.config.js](app.config.js).

To try the app before a release, four scripts ask Expo for a build each:

| Script                         | What it builds                                     |
| ------------------------------ | -------------------------------------------------- |
| `bun run build:dev:ios`        | A development build for the iOS Simulator          |
| `bun run build:dev:android`    | A development APK for an emulator, on any computer |
| `bun run build:device:ios`     | The app for your own iPhones, signed for them      |
| `bun run build:device:android` | A development APK for a phone                      |

The first two and the last need no Apple or Google account. For the
Simulator, unpack the archive and drag `Innkeep.app` onto a running simulator
(it runs on Xcode 26's simulators too). An APK installs by dragging it onto
an emulator, or from the build's page on a phone.

The iPhone build is signed like the store's, with an ad hoc profile in place
of the App Store's: register your phones' identifiers in Certificates,
Identifiers & Profiles, make an ad hoc provisioning profile for
`club.innkeep.main` and one for `club.innkeep.main.widgets` that list them,
and put `CI_IOS_P12`, `CI_IOS_P12_PASSWORD`, `EXACT_PROFILE` (the app's) and
`CI_IOS_WIDGETS_PROFILE` (the widget's) in the project's development
environment on expo.dev. The phones install it from the build's
page. It is the optimized app, not a development one: Exact only starts a
development build on a phone once something else has signed it.

[.eas/workflows/release.yml](.eas/workflows/release.yml) builds the signed
apps for the stores, when asked. One script names the new version and starts
it:

```bash
bun run release patch
```

`patch` takes 0.1.0 to 0.1.1; `minor`, `major` or a version such as `1.0.0`
work the same. With no word the version stays and only the build number goes
up, which Expo counts. Add `ios` or `android` for one platform, `--no-submit`
to build without sending anything to the stores, `--no-build` to name the
version and stop there. The version is written in `eas.json`
(`EXACT_VERSION`) and in `store.config.json`: write what is new in that
file's `releaseNotes`, and commit.

It reads these from the project's production environment on expo.dev (the
iPhone build above reads the first three from the development environment):

| Name                                                               | Kind        | What                                                           |
| ------------------------------------------------------------------ | ----------- | -------------------------------------------------------------- |
| `CI_IOS_P12`                                                       | secret file | Apple distribution certificate with its key                    |
| `CI_IOS_P12_PASSWORD`                                              | secret      | That file's password                                           |
| `EXACT_PROFILE`                                                    | secret file | App Store provisioning profile for `club.innkeep.main`         |
| `CI_IOS_WIDGETS_PROFILE`                                           | secret file | App Store provisioning profile for `club.innkeep.main.widgets` |
| `EXACT_KEYSTORE`                                                   | secret file | Android upload keystore                                        |
| `EXACT_KEYSTORE_PASSWORD`, `EXACT_KEY_ALIAS`, `EXACT_KEY_PASSWORD` | secrets     | That keystore's                                                |

Once built, each app is sent to its store: the iPhone archive to App Store
Connect, where it waits in TestFlight, and the Android bundle to Google
Play's internal track. Nothing reaches the public until you say so in the
store. Expo needs a key for each, kept in the project's credentials
(`bunx eas credentials`): an App Store Connect API key, and a Google service
account key. Google also wants the very first bundle of an app uploaded by
hand in the Play Console; until then, release with `ios` or `--no-submit`.

To move to a newer Exact, change `EXACT_REF` in `eas.json`, pull the same
commit locally, then run `bun exact.mjs update` and the checks above.

## The App Store

[docs/APP-STORE.md](docs/APP-STORE.md) walks through a submission. The listing
is [store.config.json](store.config.json), in English and French; the privacy
policy is [docs/PRIVACY.md](docs/PRIVACY.md).

## What it does not do yet

No push notifications, no adding or editing stays, no revenue or pricing
screens. A release build has been configured from Exact's guide but not yet
run; the first one will tell.
