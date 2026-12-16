# Exact: the reference for every change to mobile/

The iPhone app is written in [Exact](https://exact.expo.dev/docs), Expo's
framework, not React Native: React Native and Expo libraries don't apply.
Its documentation is the reference for every change here. This page is a
short summary of it for Innkeep, read on 14 December 2026 at Exact commit
`d1f55bc` (the app pins an older one: `EXACT_REF` in [eas.json](../eas.json)).

## Where the documentation is

- On the web: <https://exact.expo.dev/docs> (Start here, Learn Contract,
  Recipes, Standard modules, Reference). Every page also exists as Markdown
  (add `.md`), with an `llms.txt` and a `sitemap.md` for agents.
- In the checkout the app builds against, the same text: `.exact/checkout/docs/`.
  `docs/start-here.md` is the only required reading; the rest is lookup.
- From this folder:
  - `bun exact.mjs contract vocab <name…>` answers a keyword, tag, function or
    recipe (`contract vocab grouped-form swipe permissions`); with no name it
    prints the card, every function, tag and test step.
  - `bun exact.mjs docs <heading words>` prints one section of the long guides.
  - `bun exact.mjs pattern` lists the tested starting points.

Read what the docs say about a feature before writing it: most of what looks
missing already exists under another name (haptics, safe areas, quick actions,
store review, `sms:` links all do).

## How a screen is written

- **Say what a thing is, not how it looks.** Layout and names are CSS's and
  HTML's (`header`, `list`, `role`, `aria-*`); each platform draws its own
  controls, bars, type, dark mode and list rows. Don't draw separators or
  press states for a list's rows.
- **Colours and type name a role.** `-exact-secondary-label`,
  `font="-exact-footnote"`, or one of the app's own tokens in
  [app.forma](../app.forma). A literal colour (`rgba(…)`, `#…`) or a size in
  pixels misses dark mode, Increased Contrast and Dynamic Type.
  `bun .exact/checkout/scripts/no-tells.mjs .` lists them; a literal that
  must stay says why with `// no-tells: <why>`.
- **Sizes that should follow the reader's text size are in `rem`**, the rest
  in `px`.
- **Every screen, tab, detail and sheet is a route**, never a screen chosen by
  `if page == …`. Create and edit are sheets; a row pushes its detail.
- **Safe areas and the keyboard are the platform's.** Measure no inset; the
  forms are in `contract vocab edges` and `recipes/safe-areas.md`. See
  "Safe areas" below for Innkeep's rules.
- **Haptics:** platform controls bring their own feedback. Add
  `haptic("selection")` for a choice in a control of the app's own,
  `haptic("success")` / `"error"` for a task's outcome, and
  `-exact-press-haptic` for feedback at touch-down without a round trip.
- **Expressions are TypeScript's**, with no truthiness and no `null`
  (`option`, `match`); values never change in place (`xs.concat([x])`).
- **Data:** a `resource` reads, a `mutation` writes (`refreshes` every
  resource the write changes; clear a field only on an ok reply in `then`).
  Show loading on `not current(x)`, not `pending(x)`.
- **Every word** goes in [strings/](../strings), English and French (`t()`).

## Safe areas

In December 2026 the notifications step of the first steps hid its button under
the home indicator on a real iPhone, while every web test passed. Its page was
`min-height="100%"` inside a box with `overflow-y="hidden"`: iOS resolved the
100 % against the whole screen, not the safe area, and the clipping hid the
overflow. The rules, which `tools/safe-areas.test.ts` (run by `bun run test` at
the root) enforces:

- **A page drawn over the whole app goes through `FullScreen`** (in
  `app.contract`): it grows from the screen's height with `flex="1 0 auto"`,
  pads by `var(--exact-safe-area-inset-top)` and `-bottom`, scrolls only at the
  accessibility text sizes, and is the only box allowed to clip its height.
  A button pinned to the foot goes last, with `margin-top="auto"`. Pages that
  scroll anyway use `scroll` with the bottom inset in their padding; short
  centred messages need neither. A new page under `main` fails the test until
  it is listed there with one of those three kinds.
- **Never size a box from the screen**: no `min-height="100%"`, no `vh` heights.
  `height="100%"` on a child filling a fixed box (an image in its frame) is fine.
- **Read insets with `var(--exact-safe-area-inset-*)`**, never
  `env(safe-area-inset-*)` (0 on a native host under `viewport-fit="auto"`).
- **A route that takes its safe area** (`-exact-safe-area-ignore="container…"`,
  like the welcome film) pads its own content by the insets of the edges it
  takes.
