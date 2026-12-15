import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { app } from "./app";

/*
 * Clerk itself is not reached: its token check and its user records stand in
 * here. A token "good:<id>" is a Clerk session for user <id> made on this Innkeep's pages,
 * "native:<id>" one the iPhone app made itself (no page), "elsewhere:<id>" one made on another
 * site's page; anything else is refused.
 */
const people: Record<string, { email: string; verified: boolean; name: string }> = {
  user_new: { email: "New.Host@Example.com", verified: true, name: "New Host" },
  user_unverified: { email: "nobody@example.com", verified: false, name: "Nobody" },
};
const lookups = vi.fn();
vi.mock("@clerk/backend", () => ({
  verifyToken: async (token: string, options: { authorizedParties?: string[] }) => {
    const [kind, sub] = token.split(":");
    const azp = { good: "http://localhost", native: undefined, elsewhere: "https://elsewhere.test" }[
      kind ?? ""
    ];
    if (!sub || !["good", "native", "elsewhere"].includes(kind ?? "")) throw new Error("bad token");
    // As Clerk's own check: a token naming no page passes only where no pages are asked for.
    if (options.authorizedParties && (!azp || !options.authorizedParties.includes(azp)))
      throw new Error("wrong page");
    return { sub, azp };
  },
  createClerkClient: () => ({
    users: {
      getUser: async (id: string) => {
        lookups(id);
        const person = people[id];
        return {
          id,
          fullName: person.name,
          firstName: null,
          primaryEmailAddress: {
            emailAddress: person.email,
            verification: { status: person.verified ? "verified" : "unverified" },
          },
        };
      },
    },
  }),
}));

const call = (path: string, body: unknown) =>
  app.request(`/api/app${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("signing in with Clerk", () => {
  beforeAll(() => {
    process.env.SIGN_UP = "open";
    process.env.CLERK_SECRET_KEY = "sk_test_x";
    process.env.CLERK_PUBLISHABLE_KEY = "pk_test_x";
  });
  afterAll(() => {
    delete process.env.CLERK_SECRET_KEY;
    delete process.env.CLERK_PUBLISHABLE_KEY;
  });

  it("tells the sign-in page which Clerk to show", async () => {
    const account = (await (await app.request("/api/app/account")).json()) as { clerk: string | null };
    expect(account.clerk).toBe("pk_test_x");
  });

  it("opens an Innkeep session for a Clerk session, making the account the first time only", async () => {
    const first = await call("/session/clerk", { token: "good:user_new" });
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ ok: true, role: "admin" });
    const cookie = first.headers.get("set-cookie")?.split(";")[0] ?? "";
    const me = (await (await app.request("/api/app/session", { headers: { cookie } })).json()) as {
      member: { email: string; name: string };
    };
    expect(me.member).toMatchObject({ email: "new.host@example.com", name: "New Host" });
    expect((await call("/session/clerk", { token: "good:user_new" })).status).toBe(200);
    expect(lookups).toHaveBeenCalledTimes(1);
  });

  it("refuses a token Clerk did not sign, and an address Clerk did not verify", async () => {
    expect((await call("/session/clerk", { token: "forged" })).status).toBe(401);
    expect((await call("/session/clerk", { token: "good:user_unverified" })).status).toBe(403);
  });

  it("hands the iPhone app a code that only its own verifier opens", async () => {
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const handed = (await (
      await call("/session/clerk/handoff", { token: "good:user_new", challenge })
    ).json()) as { code: string };
    expect(
      (await call("/session/clerk/redeem", { code: handed.code, verifier: "x".repeat(43) })).status,
    ).toBe(401);
    const redeemed = await call("/session/clerk/redeem", { code: handed.code, verifier });
    expect(redeemed.status).toBe(200);
    expect(await redeemed.json()).toMatchObject({ ok: true, role: "admin", token: expect.any(String) });
  });

  it("takes the app's own Clerk sign-in, which names no page, only on the app's handoff", async () => {
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    expect((await call("/session/clerk", { token: "native:user_new" })).status).toBe(401);
    const handed = await call("/session/clerk/handoff", { token: "native:user_new", challenge });
    expect(handed.status).toBe(200);
    const { code } = (await handed.json()) as { code: string };
    expect((await call("/session/clerk/redeem", { code, verifier })).status).toBe(200);
    expect((await call("/session/clerk/handoff", { token: "elsewhere:user_new", challenge })).status).toBe(
      401,
    );
  });

  it("is not there on an Innkeep without Clerk's keys", async () => {
    delete process.env.CLERK_PUBLISHABLE_KEY;
    expect((await call("/session/clerk", { token: "good:user_new" })).status).toBe(404);
    process.env.CLERK_PUBLISHABLE_KEY = "pk_test_x";
  });
});
