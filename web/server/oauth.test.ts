import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
});
