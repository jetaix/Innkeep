import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type postgres from "postgres";
import type { DataScope } from "@/lib/session";
import * as schema from "./schema";

/**
 * Migrations run in order before the first query and are tracked in the
 * `innkeep_schema` table, so a fresh clone, an upgraded install and a hosted
 * database all end up on the latest schema with no manual step. Append to this
 * list; never edit an entry that has shipped. Each entry runs as one script in
 * one transaction.
 *
 * Entry 1 is the whole schema as it stood when Innkeep moved from SQLite to
 * Postgres (SQLite migrations 1 to 27, kept in `legacy.ts`). Row level
 * security is on for every table with no policy, so a Supabase project's
 * public API (its `anon` and `authenticated` roles) reads nothing; Innkeep's
 * own connection owns the tables and is not held back by it.
 */
const MIGRATIONS: string[] = [
  `
CREATE TABLE "access_requests" (
  "id" serial PRIMARY KEY NOT NULL,
  "email" text NOT NULL,
  "locale" text DEFAULT 'en' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "created_at" bigint NOT NULL,
  "approved_at" bigint
);
CREATE TABLE "ai_advice" (
  "id" integer PRIMARY KEY NOT NULL CHECK ("id" = 1),
  "generated_at" bigint NOT NULL,
  "model" text NOT NULL,
  "payload" text NOT NULL
);
CREATE TABLE "app_state" (
  "key" text PRIMARY KEY NOT NULL,
  "value" text NOT NULL
);
CREATE TABLE "channel_pages" (
  "id" serial PRIMARY KEY NOT NULL,
  "listing_id" integer NOT NULL,
  "page" text NOT NULL,
  "title" text DEFAULT '' NOT NULL,
  "lines" text DEFAULT '[]' NOT NULL,
  "images" text DEFAULT '[]' NOT NULL,
  "seen_at" bigint NOT NULL
);
CREATE TABLE "charges" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer,
  "label" text NOT NULL,
  "category" text DEFAULT 'other' NOT NULL,
  "frequency" text NOT NULL,
  "amount" integer NOT NULL,
  "applies_to" text DEFAULT 'all' NOT NULL,
  "starts_on" text NOT NULL,
  "ends_on" text,
  "created_at" bigint NOT NULL
);
CREATE TABLE "cleaner_assignments" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "cleaner_id" integer NOT NULL,
  "priority" integer DEFAULT 0 NOT NULL
);
CREATE TABLE "cleaners" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "phone" text DEFAULT '' NOT NULL,
  "created_at" bigint NOT NULL
);
CREATE TABLE "cleanings" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "date" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "cleaner_id" integer,
  "notes" text DEFAULT '' NOT NULL,
  "manual" boolean DEFAULT false NOT NULL,
  "done_at" bigint,
  "notified_at" bigint,
  "request" text DEFAULT 'none' NOT NULL
);
CREATE TABLE "conversations" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "source" text NOT NULL,
  "guest_name" text NOT NULL,
  "external_thread_id" text,
  "unread" integer DEFAULT 0 NOT NULL,
  "last_message_at" bigint NOT NULL
);
CREATE TABLE "dismissed_suggestions" (
  "key" text PRIMARY KEY NOT NULL,
  "dismissed_at" bigint NOT NULL
);
CREATE TABLE "guest_quotes" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "source" text NOT NULL,
  "check_in" text NOT NULL,
  "check_out" text NOT NULL,
  "guests" integer,
  "total" integer NOT NULL,
  "original" integer,
  "seen_at" bigint NOT NULL
);
CREATE TABLE "invitations" (
  "id" serial PRIMARY KEY NOT NULL,
  "space_id" integer NOT NULL,
  "user_id" integer,
  "token_hash" text NOT NULL,
  "email" text DEFAULT '' NOT NULL,
  "role" text NOT NULL,
  "created_at" bigint NOT NULL,
  "expires_at" bigint NOT NULL
);
CREATE TABLE "listings" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "channel" text NOT NULL,
  "listing_url" text DEFAULT '' NOT NULL,
  "external_id" text,
  "ical_url" text DEFAULT '' NOT NULL,
  "title_override" text DEFAULT '' NOT NULL,
  "description_override" text DEFAULT '' NOT NULL,
  "published_hash" text,
  "published_at" bigint,
  "channel_details" text,
  "channel_details_at" bigint,
  "public_preview" text,
  "public_preview_at" bigint,
  "last_synced_at" bigint,
  "last_sync_error" text
);
CREATE TABLE "live_activity_devices" (
  "id" serial PRIMARY KEY NOT NULL,
  "start_token" text NOT NULL,
  "update_token" text,
  "user_id" integer NOT NULL,
  "locale" text DEFAULT 'en' NOT NULL,
  "sandbox" boolean DEFAULT false NOT NULL,
  "generation" text NOT NULL,
  "shape" text NOT NULL,
  "layout" integer NOT NULL,
  "day" text DEFAULT '' NOT NULL,
  "sent" text DEFAULT '' NOT NULL,
  "created_at" bigint NOT NULL
);
CREATE TABLE "loan_payments" (
  "id" serial PRIMARY KEY NOT NULL,
  "loan_id" integer NOT NULL,
  "date" text NOT NULL,
  "interest" integer NOT NULL,
  "capital" integer NOT NULL,
  "insurance" integer DEFAULT 0 NOT NULL,
  "remaining" integer
);
CREATE TABLE "loans" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer,
  "label" text NOT NULL,
  "principal" integer NOT NULL,
  "rate" integer NOT NULL,
  "months" integer NOT NULL,
  "insurance" integer DEFAULT 0 NOT NULL,
  "payment" integer,
  "starts_on" text NOT NULL,
  "created_at" bigint NOT NULL
);
CREATE TABLE "messages" (
  "id" serial PRIMARY KEY NOT NULL,
  "conversation_id" integer NOT NULL,
  "direction" text NOT NULL,
  "body" text NOT NULL,
  "delivery" text DEFAULT 'delivered' NOT NULL,
  "sent_at" bigint NOT NULL,
  "external_key" text
);
CREATE TABLE "nightly_prices" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "source" text NOT NULL,
  "plan" text DEFAULT '' NOT NULL,
  "date" text NOT NULL,
  "amount" integer NOT NULL,
  "note" text,
  "seen_at" bigint NOT NULL
);
CREATE TABLE "properties" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "address" text DEFAULT '' NOT NULL,
  "title" text DEFAULT '' NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "max_guests" integer DEFAULT 2 NOT NULL,
  "bedrooms" integer DEFAULT 1 NOT NULL,
  "bathrooms" integer DEFAULT 1 NOT NULL,
  "base_price" integer DEFAULT 100 NOT NULL,
  "currency" text DEFAULT 'EUR' NOT NULL,
  "check_in_time" text DEFAULT '15:00' NOT NULL,
  "check_out_time" text DEFAULT '11:00' NOT NULL,
  "house_rules" text DEFAULT '' NOT NULL,
  "cleaning_enabled" boolean DEFAULT true NOT NULL,
  "ical_token" text NOT NULL,
  "created_at" bigint NOT NULL
);
CREATE TABLE "push_devices" (
  "id" serial PRIMARY KEY NOT NULL,
  "token" text NOT NULL,
  "user_id" integer NOT NULL,
  "locale" text DEFAULT 'en' NOT NULL,
  "created_at" bigint NOT NULL
);
CREATE TABLE "reservation_events" (
  "id" serial PRIMARY KEY NOT NULL,
  "reservation_id" integer NOT NULL,
  "kind" text NOT NULL,
  "detail" text DEFAULT '' NOT NULL,
  "at" bigint NOT NULL
);
CREATE TABLE "reservations" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "source" text NOT NULL,
  "kind" text DEFAULT 'reservation' NOT NULL,
  "external_uid" text,
  "guest_name" text DEFAULT '' NOT NULL,
  "check_in" text NOT NULL,
  "check_out" text NOT NULL,
  "status" text DEFAULT 'confirmed' NOT NULL,
  "channel_info" text DEFAULT '' NOT NULL,
  "notes" text DEFAULT '' NOT NULL,
  "amount" integer,
  "external_code" text,
  "guests" integer,
  "booked_on" text,
  "channel_status" text,
  "gross_amount" integer,
  "channel_fees" integer,
  "unit_name" text,
  "created_at" bigint NOT NULL
);
CREATE TABLE "reviews" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "source" text NOT NULL,
  "external_key" text NOT NULL,
  "author" text NOT NULL,
  "rating" double precision,
  "scale" integer DEFAULT 5 NOT NULL,
  "reviewed_on" text,
  "stay" text DEFAULT '' NOT NULL,
  "title" text DEFAULT '' NOT NULL,
  "body" text DEFAULT '' NOT NULL,
  "negative" text DEFAULT '' NOT NULL,
  "reply" text DEFAULT '' NOT NULL,
  "seen_at" bigint NOT NULL
);
CREATE TABLE "similar_listings" (
  "id" serial PRIMARY KEY NOT NULL,
  "search_id" integer NOT NULL,
  "external_id" text NOT NULL,
  "title" text DEFAULT '' NOT NULL,
  "name" text DEFAULT '' NOT NULL,
  "total" integer NOT NULL,
  "original" integer,
  "rating" double precision,
  "reviews" integer,
  "bedrooms" integer,
  "position" integer NOT NULL,
  "seen_at" bigint NOT NULL
);
CREATE TABLE "similar_searches" (
  "id" serial PRIMARY KEY NOT NULL,
  "property_id" integer NOT NULL,
  "source" text NOT NULL,
  "check_in" text NOT NULL,
  "check_out" text NOT NULL,
  "guests" integer NOT NULL,
  "bedrooms" integer NOT NULL,
  "place" text NOT NULL,
  "requested_at" bigint NOT NULL,
  "read_at" bigint
);
CREATE TABLE "spaces" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "store" text DEFAULT '' NOT NULL,
  "created_at" bigint NOT NULL
);
CREATE TABLE "users" (
  "id" serial PRIMARY KEY NOT NULL,
  "space_id" integer NOT NULL,
  "email" text NOT NULL,
  "name" text NOT NULL,
  "role" text NOT NULL,
  "password_hash" text NOT NULL,
  "created_at" bigint NOT NULL
);
ALTER TABLE "channel_pages" ADD CONSTRAINT "channel_pages_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "charges" ADD CONSTRAINT "charges_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "cleaner_assignments" ADD CONSTRAINT "cleaner_assignments_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "cleaner_assignments" ADD CONSTRAINT "cleaner_assignments_cleaner_id_cleaners_id_fk" FOREIGN KEY ("cleaner_id") REFERENCES "cleaners"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "cleanings" ADD CONSTRAINT "cleanings_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "cleanings" ADD CONSTRAINT "cleanings_cleaner_id_cleaners_id_fk" FOREIGN KEY ("cleaner_id") REFERENCES "cleaners"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "guest_quotes" ADD CONSTRAINT "guest_quotes_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "listings" ADD CONSTRAINT "listings_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "loan_payments" ADD CONSTRAINT "loan_payments_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "loans"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "loans" ADD CONSTRAINT "loans_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "nightly_prices" ADD CONSTRAINT "nightly_prices_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reservation_events" ADD CONSTRAINT "reservation_events_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "similar_listings" ADD CONSTRAINT "similar_listings_search_id_similar_searches_id_fk" FOREIGN KEY ("search_id") REFERENCES "similar_searches"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "similar_searches" ADD CONSTRAINT "similar_searches_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "access_requests_email" ON "access_requests" ("email");
CREATE UNIQUE INDEX "channel_pages_page" ON "channel_pages" ("listing_id","page");
CREATE UNIQUE INDEX "cleaner_assignments_rank" ON "cleaner_assignments" ("property_id","priority");
CREATE UNIQUE INDEX "cleanings_day" ON "cleanings" ("property_id","date");
CREATE UNIQUE INDEX "conversations_thread" ON "conversations" ("source","external_thread_id");
CREATE UNIQUE INDEX "guest_quotes_stay" ON "guest_quotes" ("property_id","source","check_in","check_out");
CREATE UNIQUE INDEX "invitations_token" ON "invitations" ("token_hash");
CREATE UNIQUE INDEX "listings_property_channel" ON "listings" ("property_id","channel");
CREATE UNIQUE INDEX "live_activity_devices_start_token" ON "live_activity_devices" ("start_token");
CREATE UNIQUE INDEX "loan_payments_date" ON "loan_payments" ("loan_id","date");
CREATE UNIQUE INDEX "messages_external" ON "messages" ("conversation_id","external_key");
CREATE UNIQUE INDEX "nightly_prices_night" ON "nightly_prices" ("property_id","source","plan","date");
CREATE UNIQUE INDEX "push_devices_token" ON "push_devices" ("token");
CREATE UNIQUE INDEX "reservations_external" ON "reservations" ("property_id","source","external_uid");
CREATE UNIQUE INDEX "reviews_key" ON "reviews" ("property_id","source","external_key");
CREATE UNIQUE INDEX "similar_listings_rental" ON "similar_listings" ("search_id","external_id");
CREATE UNIQUE INDEX "similar_searches_stay" ON "similar_searches" ("property_id","source","check_in","check_out");
CREATE UNIQUE INDEX "users_email" ON "users" ("email");
ALTER TABLE "access_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_advice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app_state" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "channel_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "charges" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cleaner_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cleaners" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cleanings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dismissed_suggestions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "guest_quotes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "listings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "live_activity_devices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "loan_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "loans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "nightly_prices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "properties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "push_devices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reservation_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reservations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "similar_listings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "similar_searches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "spaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE innkeep_schema ENABLE ROW LEVEL SECURITY;
`,
  // 2: the hosted version's subscription, kept on each space, and the outside account (Clerk) a person signs in with.
  // Spaces that exist already get their 7 days of trial from now, not from when they were made.
  // (SQLite migrations 28 and 29; 29 dropped a passkeys table that Postgres never had.)
  `
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS trial_ends_at bigint;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'none';
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS paid_until bigint;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS paid_through text;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS stripe_customer text;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS stripe_subscription text;
UPDATE spaces SET trial_ends_at = (extract(epoch from now()) * 1000)::bigint + 604800000 WHERE trial_ends_at IS NULL;
CREATE TABLE IF NOT EXISTS identities (
  id serial PRIMARY KEY,
  provider text NOT NULL,
  subject text NOT NULL,
  user_id integer NOT NULL,
  created_at bigint NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS identities_subject ON identities (provider, subject);
ALTER TABLE identities ENABLE ROW LEVEL SECURITY;
`,
  // 3: guest messages read from the platforms' emails: the reply address, the stay, and the translation.
  `
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS reply_to text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS reservation_id integer REFERENCES reservations(id) ON DELETE SET NULL;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS check_in text;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS check_out text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS original text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS author text NOT NULL DEFAULT '';
`,
  // 4: the sound each phone plays for a push, picked in the iPhone app; the phone's own until then.
  `
ALTER TABLE push_devices ADD COLUMN IF NOT EXISTS sound text NOT NULL DEFAULT 'default';
`,
  // 5: sign-up is open to anyone: no more early access requests to keep.
  `
DROP TABLE IF EXISTS access_requests;
`,
];

