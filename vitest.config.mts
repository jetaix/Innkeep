import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "web/server/server-only.ts"),
      // The phone app's data module imports Exact's push package, which only an Exact checkout has.
      "@exact/push/expo": path.resolve(import.meta.dirname, "mobile/tools/push-expo.stub.ts"),
      // So does its App Store package.
      "@exact/purchases": path.resolve(import.meta.dirname, "mobile/tools/purchases.stub.ts"),
      // And its sign-in package, for Sign in with Apple.
      "@exact/passkeys": path.resolve(import.meta.dirname, "mobile/tools/passkeys.stub.ts"),
    },
  },
  test: {
    include: [
      "src/**/*.test.ts",
      "extension/**/*.test.ts",
      "web/server/**/*.test.ts",
      "mobile/tools/**/*.test.ts",
      "mobile/widget.test.ts",
      "mobile/setup.test.ts",
      "scripts/**/*.test.ts",
    ],
    setupFiles: ["./vitest.setup.ts"],
    // A test that opens a space or the demo starts a Postgres (PGlite) in memory and fills it:
    // about 2 s on a laptop, three times that on a CI runner.
    testTimeout: 20_000,
  },
});