- **Check the layout at phone sizes** in `app.test.contract`: `size 375x667`
  (iPhone SE, the smallest) and `size 393x852` (home indicator), with
  `expect layout "<last control>" bottom <= layout "<page>" bottom`. On the
  Mac, `bun exact.mjs test ios` runs the same checks with the real status bar
  and home indicator, and `verify ios` reads every screen: run it before a
  build.

## Checks before a pull request

From `mobile/`:

```bash
bun exact.mjs contract build app.contract --json --errors-only   # [] = no errors
bun exact.mjs test web                                           # the tests in app.test.contract
bun exact.mjs verify web                                         # tests + light/dark, two widths, largest text, accessibility tree

```

From the repository's root, `bun run test` also runs the unit tests in
`mobile/tools/` and `mobile/widget.test.ts` (Vitest, with stubs for
Exact's packages).

Read the whole `verify` report: findings can come with exit 0. On a Mac,
`bun exact.mjs verify ios` once at the end of a native change. Say in the
pull request what could only be tried on a real iPhone.

## Over the air, or a new build

An update over the air (`bun run ota` on Jonathan's Mac) carries the
compiled Contract plan (`app.contract` and what it compiles in), `app.ts`
with its pure-JS packages, and assets. A new store build is needed for any
change to:

- `grants` in `app.ts`, entitlements, permissions, `app.json`'s native keys
  (`host.ios`, `open_url`, widgets, Live Activities, App Clip, URL schemes);
- Swift in `modules/apple/`, native `@exact/*` packages, `swiftPackages`;
- `deploy.signing.keys`, or `EXACT_REF` (a newer Exact).

`bun run ota` prints, before publishing, which streams take the update and
which need a binary. Every pull request says which of the two it needs.

## Innkeep's own workarounds, and what the docs say

| Workaround                                                                      | Status in the docs (14 Dec 2026)                                                                                                                                                                         |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.ci/graft-safari.sh` adds the Safari extension after Exact archives the app    | Still needed: Exact builds a fixed set of extensions (widgets, Live Activities, App Clip, notification service) and Safari's is not one.                                                                 |
| `native/lproj/` copied into the app by `graft-safari.sh` (French App Shortcuts) | Still needed: Exact writes `InfoPlist.strings` per language and copies no `.lproj` of the app's.                                                                                                         |
| App Shortcuts in Swift (`modules/apple/AppShortcuts.swift`)                     | Still needed to open a screen: Exact's `tool` lines (App Intents) run an action and speak a result, but don't open a route.                                                                              |
| Icon menu built with `setAppShortcuts` (`@exact/quick-actions`)                 | What the docs recommend for localised titles.                                                                                                                                                            |
| `HERMES_LEAN_SYS_MIRROR` set to expo/ibex2                                      | Only for the old commit: newer Exact downloads from ibex2 itself. Removed in #188.                                                                                                                       |
| `.ci/exact-patches/app-roots-outside-app-group.patch`                           | Still needed: Exact moved its update store out of the App Group, not `app:/`. Made again for `d1f55bc` in the upgrade PR (#188).                                                                         |
| `.ci/exact-patches/app-clip-store-rules.patch`                                  | Still needed: Exact gives the App Clip the app's background modes and Keychain group, which App Store Connect refuses (ITMS-90836, ITMS-90833).                                                          |
| `-exact-safe-area="none"` on the welcome                                        | Refused since 6 December 2026: `bun exact.mjs contract migrate app.contract` rewrites it as `-exact-safe-area-ignore="container"` (done in #188).                                                        |
| `sms:` links                                                                    | Declared in `app.json` `open_url.schemes`, as the docs say.                                                                                                                                              |
| Store review prompt                                                             | `@exact/store-review`, as the docs say.                                                                                                                                                                  |
| Every store build uses `EXACT_UPDATE_GENESIS=1`                                 | The docs' way for a stream that already has releases is `EXACT_UPDATE_RECEIPT=<release record>`; with genesis, publish from the build's own commit right after it (README, "Updates without the store"). |

## Moving to a newer Exact

From the docs' "Upgrading an inherited app", for this app:

1. Change `EXACT_REF` in [eas.json](../eas.json) and check out the same
   commit in your Exact clone.
2. In `mobile/`: `bun exact.mjs update`, `bun exact.mjs contract migrate
   app.contract`, `bun exact.mjs lock`, `bun install`.
3. Re-make or remove each patch in [.ci/exact-patches](../.ci/exact-patches).
4. Run the checks above, then a new store build: a bump never ships over the air.
