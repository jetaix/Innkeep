import { createPublicKey, createSign, createVerify, type webcrypto } from "node:crypto";

/**
 * The little of JSON Web Tokens that signing in with Google and Apple needs:
 * reading an ID token and checking it was signed by the provider (RS256,
 * keys from its JWKS address), and signing Apple's client secret (ES256).
 */
const b64 = (value: string | Buffer) => Buffer.from(value).toString("base64url");
const unb64 = (value: string) => Buffer.from(value, "base64url");

export type Claims = {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  nonce?: string;
};

export class InvalidToken extends Error {
  constructor(reason: string) {
    super(`Invalid token: ${reason}`);
    this.name = "InvalidToken";
  }
}

type Jwk = webcrypto.JsonWebKey & { kid?: string };
export type KeySource = () => Promise<Jwk[]>;

/** A provider's public keys, fetched once an hour at most. */
export function jwks(url: string): KeySource {
  let kept: { keys: Jwk[]; at: number } | null = null;
  return async () => {
    if (kept && Date.now() - kept.at < 3_600_000) return kept.keys;
    const response = await fetch(url);
    if (!response.ok) throw new InvalidToken(`keys answered ${response.status}`);
    const { keys } = (await response.json()) as { keys: Jwk[] };
    kept = { keys, at: Date.now() };
    return keys;
  };
}

/** Checks an RS256 ID token's signature, issuer, audience and expiry, and answers with its claims. */
export async function verifyIdToken(
  token: string,
  keys: KeySource,
  expect: { issuers: string[]; audiences: string[]; now?: number },
): Promise<Claims> {
  const [head, body, signature] = token.split(".");
  if (!head || !body || !signature) throw new InvalidToken("shape");
  let header: { alg?: string; kid?: string };
  let claims: Claims;
  try {
    header = JSON.parse(unb64(head).toString("utf8"));
    claims = JSON.parse(unb64(body).toString("utf8"));
  } catch {
    throw new InvalidToken("not JSON");
  }
  if (header.alg !== "RS256") throw new InvalidToken("algorithm");
  const key = (await keys()).find((candidate) => candidate.kid === header.kid);
  if (!key) throw new InvalidToken("unknown key");
  const verifier = createVerify("RSA-SHA256").update(`${head}.${body}`);
  if (!verifier.verify(createPublicKey({ key, format: "jwk" }), unb64(signature)))
    throw new InvalidToken("signature");
  const now = (expect.now ?? Date.now()) / 1000;
  if (!claims.iss || !expect.issuers.includes(claims.iss)) throw new InvalidToken("issuer");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.some((aud) => aud && expect.audiences.includes(aud))) throw new InvalidToken("audience");
  if (!claims.exp || claims.exp < now - 60) throw new InvalidToken("expired");
  if (!claims.sub) throw new InvalidToken("subject");
  return claims;
}

/** Signs an ES256 token with a PEM key: Apple's client secret. */
export function signEs256(payload: Record<string, unknown>, pem: string, keyId: string): string {
  const head = b64(JSON.stringify({ alg: "ES256", kid: keyId }));
  const body = b64(JSON.stringify(payload));
  const signature = createSign("SHA256")
    .update(`${head}.${body}`)
    .sign({ key: pem, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64(signature)}`;
}
