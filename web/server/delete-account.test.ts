import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { central, getDb, spaces, users } from "../../src/db";
import { deleteAccount } from "../../src/features/members/delete-account";
import { app } from "./app";
import { signedUp } from "./testing";

const call = (method: string, path: string, cookie?: string, body?: unknown) =>
  app.request(`/api/app${path}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

describe("deleting one's own account", () => {
  let host = "";

  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "";
    process.env.SIGN_UP = "open";
    // The first account takes the main database.
    host = (await signedUp("first@example.com", "First host")).cookie;
  });

  it("refuses the last admin of the main database, which holds every account", async () => {
    expect(await (await call("GET", "/account/deletion", host)).json()).toEqual({
      allowed: false,
      reason: "main",
      others: 0,
    });
    const refused = await call("DELETE", "/account", host, { email: "first@example.com" });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: "main" });
  });

  it("deletes a space of one, with its data, and signs the person out", async () => {
    const alone = await signedUp("alone@example.com", "Alone");
    expect(await (await call("GET", "/account/deletion", alone.cookie)).json()).toEqual({
      allowed: true,
      scope: "space",
      others: 0,
      paidThrough: null,
    });
    // The address typed again must be theirs.
    const wrong = await call("DELETE", "/account", alone.cookie, { email: "someone@example.com" });
    expect(await wrong.json()).toEqual({ error: "confirm" });

    const deleted = await call("DELETE", "/account", alone.cookie, { email: " Alone@Example.com " });
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({ ok: true, scope: "space" });
    expect(deleted.headers.get("set-cookie")).toMatch(/innkeep-session=;/);
    const left = await central(() => getDb().select().from(spaces));
    expect(left.some((space) => space.id === alone.space.id)).toBe(false);
    const people = await central(() => getDb().select().from(users));
    expect(people.some((user) => user.email === "alone@example.com")).toBe(false);
    // The old cookie opens nothing any more.
    expect((await call("GET", "/account/deletion", alone.cookie)).status).toBe(401);
  });

  it("takes only the person out of a space others share, and keeps a space's last admin", async () => {
    const invited = await call("POST", "/invitations", host, { role: "visitor", email: "" });
    const { token } = (await invited.json()) as { token: string };
    const joined = await call("POST", `/invitations/${token}`, undefined, {
      name: "Sandrine",
      email: "sandrine@example.com",
      password: "a long enough password",
    });
    const sandrine = joined.headers.get("set-cookie")?.split(";")[0] ?? "";
    // The host is still the last admin, with someone else in: refused as such.
    expect(((await (await call("GET", "/account/deletion", host)).json()) as { reason: string }).reason).toBe(
      "main",
    );
    expect(await (await call("GET", "/account/deletion", sandrine)).json()).toEqual({
      allowed: true,
      scope: "member",
      others: 1,
      paidThrough: null,
    });
    expect((await call("DELETE", "/account", sandrine, { email: "sandrine@example.com" })).status).toBe(200);
    const people = await central(() => getDb().select().from(users));
    expect(people.map((user) => user.email)).toContain("first@example.com");
    expect(people.map((user) => user.email)).not.toContain("sandrine@example.com");
  });

  it("cancels a web subscription first, and deletes nothing when Stripe refuses", async () => {
    const paying = await signedUp("paying@example.com", "Paying");
    await central(() =>
      getDb()
        .update(spaces)
        .set({ plan: "trialing", paidThrough: "stripe", stripeSubscription: "sub_123" })
        .where(eq(spaces.id, paying.space.id)),
    );
    const member = { ...paying.user, spaceId: paying.space.id };
    await expect(
      deleteAccount(member, "paying@example.com", {
        cancel: async () => {
          throw new Error("restricted key");
        },
      }),
    ).rejects.toMatchObject({ reason: "billing" });
    const still = await central(() => getDb().select().from(users).where(eq(users.id, paying.user.id)));
    expect(still).toHaveLength(1);

    const cancelled: string[] = [];
    await deleteAccount(member, "paying@example.com", { cancel: async (id) => void cancelled.push(id) });
    expect(cancelled).toEqual(["sub_123"]);
  });
});
