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
```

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

  | Module                         | What it does                                                                             |
  | ------------------------------ | ---------------------------------------------------------------------------------------- |
  | `local/purchases`              | StoreKit 2 subscription                                                                  |
  | `local/quick-actions`          | The menu on a long press of the app icon                                                 |
  | `local/store-review`           | The rating prompt                                                                        |
  | `local/app-icon`               | The Night and Sunrise icons                                                              |
  | `local/identity`               | Sign in with Apple's sheet, and Google's page in the system browser                      |
  | `local/lock`                   | Face ID, Touch ID or the passcode (Exact 3's `@exact/local-auth` has no iPhone provider) |
  | `local/phone`                  | Low Power Mode and the phone's language (for the widgets)                                |
  | `local/http`, `local/keychain` | See above                                                                                |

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
  own has to read it from ActivityKit.
- **Swift from `mobile/modules/apple/`** (Safari extension status and the
  guide film in picture in picture, App Clip, App Shortcuts, RevenueCat's
  Customer Center, the welcome's wave) becomes app modules. Exact 3's video
  turns picture in picture off, and App Review 2.5.4 depends on it.
- **Widgets** run the same TypeScript, but they read the Keychain from the
  widget extension, which needs a shared Keychain access group.
- **Tests.** `app.test.contract` still uses Exact 2's test syntax, and its
  canned server answers (`answer fetch`) no longer reach the app: Exact 3
  answers a resource's request only for Contract `api` sources, and the
  app's own network module has one canned answer per operation, not per
  address. The screen tests move to `answer source "<source>" with <result>`
  (what `innkeep.ts` makes of the server's answer), and module calls get
  `answer call` (for example `answer call "readKept" with []`). The
  server-answer parsing stays tested in Vitest.
- **None of the Swift has been compiled.** That needs a Mac with Xcode.
- **macOS** needs Mac providers for `local/identity`, `local/app-icon` and
  `local/lock`, and has no push. The web build needs a VAPID key for push.
- **Switching.** The first Exact 3 build is a new App Store version that
  carries Exact 3's update trust root: Exact 2 updates stop after it.
  Everyone signs in again, unless `modules/keychain` learns to read the
  items Exact 2 kept (not checked yet).
