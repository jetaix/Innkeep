/**
 * Checks that the Postgres server in DATABASE_URL can hold Innkeep: it brings
 * the main schema up to date, then opens a throwaway space (a role and a
 * schema of its own), signs in as that role through the same address, writes
 * and reads a row there, makes sure the role cannot see the main tables, and
 * removes the space again.
 *
 *   DATABASE_URL='postgresql://postgres.<ref>:…@…pooler.supabase.com:6543/postgres' bun run db:check
 *
 * Use the transaction pooler (port 6543): it is what the hosted server uses,
 * and where a space's role signs in as `<role>.<ref>`.
 */
import { connection, MAIN_STORE, newStore } from "../src/db";

const main = process.env.DATABASE_URL;
if (!main) {
  console.error("Set DATABASE_URL to the Postgres address first.");
  process.exit(1);
}
const step = (line: string) => console.log(`✓ ${line}`);

const server = await connection(MAIN_STORE);
const version = await server.query("SELECT version FROM innkeep_schema");
step(`main schema is at migration ${(version.rows[0] as { version: number }).version}`);

const store = await newStore(999_000 + Math.floor(Math.random() * 1000));
const role = store.split(":")[1];
step(`made the role and schema ${role}`);
let failed = false;
try {
  const space = await connection(store);
  step(`signed in as ${role} and brought its schema up to date`);
  await space.query("INSERT INTO app_state (key, value) VALUES ('db-check', 'ok')");
  const read = await space.query("SELECT value FROM app_state WHERE key = 'db-check'");
  if ((read.rows[0] as { value?: string } | undefined)?.value !== "ok")
    throw new Error("could not read back its row");
  step("wrote and read a row in the space");
  const where = await space.query("SELECT current_user AS who, current_schema() AS schema");
  const { who, schema } = where.rows[0] as { who: string; schema: string };
  if (who !== role || schema !== role) throw new Error(`landed as ${who} in ${schema}`);
  step(`queries land in schema ${schema}`);
  const leak = await space.query("SELECT count(*)::int AS n FROM public.users").then(
    () => true,
    () => false,
  );
  if (leak) throw new Error("the space's role can read public.users");
  step("the space's role cannot read the main tables");
  await space.close?.();
} catch (error) {
  failed = true;
  console.error(`✗ ${error instanceof Error ? error.message : error}`);
} finally {
  await server.exec(`DROP SCHEMA IF EXISTS ${role} CASCADE`);
  await server.exec(`DROP ROLE IF EXISTS ${role}`);
  step(`removed ${role}`);
}
await server.close?.();
process.exit(failed ? 1 : 0);
