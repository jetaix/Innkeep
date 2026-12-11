import { createSign, generateKeyPairSync } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { app } from "./app";

const call = (method: string, path: string, init: RequestInit = {}) =>
  app.request(`/api/app${path}`, { method, redirect: "manual", ...init });

describe("signing in with Google and Apple", () => {
  beforeAll(() => {
    process.env.GOOGLE_CLIENT_ID = "web-client";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
  });
  afterAll(() => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });

  it("offers only the providers that are set up", async () => {
    const account = (await (await call("GET", "/account")).json()) as { providers: unknown };
    expect(account.providers).toEqual({ google: true, apple: false });
    expect((await call("GET", "/oauth/apple")).status).toBe(404);
  });

  it("sends the browser to Google with a state it keeps in a cookie", async () => {
    const leaving = await call("GET", "/oauth/google");
    expect(leaving.status).toBe(302);
    const to = new URL(leaving.headers.get("location") ?? "");
    expect(to.origin).toBe("https://accounts.google.com");
    expect(to.searchParams.get("client_id")).toBe("web-client");
    expect(to.searchParams.get("redirect_uri")).toMatch(/\/api\/app\/oauth\/google\/callback$/);
    expect(leaving.headers.get("set-cookie")).toContain(`innkeep-oauth=${to.searchParams.get("state")}`);
  });

  it("refuses a way back whose state does not match, without asking Google", async () => {
    const back = await call("GET", "/oauth/google/callback?code=abc&state=forged", {
      headers: { cookie: "innkeep-oauth=kept" },
    });
    expect(back.status).toBe(303);
    expect(back.headers.get("location")).toBe("/login?error=failed");
  });

  it("refuses a token from the phone it cannot check", async () => {
    const sent = await call("POST", "/session/google/native", {
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: "not.a.token" }),
    });
    expect(sent.status).toBe(401);
  });

  it("signs the phone in only with a token that carries the nonce it was given", async () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwk = { ...publicKey.export({ format: "jwk" }), kid: "phone-test", alg: "RS256" };
    const real = globalThis.fetch;
    const fetching = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input, init) =>
        String(input).startsWith("https://www.googleapis.com/oauth2/v3/certs")
          ? Promise.resolve(Response.json({ keys: [jwk] }))
          : real(input, init),
      );
    const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const idToken = (nonce: string) => {
      const unsigned = `${b64({ alg: "RS256", kid: "phone-test" })}.${b64({
        iss: "https://accounts.google.com",
        aud: "web-client",
        sub: "phone-person",
        exp: Math.floor(Date.now() / 1000) + 600,
        email: "phone-person@example.com",
        email_verified: true,
        nonce,
      })}`;
      return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url")}`;
    };
    const send = (body: unknown) =>
      call("POST", "/session/google/native", {
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    try {
      const given = (await (await call("POST", "/session/google/nonce")).json()) as {
        nonce: string;
        seal: string;
      };
      expect(given.seal.startsWith(`${given.nonce}.`)).toBe(true);
      expect((await send({ idToken: idToken("another"), seal: given.seal })).status).toBe(401);
      expect((await send({ idToken: idToken(given.nonce) })).status).toBe(401);
      expect((await send({ idToken: idToken(given.nonce), seal: `${given.nonce}.1.forged` })).status).toBe(
        401,
      );
      const signed = await send({ idToken: idToken(given.nonce), seal: given.seal });
      expect(signed.status).toBe(200);
      expect(await signed.json()).toMatchObject({ ok: true, token: expect.any(String) });
    } finally {
      fetching.mockRestore();
    }
  });
});
