import { web } from "@e2e-dev/web";
import type { E2EConfig } from "e2e";

/**
 * Signing in through Clerk, as on the hosted Innkeep (`tests/clerk/*.e2e.ts`):
 *
 *   bunx e2e run --config e2e.clerk.config.ts
 *
 * Its own config because Clerk's keys replace the email and password forms
 * for the whole app, which the other tests use. The app starts on an empty
 * database, as in `e2e.config.ts`, with the keys of Clerk's **development**
 * instance: E2E_CLERK_PUBLISHABLE_KEY (`pk_test_…`) and E2E_CLERK_SECRET_KEY
 * (`sk_test_…`). Never the production ones.
 *
 * The test user `e2e+clerk_test@innkeep.club` exists in that instance. Clerk
 * sends no email to a `+clerk_test` address and takes 424242 as its code.
 */
export default {
  tests: ["tests/clerk/**/*.e2e.ts"],
  targets: [
    {
      name: "web-clerk",
      engine: web({ locale: "en-GB", timezoneId: "Europe/Paris" }),
      app: {
        url: "http://127.0.0.1:0",
        command: {
          executable: "node",
          args: ["scripts/e2e-app.mjs"],
          env: {
            PORT: "{port}",
            CLERK_PUBLISHABLE_KEY: process.env.E2E_CLERK_PUBLISHABLE_KEY ?? "",
            CLERK_SECRET_KEY: process.env.E2E_CLERK_SECRET_KEY ?? "",
          },
          log: ".e2e/logs/app-clerk.log",
          startupTimeout: 120_000,
        },
      },
    },
  ],
  // The main run keeps the pull request comment; this one only writes its files.
  reporters: ["list", "markdown"],
  video: "retain-on-failure",
} satisfies E2EConfig;