/**
 * What Innkeep needs from a database: Postgres's own query and transaction,
 * shaped as PGlite has them, so the same drizzle driver talks to a PGlite on
 * this machine or to a Postgres server through postgres.js.
 */
type QueryOptions = { rowMode?: "array" | "object" } & Record<string, unknown>;
type Result = { rows: unknown[]; affectedRows?: number; fields: { name: string; dataTypeID: number }[] };
export type Connection = {
  query(sql: string, params?: unknown[], options?: QueryOptions): Promise<Result>;
  exec(script: string): Promise<unknown>;
  transaction<T>(work: (tx: Connection) => Promise<T>): Promise<T>;
  close?(): Promise<void>;
};

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

async function migrate(connection: Connection) {
  await connection.exec("CREATE TABLE IF NOT EXISTS innkeep_schema (version integer NOT NULL)");
  const found = await connection.query("SELECT version FROM innkeep_schema");
  let current = (found.rows[0] as { version?: number } | undefined)?.version;
  if (current == null) {
    await connection.query("INSERT INTO innkeep_schema (version) VALUES (0)");
    current = 0;
  }
  for (let version = current; version < MIGRATIONS.length; version++) {
    await connection.transaction(async (tx) => {
      // Two servers starting together: the second waits here, then finds the work done.
      await tx.exec("LOCK TABLE innkeep_schema IN EXCLUSIVE MODE");
      const now = (await tx.query("SELECT version FROM innkeep_schema")).rows[0] as { version: number };
      if (now.version > version) return;
      await tx.exec(MIGRATIONS[version]);
      await tx.query(`UPDATE innkeep_schema SET version = ${version + 1}`);
    });
  }
}

