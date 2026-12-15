import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import {
  adminCredentialsFit,
  adminEnabled,
  adminSession,
  adminSessionValid,
  listAccounts,
} from "../../src/features/members/admin";
import { serverSecret } from "../../src/features/members/secret";
import type { Env } from "./env";

/**
 * The operator's page (`/admin`): a username and password from the
 * environment, a cookie of its own, and the list of accounts. Off, and
 * answering 404, while `ADMIN_USERNAME` and `ADMIN_PASSWORD` are not set.
 */
export const ADMIN_COOKIE = "innkeep-operator";

const enabled = () => {
  if (!adminEnabled()) throw new HTTPException(404, { message: "Not found." });
};

const signedIn = async (c: Context<Env>) => {
  enabled();
  if (!adminSessionValid(getCookie(c, ADMIN_COOKIE), await serverSecret())) {
    throw new HTTPException(401, { message: "Sign in first." });
  }
};

/** Wrong credentials are answered slowly, and the shared limit counts them (see `auth.ts`). */
export const admin = (guard: {
  check: () => Promise<number[]>;
  fail: (earlier: number[]) => Promise<never>;
}) =>
  new Hono<Env>()
    .get("/admin/session", async (c) => {
      enabled();
      return c.json({ signedIn: adminSessionValid(getCookie(c, ADMIN_COOKIE), await serverSecret()) });
    })
    .post("/admin/session", async (c) => {
      enabled();
      const earlier = await guard.check();
      const sent = (await c.req.json().catch(() => null)) as {
        username?: unknown;
        password?: unknown;
      } | null;
      if (!adminCredentialsFit(sent?.username, sent?.password)) return guard.fail(earlier);
      setCookie(c, ADMIN_COOKIE, adminSession(await serverSecret()) ?? "", {
        path: "/api/app/admin",
        httpOnly: true,
        sameSite: "Strict",
        secure: c.req.header("x-forwarded-proto") === "https",
        maxAge: 60 * 60 * 12,
      });
      return c.json({ ok: true as const });
    })
    .delete("/admin/session", (c) => {
      deleteCookie(c, ADMIN_COOKIE, { path: "/api/app/admin" });
      return c.json({ ok: true as const });
    })
    .get("/admin/accounts", async (c) => {
      await signedIn(c);
      return c.json(await listAccounts());
    });
