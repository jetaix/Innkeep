import { createSign, createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signEs256, verifyIdToken } from "./jwt";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1" };
const keys = async () => [jwk];
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Date.UTC(2026, 11, 11);

function token(claims: Record<string, unknown>, kid = "k1") {
  const unsigned = `${b64({ alg: "RS256", kid })}.${b64(claims)}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url")}`;
}

const good = {
  iss: "https://accounts.google.com",
  aud: "client",
  sub: "123",
  exp: now / 1000 + 600,
  email: "a@b.c",
};
const expect_ = { issuers: ["https://accounts.google.com"], audiences: ["client"], now };

describe("verifyIdToken", () => {
  it("answers with the claims of a token the provider signed", async () => {
    await expect(verifyIdToken(token(good), keys, expect_)).resolves.toMatchObject({
      sub: "123",
      email: "a@b.c",
    });
  });

  it("refuses another audience, issuer, an expired token, an unknown key or a changed body", async () => {
    await expect(verifyIdToken(token({ ...good, aud: "other" }), keys, expect_)).rejects.toThrow("audience");
    await expect(verifyIdToken(token({ ...good, iss: "https://evil" }), keys, expect_)).rejects.toThrow(
      "issuer",
    );
    await expect(verifyIdToken(token({ ...good, exp: now / 1000 - 600 }), keys, expect_)).rejects.toThrow(
      "expired",
    );
    await expect(verifyIdToken(token(good, "k2"), keys, expect_)).rejects.toThrow("unknown key");
    const [head, , signature] = token(good).split(".");
    await expect(
      verifyIdToken(`${head}.${b64({ ...good, sub: "999" })}.${signature}`, keys, expect_),
    ).rejects.toThrow("signature");
  });
});

describe("signEs256", () => {
  it("makes a token its public key verifies", () => {
    const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = pair.privateKey.export({ format: "pem", type: "pkcs8" }).toString();
    const made = signEs256({ iss: "team" }, pem, "KEY");
    const [head, body, signature] = made.split(".");
    expect(JSON.parse(Buffer.from(head, "base64url").toString())).toEqual({ alg: "ES256", kid: "KEY" });
    const ok = createVerify("SHA256")
      .update(`${head}.${body}`)
      .verify({ key: pair.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"));
    expect(ok).toBe(true);
  });
});