/**
 * Where the data lives.
 * - `DATABASE_URL`: a Postgres server (Supabase for the hosted Innkeep, or any
 *   other). Use the pooler's address on a host that starts a process per request.
 * - Otherwise a PGlite database (Postgres compiled to WebAssembly) in a folder
 *   on this machine: `DATA_DIR`, `./data` unless set. Nothing to install.
 * - `DATA_DIR=:memory:` keeps it in memory, as the tests do.
 */
const testing = () => Boolean(process.env.VITEST);

/** The folder the local data is kept in, `:memory:`, or null when it is on a Postgres server. */
export function dataDir(): string | null {
  if (process.env.DATABASE_URL) return null;
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  // An install from before the move named its SQLite file; the new data goes beside it.
  const legacy = process.env.DATABASE_PATH;
  if (legacy) return legacy === ":memory:" ? legacy : path.dirname(legacy);
  return testing() ? ":memory:" : path.join(process.cwd(), "data");
}

/** Answers like PGlite's own `query`, from postgres.js. */
function serverConnection(sql: postgres.Sql | postgres.TransactionSql): Connection {
  return {
    async query(text, params = [], options) {
      const pending = sql.unsafe(text, params as postgres.ParameterOrJSON<never>[]);
      const rows = options?.rowMode === "array" ? await pending.values() : await pending;
      return { rows: [...rows], affectedRows: rows.count, fields: [] };
    },
    exec: (script) => sql.unsafe(script),
    transaction: (work) =>
      (sql as postgres.Sql).begin((tx) => work(serverConnection(tx))) as ReturnType<typeof work>,
    close: () => (sql as postgres.Sql).end({ timeout: 5 }),
  };
}

