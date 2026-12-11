import { randomBytes, timingSafeEqual } from "node:crypto";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import {
  authorizeUrl,
  checkIdToken,
  type Provider,
  personOf,
  providers,
  redeemCode,
  signInWith,
} from "../../src/features/members/identity";
import { bringOwnerHome, NoAccessError } from "../../src/features/members/mutations";
import { openChallenge, sealChallenge } from "../../src/features/members/passkeys";
import { serverSecret } from "../../src/features/members/secret";
import type { Env } from "./env";

/**
 * Signing up and in with Google or Apple (`src/features/members/identity.ts`).
 *
 *   GET  /api/app/oauth/:provider            the browser leaves for the provider's page
 *   GET  /api/app/oauth/google/callback      and comes back with a code
 *   POST /api/app/oauth/apple/callback       (Apple posts a form)
 *   POST /api/app/session/:provider/nonce    a single nonce for the phone's next sign-in, and its seal
 *   POST /api/app/session/:provider/native   the iPhone app sends the ID token it got natively, with that seal
 *
 * A browser ends on the dashboard, signed in, or on the sign-in page with a
 * reason in `?error=`. The hourly limit on new accounts is the caller's
 * (`openFor`), shared with signing up by password.
 */
const STATE_COOKIE = "innkeep-oauth";
const PROVIDERS = ["google", "apple"] as const;

const provider = (value: string): Provider => {
  const found = PROVIDERS.find((name) => name === value);
  if (!found || !providers()[found])
    throw new HTTPException(404, { message: "This sign-in is not set up here." });
  return found;
};

const secure = (c: Context) =>
  c.req.header("x-forwarded-proto") === "https" || c.req.url.startsWith("https:");
const origin = (c: Context) => `${secure(c) ? "https" : "http"}://${new URL(c.req.url).host}`;
const callback = (c: Context, name: Provider) => `${origin(c)}/api/app/oauth/${name}/callback`;

const same = (a: string, b: string) => {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
};

/** Why signing in failed, as the sign-in page names it. */
const reason = (error: unknown) =>
  error instanceof NoAccessError
    ? error.reason
    : error instanceof Error && error.name === "UnverifiedEmailError"
      ? "unverified"
      : error instanceof HTTPException && error.status === 429
        ? "busy"
        : "failed";

type Open = (c: Context, member: { id: number; passwordHash: string }) => Promise<void>;
type Guard = <T>(work: () => Promise<T>) => Promise<T>;

/**
 * The routes, given how a browser session is opened, how a phone's token is
 * made, and the limit on new accounts (all in `auth.ts`).
 */
export const oauth = (
  open: Open,
  token: (member: { id: number; passwordHash: string }) => Promise<string>,
  limited: Guard,
) => {
  async function finish(
    c: Context,
    name: Provider,
    code: string | undefined,
    state: string | undefined,
    name_?: string,
  ) {
    const kept = getCookie(c, STATE_COOKIE) ?? "";
    deleteCookie(c, STATE_COOKIE, { path: "/" });
    if (!code || !state || !kept || !same(state, kept)) return c.redirect("/login?error=failed", 303);
    try {
      const claims = await redeemCode(name, code, callback(c, name));
      const member = await limited(async () =>
        bringOwnerHome(await signInWith(personOf(name, claims, name_))),
      );
      await open(c, member);
      return c.redirect(member.role === "visitor" ? "/cleaning" : "/overview", 303);
    } catch (error) {
      if (reason(error) === "failed") console.error(error);
      return c.redirect(`/login?error=${reason(error)}`, 303);
    }
  }

  return (
    new Hono<Env>()
      .get("/oauth/google/callback", (c) =>
        finish(c, provider("google"), c.req.query("code"), c.req.query("state")),
      )
      .post("/oauth/apple/callback", async (c) => {
        const body = await c.req.parseBody();
        const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : undefined);
        // Apple sends the person's name once, the first time, beside the code.
        let name: string | undefined;
        try {
          const user = JSON.parse(text("user") ?? "null") as {
            name?: { firstName?: string; lastName?: string };
          } | null;
          name = [user?.name?.firstName, user?.name?.lastName].filter(Boolean).join(" ") || undefined;
        } catch {
          name = undefined;
        }
        return finish(c, provider("apple"), text("code"), text("state"), name);
      })
      // After the callbacks, which this pattern would otherwise take.
      .get("/oauth/:provider{google|apple}", (c) => {
        const name = provider(c.req.param("provider"));
        const state = randomBytes(24).toString("base64url");
        // Apple comes back with a cross-site form post: the cookie must travel with it.
        setCookie(c, STATE_COOKIE, state, {
          path: "/",
          httpOnly: true,
          secure: secure(c),
          sameSite: secure(c) ? "None" : "Lax",
          maxAge: 600,
        });
        return c.redirect(authorizeUrl(name, callback(c, name), state), 302);
      })
      // The phone asks the provider with this nonce; the token must carry it back.
      .post("/session/:provider{google|apple}/nonce", async (c) => {
        provider(c.req.param("provider"));
        const nonce = randomBytes(24).toString("base64url");
        return c.json({ nonce, seal: sealChallenge(await serverSecret(), nonce, "identity") });
      })
      .post("/session/:provider{google|apple}/native", async (c) => {
        const name = provider(c.req.param("provider"));
        const sent = (await c.req.json().catch(() => null)) as {
          idToken?: unknown;
          name?: unknown;
          seal?: unknown;
        } | null;
        if (typeof sent?.idToken !== "string")
          throw new HTTPException(400, { message: "Check what was sent." });
        const refused = () =>
          new HTTPException(401, { message: "That sign-in could not be checked. Try again." });
        const claims = await checkIdToken(name, sent.idToken).catch(() => {
          throw refused();
        });
        // A token another app was given, or one replayed past its nonce, is not this sign-in.
        const nonce = openChallenge(
          await serverSecret(),
          typeof sent.seal === "string" ? sent.seal : undefined,
          "identity",
        );
        if (!nonce || typeof claims.nonce !== "string" || !same(nonce, claims.nonce)) throw refused();
        const given = typeof sent.name === "string" ? sent.name : undefined;
        const member = await limited(async () =>
          bringOwnerHome(await signInWith(personOf(name, claims, given))),
        ).catch((error: unknown) => {
          if (error instanceof NoAccessError) throw new HTTPException(403, { message: error.message });
          if (error instanceof Error && error.name === "UnverifiedEmailError") {
            throw new HTTPException(403, { message: error.message });
          }
          throw error;
        });
        return c.json({ ok: true as const, role: member.role, token: await token(member) });
      })
  );
};
