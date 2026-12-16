import "server-only";
import { randomBytes } from "node:crypto";
import { eq, like } from "drizzle-orm";
import { appState, getDb } from "@/db";

/**
 * Lets a button in Innkeep start a run of the browser extension.
 *
 * The button opens `/extension/run?key=…`. The extension, which is allowed to
 * see addresses on this Innkeep only, notices that page and asks for the list
 * of pages with the same key. A key works once, for two minutes, so the
 * address cannot be replayed or guessed by another site.
 */
export type RunScope =
  | "reservations"
  | "all"
  /** One row of the Data page: its pages, after learning the listing's number if needed. */
  | `source:${string}`
  /** The same row once the number was looked for: its pages only, never another look. */
  | `source-after:${string}`;

/** The rows of the Data page that a run of the extension can refresh on their own. */
const SOURCE_ID =
  /^(?:reservations:(?:airbnb|booking)|(?:prices|preview|reviews|adminPages|listingDetails):\d{1,9}:(?:airbnb|booking))$/;

/** A Data page row id that a run may be made for, or null. */
export function runnableSource(id: string | null | undefined): string | null {
  return id && SOURCE_ID.test(id) ? id : null;
}

const PREFIX = "run:";
const VALID_FOR_MS = 2 * 60_000;

export async function createRunKey(scope: RunScope): Promise<string> {
  const db = getDb();
  // Old keys that were never used are swept on the way.
  await db.delete(appState).where(like(appState.key, `${PREFIX}%`));
  const key = randomBytes(18).toString("base64url");
  await db
    .insert(appState)
    .values({ key: `${PREFIX}${key}`, value: JSON.stringify({ scope, at: Date.now() }) });
  return key;
}

/** The scope the key was made for, once; null when it is unknown, used or too old. */
export async function consumeRunKey(key: string): Promise<RunScope | null> {
  const db = getDb();
  const row = await db
    .select()
    .from(appState)
    .where(eq(appState.key, `${PREFIX}${key}`))
    .then((rows) => rows[0]);
  if (!row) return null;
  await db.delete(appState).where(eq(appState.key, row.key));
  const { scope, at } = JSON.parse(row.value) as { scope: RunScope; at: number };
  return Date.now() - at < VALID_FOR_MS ? scope : null;
}