/**
 * How Innkeep talks to a Postgres server. Hosted, that server is Supabase's
 * pooler (Supavisor) in transaction mode, which shapes two of these:
 * - `prepare: false`: the pooler cannot keep a prepared statement.
 * - `max_pipeline: 1`: one query at a time on each connection. postgres.js
 *   otherwise sends the queries waiting for a busy connection down it all at
 *   once (pipelining), and the pooler can leave such a batch half delivered:
 *   the backend waits for the rest of it and every query behind it hangs until
 *   the function times out (supabase/supavisor#1239). A page asks for several
 *   things at once, so this happened on almost every page of a new account.
 * - `max: 3`: a few connections per database, so those queries run side by side
 *   instead of queuing behind each other.
 * - `query_timeout: 20`: should the pooler stall anyway, the query is cancelled
 *   and fails after 20 s, and the next one goes on, instead of the request
 *   hanging until the host's 60 s limit.
 */
export const SERVER_OPTIONS = {
  prepare: false,
  max: 3,
  max_pipeline: 1,
  query_timeout: 20,
  idle_timeout: 20,
} as const;

async function postgresAt(url: string): Promise<Connection> {
  const { default: connect } = await import("postgres");
  return serverConnection(connect(url, { ...SERVER_OPTIONS, onnotice: () => {} }));
}

