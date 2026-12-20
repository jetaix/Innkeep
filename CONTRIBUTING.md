# Contributing

Thanks for helping. Innkeep is small on purpose, so the bar for a change is
that a host with one or two properties would notice it.

## Setup

```bash
bun install
bun run dev
```

Open http://localhost:3000/overview and click **Load sample data**. Delete the
`data/` folder to start again from empty.

## Before you open a pull request

```bash
bun run check
```

That runs formatting, lint, types, tests and a production build, the same
steps as CI. A change to a page also needs `bun run test:e2e`, below.

`bun install` points git at the hooks in `.githooks`: format, lint, types and
tests run before every `git push`, and a failure stops the push. GitHub Actions
runs the same checks plus the build on every push to `main` and every pull
request ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

### Chrome and Safari extensions stay aligned

`extension/` is the only copy of the browser extension: Safari's Xcode project
(`safari/`) points at its files and the iPhone build wraps them. A pull request
that changes what the extension reads (Airbnb or Booking.com addresses,
parsing, the Innkeep address) changes it there, once, for both browsers, or
says clearly why one browser must differ. A new file in `extension/` is added
to `safari/Innkeep/Innkeep.xcodeproj` in both extension targets;
`extension/safari.test.ts` fails until it is. Say in the pull request that
Safari users get the change with the next iPhone build. Details:
[extension/README.md](extension/README.md#one-extension-for-chrome-and-safari).

## Design polish

Screens are polished with [Impeccable](https://impeccable.style) (Apache 2.0):
very polished, simple, accessible, with purposeful micro-animations and a
`prefers-reduced-motion` version of each. Its Claude Code skill and review
agents are committed in `.claude/skills/impeccable` and `.claude/agents/`
(copied from github.com/pbakaus/impeccable at commit `18e651c`, skill 4.13.8), so
`/impeccable polish`, `/impeccable audit` and `/impeccable animate` work in any
Claude Code session on this repository. Its launcher downloads the engine binary
on first use and checks it against `engine-checksums.txt`; the binary itself is
not committed. To update the skill, copy those two folders again from a newer
commit, in a pull request of its own.

## End-to-end tests

`bun run check` proves the logic. That a page still works for someone using it
is proved by the end-to-end tests in `tests/*.e2e.ts`, run with
[e2e](https://e2e.com):

```bash
bun run test:e2e
```

The runner starts Innkeep itself, on a free port and on an empty database that
it deletes afterwards (`scripts/e2e-app.mjs`), so nothing you have under
`bun run dev` is touched. `tests/auth.setup.e2e.ts` creates the first account
and loads the sample data; a test that names `session: "host"` starts signed in
with them. The first run needs a browser: `bunx e2e-web install chromium`.

The loop for a change someone can see, whether a person or a coding agent
makes it:

1. **Walk it.** Open the page and do what the change is for. An agent does it
   through the `e2e` MCP server (`.mcp.json`), which hands back the line of
   test code for each action.
2. **Keep the walk as a test**, in `tests/<feature>.e2e.ts`: one behaviour per
   test, the checks at the end. `tests/phone.e2e.ts` lists the pages that must
   fit 390 px; a new page goes in that list.
3. **Run it** until it passes: `bunx e2e run tests/<feature>.e2e.ts`. A failure
   prints the path of a `trace.md` with the failing line, the screen and the
   console at that moment. `--headed` shows the browser, `--video` records it.
4. **Open the pull request.** [.github/workflows/e2e.yml](.github/workflows/e2e.yml)
   runs the tests again and posts the result as a comment, with the screenshot
   and the video of anything that failed among the run's artifacts.

Tests written with locators need no AI model. A step in plain English
(`agent.act("add a direct booking for two nights")`) and `e2e explore` need
one: set `E2E_ANTHROPIC_API_KEY`, locally in your shell and on GitHub as a
repository secret. With the secret, the workflow also lets an agent explore
what the pull request changed and comment on what it finds; that never fails
the check. The name is not `ANTHROPIC_API_KEY` on purpose, which turns on
Innkeep's own AI advice. The phone app is not covered yet.

## Commit messages

Commits follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```
type(scope): description

optional body: why, and what a reader of the diff would not guess

optional footers, such as `BREAKING CHANGE: amounts are now in minor units`
```

- **type** is one of `feat` (something new for whoever uses Innkeep), `fix`
  (a bug), `docs`, `style` (formatting only), `refactor`, `perf`, `test`,
  `build` (dependencies, packaging), `ci`, `chore` (versions, housekeeping)
  and `revert`.
- **scope** is optional and names the part touched, in lower case: `web`,
  `mobile`, `extension`, `safari`, `site`, `landing`, `releases`, or a feature
  such as `calendar` or `cleaning`.
- **description** says what is now true, in a sentence without a full stop:
  `fix(mobile): today opens on the right month`.
- A **breaking change** has `!` before the colon (`feat(api)!: …`), a
  `BREAKING CHANGE:` footer that says what breaks, or both.

A pull request is squashed into one commit named by its title, so **the title
follows the same rule**. `.githooks/commit-msg` refuses a commit whose first
line does not follow it, and
[.github/workflows/pr-title.yml](.github/workflows/pr-title.yml) does the same
for a pull request's title; both run `scripts/commit-message.mjs`. Merges,
reverts and `fixup!` commits, which git names itself, pass as they are.

## Stacked pull requests

When a change needs another change that is not merged yet, open it as a
**stacked pull request**, GitHub's own feature
([docs](https://docs.github.com/en/pull-requests/get-started/about-stacked-prs)).
It is on for every repository: there is nothing to switch on.

A stack is a chain of pull requests in this repository. The bottom one targets
`main`; each one above targets the branch of the one below. GitHub shows the
chain on every pull request in it, runs CI on each, and when a lower one is
merged it rebases the ones above and points the next one at `main`.

**When to stack**

- Stack when B builds on A: it calls A's code, or changes the same lines, so B
  cannot be reviewed or tested on `main` alone. Examples: a Live Activity
  that reads a widget's new endpoint, the iPhone purchase screen after the web
  billing it calls, a version bump on top of the features it ships.
- Don't stack changes that only touch the same area. Two independent features
  stay two pull requests on `main`, so either can merge first.
- Each pull request in a stack is still one feature: its own conventional
  commit title, its own tests and screenshots, reviewable alone. Keep a stack
  short, about four at most.

**With the `gh stack` extension (on your machine)**

```bash
gh extension install github/gh-stack   # once; needs gh 2.0+ and git 2.36+
gh stack init feat/widget-endpoint      # first branch, on top of main
# …commit…
gh stack add feat/live-activity         # next branch, on top of the last
# …commit…
gh stack submit                         # push all, open the PRs, link them
gh stack sync                           # after main moves or a PR merges
gh stack view                           # where am I
```

**With git and the REST API (cloud agents, scripts)**

```bash
git checkout -b feat/live-activity feat/widget-endpoint   # branch from A, not main
git push -u origin feat/live-activity
gh api repos/jetaix/Innkeep/pulls -f base=feat/widget-endpoint \
  -f head=feat/live-activity -f title='feat(mobile): …' -f body='…'
# Link A (#170) and B (#171), bottom first:
gh api -X POST repos/jetaix/Innkeep/stacks -F 'pull_requests[]=170' -F 'pull_requests[]=171'
# Put C (#172) on top of an existing stack:
gh api -X POST repos/jetaix/Innkeep/stacks/<stack>/add -F 'pull_requests[]=172'
# Find a pull request's stack:
gh api 'repos/jetaix/Innkeep/stacks?pull_request=171'
```

On the website, open the second pull request with the first one's branch as
its base and choose **Create stack**, or use **Add to stack** in a stack's
header. Pull requests that already form a chain get a banner offering to link
them.

**Keeping it up to date.** After a change to a lower branch, or when `main`
moves, rebase the branches above it: the rebase GitHub offers on the pull
request, `gh stack rebase`, or by hand (`git rebase <branch below>` then
`git push --force-with-lease` on your own branch only). Never rebase someone
else's branch.

**Merging.** Pull requests merge from the bottom up, squashed as usual.
Merging one also merges every one below it, so **Squash and merge** on the top
pull request lands the whole stack, each as its own commit on `main`. Each one
must pass the same checks as any pull request to `main`. A merge through the
API has to use the asynchronous merge endpoint. A stack's branches must all be
in this repository; stacks across forks are not supported.

## Versions and releases

The web app and server, the iPhone app and the browser extension are versioned
apart, with [Semantic Versioning](https://semver.org/), and each version gets a
GitHub Release (README.md, "Versions and releases", has the table):

- **Web app and server:** `version` in the root `package.json`. Each pull
  request that changes something people see adds a line under "Unreleased" in
  [CHANGELOG.md](CHANGELOG.md). Releasing is automatic: after each merge to
  `main`, the Releases workflow (`scripts/auto-release.mjs`) raises the
  version from the merged titles (`feat` → minor, other types → patch;
  `docs`/`test`/`ci`/`style` alone → nothing), turns "Unreleased" into
  `## X.Y.Z - date`, merges that through its own `chore(release): …` pull
  request once its checks pass, tags `web-vX.Y.Z` and publishes that part of
  the changelog as the release notes. To pick a version yourself, run
  `bun run release:web minor` (or a version written out) in your pull request:
  it is released as it is.
  Settings and the website footer show "Version X.Y.Z · What's new", linked
  to that release.
- **iPhone app:** `bun run release patch --no-build` in `mobile/`, merge, then
  run the iPhone build workflow, which tags `ios-vX.Y.Z`. More shows "What's New ·
  Version X.Y.Z (build)", read from `exactDelivery()`, linked to that release.
- **Browser extension:** raised the same way, automatically, when a merged
  pull request changed `extension/` (or by hand with `bun run release:extension`);
  the Releases workflow tags `extension-vX.Y.Z` with its ZIP. Its popup and settings show "Version X.Y.Z ·
  What's new", linked to that release (`showVersion` in popup.js and options.js).

## How the code is organised

Innkeep is the app in `web/`: pages in `web/src/routes`, their parts in
`web/src/features/<name>`, the design system in `web/src/ui` and
`web/src/tokens.stylex.ts`, and the server in `web/server` (`app.ts` for the
dashboard's API, `machine.ts` for the calendar feeds, the extension, MCP and
the scheduler, `serve.ts` for a machine of your own, `vercel.ts` for Vercel).
`bun run dev` starts it at http://localhost:3000.

The logic it runs is shared code under `src/`, with no framework in it:

```
src/
  features/<name>/     One folder per product area
    queries.ts         Reads (server only)
    mutations.ts       Writes, validated with zod
    compute.ts, rules.ts   Pure logic, unit tested, also run in the browser
  channels/            Airbnb and Booking.com adapters, sync engine
  db/                  Schema, migrations, sample data
  i18n/                Languages: messages/<area>.ts (English and French side by side), formats
  lib/                 Dates, money, iCal, small helpers
extension/             Innkeep browser extension (plain JS, no build step)
mobile/                The iPhone and Android app, built with Exact (see mobile/README.md)
```

Conventions:

- **Pages read and write through the API.** A page asks for data with a query
  from `web/src/api/queries.ts` and changes it with a mutation from
  `mutations.ts`; each mutation names the queries it makes stale. The handler
  in `web/server` stays thin and calls `src/features/<name>`.
- **Server code stays out of the browser.** A file that reads the database or
  a secret starts with `import "server-only"`. Pages may import the pure files
  of `src/` (`compute.ts`, `rules.ts`, messages, `lib/`), nothing else.
- **Pure logic stays pure.** Revenue maths and suggestion rules take plain rows
  and return plain values, so they are tested without a database.
- **Schema changes** append a migration to `MIGRATIONS` in `src/db/index.ts`.
  Never edit one that has shipped.
- **Who sees which data** is decided in `web/server/scope.ts` and enforced in
  `src/db`: every request to the pages' API runs inside the data its session
  may see, so a visitor of the demo never reaches the host's database. The
  addresses in `web/server/machine.ts` have no session and see the host's
  data: each one must keep its own token check.
- **Money** is stored in minor units (cents). Use `formatMoney` and `parseMoney`.
- **Colour means something.** The interface is monochrome; the only colours
  are the three booking sources and good / warning / critical. Use the tokens
  in `web/src/tokens.stylex.ts`, never raw hex values.
- **Keyboard and screen readers.** Every action must be reachable by keyboard
  and every control labelled. Add page shortcuts with `data-shortcut="key"`.
- **Phones first-class.** Hosts check bookings and cleanings from a phone, so
  every page must work at 390 px wide. The page itself never scrolls
  sideways: a wide table or calendar goes inside a wrapper that scrolls
  (`position: relative; overflow-x: auto`; `relative` keeps
  screen-reader-only text from widening the page), and a grid that gains
  columns at a breakpoint starts at one column. Form fields are 16 px on
  phones, or iOS zooms in on focus; the shared `Input`, `Select` and
  `Textarea` do this, so do not make their text smaller on a narrow screen.
  Buttons and fields grow to 40 px on touch screens. What only makes sense on
  a computer, such as starting the browser extension, is hidden on a narrow
  screen. Look at your change in a phone-sized window before
  opening a pull request.
- **Copy** is plain and specific: say what happened and what to do next.
- **Every string is in two languages.** No text in components: add it to
  `src/i18n/messages/<area>.ts` in English and French (the French object is
  typed from the English one, so a missing translation fails the type check).
  Components read it with `useI18n("<area>")`, and a route's loader calls
  `loadMessages("<area>")` so the text downloads beside the data. Dates and amounts go through `fmt` from the same call, not
  through `lib/` directly.
- **French is written, not translated.** Write each French string as a French
  host would say it, following [docs/FRENCH.md](docs/FRENCH.md): "vous",
  French typography (« », `’`, a space before `: ; ? !`), Apple's French
  terms on the iPhone and Innkeep's glossary (séjour, voyageur, logement,
  ménage, charges, crédit…).
- **Light and dark** are separate token sets in `web/src/tokens.stylex.ts`. The host's
  choice is a `data-theme` attribute on `<html>`; never branch on the system
  setting in a component.

## What will not be merged

- Anything that acts on Airbnb or Booking.com unattended: background or
  scheduled crawling, calls to their private APIs, automated clicking, typing
  or form filling, or handling a host's password or session. The extension
  reads pages in the host's own browser. Its one form of automation is the
  run the host starts from its popup: a single visible tab taken through a
  fixed list of the host's own pages, with a Stop button, that ends by itself.
  Keep it that way.
- Features that only make sense for agencies with dozens of listings.
