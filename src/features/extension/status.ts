import "server-only";
import { eq, isNotNull } from "drizzle-orm";
import { appState, getDb, inHostSpace, reservations, type OtaChannel } from "@/db";

/** The oldest version of the extension that sends everything this version of Innkeep stores. */
export const REQUIRED_EXTENSION = "0.17.0";

const KEY = "extension";

type Seen = { version: string | null; at: number };

/**
 * Remembers that the extension called, and which version it is. A call that
 * does not say (an extension older than 0.5, or a script) leaves the record
 * alone, so it can never make a current extension look outdated.
 */
export async function recordExtension(request: Request) {
  const version = request.headers.get("x-innkeep-extension");
  if (!version || !/^\d+(\.\d+){0,3}$/.test(version)) return;
  const value = JSON.stringify({ version, at: Date.now() } satisfies Seen);
  await (
    await getDb()
  )
    .insert(appState)
    .values({ key: KEY, value })
    .onConflictDoUpdate({ target: appState.key, set: { value } });
}

/**
 * The first version that reads the page naming the host's listings (the
 * extranet home, Airbnb's calendar), so one row of the Data page can be
 * refreshed before Innkeep knows the listing's number. Older ones still read
 * every page, once Innkeep has that number.
 */
export const LOOKUP_EXTENSION = "0.18.0";

/** The first version that reads a stay's own page on Airbnb, where its payout is. */
export const STAY_PAYOUT_EXTENSION = "0.20.0";

export const olderThan = (version: string, than: string) =>
  version.localeCompare(than, undefined, { numeric: true }) < 0;
const older = olderThan;

export type ExtensionStatus =
  /** EXTENSION_TOKEN is not set, so the extension cannot connect. */
  | { state: "off" }
  /** Switched on, but the extension has never called. */
  | { state: "missing" }
  /** It calls, but it is an older version that leaves fields out. */
  | { state: "outdated"; version: string | null; at: number | null }
  | { state: "ready"; version: string; at: number };

export async function getExtensionStatus(): Promise<ExtensionStatus> {
  // The host's space needs its token set on the server; every other space has one of its own.
  if (inHostSpace() && !process.env.EXTENSION_TOKEN) return { state: "off" };
  const db = getDb();
  const row = await db
    .select()
    .from(appState)
    .where(eq(appState.key, KEY))
    .then((rows) => rows[0]);
  if (!row) {
    // Versions before 0.5 did not say who they were; their rows are the only trace.
    const sent = await db
      .select({ id: reservations.id })
      .from(reservations)
      .where(isNotNull(reservations.externalCode))
      .limit(1)
      .then((rows) => rows[0]);
    return sent ? { state: "outdated", version: null, at: null } : { state: "missing" };
  }
  const seen = JSON.parse(row.value) as Seen;
  return seen.version && !older(seen.version, REQUIRED_EXTENSION)
    ? { state: "ready", version: seen.version, at: seen.at }
    : { state: "outdated", version: seen.version, at: seen.at };
}

export type LastUpdate = { at: number; stays: number };

/** Remembers when a platform's reservations page was last read, and how many live stays it held. */
export async function recordUpdate(source: OtaChannel, stays: number) {
  const value = JSON.stringify({ at: Date.now(), stays } satisfies LastUpdate);
  await (
    await getDb()
  )
    .insert(appState)
    .values({ key: `updated:${source}`, value })
    .onConflictDoUpdate({ target: appState.key, set: { value } });
}

export async function getLastUpdate(source: OtaChannel): Promise<LastUpdate | null> {
  const row = await (
    await getDb()
  )
    .select()
    .from(appState)
    .where(eq(appState.key, `updated:${source}`))
    .then((rows) => rows[0]);
  return row ? (JSON.parse(row.value) as LastUpdate) : null;
}

/** A platform's reservations count as current for this long after they were read. */
const FRESH_FOR_MS = 12 * 60 * 60_000;

export function isFresh(last: LastUpdate | null, now = Date.now()): boolean {
  return last != null && now - last.at < FRESH_FOR_MS;
}

/** Remembers when the extension last set off on a full run, whatever that run then managed to read. */
export async function recordFullRun() {
  const value = String(Date.now());
  await getDb()
    .insert(appState)
    .values({ key: "run:all", value })
    .onConflictDoUpdate({ target: appState.key, set: { value } });
}

export async function getLastFullRun(): Promise<number | null> {
  const row = await getDb()
    .select()
    .from(appState)
    .where(eq(appState.key, "run:all"))
    .then((rows) => rows[0]);
  return row ? Number(row.value) || null : null;
}
