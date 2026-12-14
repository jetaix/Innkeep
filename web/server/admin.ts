import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import {
  adminCredentialsFit,
  adminEnabled,
  adminSession,
  adminSessionValid,
  listAccounts,
} from "../../src/features/members/admin";
import { serverSecret } from "../../src/features/members/secret";
import { approvalEmailOn, sendApprovalEmail, testAccessAlert } from "../../src/features/access/notify";
import * as access from "../../src/features/access/requests";
import { telegramBot } from "../../src/lib/telegram";
import type { Env } from "./env";

/**
 * The operator's page (`/admin`): a username and password from the
 * environment, a cookie of its own, the list of accounts, and the early
 * access waitlist with its Approve button. Off, and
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

const json = validator(
  "json",
  (value): Record<string, unknown> =>
    value && typeof value === "object" ? (value as Record<string, unknown>) : {},
);

const requestId = (value: string) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HTTPException(404, { message: "Not found." });
  return id;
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
    })
    // The early access waitlist: who asked, who was let in, and whether approving sends an email.
    .get("/admin/access-requests", async (c) => {
      await signedIn(c);
      return c.json({
        requests: await access.getRequests(),
        email: approvalEmailOn(),
        telegram: telegramBot(),
      });
    })
    /*
     * Approving lets the address sign up, then emails the person when email is
     * set up. The approval stands even if the email fails; the answer says so.
     */
    .put("/admin/access-requests/:id", async (c) => {
      await signedIn(c);
      const approved = await access.approveRequest(requestId(c.req.param("id")));
      if (!approved) throw new HTTPException(404, { message: "Not found." });
      if (!approvalEmailOn()) return c.json({ email: "off" as const, error: null });
      try {
        await sendApprovalEmail(approved.email, approved.locale);
        return c.json({ email: "sent" as const, error: null });
      } catch (cause) {
        const error = cause instanceof Error ? cause.message : String(cause);
        console.error(`[access] Approval email failed: ${error}`);
        return c.json({ email: "failed" as const, error });
      }
    })
    .post("/admin/access-requests", json, async (c) => {
      await signedIn(c);
      await access.approveEmail(c.req.valid("json"));
      return c.json({ ok: true as const });
    })
    .delete("/admin/access-requests/:id", async (c) => {
      await signedIn(c);
      await access.removeRequest(requestId(c.req.param("id")));
      return c.json({ ok: true as const });
    })
    // A real message to the chat the alerts go to, answering Telegram's reason when it is refused.
    .post("/admin/telegram-test", async (c) => {
      await signedIn(c);
      return c.json(await testAccessAlert());
    });
