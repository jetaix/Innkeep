# Technical stack

| Layer                       | Choice                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| Runtime / package manager   | **Bun**                                                                                       |
| Language                    | **TypeScript**                                                                                |
| Web app                     | **Vite** + **React 19**, client-rendered SPA                                                  |
| React runtime (prod client) | **[TanStack Redact](https://tanstack.com/redact/latest)** (smaller synchronous React runtime) |
| Routing & data              | **TanStack Router**, **TanStack Query**                                                       |
| Styling                     | **[StyleX](https://stylexjs.com)** (`@stylexjs/stylex` + unplugin)                            |
| API server                  | **Hono** (same process as the static app; also serves the extension and mobile)               |
| Database                    | **SQLite** via **libSQL** (local file or **Turso**), **Drizzle ORM**                          |
| Validation                  | **zod**                                                                                       |
| Tests                       | **Vitest**                                                                                    |
| Lint / format               | **Biome**                                                                                     |
| Mobile                      | **Exact** (custom native shell under `mobile/`, EAS builds for iOS/Android)                   |
| Browser extension           | Vanilla JS (Chrome / Safari packaging in-repo)                                                |

The public marketing pages are prerendered; the dashboard talks to the Hono API. One API serves the web UI, the Chrome extension, and the mobile app.

See [TECH-BENCHMARK.md](TECH-BENCHMARK.md) for rationale and alternatives considered.
