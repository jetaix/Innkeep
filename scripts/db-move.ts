/**
 * Moves an Innkeep from SQLite or Turso into Postgres: the main database,
 * then every space, each into a store of its own (see `src/db/move.ts`).
 *
 *   bun run db:move libsql://innkeep-org.turso.io        # Turso, with TURSO_AUTH_TOKEN and TURSO_GROUP_TOKEN
 *   bun run db:move data/innkeep.db                       # a SQLite file
 *   bun run db:move data/innkeep.db --dry-run             # count the rows only
 *
 * It writes where the server would: the Postgres server in DATABASE_URL
 * (Supabase's session pooler, port 5432, or the direct address), or the
 * PGlite folder in DATA_DIR. The target must be empty. The source is only
 * read, apart from bringing it up to the last SQLite schema first.
 *
 * A self-hosted Innkeep does not need this: on its first start it moves its
 * own `data/innkeep.db` into `data/postgres` by itself.
 */
import { moveFromSqlite } from "../src/db/move";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const given = args.find((arg) => !arg.startsWith("--"));
if (!given) {
  console.error("Usage: bun run db:move <libsql://… | path/to/innkeep.db> [--dry-run]");
  process.exit(1);
}
const from = /^[a-z]+:\/\//.test(given) || given.startsWith("file:") ? given : `file:${given}`;
const target = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL).host
  : `PGlite in ${process.env.DATA_DIR ?? "data"}`;

console.log(
  `${dryRun ? "Counting" : "Moving"} ${from.replace(/\?.*$/, "")} ${dryRun ? "" : `into ${target}`}`,
);
await moveFromSqlite(from, {
  authToken: process.env.TURSO_AUTH_TOKEN,
  groupToken: process.env.TURSO_GROUP_TOKEN,
  dryRun,
  log: (line) => console.log(`  ${line}`),
});
console.log(dryRun ? "Nothing was written." : "Done. Point the server's DATABASE_URL at the new database.");
process.exit(0);
