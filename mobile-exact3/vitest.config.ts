import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The TypeScript's pure parts, tested in Node: each `local/<name>` module answers with its web
// side, and Exact's own packages are not loaded at all (the tests never reach them).
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^local\/(.+)$/, replacement: here("./modules/$1/web/index.mjs") },
      { find: /^@exact\/.+$/, replacement: here("./test-exact-stub.ts") },
    ],
  },
  test: { include: ["*.test.ts"] },
});
