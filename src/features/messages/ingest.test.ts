import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

process.env.DATA_DIR = ":memory:";
vi.mock("server-only", () => ({}));

import { appState, conversations, getDb, listings, messages, properties, reservations } from "@/db";
import { FRENCH, rawEmail } from "./fixtures";
import { CONFIRMATION_KEY, ingestEmail, readRawEmail } from "./ingest";

describe("ingestEmail", () => {
  let flat: number;
  let stay: number;

  beforeAll(async () => {
    const db = getDb();
    const add = async (name: string) =>
      (
        await db.insert(properties).values({ name, title: name, icalToken: name, createdAt: 0 }).returning()
      )[0].id;
    flat = await add("T2");
    const other = await add("Studio");
    await db.insert(listings).values([
      { propertyId: flat, channel: "airbnb", externalId: "9876543210" },
      { propertyId: other, channel: "airbnb", externalId: "111" },
    ]);
    const [row] = await db
      .insert(reservations)
      .values({
        propertyId: flat,
        source: "airbnb",
        externalUid: "x",
        checkIn: "2027-01-10",
        checkOut: "2027-01-13",
        createdAt: 0,
      })
      .returning();
    stay = row.id;
  });

  it("files a guest's message under its conversation and stay, once", async () => {
    const first = await ingestEmail(await readRawEmail(rawEmail()));
    expect(first).toMatchObject({ kind: "message", added: 1 });
    // Gmail may forward the same email twice; a later digest adds only what is new.
    await ingestEmail(await readRawEmail(rawEmail()));
    const later = FRENCH.replace("Hi! Can we drop the bags at noon?", "Merci !").replace(
      /\n {3}\n {3}Traduit[^\n]*\n {3}\n {3}Hallo[^\n]*/,
      "",
    );
    expect(
      await ingestEmail(await readRawEmail(rawEmail(later, "Mon, 14 Dec 2026 10:00:00 +0100"))),
    ).toMatchObject({
      kind: "message",
      added: 1,
    });

    const db = getDb();
    const [conversation] = await db.select().from(conversations);
    expect(conversation).toMatchObject({
      propertyId: flat,
      source: "airbnb",
      guestName: "Clara",
      externalThreadId: "1234567890",
      replyTo: "abc123@reply.airbnb.com",
      reservationId: stay,
      unread: 2,
      lastMessageAt: Date.parse("2026-12-14T09:00:00Z"),
    });
    const thread = await db.select().from(messages).where(eq(messages.conversationId, conversation.id));
    expect(thread.map((m) => [m.direction, m.author, m.body, m.original])).toEqual([
      [
        "in",
        "Clara",
        "Hi! Can we drop the bags at noon?",
        "Hallo! Können wir die Taschen um 12 Uhr abstellen?",
      ],
      ["in", "Clara", "Merci !", null],
    ]);
  });

  it("keeps Gmail's forwarding code and ignores other emails", async () => {
    const confirmation = [
      "From: Gmail Team <forwarding-noreply@google.com>",
      "Subject: (#123456789) Gmail Forwarding Confirmation - Receive Mail from host@gmail.com",
      "Content-Type: text/plain",
      "",
      "https://mail-settings.google.com/mail/vf-abc",
    ].join("\r\n");
    expect(await ingestEmail(await readRawEmail(confirmation))).toEqual({ kind: "confirmation" });
    const [kept] = await getDb().select().from(appState).where(eq(appState.key, CONFIRMATION_KEY));
    expect(JSON.parse(kept.value)).toMatchObject({ code: "123456789", mailbox: "host@gmail.com" });

    const other = await ingestEmail(await readRawEmail("From: news@example.com\r\nSubject: Hi\r\n\r\nHello"));
    expect(other.kind).toBe("ignored");
  });
});
