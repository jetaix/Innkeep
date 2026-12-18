# Innkeep for iPhone on Exact 3 (port in progress)

This folder is a port of [`mobile/`](../mobile/) to Exact 3, the Rust rewrite
that became the `main` branch of [expo/exact](https://github.com/expo/exact)
on Dec 15, 2026. It ships nothing. The App Store app is still built from
`mobile/` on Exact 2, pinned to commit `d1f55bc` (`EXACT_REF` in
`mobile/eas.json`). Exact 2 is frozen at the tag `exact2-final`.

The port lives in its own folder so it never conflicts with work on `mobile/`.
Once it can do everything `mobile/` does on an iPhone, it replaces `mobile/`.

## Check it

Exact 3 builds from source. In a clone of expo/exact, on `main`:

```sh
bun install --frozen-lockfile
cargo install --locked --path cli
```

Then, in this folder:

```sh
exact check app.contract   # the contract compiles (0 errors today)
exact check ios            # what the iPhone host refuses (see below)
exact check web            # what the web host refuses
exact migrate . --from-exact2
```

## Done

- `app.contract` is rewritten to Exact 3 syntax with `contract migrate`
  (block headers end with `:`, `shape` becomes `type`). It then took
  these changes by hand:
  - `:active` takes paint rows only, so the press transition is gone.
  - Exact 3 can't scale one axis, so the bars that grew sideways or upward
    now animate their width or height with `-exact-layout-transition`.
  - A changing footer is now one `footer` whose text changes.
  - A virtualized list can hold nothing beside its `for`, so the months
    calendar is no longer virtualized.
  - The globe symbol is `symbol:sf/globe`.
  - The welcome's bars are keyed by value, not by position.
- `app.json` drops `extra` and `swiftPackages`. `localNetworking` is now
  the usage text. It also lists the packages, grants and the Face ID text.
- Exact 3 lacks some of Exact 2's packages, so they are now local modules:
  - `local/purchases`: StoreKit 2, with the same shapes as before.
  - `local/quick-actions`: the menu on a long press of the app icon.
  - `local/store-review`: the rating prompt.

  Each has a `module.contract`, an iOS provider in Swift and a web provider
  that sells and asks nothing. Their reads are
  operations, and `app.ts` awaits them for the screens.
- Push now uses `@exact/notifications` `subscribePush`. Exact 3 has no
  permission query and no Expo token exchange, so the exchange is copied
  from Exact 2 (`push-expo.ts`).
- Lock: `@exact/local-auth` now has `authenticate` and `canAuthenticate`.
  It no longer says whether the phone uses Face ID or Touch ID, so the
  lock names the device's own method.

## Blocked upstream (Exact 3's iPhone host, Dec 16 2026)

`exact check ios` refuses these, and no change to the app can fix them:

- Translated text (`t()`, 1,025 calls, and the string tables). Every
  screen is in English and French.
- Calls to native modules (`send.modules`), which purchases, push, lock,
  review and quick actions all need.
- Sounds (`playSound`, the alert sound picker), `filter`,
  `background-image`, `background-clip`, computed style bindings,
  checkboxes, `role="img"`, and buttons sized with a runtime title.
- Video picture in picture: Exact 3's iOS video turns it off, and App
  Review 2.5.4 depends on it.
- Live Activities: Exact 3 has no ActivityKit support.

## Left to port in the app

- **Kept values.** `app.ts` now exports one function per source, as Exact 3
  calls them (done Dec 16). They go through `kept.ts`, because Exact 3
  doesn't yet show how a source reaches its store. Until it does, the
  session lasts until the app is closed, and the Exact 2 native modules
  answer "not here". The web build has no Face ID, so `@exact/local-auth`
  still needs a web answer, or a way to list it for iOS only.
- **Swift modules** in `modules/apple/` (Safari extension and its picture
  in picture, App Clip, App Shortcuts, Customer Center, the welcome's wave
  shaders) become `exact module` packages. RevenueCat's Customer Center
  goes in as `SDK/RevenueCatUI/Package.swift` inside its module.
- **Tests.** In `app.test.contract`, `source …`, `stored …` and
  `expect sent` were retired. The pure TypeScript tests (`*.test.ts`) are
  unchanged.
- **Widgets and App Clip.** The app.json keys are accepted, but they
  haven't been built on Exact 3 yet.
- **List bounds.** The compiler warns 25 times that a list from the server
  has no upper bound. Each one needs a cap (`.slice(0, n)`).
- **Colours.** 13 literal `rgba(…)` colours on the welcome screens stay
  the same in dark mode. They need roles or `light-dark()` pairs.
- **Updates over the air.** The first Exact 3 build must be a store build
  that carries Exact 3's update trust root. Exact 2 updates stop working
  after that build.
