import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { getDb, properties } from "../../src/db";
import { app } from "./app";

const call = (method: string, path: string, cookie?: string, body?: unknown) =>
  app.request(`/api/app${path}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const cookieOf = (answer: Response) => answer.headers.get("set-cookie")?.split(";")[0] ?? "";
const account = (email: string) =>
  call("POST", "/account", undefined, { name: "Someone", email, password: "a long enough password" });
const names = async (cookie: string) =>
  (
    (await (await call("GET", "/properties", cookie)).json()) as { properties: { name: string }[] }
  ).properties.map((property) => property.name);

/** An Innkeep that had data before accounts existed, with its owner named. */
describe("who gets the data already there, and who may sign up", () => {
  let owner = "";
  let other = "";

  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "";
    process.env.OWNER_EMAIL = " Owner@Example.com ";
    process.env.SIGN_UP = "open";
    await getDb().insert(properties).values({ name: "The host's flat", icalToken: "t", createdAt: 0 });
  });
  afterEach(() => {
    process.env.SIGN_UP = "open";
  });

  it("keeps the main database for the owner's address, even when someone else comes first", async () => {
    expect(await (await call("GET", "/account")).json()).toEqual({
      mode: "open",
      first: false,
      clerk: null,
    });
    const stranger = await account("stranger@example.com");
    expect(stranger.status).toBe(200);
    other = cookieOf(stranger);
    expect(await names(other)).toEqual([]);

    const mine = await account("owner@example.com");
    expect(mine.status).toBe(200);
    owner = cookieOf(mine);
    expect(await names(owner)).toEqual(["The host's flat"]);
  });

  it("lets anyone sign up by default, each into an empty Innkeep of their own", async () => {
    process.env.SIGN_UP = "";
    expect(await (await call("GET", "/account")).json()).toEqual({ mode: "open", first: false, clerk: null });
    const joined = await account("camille@example.com");
    expect(joined.status).toBe(200);
    expect(await names(cookieOf(joined))).toEqual([]);
    // The waitlist is gone: nothing answers there any more.
    expect((await call("POST", "/access", owner, { email: "lou@example.com" })).status).toBe(404);
    expect((await call("GET", "/access-requests", owner)).status).toBe(404);
  });

  it("takes nobody when closed, and still lets invitations in", async () => {
    process.env.SIGN_UP = "closed";
    expect((await account("late@example.com")).status).toBe(403);
    const { token } = (await (await call("POST", "/invitations", owner, { role: "visitor" })).json()) as {
      token: string;
    };
    const joined = await call("POST", `/invitations/${token}`, undefined, {
      name: "Sandrine",
      email: "sandrine@example.com",
      password: "a long enough password",
    });
    expect(joined.status).toBe(200);
  });
});