async function pgliteAt(folder: string | null): Promise<Connection> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (folder) fs.mkdirSync(folder, { recursive: true });
  const db: PGlite = folder ? await PGlite.create(folder) : await PGlite.create();
  return db as unknown as Connection;
}

/**
 * Spaces. Each account that signs up has a space: its properties, bookings
 * and settings, kept apart from every other space's, so no query can reach
 * another space's rows. The first space lives in the main database itself (its
 * store is the empty string), which keeps a household's Innkeep in one place.
 * The main database also holds what is shared: the spaces, their users and
 * the invitations.
 *
 * A store names where a later space's data is:
 * - `pglite:spaces/3`, a PGlite folder beside the main one;
 * - `memory:…`, when the main database is in memory (tests);
 * - `postgres:space_3:<password>`, a schema of its own on the same Postgres
 *   server, owned by a login role of the same name that can see nothing else.
 *   The role's `search_path` is its schema alone, so every query, migrations
 *   included, lands there; the main tables are not granted to it.
 * - `file:…` and `libsql://…` are SQLite and Turso stores from before the move
 *   to Postgres; `src/db/move.ts` copies them over and rewrites the store.
 */
export type SpaceRef = { id: number; store: string };
export const MAIN_STORE = "";

/** The address a space's role signs in with: the main address, with its user and password. */
export function spaceUrl(main: string, role: string, password: string): string {
  const url = new URL(main);
  // Supabase's pooler names the project after the user: `postgres.abcd` becomes `space_3.abcd`.
  const user = decodeURIComponent(url.username);
  const dot = user.indexOf(".");
  url.username = encodeURIComponent(dot > 0 ? `${role}${user.slice(dot)}` : role);
  url.password = encodeURIComponent(password);
  return url.toString();
}

