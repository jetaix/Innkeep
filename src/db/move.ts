import path from "node:path";
import { type Client, createClient } from "@libsql/client";
import { getTableColumns, getTableName, is } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { type Connection, connection, type Db, MAIN_STORE, newStore } from "./index";
import { migrateLegacy } from "./legacy";
import * as schema from "./schema";

/**
 * Copies an Innkeep kept in SQLite (a file, or a Turso database) into
 * Postgres: the main database into the main one, then every space into a new
 * store of its own, rewriting the space's store as it goes. The source is first
 * brought up to the last SQLite schema, and is otherwise only read.
 *
 * The target must be empty: this is a move, not a merge.
 */
export type MoveOptions = {
  /** The main Postgres connection, when the caller already holds it. */
  into?: Connection;
  /** For a Turso source: the main database's token, and the token of its group for the spaces. */
  authToken?: string;
  groupToken?: string;
  /** Count the rows only; write nothing. */
  dryRun?: boolean;
  log?: (line: string) => void;
};

/** The tables, parents before children, so every foreign key finds its row. */
export function tablesInOrder(): PgTable[] {
  const tables = (Object.values(schema) as unknown[]).filter((value): value is PgTable => is(value, PgTable));
  const done = new Set<PgTable>();
  const ordered: PgTable[] = [];
  const visit = (table: PgTable) => {
    if (done.has(table)) return;
    done.add(table);
    for (const key of getTableConfig(table).foreignKeys) {
      const parent = key.reference().foreignTable;
      if (parent !== table) visit(parent);
    }
    ordered.push(table);
  };
  for (const table of tables) visit(table);
  return ordered;
}

type Row = Record<string, unknown>;

/** A SQLite row as the Postgres table takes it: booleans from 0 and 1, missing columns left to their default. */
export function convertRow(table: PgTable, row: Row): Row {
  const out: Row = {};
  for (const [key, column] of Object.entries(getTableColumns(table))) {
    if (!(column.name in row)) continue;
    const value = row[column.name];
    if (value == null) out[key] = null;
    else if (column.columnType === "PgBoolean") out[key] = Boolean(Number(value));
    else if (typeof value === "bigint") out[key] = Number(value);
    else out[key] = value;
  }
  return out;
}

const NOWHERE: Connection = {
  query: () => Promise.reject(new Error("A dry run writes nothing")),
  exec: () => Promise.reject(new Error("A dry run writes nothing")),
  transaction: () => Promise.reject(new Error("A dry run writes nothing")),
};

const dbOver = (target: Connection): Db => drizzle({ client: target as never, schema }) as unknown as Db;

async function sourceTables(source: Client): Promise<Set<string>> {
  const found = await source.execute("SELECT name FROM sqlite_master WHERE type = 'table'");
  return new Set(found.rows.map((row) => String(row.name)));
}

/** Copies every table of one SQLite database into one Postgres store. Answers the rows copied, by table. */
export async function copyDatabase(
  source: Client,
  target: Connection,
  { dryRun = false, log = () => {} }: Pick<MoveOptions, "dryRun" | "log"> = {},
): Promise<Record<string, number>> {
  await migrateLegacy(source);
  const present = await sourceTables(source);
  const db = dbOver(target);
  const counts: Record<string, number> = {};
  // The ids kept so far, per table: SQLite did not check foreign keys, Postgres does.
  const kept = new Map<string, Set<unknown>>();

  if (!dryRun) {
    for (const table of tablesInOrder()) {
      const name = getTableName(table);
      const rows = await target.query(`SELECT 1 FROM "${name}" LIMIT 1`);
      if (rows.rows.length && name !== "app_state") {
        throw new Error(`The target already has rows in ${name}: move into an empty database`);
      }
    }
  }

  for (const table of tablesInOrder()) {
    const name = getTableName(table);
    if (!present.has(name)) continue;
    const rows = (await source.execute(`SELECT * FROM "${name}"`)).rows as unknown as Row[];
    const keys = getTableConfig(table).foreignKeys.map((key) => {
      const reference = key.reference();
      return {
        column: reference.columns[0].name,
        parent: getTableName(reference.foreignTable),
        setNull: key.onDelete === "set null",
      };
    });
    let dropped = 0;
    const accepted: Row[] = [];
    for (const row of rows) {
      let orphan = false;
      for (const key of keys) {
        const value = row[key.column];
        if (value == null || kept.get(key.parent)?.has(value)) continue;
        if (key.setNull) row[key.column] = null;
        else orphan = true;
      }
      if (orphan) dropped++;
      else accepted.push(row);
    }
    kept.set(name, new Set(accepted.map((row) => row.id)));
    counts[name] = accepted.length;
    if (dropped) log(`${name}: ${dropped} rows left behind, their parent row no longer exists`);
    if (dryRun || !accepted.length) continue;

    for (let start = 0; start < accepted.length; start += 200) {
      const chunk = accepted.slice(start, start + 200).map((row) => convertRow(table, row));
      await db
        .insert(table)
        .values(chunk as never)
        .onConflictDoNothing();
    }
    if ("id" in getTableColumns(table) && getTableColumns(table).id.columnType === "PgSerial") {
      await target.query(
        `SELECT setval(pg_get_serial_sequence('"${name}"', 'id'), GREATEST(COALESCE(MAX(id), 0), 1), MAX(id) IS NOT NULL) FROM "${name}"`,
      );
    }
  }
  return counts;
}

/** Opens a SQLite store as it was named before the move: a file beside the main one, or a Turso database. */
function openSource(store: string, from: string, options: MoveOptions): Client {
  if (store.startsWith("file:")) {
    const main = from.slice("file:".length);
    return createClient({ url: `file:${path.join(path.dirname(main), store.slice("file:".length))}` });
  }
  return createClient({ url: store, authToken: options.groupToken ?? options.authToken });
}

const summary = (counts: Record<string, number>) =>
  Object.entries(counts)
    .filter(([, count]) => count)
    .map(([name, count]) => `${name} ${count}`)
    .join(", ") || "no rows";

/** Moves the main database at `from` (`file:…` or `libsql://…`), then each of its spaces. */
export async function moveFromSqlite(from: string, options: MoveOptions = {}): Promise<void> {
  const log = options.log ?? (() => {});
  const source = createClient({ url: from, authToken: options.authToken });
  // Counting touches no target: it is never opened, so not even migrated.
  const main = options.dryRun ? NOWHERE : (options.into ?? (await connection(MAIN_STORE)));
  try {
    const counts = await copyDatabase(source, main, options);
    log(`main database: ${summary(counts)}`);

    const spaces = (await source.execute("SELECT id, store FROM spaces ORDER BY id")).rows as unknown as {
      id: number;
      store: string;
    }[];
    for (const space of spaces) {
      if (!space.store.startsWith("file:") && !space.store.startsWith("libsql:")) continue;
      const old = openSource(space.store, from, options);
      try {
        if (options.dryRun) {
          log(`space ${space.id}: ${summary(await copyDatabase(old, NOWHERE, options))}`);
          continue;
        }
        const store = await newStore(Number(space.id));
        const copied = await copyDatabase(old, await connection(store), options);
        await main.query("UPDATE spaces SET store = $1 WHERE id = $2", [store, Number(space.id)]);
        log(`space ${space.id}: ${summary(copied)}`);
      } finally {
        old.close();
      }
    }
    if (!options.dryRun) {
      await main.query(
        "INSERT INTO app_state (key, value) VALUES ('imported_from_sqlite', $1) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        [String(Date.now())],
      );
    }
  } finally {
    source.close();
  }
}
