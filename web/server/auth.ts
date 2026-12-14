import { eq } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import { z } from "zod";
import { appState, central, getDb } from "../../src/db";
import { requestAccess } from "../../src/features/marketing/mutations";
import {
  acceptInvitation,
  bringOwnerHome,
  findInvitation,
  NoAccessError,
  signUp,
} from "../../src/features/members/mutations";
import { invitationStays } from "../../src/features/members/preview";
import { today } from "../../src/lib/dates";
import { passwordFits } from "../../src/features/members/password";
import { clerkPublishableKey } from "../../src/features/members/clerk";
import { findAccount, findMemberByEmail, signUpState } from "../../src/features/members/queries";
import { serverSecret } from "../../src/features/members/secret";
import { LOCALES } from "../../src/i18n/config";
import { memberSessionValue, recentFailures, SESSION_DAYS, tooManyAttempts } from "../../src/lib/session";
import { admin } from "./admin";
import type { Env } from "./env";
import { clerk } from "./clerk";
import { SESSION_COOKIE } from "./scope";

type Holder = { id: number; passwordHash: string };

/** What proves a member is signed in: a browser keeps it in a cookie, the phone app in its keychain. */
export const sessionOf = async (member: Holder) => memberSessionValue(await serverSecret(), member);

/** Opens a session in the browser that asked. */
export async function openSession(c: Context, member: Holder) {
  setCookie(c, SESSION_COOKIE, await sessionOf(member), {
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: c.req.header("x-forwarded-proto") === "https",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
}

/** Counted in the main database, so the limits hold across servers. */
const FAILURES = "sign-in-failures";
const SIGN_UPS = "sign-ups";
/** New accounts per hour, all visitors together: enough for people, too few to fill a disk. */
const MAX_SIGN_UPS = 30;
const HOUR = 60 * 60_000;

async function times(key: string): Promise<number[]> {
  const row = await central(() =>
    getDb()
      .select()
      .from(appState)
      .where(eq(appState.key, key))
      .then((rows) => rows[0]),
  );
  try {
    const parsed: unknown = JSON.parse(row?.value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((at) => typeof at === "number") : [];
  } catch {
    return [];
  }
}

async function keep(key: string, value: number[]) {
  const text = JSON.stringify(value);
  await central(() =>
    getDb()
      .insert(appState)
      .values({ key, value: text })
      .onConflictDoUpdate({ target: appState.key, set: { value: text } }),
  );
}

/** Refuses when too many wrong passwords were typed lately, and answers with them. */
async function attempts(now: number): Promise<number[]> {
  const earlier = await times(FAILURES);
  if (tooManyAttempts(earlier, now)) {
    throw new HTTPException(429, { message: "Too many attempts. Try again in ten minutes." });
  }
  return earlier;
}

async function failed(earlier: number[], now: number): Promise<never> {
  await keep(FAILURES, [...recentFailures(earlier, now), now]);
  await new Promise((resolve) => setTimeout(resolve, process.env.VITEST ? 0 : 800));
  throw new HTTPException(401, {
    message: "That email and password do not match. Check them and try again.",
  });
}

/**
 * Checks the email and password that were sent and answers with their member.
 * A wrong pair is counted and answered slowly; too many and all are refused.
 */
async function admit(sent: unknown) {
  const given = signingIn.safeParse(sent);
  const now = Date.now();
  const earlier = await attempts(now);
  if (!given.success) return failed(earlier, now);
  const found = await findMemberByEmail(given.data.email);
  if (!found || !passwordFits(given.data.password, found.passwordHash)) return failed(earlier, now);
  return bringOwnerHome(found);
}

/** What was sent, as an object: the change itself checks every field. */
const json = validator(
  "json",
  (value): Record<string, unknown> =>
    value && typeof value === "object" ? (value as Record<string, unknown>) : {},
);

const signingIn = z.object({ email: z.string().max(200), password: z.string().max(500) });

/** The sign-ups of the last hour; refuses when there were too many. */
async function recentSignUps(now: number) {
  const recent = (await times(SIGN_UPS)).filter((at) => at > now - HOUR);
  if (recent.length >= MAX_SIGN_UPS) {
    throw new HTTPException(429, { message: "Too many new accounts just now. Try again in an hour." });
  }
  return recent;
}

/** Creates the account that was sent, within the hourly limit. */
async function enrol(sent: Record<string, unknown>) {
  const now = Date.now();
  const recent = await recentSignUps(now);
  const made = await signUp(sent).catch((error: unknown) => {
    if (error instanceof NoAccessError) throw new HTTPException(403, { message: error.message });
    throw error;
  });
  await keep(SIGN_UPS, [...recent, now]);
  return made.user;
}

/** Signing in with Clerk may create an account: the same hourly limit applies. */
async function underLimit<T>(work: () => Promise<T>): Promise<T> {
  await recentSignUps(Date.now());
  return work();
}

/** The limit on wrong passwords, shared with the operator's page. */
const limits = {
  check: () => attempts(Date.now()),
  fail: (earlier: number[]) => failed(earlier, Date.now()),
};

/**
 * Creating an account, signing in, following a link and signing out: the only
 * requests answered before the data a request may see is decided.
 */
export const auth = new Hono<Env>()
  // Whether an account can be created here, for the sign-in and sign-up pages.
  .get("/account", async (c) => c.json({ ...(await signUpState()), clerk: clerkPublishableKey() }))
  // Signing up: a new space, its admin, and a session at once.
  .post("/account", json, async (c) => {
    await openSession(c, await enrol(c.req.valid("json")));
    return c.json({ ok: true as const });
  })
  // The same from the phone app: the session comes back as a token (see `sessionOf`).
  .post("/account/native", json, async (c) => {
    const member = await enrol(c.req.valid("json"));
    return c.json({ ok: true as const, role: member.role, token: await sessionOf(member) });
  })
  .post("/session", async (c) => {
    const member = await admit(await c.req.json().catch(() => null));
    await openSession(c, member);
    return c.json({ ok: true as const, role: member.role });
  })
  /*
   * Signing in from the phone app, which keeps no cookies: the same email and
   * password, the same limit, and the session comes back in the answer for
   * the app to keep in the phone's keychain and send as `Authorization:
   * Bearer`. The web app never calls this: its session stays in a cookie no
   * script reads.
   */
  .post("/session/native", async (c) => {
    const member = await admit(await c.req.json().catch(() => null));
    return c.json({ ok: true as const, role: member.role, token: await sessionOf(member) });
  })
  // What a link offers, for the page that opens from it: a place in a space, or a new password.
  .get("/invitations/:token", async (c) => {
    const invitation = await findInvitation(c.req.param("token"));
    if (!invitation) throw new HTTPException(404, { message: "This link is no longer valid." });
    const account = invitation.userId == null ? null : await findAccount(invitation.userId);
    return c.json({
      role: invitation.role,
      email: invitation.email,
      // A reset link names the member it is for, so they know which account they are opening.
      reset: account ? { name: account.user.name } : null,
    });
  })
  /*
   * What the link shows before it is followed, in the iPhone App Clip it opens: the space's next
   * two guest stays, as the rental and the dates (`invitationStays` says why no more). Refused,
   * like a sign-in, while too many wrong passwords were typed lately.
   */
  .get("/invitations/:token/stays", async (c) => {
    await attempts(Date.now());
    // The day the stays were read on, so the clip counts the days to the next one from it.
    const on = today();
    const stays = await invitationStays(c.req.param("token"), on);
    if (!stays) throw new HTTPException(404, { message: "This link is no longer valid." });
    return c.json({ today: on, stays });
  })
  // Following it: the invitation becomes a member, or the member has a new password; signed in at once.
  .post("/invitations/:token", json, async (c) => {
    await attempts(Date.now());
    const member = await acceptInvitation(c.req.param("token"), c.req.valid("json"));
    await openSession(c, member);
    return c.json({ ok: true as const, role: member.role });
  })
  /*
   * The same from the phone (the app, or its App Clip opened by the link): the
   * session comes back in the answer for the keychain, as `/session/native` does.
   */
  .post("/invitations/:token/native", json, async (c) => {
    await attempts(Date.now());
    const member = await acceptInvitation(c.req.param("token"), c.req.valid("json"));
    return c.json({ ok: true as const, role: member.role, token: await sessionOf(member) });
  })
  // Early access to the hosted version: open to anyone, touches no data, sends one message.
  .post("/access", async (c) => {
    const sent = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const locale = z.enum(LOCALES).catch("en").parse(sent?.locale);
    return c.json(await requestAccess({ email: sent?.email, company: sent?.company ?? undefined }, locale));
  })
  .delete("/session", (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ ok: true as const });
  })
  // Clerk on the hosted version (`clerk.ts`), and the operator's page (`admin.ts`): neither needs a session.
  .route("/", clerk(openSession, sessionOf, underLimit))
  .route("/", admin(limits));
