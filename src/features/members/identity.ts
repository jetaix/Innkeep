import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { central, getDb, identities, users } from "@/db";
import { type Claims, jwks, signEs256, verifyIdToken } from "@/lib/jwt";
import { createAccount } from "./mutations";
import { hashPassword } from "./password";

/**
 * Signing up and in with Google or Apple. Each is on only when its keys are
 * set (see the README's "Sign in with Google and Apple"); a self-hosted
 * Innkeep without them keeps email and password alone.
 *
 * The browser goes through the provider's page and comes back to the
 * server with a code (`web/server/oauth.ts`); the iPhone app signs in
 * natively and sends the ID token itself. Either way the ID token's
 * signature is checked against the provider's published keys.
 */
export type Provider = "google" | "apple";

const env = (name: string) => process.env[name]?.trim() ?? "";

export const providers = () => ({
  google: Boolean(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET")),
  apple: Boolean(
    env("APPLE_SERVICES_ID") && env("APPLE_TEAM_ID") && env("APPLE_KEY_ID") && env("APPLE_PRIVATE_KEY"),
  ),
});

const GOOGLE = {
  authorize: "https://accounts.google.com/o/oauth2/v2/auth",
  token: "https://oauth2.googleapis.com/token",
  keys: jwks("https://www.googleapis.com/oauth2/v3/certs"),
  issuers: ["https://accounts.google.com", "accounts.google.com"],
};
const APPLE = {
  authorize: "https://appleid.apple.com/auth/authorize",
  token: "https://appleid.apple.com/auth/token",
  keys: jwks("https://appleid.apple.com/auth/keys"),
  issuers: ["https://appleid.apple.com"],
};

/** Who the ID tokens may be for: the web client, and the iPhone app. */
const audiences = (provider: Provider) =>
  (provider === "google"
    ? [env("GOOGLE_CLIENT_ID"), env("GOOGLE_IOS_CLIENT_ID")]
    : [env("APPLE_SERVICES_ID"), env("APPLE_BUNDLE_ID") || "club.innkeep.main"]
  ).filter(Boolean);

/** The provider's page the browser is sent to. */
export function authorizeUrl(provider: Provider, redirectUri: string, state: string): string {
  const query =
    provider === "google"
      ? {
          client_id: env("GOOGLE_CLIENT_ID"),
          response_type: "code",
          scope: "openid email profile",
          prompt: "select_account",
        }
      : // Apple sends the name and email only with a form post.
        {
          client_id: env("APPLE_SERVICES_ID"),
          response_type: "code",
          scope: "name email",
          response_mode: "form_post",
        };
  const url = new URL(provider === "google" ? GOOGLE.authorize : APPLE.authorize);
  for (const [key, value] of Object.entries({ ...query, redirect_uri: redirectUri, state }))
    url.searchParams.set(key, value);
  return url.toString();
}

/** Apple's client secret: a token the server signs with its key, good for a few minutes. */
function appleSecret(): string {
  const now = Math.floor(Date.now() / 1000);
  const pem = env("APPLE_PRIVATE_KEY").replace(/\\n/g, "\n");
  return signEs256(
    {
      iss: env("APPLE_TEAM_ID"),
      iat: now,
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: env("APPLE_SERVICES_ID"),
    },
    pem,
    env("APPLE_KEY_ID"),
  );
}

/** Trades the code the browser came back with for the person's ID token, and checks it. */
export async function redeemCode(provider: Provider, code: string, redirectUri: string): Promise<Claims> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: provider === "google" ? env("GOOGLE_CLIENT_ID") : env("APPLE_SERVICES_ID"),
    client_secret: provider === "google" ? env("GOOGLE_CLIENT_SECRET") : appleSecret(),
  });
  const response = await fetch(provider === "google" ? GOOGLE.token : APPLE.token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const answer = (await response.json().catch(() => null)) as { id_token?: string } | null;
  if (!response.ok || !answer?.id_token) throw new Error(`${provider} refused the code (${response.status})`);
  return checkIdToken(provider, answer.id_token);
}

export const checkIdToken = (provider: Provider, token: string) => {
  const source = provider === "google" ? GOOGLE : APPLE;
  return verifyIdToken(token, source.keys, { issuers: source.issuers, audiences: audiences(provider) });
};

export type Person = {
  provider: Provider;
  subject: string;
  email: string | null;
  verified: boolean;
  name: string;
};

export const personOf = (provider: Provider, claims: Claims, name?: string): Person => ({
  provider,
  subject: claims.sub ?? "",
  email: claims.email?.trim().toLowerCase() || null,
  verified: claims.email_verified === true || claims.email_verified === "true",
  name: (name || claims.name || claims.email?.split("@")[0] || "Innkeep").trim().slice(0, 100),
});

/**
 * The member a Google or Apple account signs in as: the one tied to it; or
 * the member with its address, which it gets tied to, when the provider
 * verified that address; or a new account, under the same rules as signing
 * up with a password (`createAccount`).
 */
export async function signInWith(person: Person) {
  const known = await central(() =>
    getDb()
      .select({ user: users })
      .from(identities)
      .innerJoin(users, eq(users.id, identities.userId))
      .where(and(eq(identities.provider, person.provider), eq(identities.subject, person.subject)))
      .get(),
  );
  if (known) return known.user;
  if (!person.email || !person.verified) throw new UnverifiedEmailError();
  const email = person.email;
  const existing = await central(() => getDb().select().from(users).where(eq(users.email, email)).get());
  const member =
    existing ??
    (
      await createAccount({
        name: person.name,
        email,
        passwordHash: hashPassword(randomBytes(32).toString("hex")),
      })
    ).user;
  await central(() =>
    getDb()
      .insert(identities)
      .values({
        provider: person.provider,
        subject: person.subject,
        userId: member.id,
        createdAt: Date.now(),
      })
      .onConflictDoNothing()
      .run(),
  );
  return member;
}

/** The provider gave no address it vouches for: nothing to tie an account to. */
export class UnverifiedEmailError extends Error {
  constructor() {
    super("This account has no verified email address.");
    this.name = "UnverifiedEmailError";
  }
}
