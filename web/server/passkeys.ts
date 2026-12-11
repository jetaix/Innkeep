import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import {
  listPasskeys,
  memberOfPasskey,
  openChallenge,
  partyOf,
  registrationOptions,
  removePasskey,
  savePasskey,
  sealChallenge,
  signInOptions,
} from "../../src/features/members/passkeys";
import { bringOwnerHome } from "../../src/features/members/mutations";
import { serverSecret } from "../../src/features/members/secret";
import type { Env } from "./env";

/**
 * Passkeys (`src/features/members/passkeys.ts`). Each ceremony is two
 * requests: the options, with a challenge sealed in a cookie, then the
 * browser's answer, checked against it.
 *
 *   POST   /api/app/session/passkey/options   then   POST /api/app/session/passkey   signing in
 *   GET    /api/app/passkeys                                                         a member's own
 *   POST   /api/app/passkeys/options          then   POST /api/app/passkeys          saving one
 *   DELETE /api/app/passkeys/:id
 */
const COOKIE = "innkeep-passkey";

/** The browser's answer, as it sent it: the WebAuthn check reads every field. */
const answer = validator(
  "json",
  (value): Record<string, unknown> =>
    value && typeof value === "object" ? (value as Record<string, unknown>) : {},
);

const party = (c: Context) =>
  partyOf(c.req.url, {
    host: c.req.header("x-forwarded-host") ?? c.req.header("host"),
    proto: c.req.header("x-forwarded-proto"),
    origin: c.req.header("origin"),
  });

async function seal(c: Context, challenge: string, kind: "register" | "sign-in") {
  setCookie(c, COOKIE, sealChallenge(await serverSecret(), challenge, kind), {
    path: "/api/app",
    httpOnly: true,
    sameSite: "Strict",
    secure: party(c).origin.startsWith("https:"),
    maxAge: 300,
  });
}

/** The challenge sealed for this ceremony, used up: a second answer to it is refused. */
async function unseal(c: Context, kind: "register" | "sign-in") {
  const challenge = openChallenge(await serverSecret(), getCookie(c, COOKIE), kind);
  deleteCookie(c, COOKIE, { path: "/api/app" });
  return challenge;
}

type Open = (c: Context, member: { id: number; passwordHash: string }) => Promise<void>;
type Guard = { check: () => Promise<number[]>; fail: (earlier: number[]) => Promise<never> };

/** Signing in with a passkey: before the session middleware, under the same limit as passwords. */
export const passkeySignIn = (open: Open, guard: Guard) =>
  new Hono<Env>()
    .post("/session/passkey/options", async (c) => {
      const options = await signInOptions(party(c));
      await seal(c, options.challenge, "sign-in");
      return c.json(options);
    })
    .post("/session/passkey", answer, async (c) => {
      const earlier = await guard.check();
      const challenge = await unseal(c, "sign-in");
      const found = challenge ? await memberOfPasskey(party(c), challenge, c.req.valid("json")) : null;
      if (!found) return guard.fail(earlier);
      const member = await bringOwnerHome(found);
      await open(c, member);
      return c.json({ ok: true as const, role: member.role });
    });

const who = (c: Context<Env>) => {
  const member = c.get("member");
  if (!member) throw new HTTPException(401, { message: "Sign in first." });
  return member;
};

/** A signed-in member's own passkeys. */
export const passkeyRoutes = new Hono<Env>()
  .get("/passkeys", async (c) => c.json({ passkeys: await listPasskeys(who(c).id) }))
  .post("/passkeys/options", async (c) => {
    const options = await registrationOptions(party(c), who(c));
    await seal(c, options.challenge, "register");
    return c.json(options);
  })
  .post("/passkeys", answer, async (c) => {
    const member = who(c);
    const challenge = await unseal(c, "register");
    if (!challenge) throw new HTTPException(400, { message: "This took too long. Try again." });
    await savePasskey(party(c), member.id, challenge, c.req.valid("json"));
    return c.json({ ok: true as const });
  })
  .delete("/passkeys/:id{[0-9]+}", async (c) => {
    await removePasskey(who(c).id, Number(c.req.param("id")));
    return c.json({ ok: true as const });
  });
