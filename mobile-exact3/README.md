# Innkeep for iPhone on Exact 3 (port in progress)

This folder is a port of [`mobile/`](../mobile/) to Exact 3, the Rust rewrite
that became the `main` branch of [expo/exact](https://github.com/expo/exact)
on Dec 15, 2026. It ships nothing. The App Store app is still built from
`mobile/` on Exact 2, pinned to commit `d1f55bc` (`EXACT_REF` in
`mobile/eas.json`). Exact 2 is frozen at the tag `exact2-final`.

The port lives in its own folder so it never conflicts with work on `mobile/`.
Once it can do everything `mobile/` does on an iPhone, it replaces `mobile/`.
It was last brought up to date with `mobile/` and with Exact 3 (`ebeac784ee`)
on Dec 25, 2026.

## Check it

Exact 3 builds from source. In a clone of expo/exact, on `main`:

```sh
cargo build --release --locked -p exact-cli -p contract
```

`exact check ios` also compiles the TypeScript, which needs esbuild and the
TypeScript compiler in Exact's cache ("TypeScript tools" in Exact's
`docs/site/pages/start.md`). Then, in this folder:

```sh
exact check ios                         # the iPhone host: 0 errors today
contract types app.contract -o app.contract.d.ts   # after changing a resource or mutation
bun run test                            # the TypeScript's pure parts (Vitest, Node)
bun run test:contract                   # the screens: exact test app.test.contract (66 tests)
```

The Contract tests run `app.ts` for real, without a phone. Each test answers
the app's sources with what `innkeep.ts` makes of the Innkeep's replies
(`answer source "loadStays" with …`), and the app's own modules with
`answer call` (the defaults are at the top of the file: the web build's,
where phone-only modules say they are unavailable). The parsing of the
Innkeep's and Clerk's replies is tested in Vitest instead (`*.test.ts`). A
reply is at most 64 KiB, so the stays calendar there holds nine months; the
hostless runner plays no sound and starts at `/` after `reload`.

`exact check macos` and `exact check web` still report findings (see below).

## How it differs from `mobile/`

- **`app.ts` is only the grants and one export per source.** Exact 3 refuses
  any other export there, so the code is in `innkeep.ts` (where the tests
  reach the helpers) and `app.ts` re-exports the sources.
- **The app's TypeScript has no network, store or `Intl` of its own** under
  Exact 3, and an Innkeep can live at any address its host types, which
  Contract's `api` blocks cannot express. So:
  - `modules/http` sends requests with URLSession; `http.ts` puts the little
    of `fetch` the app uses on top of it.
  - `modules/keychain` keeps the session, the server, the push and Live
    Activity tokens and the installation in the Keychain; `kept.ts` reads
    them once per call and writes back what changed.
  - `words.ts` writes dates, numbers and money in English and French by hand.
    `words.test.ts` checks it against Node's `Intl` for en-GB and fr-FR.
- **Exact 3 lacks packages the app used**, so they are modules of the app's
  own, each with a `module.contract`, a Swift provider and a web provider:

  | Module                         | What it does                                                                                           |
  | ------------------------------ | ------------------------------------------------------------------------------------------------------ |
  | `local/purchases`              | StoreKit 2 subscription                                                                                |
  | `local/quick-actions`          | The menu on a long press of the app icon                                                               |
  | `local/store-review`           | The rating prompt                                                                                      |
  | `local/app-icon`               | The Night and Sunrise icons                                                                            |
  | `local/identity`               | Sign in with Apple's sheet, and Google's page in the system browser                                    |
  | `local/lock`                   | Face ID, Touch ID or the passcode (Exact 3's `@exact/local-auth` has no iPhone provider)               |
  | `local/phone`                  | Low Power Mode, the phone's language (for the widgets), the notifications permission                   |
  | `local/apple`                  | Safari extension status, the guide film, the delete wave, the App Clip, Customer Center, App Shortcuts |
  | `local/http`, `local/keychain` | See above                                                                                              |

- **Screens.** What Exact 3's iPhone host cannot draw was changed:
  - The hatched backgrounds (unpaid months, cleanings to do) are a flat
    `sunken` fill.
  - The "join" count is plain text, not a gradient.
  - The staggered entrances of the setup months and the invite bars all
    start together.
  - The cleaning "done" checkbox is a toggle button with a tick.
  - The Apple button is drawn by the app, to Apple's guidelines.
  - The welcome film has no poster frame; the frosted "I have an account"
    button uses the system material.
- **Push** uses `@exact/notifications` `subscribePush`, with Expo's token
  exchange copied from Exact 2 (`push-expo.ts`).

## Not done yet

- **Live Activities.** Exact 3 does not give the push-to-start token, so the
  Innkeep cannot start the day's activity by itself. A module of the app's
  own has to read it from ActivityKit. Until then More hides the switch
  (tested).
- **`local/apple` on a Mac.** The Swift from `mobile/modules/apple/` moved
  there (`native.ts` maps Exact 2's `{ask: …}` calls to its operations).
  Before the first build: resolve RevenueCat's package into
  `modules/Package.resolved` (AUTHORING.md, "Pin Swift dependencies"), check
  that iOS finds the App Shortcuts in a module, and that the French
  `.lproj` strings (`mobile/native/lproj`) reach the app. The Safari
  extension itself is still grafted into the build by `mobile/`'s
  `.ci/graft-safari.sh`; an Exact 3 build needs the same step.
- **Widgets** run the same TypeScript, but they read the Keychain from the
  widget extension, which needs a shared Keychain access group.
- **Checked only on an iPhone:** the sound each pick plays, and the App
  Clip opened at Apple's default address with its `?p=` query (the hostless
  runner refuses a query no route reads).
- **None of the Swift has been compiled.** That needs a Mac with Xcode.
- **macOS** needs Mac providers for `local/identity`, `local/app-icon` and
  `local/lock`, and has no push. The web build needs a VAPID key for push.
- **Switching.** The first Exact 3 build is a new App Store version that
  carries Exact 3's update trust root: Exact 2 updates stop after it.
  Everyone signs in again, unless `modules/keychain` learns to read the
  items Exact 2 kept (not checked yet).
