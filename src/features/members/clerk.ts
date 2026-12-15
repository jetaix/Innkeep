import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createClerkClient, verifyToken } from "@clerk/backend";
import { memberOfIdentity, type Person, signInWith } from "./identity";

/**
 * Signing up and in on the hosted Innkeep goes through Clerk, which offers
 * Google, Apple, passkeys and email. It is on only when both of its keys are
 * set: a self-hosted Innkeep without them keeps email and password alone, and
 * needs no Clerk account.
 *
 * Clerk proves who the person is; the Innkeep then opens a session of its own,
 * exactly as a password would (the cookie in a browser, a token in the app),
 * so the rest of the app never knows Clerk is there.
 */
const env = (name: string) => process.env[name]?.trim() ?? "";

export const clerkEnabled = () => Boolean(env("CLERK_SECRET_KEY") && env("CLERK_PUBLISHABLE_KEY"));

/** What the sign-in and sign-up pages need to show Clerk's forms, or null where it is off. */
export const clerkPublishableKey = () => (clerkEnabled() ? env("CLERK_PUBLISHABLE_KEY") : null);

/**
 * Who a Clerk session token is for, once its signature and the page it came from are checked.
 * `native`: the iPhone app's own sign-in (Clerk's Native API), whose tokens name no page.
 */
export type ClerkCheck = (token: string, origins: string[], native?: boolean) => Promise<string>;
/** The person behind a Clerk user id, from Clerk's own records. */
export type ClerkPerson = (userId: string) => Promise<Person>;

export const checkClerkToken: ClerkCheck = async (token, origins, native = false) => {
  const jwtKey = env("CLERK_JWT_KEY").replace(/\\n/g, "\n");
  const claims = await verifyToken(token, {
    secretKey: env("CLERK_SECRET_KEY"),
    ...(jwtKey ? { jwtKey } : {}),
    // A page's token must come from this Innkeep's pages. The app's names none; one that does
    // name a page still has to name one of these.
    ...(native ? {} : { authorizedParties: origins }),
  });
  if (native && typeof claims.azp === "string" && claims.azp !== "" && !origins.includes(claims.azp))
    throw new Error("A Clerk token from another page");
  if (typeof claims.sub !== "string" || claims.sub === "") throw new Error("A Clerk token names no user");
  return claims.sub;
};

export const clerkPerson: ClerkPerson = async (userId) => {
  const user = await createClerkClient({ secretKey: env("CLERK_SECRET_KEY") }).users.getUser(userId);
  const address = user.primaryEmailAddress;
  const email = address?.emailAddress.trim().toLowerCase() || null;
  return {
    provider: "clerk",
    subject: user.id,
    email,
    verified: address?.verification?.status === "verified",
    name: (user.fullName || user.firstName || email?.split("@")[0] || "Innkeep").trim().slice(0, 100),
  };
};

/**
 * The member a Clerk session signs in as: the one tied to that Clerk user, or
 * the account with its verified address, or a new one (`signInWith`). Clerk is
 * asked for the person only the first time.
 */
export async function memberOfClerk(
  token: string,
  origins: string[],
  {
    check = checkClerkToken,
    person = clerkPerson,
    native = false,
  }: { check?: ClerkCheck; person?: ClerkPerson; native?: boolean } = {},
) {
  const userId = await check(token, origins, native);
  return (await memberOfIdentity("clerk", userId)) ?? signInWith(await person(userId));
}

/*
 * The iPhone app signs in on a web page (Clerk's forms work there, not in the
 * app), then comes back with a code it trades for a session. The code is
 * sealed by this server, lasts two minutes, and only opens with the verifier
 * the app made before it left (as PKCE does): another app that sees the code
 * on its way back cannot use it.
 */
const HANDOFF_MS = 2 * 60_000;
const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");
const mac = (secret: string, body: string) =>
  createHmac("sha256", secret).update(`innkeep-app-handoff-v1:${body}`).digest("base64url");

export function sealHandoff(secret: string, userId: number, challenge: string, now = Date.now()) {
  const body = `${userId}.${challenge}.${now + HANDOFF_MS}`;
  return `${body}.${mac(secret, body)}`;
}

/** The user a code is for, when this server sealed it, it is fresh, and the verifier matches. */
export function openHandoff(secret: string, code: string, verifier: string, now = Date.now()) {
  const [userId, challenge, until, seal] = code.split(".");
  if (!userId || !challenge || !until || !seal || Number(until) < now) return null;
  const expected = mac(secret, `${userId}.${challenge}.${until}`);
  const [left, right] = [Buffer.from(seal), Buffer.from(expected)];
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  const [sent, made] = [Buffer.from(challengeOf(verifier)), Buffer.from(challenge)];
  if (sent.length !== made.length || !timingSafeEqual(sent, made)) return null;
  return Number(userId);
}
