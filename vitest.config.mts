import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "web/server/server-only.ts"),
      // The phone app's data module imports Exact's push package, which only an Exact checkout has.
      "@exact/push/expo": path.resolve(import.meta.dirname, "mobile/tools/push-expo.stub.ts"),
      // So do its sign-in and App Store packages.
      "@exact/passkeys": path.resolve(import.meta.dirname, "mobile/tools/store-sign-in.stub.ts"),
      "@exact/purchases": path.resolve(import.meta.dirname, "mobile/tools/store-sign-in.stub.ts"),
    },
  },
  test: {
    include: [
      "src/**/*.test.ts",
      "extension/**/*.test.ts",
      "web/server/**/*.test.ts",
      "mobile/tools/**/*.test.ts",
      "mobile/widget.test.ts",
      "scripts/**/*.test.ts",
    ],
    setupFiles: ["./vitest.setup.ts"],
  },
});
