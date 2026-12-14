import { afterEach, describe, expect, it } from "vitest";
import { central, getDb, identities, users } from "@/db";
import { accountSecurity, regionOf } from "./security";

describe("regionOf", () => {
  it("reads a Supabase pooler's region, and nothing from any other server", () => {
    expect(regionOf("postgres://postgres.abcd:pw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres")).toBe(
      "eu-west-1",
    );
    expect(regionOf("postgres://u:p@db.example.com:5432/x")).toBeNull();
    expect(regionOf("not a url")).toBeNull();
    expect(regionOf(undefined)).toBeNull();
  });
});

describe("accountSecurity", () => {
  afterEach(() => {
    delete process.env.CLERK_SECRET_KEY;
    delete process.env.CLERK_PUBLISHABLE_KEY;
  });

  const member = async (email: string) =>
    central(() =>
      getDb()
        .insert(users)
        .values({ spaceId: 1, email, name: "Host", role: "admin", passwordHash: "x", createdAt: 0 })
        .returning()
        .then((rows) => rows[0]),
    );

  it("says the Innkeep keeps the door when Clerk is off, without asking Clerk", async () => {
    const user = await member("plain@example.com");
    const security = await accountSecurity(user.id, {
      lookup: () => {
        throw new Error("Clerk must not be asked");
      },
    });
    expect(security).toMatchObject({ provider: "innkeep", methods: [], data: { kind: "local" } });
  });

  it("lists Clerk's ways in for a member tied to a Clerk user", async () => {
    process.env.CLERK_SECRET_KEY = "sk_test";
    process.env.CLERK_PUBLISHABLE_KEY = "pk_test";
    const user = await member("clerk@example.com");
    await central(() =>
      getDb()
        .insert(identities)
        .values({ provider: "clerk", subject: "user_1", userId: user.id, createdAt: 0 }),
    );
    const security = await accountSecurity(user.id, {
      lookup: async (id) => {
        expect(id).toBe("user_1");
        return {
          emails: [{ address: "clerk@example.com", verified: true }],
          external: [
            { provider: "oauth_google", address: "clerk@gmail.com" },
            { provider: "oauth_github", address: null },
          ],
          password: false,
          twoFactor: false,
          lastSignInAt: 1_800_000_000_000,
        };
      },
    });
    expect(security.provider).toBe("clerk");
    expect(security.methods).toEqual([
      { kind: "email", address: "clerk@example.com", verified: true },
      { kind: "google", address: "clerk@gmail.com" },
    ]);
    expect(security.lastSignInAt).toBe(1_800_000_000_000);
  });

  it("still names Clerk when Clerk cannot be reached", async () => {
    process.env.CLERK_SECRET_KEY = "sk_test";
    process.env.CLERK_PUBLISHABLE_KEY = "pk_test";
    const user = await member("down@example.com");
    await central(() =>
      getDb()
        .insert(identities)
        .values({ provider: "clerk", subject: "user_2", userId: user.id, createdAt: 0 }),
    );
    const security = await accountSecurity(user.id, {
      lookup: async () => {
        throw new Error("down");
      },
    });
    expect(security).toMatchObject({ provider: "clerk", methods: [] });
  });
});