async function connectStore(store: string): Promise<Connection> {
  if (store === MAIN_STORE) {
    const url = process.env.DATABASE_URL;
    // Tests delete whole tables. `vitest.setup.ts` already clears the address; this is the second lock.
    if (url && testing()) throw new Error("Tests must not use a Postgres server: unset DATABASE_URL");
    if (url) return postgresAt(url);
    const dir = dataDir() as string;
    return pgliteAt(dir === ":memory:" ? null : path.join(dir, "postgres"));
  }
  if (store.startsWith("memory:")) return pgliteAt(null);
  if (store.startsWith("pglite:")) {
    const dir = dataDir();
    if (!dir || dir === ":memory:") throw new Error(`No folder to keep ${store} in`);
    return pgliteAt(path.join(dir, store.slice("pglite:".length)));
  }
  if (store.startsWith("postgres:")) {
    if (testing()) throw new Error("Tests must not use a Postgres server");
    const main = process.env.DATABASE_URL;
    if (!main) throw new Error(`${store.split(":")[1]} is on a Postgres server, and DATABASE_URL is not set`);
    const [, role, password] = store.split(":");
    return postgresAt(spaceUrl(main, role, password));
  }
  throw new Error(
    `A space is still in an old store (${store.split(":")[0]}): run \`bun run db:move\` to copy it to Postgres`,
  );
}

/** Refused when this Innkeep has nowhere to put another space. */
export class NoRoomError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NoRoomError";
  }
}

/**
 * Makes the place a new space's data will live in, and answers with its store.
 * On a Postgres server it makes the space's role and schema, which needs a
 * main connection allowed to create roles (Supabase's `postgres` is).
 */
