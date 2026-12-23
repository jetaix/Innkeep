## Project conventions

Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it describes the folder layout and the rules below in full.

- The app is in `web/`: a client-rendered Vite app (TanStack Router and Query, StyleX) and the Hono server it talks to (`web/server`). What both share is in `src/`: reads in `src/features/<name>/queries.ts`, writes in `mutations.ts` (validated with zod, no framework), pure logic in `compute.ts` / `rules.ts` with tests beside it.
- A page reads through `web/src/api/queries.ts` and changes things through `web/src/api/mutations.ts`; each has its address in `web/server/read.ts` or `write.ts`. Addresses that machines call (extension, iCal, MCP, cron) are in `web/server/machine.ts`, each behind its own token.
- Schema changes append a migration to `MIGRATIONS` in `src/db/index.ts`.
- Money is stored in minor units; use `formatMoney` / `parseMoney`.
- Style with StyleX and the tokens in `web/src/tokens.stylex.ts`. Colour is reserved for booking sources and states.
- Polish a visible change with the Impeccable skill (`/impeccable polish`, `.claude/skills/impeccable`; CONTRIBUTING.md, “Design polish”): very polished, simple, accessible, purposeful micro-animations, each with a reduced-motion version.
- Every control is keyboard reachable and labelled. Page shortcuts use `data-shortcut`.
- Every page works on a phone (390 px wide): no sideways scrolling of the page, wide tables inside a wrapper that scrolls sideways (`position: relative; overflow-x: auto`), grids start at one column, form fields at 16 px. Check it before finishing.
- No user-visible text in components: add it to `src/i18n/messages/<area>.ts` in English and French, read it with `useI18n("<area>")`, and format dates and amounts with `fmt` from the same call. Write the French natively, not as a translation of the English: follow [docs/FRENCH.md](docs/FRENCH.md) ("vous", French typography, Apple's French terms, Innkeep's glossary).
- Use bun for installs and scripts (`bun install`, `bun run <script>`), Oxfmt for formatting and Oxlint for linting.
- Tests run with Vitest: `bun run test`, not `bun test`.
- Run `bun run check` before finishing.
- Commit messages and pull request titles follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/): `type(scope): description`, with `!` before the colon and a `BREAKING CHANGE:` footer for a breaking change. The types and scopes are in CONTRIBUTING.md, “Commit messages”.
- The phone app (`mobile/`) targets iPhone only for now: leave Android out. Don't build, test, fix or set up anything for Android (Firebase, Gradle locks, its EAS builds), and don't let an Android-only failure block a change.
- A change someone can see is proved in a browser before it is finished (CONTRIBUTING.md, “End-to-end tests”): walk it with the `e2e` MCP server, keep the walk as a test in `tests/<feature>.e2e.ts`, and run `bun run test:e2e` until it passes. On a failure read `.e2e/results/<test>/trace.md`, fix, and run again. Say in the pull request what was run and what was not. Read `.agents/skills/e2e/SKILL.md` before writing or running a test.
- The phone app is written in Expo's Exact, not React Native. Its documentation (https://exact.expo.dev/docs, and `.exact/checkout/docs/` in `mobile/`) is the reference for every change there; [mobile/docs/EXACT.md](mobile/docs/EXACT.md) sums up its practices for Innkeep, the checks to run before a pull request, and what ships over the air versus in a new build.
- Expo's command line (`eas-cli`) is pinned, never installed globally: run it as `bun run eas <command>` from `mobile/`. To upgrade it, change the version in the `eas` script of `mobile/package.json` and `cli.version` in `mobile/eas.json` together, in a pull request of its own (mobile/README.md, “Upgrading Expo's command line”). Don't run `npm install -g eas-cli`, and don't upgrade it as part of another change.
- A pull request that needs another one that is not merged yet is opened as a GitHub stacked pull request: branch from that one's branch, target it as the base, and link the two with the stacks API (CONTRIBUTING.md, “Stacked pull requests”). Independent changes stay separate pull requests on `main`.
