import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  central,
  getDb,
  MAIN_STORE,
  properties,
  reservations,
  spaces,
  users,
  withData,
  withSpace,
} from "@/db";
import { findMemberByEmail } from "./queries";
import { passwordFits } from "./password";
import { HostAccountError, prepareReviewAccount, REVIEW_EMAIL } from "./review";

const inReviewSpace = async <T>(work: () => Promise<T>) => {
  const member = await findMemberByEmail(REVIEW_EMAIL);
  const space = await central(() =>
    getDb()
      .select()
      .from(spaces)
      .where(eq(spaces.id, member?.spaceId ?? -1))
      .then((rows) => rows[0]),
  );
  if (!space) throw new Error("no review space");
  return withData("real", () => withSpace(space, work));
};
const names = () =>
  inReviewSpace(async () =>
    (await getDb().select({ name: properties.name }).from(properties)).map((row) => row.name),
  );

describe("the review account", () => {
  it("is an admin in a space of its own, filled with sample data", async () => {
    // The host's own data, which the review account must never see.
    await getDb().insert(properties).values({ name: "The host's flat", icalToken: "t", createdAt: 0 });

    const made = await prepareReviewAccount({ email: REVIEW_EMAIL, password: "first review password" });
    expect(made.created).toBe(true);

    const member = await findMemberByEmail(REVIEW_EMAIL);
    expect(member?.role).toBe("admin");
    expect(passwordFits("first review password", member?.passwordHash ?? "")).toBe(true);
    const space = await central(() =>
      getDb()
        .select()
        .from(spaces)
        .where(eq(spaces.id, made.spaceId))
        .then((rows) => rows[0]),
    );
    expect(space?.store).not.toBe(MAIN_STORE);

    expect(await names()).toEqual(["Canal Loft", "Pine Cabin", "Harbour Studio"]);
    const named = await inReviewSpace(async () =>
      (await getDb().select({ guest: reservations.guestName }).from(reservations)).filter((row) => row.guest),
    );
    expect(named.length).toBeGreaterThan(0);
  });

  it("takes the new password and starts again from the sample data when run again", async () => {
    await inReviewSpace(() =>
      getDb().insert(properties).values({ name: "A reviewer's test", icalToken: "r", createdAt: 1 }),
    );

    const again = await prepareReviewAccount({ email: REVIEW_EMAIL, password: "second review password" });
    expect(again.created).toBe(false);

    const accounts = await central(() => getDb().select().from(users).where(eq(users.email, REVIEW_EMAIL)));
    expect(accounts).toHaveLength(1);
    expect(passwordFits("second review password", accounts[0].passwordHash)).toBe(true);
    expect(passwordFits("first review password", accounts[0].passwordHash)).toBe(false);
    expect(await names()).toEqual(["Canal Loft", "Pine Cabin", "Harbour Studio"]);
  });

  it("never fills the host's own space", async () => {
    const host = await central(() =>
      getDb()
        .insert(spaces)
        .values({ name: "Host", store: MAIN_STORE, createdAt: 0 })
        .returning()
        .then((rows) => rows[0]),
    );
    await central(() =>
      getDb().insert(users).values({
        spaceId: host.id,
        email: "owner@example.com",
        name: "Owner",
        role: "admin",
        passwordHash: "x",
        createdAt: 0,
      }),
    );
    await expect(
      prepareReviewAccount({ email: "owner@example.com", password: "a long enough password" }),
    ).rejects.toBeInstanceOf(HostAccountError);
    expect((await getDb().select({ name: properties.name }).from(properties)).map((r) => r.name)).toEqual([
      "The host's flat",
    ]);
  });

  it("refuses a short password", async () => {
    await expect(prepareReviewAccount({ email: REVIEW_EMAIL, password: "short" })).rejects.toThrow();
  });
});
