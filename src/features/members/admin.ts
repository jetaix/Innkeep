import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { central, getDb, MAIN_STORE, spaces, users } from "@/db";
import { billingEnabled } from "@/features/billing/config";
import { access } from "@/features/billing/rules";

/**
 * The operator's page of the hosted Innkeep: who has an account. It is on
 * only when `ADMIN_USERNAME` and `ADMIN_PASSWORD` are set, and has nothing
 * to do with the admins of a space: it sees every space's people, and none
 * of their data.
 */
const credentials = () => {
  const username = process.env.ADMIN_USERNAME ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  return username && password ? { username, password } : null;
};

export const adminEnabled = () => credentials() != null;

const same = (a: string, b: string) => {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
};

export function adminCredentialsFit(username: unknown, password: unknown): boolean {
  const set = credentials();
  if (!set || typeof username !== "string" || typeof password !== "string") return false;
  // Both compared, whatever the first says, so the time taken tells nothing.
  const user = same(username, set.username);
  const pass = same(password, set.password);
  return user && pass;
}

/** The operator's cookie: signed with the server's secret over the credentials, so changing them signs everyone out. */
export function adminSession(secret: string): string | null {
  const set = credentials();
  if (!set) return null;
  return createHmac("sha256", secret)
    .update(`innkeep-operator-v1:${set.username}:${set.password}`)
    .digest("hex");
}

export const adminSessionValid = (cookie: string | undefined, secret: string) => {
  const expected = adminSession(secret);
  return expected != null && cookie != null && same(cookie, expected);
};

/** Every account, newest first, with its space and where its subscription stands. */
export async function listAccounts(now = Date.now()) {
  const rows = await central(() =>
    getDb()
      .select({ user: users, space: spaces })
      .from(users)
      .innerJoin(spaces, eq(spaces.id, users.spaceId))
      .orderBy(asc(users.createdAt))
      .all(),
  );
  const billing = billingEnabled();
  const accounts = rows
    .map(({ user, space }) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      space: space.name,
      plan: access(space, now, billing, MAIN_STORE).state,
    }))
    .reverse();
  return { count: accounts.length, spaces: new Set(rows.map((row) => row.space.id)).size, accounts };
}
