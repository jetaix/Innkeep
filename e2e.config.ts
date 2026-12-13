import { createAnthropic } from "@ai-sdk/anthropic";
import { github } from "@e2e-dev/github";
import { web } from "@e2e-dev/web";
import type { E2EConfig } from "e2e";

/**
 * The end-to-end tests of Innkeep (`tests/*.e2e.ts`), run with `bun run test:e2e`.
 *
 * The runner starts the app itself, on a free port and an empty database that
 * is deleted afterwards (`scripts/e2e-app.mjs`), so a run never touches the
 * data of `bun run dev` and two checkouts can run at once.
 *
 * The tests written with locators need no model. Steps in plain English
 * (`agent.act`) and `e2e explore` need one: set E2E_ANTHROPIC_API_KEY. It is
 * not ANTHROPIC_API_KEY on purpose: that one turns on Innkeep's own AI advice.
 */
const key = process.env.E2E_ANTHROPIC_API_KEY;

/** What the app calls things: read by every model call, so it must be true for any tester. */
const context = [
  "Innkeep is a channel manager for a host with one or two holiday rentals.",
  "The menu has Overview, Calendar, Reservations, Cleaning, Revenue, Pricing, Reviews, Suggestions and Settings.",
  "An empty Innkeep offers a “Load sample data” button on Overview: three invented properties with their bookings.",
  "Amounts and dates follow today's date; a different date or total is not a bug.",
  "The interface exists in English and French and in a light and a dark theme.",
].join(" ");

const system =
  "You are a careful tester of a web app for holiday-rental hosts. Do one goal at a time and check every outcome on screen before finishing a step. Never delete a property, a booking or an account you did not create.";

export default {
  // Clerk's sign-in has its own app and config (`e2e.clerk.config.ts`).
  tests: ["tests/**/*.e2e.ts", "!tests/clerk/**"],
  targets: [
    {
      name: "web",
      engine: web({ locale: "en-GB", timezoneId: "Europe/Paris" }),
      app: {
        url: "http://127.0.0.1:0",
        command: {
          executable: "node",
          args: ["scripts/e2e-app.mjs"],
          env: { PORT: "{port}" },
          log: ".e2e/logs/app.log",
          // Vite compiles the pages on the first request.
          startupTimeout: 120_000,
        },
      },
    },
  ],
  // Accounts that exist only in the database the runner creates and deletes.
  credentials: {
    host: {
      username: "host@innkeep.test",
      password: process.env.E2E_USER_HOST_PASSWORD ?? "innkeep-e2e-local",
    },
    // Joins the host's Innkeep by invitation, as a visitor.
    cleaner: {
      username: "cleaner@innkeep.test",
      password: process.env.E2E_USER_CLEANER_PASSWORD ?? "innkeep-e2e-cleaner",
    },
  },
  ...(key
    ? {
        agents: {
          default: {
            model: createAnthropic({ apiKey: key })(process.env.E2E_MODEL ?? "claude-sonnet-5-5"),
            system,
            context,
          },
        },
      }
    : {}),
  // On a pull request the GitHub reporter keeps one comment current; elsewhere it stays silent.
  reporters: ["list", "markdown", github()],
  video: "retain-on-failure",
} satisfies E2EConfig;
