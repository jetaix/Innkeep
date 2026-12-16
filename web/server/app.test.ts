import { beforeAll, describe, expect, it } from "vitest";
import { getDb, properties } from "../../src/db";
import { app } from "./app";
import { signedUp } from "./testing";
import { decide } from "./scope";

/** The host's cookie, once they have signed up in `beforeAll`. */
let session = "";
const get = (path: string, cookie?: string) =>
  app.request(`/api/app${path}`, { headers: cookie ? { cookie } : undefined });
const send = (path: string, body: unknown, method = "POST") =>
  app.request(`/api/app${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("who sees which data", () => {
  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "1";
    session = (await signedUp()).cookie;
    await getDb().insert(properties).values({ name: "The host's flat", icalToken: "t", createdAt: 0 });
  });

  it("decides from the session, never from what the request claims", async () => {
    expect(await decide("GET", session.split("=")[1])).toMatchObject({
      scope: "real",
      signedIn: true,
      role: "admin",
      space: { store: "" },
    });
    expect(await decide("GET", undefined)).toMatchObject({ scope: "demo", signedIn: false });
    expect(await decide("POST", "not-a-session")).toMatchObject({ scope: "demo-readonly", signedIn: false });
    process.env.PUBLIC_DEMO = "";
    expect(await decide("GET", undefined)).toEqual({ refuse: 401 });
    process.env.PUBLIC_DEMO = "1";
  });

  it("shows a visitor the sample data, not the host's", async () => {
    const visitor = await (await get("/overview")).json();
    expect(visitor.properties).toBe(3);
    const host = await (await get("/overview", session)).json();
    expect(host.properties).toBe(1);
  });

  it("ignores a header that claims the host's data", async () => {
    const response = await app.request("/api/app/overview", { headers: { "x-innkeep-data": "real" } });
    expect((await response.json()).properties).toBe(3);
  });

  it("says who is asking", async () => {
    expect(await (await get("/session")).json()).toMatchObject({
      signedIn: false,
      demo: true,
    });
    expect(await (await get("/session", session)).json()).toMatchObject({
      signedIn: true,
      demo: false,
      role: "admin",
      member: { name: "The host", email: "host@example.com" },
    });
  });

  it("turns a visitor away when no demo is offered", async () => {
    process.env.PUBLIC_DEMO = "";
    expect((await get("/overview")).status).toBe(401);
    expect((await get("/overview", session)).status).toBe(200);
    process.env.PUBLIC_DEMO = "1";
  });

  it("gives the first account the main database, even when closed, and says so beforehand", async () => {
    // This file's host signed up first, with no owner named; anyone may follow, unless sign-up is closed.
    expect(await (await get("/account")).json()).toEqual({ mode: "open", first: false, clerk: null });
    process.env.SIGN_UP = "closed";
    expect(await (await get("/account")).json()).toEqual({ mode: "closed", first: false, clerk: null });
    expect(
      (await send("/account", { name: "N", email: "n@example.com", password: "a long enough password" }))
        .status,
    ).toBe(403);
    process.env.SIGN_UP = "";
  });

  it("signs in with an email and a password, and counts the misses", async () => {
    const wrong = await send("/session", { email: "host@example.com", password: "a guess" });
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get("set-cookie")).toBeNull();
    expect((await send("/session", { password: "a long enough password" })).status).toBe(401);

    const right = await send("/session", { email: "Host@Example.com", password: "a long enough password" });
    expect(right.status).toBe(200);
    expect(right.headers.get("set-cookie")).toContain(session);
    expect(right.headers.get("set-cookie")).toContain("HttpOnly");
  });

  it("signs the phone app in with a token it sends back as a bearer", async () => {
    process.env.PUBLIC_DEMO = "";
    const wrong = await send("/session/native", { email: "host@example.com", password: "a guess" });
    expect(wrong.status).toBe(401);

    const right = await send("/session/native", {
      email: "host@example.com",
      password: "a long enough password",
    });
    // No cookie: a phone keeps none, and a browser must never be handed its session in a body it can read.
    expect(right.headers.get("set-cookie")).toBeNull();
    const { token, role } = await right.json();
    expect(`innkeep-session=${token}`).toBe(session);
    expect(role).toBe("admin");

    const asked = (authorization: string) => app.request("/api/app/overview", { headers: { authorization } });
    expect((await asked(`Bearer ${token}`)).status).toBe(200);
    expect((await asked("Bearer not-a-session")).status).toBe(401);
    expect((await asked(`Basic ${token}`)).status).toBe(401);
    process.env.PUBLIC_DEMO = "1";
  });

  it("creates an account from the phone app under the same rules, and answers its token", async () => {
    const sent = { name: "N", email: "phone@example.com", password: "a long enough password" };
    process.env.SIGN_UP = "closed";
    expect((await send("/account/native", sent)).status).toBe(403);
    process.env.SIGN_UP = "";
    const made = await send("/account/native", sent);
    expect(made.status).toBe(200);
    expect(made.headers.get("set-cookie")).toBeNull();
    const { token } = await made.json();
    const mine = await app.request("/api/app/session", { headers: { authorization: `Bearer ${token}` } });
    expect(await mine.json()).toMatchObject({ signedIn: true, member: { email: "phone@example.com" } });
  });

  it("gives the widget this month's figures alone, and the sample month to a visitor", async () => {
    const host = await (await get("/month", session)).json();
    expect(Object.keys(host).sort()).toEqual(
      ["availableNights", "bookedNights", "currency", "gross", "month", "net", "occupancy"].sort(),
    );
    expect(host.month).toMatch(/^\d{4}-\d{2}$/);
    expect(host.net).toBe(0);
    expect(host.occupancy).toBe(0);
    const visitor = await (await get("/month")).json();
    expect(visitor.availableNights).toBeGreaterThan(0);
  });

  it("gives the widgets the stays to come and what they bring in, with no guest's name", async () => {
    const stays = await (await get("/next", session)).json();
    expect(stays).toMatchObject({ properties: 1, stays: [] });
    expect(stays.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const ahead = await (await get("/ahead", session)).json();
    expect(ahead).toMatchObject({ gross: 0, nights: 0, stays: 0 });
    const sample = await (await get("/next")).json();
    expect(sample.stays.length).toBeGreaterThan(0);
    expect(Object.keys(sample.stays[0]).sort()).toEqual(["checkIn", "checkOut", "property"]);
    expect((await (await get("/ahead")).json()).gross).toBeGreaterThan(0);
  });
});

describe("the phone app's web build", () => {
  const ask = (origin: string) =>
    app.request("/api/app/session", {
      method: "OPTIONS",
      headers: {
        origin,
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization",
      },
    });

  it("may read the API from its own origin, with a bearer token", async () => {
    const answer = await ask("https://app.innkeep.club");
    expect(answer.headers.get("access-control-allow-origin")).toBe("https://app.innkeep.club");
    expect(answer.headers.get("access-control-allow-headers")).toContain("authorization");
    expect(answer.headers.get("access-control-allow-credentials")).toBeNull();
  });

  it("is the only other origin that may", async () => {
    const answer = await ask("https://elsewhere.example");
    expect(answer.headers.get("access-control-allow-origin")).not.toBe("https://elsewhere.example");
  });
});