export async function newStore(spaceId: number): Promise<string> {
  const dir = dataDir();
  if (dir === ":memory:") return `memory:${spaceId}-${randomBytes(4).toString("hex")}`;
  if (dir) return `pglite:spaces/${spaceId}`;

  const role = `space_${spaceId}_${randomBytes(3).toString("hex")}`;
  const password = randomBytes(24).toString("base64url");
  const main = await connection(MAIN_STORE);
  try {
    await main.transaction(async (tx) => {
      await tx.exec(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'`);
      await tx.exec(`CREATE SCHEMA ${role}`);
      await tx.exec(`GRANT USAGE, CREATE ON SCHEMA ${role} TO ${role}`);
      await tx.exec(`ALTER ROLE ${role} SET search_path = ${role}`);
    });
  } catch (error) {
    console.error("[innkeep] could not make a space's role", error);
    throw new NoRoomError("This Innkeep could not open another space. Try again later.");
  }
  return `postgres:${role}:${password}`;
}

/**
 * Which data a request sees. The server decides for each request
 * (`web/server/scope.ts`) and runs it inside `withData`, and inside
 * `withSpace` for someone signed in; nothing else may set them. Someone who is
 * not signed in therefore never reaches anyone's data, whatever page or action
 * they aim at: with `PUBLIC_DEMO` they see the demo, without it they only ever
 * see the sign-in page.
 *
 * - `real`: someone signed in, in their own space, and the machines that call the API with a token.
 * - `demo`: a visitor looking around sample bookings kept in memory.
 * - `demo-readonly`: a visitor trying to change something. Every write is refused.
 */

// A drizzle query runs when it is awaited, not when it is built: these await
// `work` inside, so a query returned unawaited still runs in the right place.
const forced = new AsyncLocalStorage<DataScope>();
const space = new AsyncLocalStorage<SpaceRef | null>();

/** Runs `work` on one space's data. The server does it for every signed-in request and every machine's. */
export const withSpace = <T>(ref: SpaceRef, work: () => PromiseLike<T>): Promise<T> =>
  space.run(ref, async () => await work());

/**
 * Runs `work` on the main database, whatever space or demo the request is in:
 * for the spaces, the users and the invitations, which every space shares.
 */
export const central = <T>(work: () => PromiseLike<T>): Promise<T> =>
  forced.run("real", () => space.run(null, async () => await work()));

/** The space the current request works in; null outside one (a script, or the shared tables). */
export const currentSpace = (): SpaceRef | null => space.getStore() ?? null;

/**
 * Whether this is the host's own space: the one in the main database. What
 * the host pays for or owns through the server's settings (the Anthropic key,
 * the Telegram chat, the tokens) serves that space alone.
 */
export const inHostSpace = (): boolean => (space.getStore()?.store ?? MAIN_STORE) === MAIN_STORE;
const seeding = new AsyncLocalStorage<true>();

/** Runs `work` against the given data, whatever the request says. For filling the demo, and for tests. */
export const withData = <T>(scope: DataScope, work: () => PromiseLike<T>): Promise<T> =>
  forced.run(scope, async () => await work());

/**
 * The data the current request sees. Every request to the API is wrapped in
 * `withData` by the server (see `web/server`), which decides from the session.
 * Outside a request (the background sync, a script) it is the host's own.
 */
export async function dataScope(): Promise<DataScope> {
  return forced.getStore() ?? "real";
}

export const isDemo = async () => (await dataScope()) !== "real";

/**
 * For the few actions that reach outside the database with the host's own
 * accounts (a Telegram message, a paid request to Anthropic). The database
 * refuses a visitor's writes by itself; it cannot refuse these.
 */
export async function hostOnly(): Promise<void> {
  if (await isDemo()) throw new DemoReadOnlyError();
}

/** Refused in the demo: a visitor may look, not change. */
export class DemoReadOnlyError extends Error {
  constructor() {
    super("This is a demo: changes are not saved.");
    this.name = "DemoReadOnlyError";
  }
}

const READS = /^\s*(?:select|explain|with|show)\b/i;

/** Whether a statement would only read. Exported for its test. */
export const onlyReads = (sql: string): boolean => READS.test(sql);

/**
 * One database, ready to be queried. Every call first waits for the
 * migrations, so no query can run against an old schema, whoever asks first.
 * The demo is refused anything but reads while it is read-only.
 */
function guarded(ready: Promise<Connection>, readOnly: () => Promise<boolean>): Connection {
  const check = async (sql: string) => {
    if ((await readOnly()) && !onlyReads(sql)) throw new DemoReadOnlyError();
  };
  const wrap = (inner: Connection): Connection => ({
    query: async (sql, params, options) => (await check(sql), inner.query(sql, params, options)),
    exec: async (script) => (await check(script), inner.exec(script)),
    transaction: (work) => inner.transaction((tx) => work(wrap(tx))),
  });
  return {
    query: async (sql, params, options) => (await check(sql), (await ready).query(sql, params, options)),
    exec: async (script) => (await check(script), (await ready).exec(script)),
    transaction: async (work) => (await ready).transaction((tx) => work(wrap(tx))),
  };
}

const opened = new Map<string, Promise<Connection>>();

/** The connection to one store, migrated. Kept for the life of the process. */
export function connection(store: string): Promise<Connection> {
  let found = opened.get(store);
  if (!found) {
    found = connectStore(store).then(async (connection) => {
      await migrate(connection);
      if (store === MAIN_STORE) await importOnce(connection);
      return connection;
    });
    // Asked again after a failure, it tries again rather than repeat the old error.
    found.catch(() => opened.delete(store));
    opened.set(store, found);
  }
  return found;
}

/**
 * Deletes the place a space's data lived in, for good: its PGlite folder, or
 * its schema (with every table in it) and its login role on a Postgres
 * server. Its open connection is closed first. The main database is never
 * removed: it holds every space's accounts.
 */
export async function removeStore(store: string): Promise<void> {
  if (store === MAIN_STORE) throw new Error("The main database is never removed");
  const open = opened.get(store);
  opened.delete(store);
  if (open !== undefined) await open.then((found) => found.close?.()).catch(() => undefined);
  if (store.startsWith("memory:")) return;
  if (store.startsWith("pglite:")) {
    const dir = dataDir();
    if (!dir || dir === ":memory:") return;
    const folder = path.resolve(dir, store.slice("pglite:".length));
    // Only ever a folder inside the data folder.
    if (!folder.startsWith(`${path.resolve(dir)}${path.sep}`)) throw new Error(`Refused to remove ${folder}`);
    fs.rmSync(folder, { recursive: true, force: true });
    return;
  }
  if (store.startsWith("postgres:")) {
    const role = store.split(":")[1] ?? "";
    // The names `newStore` makes, and nothing else, so no other schema or role can be named here.
    if (!/^space_\d+(?:_[0-9a-f]+)?$/.test(role)) throw new Error(`Refused to remove the role ${role}`);
    const main = await connection(MAIN_STORE);
    await main.transaction(async (tx) => {
      await tx.exec(`DROP SCHEMA IF EXISTS ${role} CASCADE`);
      await tx.exec(`DROP ROLE IF EXISTS ${role}`);
    });
    return;
  }
  throw new Error(`Unknown store ${store.split(":")[0]}`);
}

/**
 * An Innkeep that kept its data in SQLite (`data/innkeep.db`, or
 * `DATABASE_PATH`) moves it into its new PGlite folder the first time it
 * starts, with every space's file. The SQLite files stay where they were.
 */
async function importOnce(main: Connection) {
  const dir = dataDir();
  if (!dir || dir === ":memory:" || testing()) return;
  const legacy = process.env.DATABASE_PATH ?? path.join(dir, "innkeep.db");
  if (!fs.existsSync(legacy)) return;
  const marker = await main.query("SELECT value FROM app_state WHERE key = 'imported_from_sqlite'");
  if (marker.rows.length) return;
  const { moveFromSqlite } = await import("./move");
  console.log(`[innkeep] Moving ${legacy} into ${path.join(dir, "postgres")}…`);
  try {
    await moveFromSqlite(`file:${legacy}`, { into: main, log: (line) => console.log(`[innkeep] ${line}`) });
  } catch (error) {
    throw new Error(
      `Innkeep could not move ${legacy} into Postgres. The SQLite file is untouched: delete ${path.join(dir, "postgres")} and start again, or report the error.`,
      { cause: error },
    );
  }
}

let demoConnection: Promise<Connection> | undefined;
let demoFilled: Promise<void> | undefined;

/** The demo: an in-memory database, filled with the sample data the first time it is asked for. */
async function demo(): Promise<Connection> {
  demoConnection ??= pgliteAt(null).then(async (connection) => (await migrate(connection), connection));
  if (!seeding.getStore()) {
    demoFilled ??= seeding.run(true, () =>
      forced.run("demo", async () => {
        const { seedDemo } = await import("./seed");
        await seedDemo();
      }),
    );
    await demoFilled;
  }
  return demoConnection;
}

/** The connection the current request's queries go to. */
async function current(): Promise<Connection> {
  const scope = await dataScope();
  if (scope !== "real") return demo();
  return connection(space.getStore()?.store ?? MAIN_STORE);
}

/** A drizzle database over one store, whatever the current request is. For scripts and the move. */
export const storeDb = (store: string): Db =>
  drizzle({ client: guarded(connection(store), async () => false) as never, schema }) as unknown as Db;

/** The connection drizzle talks to: it sends each call to the current space's database or to the demo. */
function open(): Db {
  const readOnly = async () => (await dataScope()) === "demo-readonly";
  const routing: Connection = {
    query: async (sql, params, options) => guarded(current(), readOnly).query(sql, params, options),
    exec: async (script) => guarded(current(), readOnly).exec(script),
    transaction: async (work) => guarded(current(), readOnly).transaction(work),
  };
  return drizzle({ client: routing as never, schema }) as unknown as Db;
}

// Reuse one connection across dev hot reloads.
const globalForDb = globalThis as unknown as { __innkeepDb?: Db };

export function getDb(): Db {
  globalForDb.__innkeepDb ??= open();
  return globalForDb.__innkeepDb;
}

export * from "./schema";
