import "server-only";
import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import PostalMime from "postal-mime";
import { appState, conversations, getDb, listings, messages, properties, reservations } from "@/db";
import { parseAirbnbMessageEmail } from "./airbnb-email";
import { type ForwardingConfirmation, readForwardingConfirmation } from "./gmail-confirmation";

/** Where the last Gmail forwarding code is kept, for Settings to show. */
export const CONFIRMATION_KEY = "inbox-forwarding-confirmation";

export type IngestResult =
  | { kind: "message"; conversationId: number; added: number }
  | { kind: "confirmation" }
  | { kind: "ignored"; reason: string };

/** The parts of an email Innkeep reads, from raw MIME (self-hosted) or from Resend's fields. */
export type InboundEmail = {
  from: string;
  replyTo: string | null;
  subject: string;
  text: string;
  template: string | null;
  receivedAt: number;
};

export async function readRawEmail(raw: string | ArrayBuffer | Uint8Array, receivedAt = Date.now()) {
  const email = await PostalMime.parse(raw);
  const header = (key: string) => email.headers.find((h) => h.key === key)?.value ?? null;
  const date = email.date ? Date.parse(email.date) : Number.NaN;
  return {
    from: email.from?.address ?? "",
    replyTo: email.replyTo?.[0]?.address ?? null,
    subject: email.subject ?? "",
    text: email.text ?? "",
    template: header("x-template"),
    receivedAt: Number.isFinite(date) ? date : receivedAt,
  } satisfies InboundEmail;
}

/** One message's key inside its conversation: the same message read twice is kept once. */
const messageKey = (author: string, text: string) =>
  `email:${createHash("sha256").update(`${author}\n${text}`).digest("hex").slice(0, 32)}`;

/** The property a listing number belongs to; with one property, that one. */
async function findProperty(listingId: string | null): Promise<number | null> {
  const db = getDb();
  if (listingId) {
    const listing = await db
      .select({ propertyId: listings.propertyId })
      .from(listings)
      .where(and(eq(listings.channel, "airbnb"), eq(listings.externalId, listingId)))
      .then((rows) => rows[0]);
    if (listing) return listing.propertyId;
  }
  const all = await db.select({ id: properties.id }).from(properties).limit(2);
  return all.length === 1 ? all[0].id : null;
}

/** The Airbnb stay with these dates, in this property when it is known. */
export async function findStay(
  propertyId: number | null,
  checkIn: string | null,
  checkOut: string | null,
): Promise<{ id: number; propertyId: number } | null> {
  if (!checkIn || !checkOut) return null;
  const found = await getDb()
    .select({ id: reservations.id, propertyId: reservations.propertyId })
    .from(reservations)
    .where(
      and(
        eq(reservations.source, "airbnb"),
        eq(reservations.kind, "reservation"),
        eq(reservations.checkIn, checkIn),
        eq(reservations.checkOut, checkOut),
        propertyId == null ? undefined : eq(reservations.propertyId, propertyId),
      ),
    )
    .limit(2);
  return found.length === 1 ? found[0] : null;
}

/**
 * Keeps one forwarded email in the current space: a guest message joins its
 * conversation (made on its first message), a Gmail forwarding code is kept
 * for Settings, and anything else is left alone.
 */
export async function ingestEmail(email: InboundEmail): Promise<IngestResult> {
  const db = getDb();
  const confirmation = readForwardingConfirmation(email);
  if (confirmation) {
    const value = JSON.stringify({
      ...confirmation,
      at: email.receivedAt,
    } satisfies ForwardingConfirmation & {
      at: number;
    });
    await db
      .insert(appState)
      .values({ key: CONFIRMATION_KEY, value })
      .onConflictDoUpdate({ target: appState.key, set: { value } });
    return { kind: "confirmation" };
  }

  const read = parseAirbnbMessageEmail(email);
  if (!read) return { kind: "ignored", reason: "Not a guest message from Airbnb" };

  const listed = await findProperty(read.listingId);
  const stay = await findStay(listed, read.checkIn, read.checkOut);
  const propertyId = stay?.propertyId ?? listed;
  if (propertyId == null) return { kind: "ignored", reason: "No property matches this listing" };

  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(conversations)
      .where(and(eq(conversations.source, "airbnb"), eq(conversations.externalThreadId, read.threadId)))
      .then((rows) => rows[0]);
    const conversation =
      existing ??
      (await tx
        .insert(conversations)
        .values({
          propertyId,
          source: "airbnb",
          guestName: read.guestName ?? "",
          externalThreadId: read.threadId,
          lastMessageAt: email.receivedAt,
        })
        .returning()
        .then((rows) => rows[0]));

    let added = 0;
    let unread = 0;
    for (const message of read.messages) {
      const inserted = await tx
        .insert(messages)
        .values({
          conversationId: conversation.id,
          direction: message.fromHost ? "out" : "in",
          body: message.text,
          original: message.original,
          author: message.author,
          sentAt: email.receivedAt,
          externalKey: messageKey(message.author, message.text),
        })
        .onConflictDoNothing()
        .returning({ id: messages.id });
      if (inserted.length) {
        added++;
        if (!message.fromHost) unread++;
      }
    }

    await tx
      .update(conversations)
      .set({
        guestName: read.guestName || conversation.guestName,
        replyTo: read.replyTo,
        reservationId: stay?.id ?? conversation.reservationId,
        checkIn: read.checkIn ?? conversation.checkIn,
        checkOut: read.checkOut ?? conversation.checkOut,
        unread: sql`${conversations.unread} + ${unread}`,
        lastMessageAt: sql`GREATEST(${conversations.lastMessageAt}, ${email.receivedAt})`,
      })
      .where(eq(conversations.id, conversation.id));
    return { kind: "message" as const, conversationId: conversation.id, added };
  });
}
