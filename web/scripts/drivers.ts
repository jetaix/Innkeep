import fs from "node:fs";

/** The packages the server loads at run time instead of bundling (see `vite.server.config.ts`). */
export const DRIVERS = ["@electric-sql/pglite", "postgres", "@libsql/client"];

/** Their versions, as the repository's package.json pins them. */
export function driverVersions(names: string[] = DRIVERS): Record<string, string> {
  const pinned = JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8"))
    .dependencies as Record<string, string>;
  return Object.fromEntries(names.map((name) => [name, pinned[name]]));
}
