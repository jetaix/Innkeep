import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { and, asc, eq } from "drizzle-orm";
import { central, getDb, passkeys, users } from "@/db";
import { InvalidInput } from "@/lib/form";

/**
 * Passkeys (WebAuthn): a member saves one from Settings, then signs in with
 * it instead of a password. The challenge of each ceremony travels in a
 * cookie the server signs, so nothing waits in the database between the two
 * requests.
 */

/** Who the passkeys are for: this Innkeep's host name, and the address the browser is on. */
export type Party = { id: string; origin: string };

export function partyOf(url: string, headers: { host?: string; proto?: string; origin?: string }): Party {
  const fixed = process.env.APP_URL?.replace(/\/$/, "");
  if (fixed) return { id: new URL(fixed).hostname, origin: new URL(fixed).origin };
  const seen = new URL(url);
  const host = headers.host ?? seen.host;
  const proto = headers.proto ?? seen.protocol.replace(":", "");
  const id = host.replace(/:\d+$/, "");
  // The page's own address, when it is on this host: a proxy in front (Vite's, locally) may change the port.
  const page = headers.origin && URL.canParse(headers.origin) ? new URL(headers.origin) : null;
  return { id, origin: page?.hostname === id ? page.origin : `${proto}://${host}` };
}

/** Five minutes to answer the browser's prompt. */
const CHALLENGE_MS = 5 * 60_000;

export function sealChallenge(
  secret: string,
  challenge: string,
  kind: "register" | "sign-in" | "identity",
  now = Date.now(),
) {
  const until = now + CHALLENGE_MS;
  const mac = createHmac("sha256", secret)
    .update(`innkeep-passkey-v1:${kind}:${challenge}:${until}`)
    .digest("hex");
  return `${challenge}.${until}.${mac}`;
}

/** The challenge a cookie carries, when this server sealed it for this ceremony and it is still fresh. */
export function openChallenge(
  secret: string,
  sealed: string | undefined,
  kind: "register" | "sign-in" | "identity",
  now = Date.now(),
) {
  const [challenge, until, mac] = sealed?.split(".") ?? [];
  if (!challenge || !until || !mac || Number(until) < now) return null;
  const expected = createHmac("sha256", secret)
    .update(`innkeep-passkey-v1:${kind}:${challenge}:${until}`)
    .digest("hex");
  const [left, right] = [Buffer.from(mac), Buffer.from(expected)];
  return left.length === right.length && timingSafeEqual(left, right) ? challenge : null;
}

/** A member's passkeys, for Settings. */
export const listPasskeys = (userId: number) =>
  central(() =>
    getDb()
      .select({
        id: passkeys.id,
        name: passkeys.name,
        createdAt: passkeys.createdAt,
        lastUsedAt: passkeys.lastUsedAt,
      })
      .from(passkeys)
      .where(eq(passkeys.userId, userId))
      .orderBy(asc(passkeys.createdAt))
      .all(),
  );

export async function registrationOptions(party: Party, member: { id: number; email: string; name: string }) {
  const existing = await central(() =>
    getDb()
      .select({ id: passkeys.credentialId, transports: passkeys.transports })
      .from(passkeys)
      .where(eq(passkeys.userId, member.id))
      .all(),
  );
  return generateRegistrationOptions({
    rpName: "Innkeep",
    rpID: party.id,
    userName: member.email,
    userDisplayName: member.name,
    userID: new TextEncoder().encode(`innkeep-user-${member.id}`),
    attestationType: "none",
    // Each authenticator once: a second passkey in the same place would only confuse.
    excludeCredentials: existing.map((key) => ({
      id: key.id,
      transports: key.transports ? key.transports.split(",") : undefined,
    })),
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
}

/** Where the common passkeys are kept, by the id their authenticator gives (AAGUID). */
const KEEPERS: Record<string, string> = {
  "fbfc3007-154e-4ecc-8c0b-6e020557d7bd": "iCloud Keychain",
  "dd4ec289-e01d-41c9-bb89-70fa845d4bf2": "iCloud Keychain",
  "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4": "Google Password Manager",
  "adce0002-35bc-c60a-648b-0b25f1f05503": "Chrome on Mac",
  "08987058-cadc-4b81-b6e1-30de50dcbe96": "Windows Hello",
  "9ddd1817-af5a-4672-a2b9-3e3dd95000a9": "Windows Hello",
  "6028b017-b1d4-4c02-b4b3-afcdafc96bb2": "Windows Hello",
  "bada5566-a7aa-401f-bd96-45619a55120d": "1Password",
  "d548826e-79b4-db40-a3d8-11116f7e8349": "Bitwarden",
  "531126d6-e717-415c-9320-3d9aa6981239": "Dashlane",
};

export async function savePasskey(party: Party, userId: number, challenge: string, response: unknown) {
  const verified = await verifyRegistrationResponse({
    response: response as RegistrationResponseJSON,
    expectedChallenge: challenge,
    expectedOrigin: party.origin,
    expectedRPID: party.id,
    requireUserVerification: false,
  }).catch(() => null);
  if (!verified?.verified) throw new InvalidInput("passkey");
  const { credential, aaguid } = verified.registrationInfo;
  await central(() =>
    getDb()
      .insert(passkeys)
      .values({
        userId,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString("base64url"),
        counter: credential.counter,
        transports: (credential.transports ?? []).join(","),
        name: KEEPERS[aaguid] ?? "",
        createdAt: Date.now(),
      })
      .run(),
  );
}

export const removePasskey = (userId: number, id: number) =>
  central(() =>
    getDb()
      .delete(passkeys)
      .where(and(eq(passkeys.id, id), eq(passkeys.userId, userId)))
      .run(),
  );

/** Any passkey for this Innkeep may answer: the browser offers the ones it has. */
export const signInOptions = (party: Party) =>
  generateAuthenticationOptions({
    rpID: party.id,
    userVerification: "preferred",
    challenge: randomBytes(32),
  });

/** The member whose passkey answered the challenge, or null. */
export async function memberOfPasskey(party: Party, challenge: string, response: unknown) {
  const sent = response as AuthenticationResponseJSON | null;
  if (!sent || typeof sent.id !== "string") return null;
  const found = await central(() =>
    getDb()
      .select({ key: passkeys, user: users })
      .from(passkeys)
      .innerJoin(users, eq(users.id, passkeys.userId))
      .where(eq(passkeys.credentialId, sent.id))
      .get(),
  );
  if (!found) return null;
  const verified = await verifyAuthenticationResponse({
    response: sent,
    expectedChallenge: challenge,
    expectedOrigin: party.origin,
    expectedRPID: party.id,
    credential: {
      id: found.key.credentialId,
      publicKey: new Uint8Array(Buffer.from(found.key.publicKey, "base64url")),
      counter: found.key.counter,
      transports: found.key.transports ? found.key.transports.split(",") : undefined,
    },
    requireUserVerification: false,
  }).catch(() => null);
  if (!verified?.verified) return null;
  await central(() =>
    getDb()
      .update(passkeys)
      .set({ counter: verified.authenticationInfo.newCounter, lastUsedAt: Date.now() })
      .where(eq(passkeys.id, found.key.id))
      .run(),
  );
  return found.user;
}
