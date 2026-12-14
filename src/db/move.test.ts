import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import postgres from "postgres";
import { connection, getDb, properties, reservations, reviews, SERVER_OPTIONS, spaceUrl } from "@/db";
import { migrateLegacy } from "./legacy";
import { copyDatabase } from "./move";

describe("moving from SQLite to Postgres", () => {
  it("copies every row, with its booleans, its fractions and its next id", async () => {
    const old = createClient({ url: ":memory:" });
    await migrateLegacy(old);
    await old.execute(
      "INSERT INTO properties (name, ical_token, created_at, cleaning_enabled) VALUES ('Loft', 't', 1797000000000, 0)",
    );
    await old.execute(
      "INSERT INTO reservations (property_id, source, check_in, check_out, created_at, amount) VALUES (1, 'airbnb', '2027-01-02', '2027-01-05', 1797000000000, 45000)",
    );
    await old.execute(
      "INSERT INTO reviews (property_id, source, external_key, author, rating, seen_at) VALUES (1, 'airbnb', 'k', 'Ann', 4.85, 1)",
    );
    // SQLite only checks foreign keys when asked: a row left without its parent stays behind.
    await old.execute("PRAGMA foreign_keys = OFF");
    await old.execute(
      "INSERT INTO reservations (property_id, source, check_in, check_out, created_at) VALUES (9, 'airbnb', '2027-02-02', '2027-02-05', 1)",
    );

    const lines: string[] = [];
    const counts = await copyDatabase(old, await connection(""), { log: (line) => lines.push(line) });
    expect(counts).toMatchObject({ properties: 1, reservations: 1, reviews: 1 });
    expect(lines).toEqual(["reservations: 1 rows left behind, their parent row no longer exists"]);

    const db = getDb();
    expect(
      await db.select({ cleaning: properties.cleaningEnabled, at: properties.createdAt }).from(properties),
    ).toEqual([{ cleaning: false, at: 1797000000000 }]);
    expect((await db.select({ amount: reservations.amount }).from(reservations))[0].amount).toBe(45000);
    expect((await db.select({ rating: reviews.rating }).from(reviews))[0].rating).toBe(4.85);
    const [added] = await db
      .insert(properties)
      .values({ name: "Second", icalToken: "u", createdAt: 1 })
      .returning({ id: properties.id });
    expect(added.id).toBe(2);

    await expect(copyDatabase(old, await connection(""))).rejects.toThrow("already has rows");
  });

  it("signs a space in with its own role on the same server", () => {
    expect(
      spaceUrl("postgresql://postgres.abcd:secret@pooler.supabase.com:6543/postgres", "space_3_ab", "p/w"),
    ).toBe("postgresql://space_3_ab.abcd:p%2Fw@pooler.supabase.com:6543/postgres");
    expect(spaceUrl("postgres://admin:x@localhost/innkeep", "space_4", "pw")).toBe(
      "postgres://space_4:pw@localhost/innkeep",
    );
  });

  it("sends one query at a time down each server connection, as Supabase's pooler needs", async () => {
    // Pipelined queries can hang forever in Supavisor's transaction mode (supabase/supavisor#1239).
    const sql = postgres("postgres://space_3.abcd:pw@localhost:1/postgres", SERVER_OPTIONS);
    expect(sql.options.max_pipeline).toBe(1);
    expect(sql.options.prepare).toBe(false);
    expect(sql.options.max).toBeGreaterThan(1);
    expect(sql.options.query_timeout).toBeLessThan(60);
    await sql.end();
  });
});
