import { beforeAll, describe, expect, it } from "vitest";
import { openChallenge, partyOf, sealChallenge } from "../../src/features/members/passkeys";
import { app } from "./app";
import { signedUp } from "./testing";

const call = (method: string, path: string, cookie?: string, body?: unknown) =>
  app.request(`http://innkeep.test/api/app${path}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

describe("the challenge a passkey answers", () => {
  const now = Date.UTC(2026, 11, 11);
  it("opens only for the ceremony it was sealed for, and only while fresh", () => {
    const sealed = sealChallenge("secret", "abc", "sign-in", now);
    expect(openChallenge("secret", sealed, "sign-in", now)).toBe("abc");
    expect(openChallenge("secret", sealed, "register", now)).toBeNull();
    expect(openChallenge("other", sealed, "sign-in", now)).toBeNull();
    expect(openChallenge("secret", sealed, "sign-in", now + 6 * 60_000)).toBeNull();
    expect(openChallenge("secret", sealed.replace("abc", "abd"), "sign-in", now)).toBeNull();
  });

  it("belongs to the host the browser is on, or to APP_URL", () => {
    expect(partyOf("http://localhost:3001/x", { host: "localhost:5173" })).toEqual({
      id: "localhost",
      origin: "http://localhost:5173",
    });
    expect(
      partyOf("http://localhost:3001/x", { host: "localhost:3001", origin: "http://localhost:5173" }).origin,
    ).toBe("http://localhost:5173");
    // Another site's address is never taken for this one's.
    expect(partyOf("https://innkeep.club/x", { origin: "https://evil.example" }).origin).toBe(
      "https://innkeep.club",
    );
    process.env.APP_URL = "https://innkeep.club/";
    expect(partyOf("http://internal/x", {})).toEqual({ id: "innkeep.club", origin: "https://innkeep.club" });
    delete process.env.APP_URL;
  });
});

describe("passkeys through the API", () => {
  let cookie = "";
  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "";
    cookie = (await signedUp("keys@example.com")).cookie;
  });

  it("offers a challenge to sign in, sealed in a cookie", async () => {
    const offered = await call("POST", "/session/passkey/options");
    expect(offered.status).toBe(200);
    expect(((await offered.json()) as { rpId: string }).rpId).toBe("innkeep.test");
    expect(offered.headers.get("set-cookie")).toContain("innkeep-passkey=");
  });

  it("refuses an answer with no challenge, or from a passkey it does not know", async () => {
    expect((await call("POST", "/session/passkey", undefined, { id: "nope" })).status).toBe(401);
    const offered = await call("POST", "/session/passkey/options");
    const sealed = offered.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect((await call("POST", "/session/passkey", sealed, { id: "unknown", response: {} })).status).toBe(
      401,
    );
  });

  it("lists a member's own passkeys and offers to save one for their address", async () => {
    expect(await (await call("GET", "/passkeys", cookie)).json()).toEqual({ passkeys: [] });
    const options = (await (await call("POST", "/passkeys/options", cookie)).json()) as {
      user: { name: string };
      authenticatorSelection: { residentKey: string };
    };
    expect(options.user.name).toBe("keys@example.com");
    expect(options.authenticatorSelection.residentKey).toBe("required");
    expect((await call("POST", "/passkeys", cookie, { id: "x" })).status).toBe(400);
    expect((await call("GET", "/passkeys")).status).toBe(401);
  });
});
