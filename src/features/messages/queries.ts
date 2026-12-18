import "server-only";
import { asc, desc, eq, sum } from "drizzle-orm";
import { appState, conversations, currentSpace, getDb, messages, properties, reservations } from "@/db";
import { serverSecret } from "@/features/members/secret";
import { inboxAddress } from "./address";
import type { ForwardingConfirmation } from "./gmail-confirmation";
import { CONFIRMATION_KEY } from "./ingest";
import { replySender } from "./send";

/** The domain forwarded emails are received at; unset switches guest messages off. */
export const inboxDomain = () => process.env.INBOUND_EMAIL_DOMAIN?.trim().toLowerCase() || null;

export type ConversationSummary = {
  id: number;
  source: string;
  guestName: string;
  propertyName: string;
  checkIn: string | null;
  checkOut: string | null;
  unread: number;
  lastMessageAt: number;
  /** The newest message, to show under the name. */
  last: { body: string; direction: "in" | "out" } | null;
};

/** Every conversation, newest first, each with its last message. */
export async function getConversations(): Promise<ConversationSummary[]> {
  const db = getDb();
  const rows = await db
    .select({
      conversation: conversations,
      propertyName: properties.name,
      stayIn: reservations.checkIn,
      stayOut: reservations.checkOut,
    })
    .from(conversations)
    .innerJoin(properties, eq(properties.id, conversations.propertyId))
    .leftJoin(reservations, eq(reservations.id, conversations.reservationId))
    .orderBy(desc(conversations.lastMessageAt));
  const all = await db
    .select({ conversationId: messages.conversationId, body: messages.body, direction: messages.direction })
    .from(messages)
    .orderBy(asc(messages.sentAt), asc(messages.id));
  const last = new Map(all.map((message) => [message.conversationId, message]));
  return rows.map(({ conversation, propertyName, stayIn, stayOut }) => {
    const message = last.get(conversation.id);
    return {
      id: conversation.id,
      source: conversation.source,
      guestName: conversation.guestName,
      propertyName,
      checkIn: stayIn ?? conversation.checkIn,
      checkOut: stayOut ?? conversation.checkOut,
      unread: conversation.unread,
      lastMessageAt: conversation.lastMessageAt,
      last: message ? { body: message.body, direction: message.direction } : null,
    };
  });
}

/** One conversation with its messages, oldest first; null when there is none. */
export async function getConversation(id: number) {
  const db = getDb();
  const summary = (await getConversations()).find((conversation) => conversation.id === id);
  if (!summary) return null;
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id));
  const thread = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.sentAt), asc(messages.id));
  return {
    ...summary,
    replyTo: row.replyTo,
    /** True when Innkeep sends the reply itself; false hands it to the host's mail app. */
    sendsReplies: replySender() != null,
    reservationId: row.reservationId,
    externalThreadId: row.externalThreadId,
    messages: thread.map((message) => ({
      id: message.id,
      direction: message.direction,
      author: message.author,
      body: message.body,
      original: message.original,
      delivery: message.delivery,
      sentAt: message.sentAt,
    })),
  };
}

export type InboxSetup = {
  /** False when this Innkeep receives no email (no INBOUND_EMAIL_DOMAIN). */
  enabled: boolean;
  /** Where the host forwards the platforms' emails. */
  address: string | null;
  /** The last code Gmail sent to confirm forwarding, while it is recent. */
  confirmation: (ForwardingConfirmation & { at: number }) | null;
};

const CONFIRMATION_SHOWN_MS = 7 * 24 * 3600_000;

export async function getInboxSetup(): Promise<InboxSetup> {
  const domain = inboxDomain();
  if (!domain) return { enabled: false, address: null, confirmation: null };
  const spaceId = currentSpace()?.id ?? 0;
  const [kept] = await getDb().select().from(appState).where(eq(appState.key, CONFIRMATION_KEY));
  const confirmation = kept ? (JSON.parse(kept.value) as InboxSetup["confirmation"]) : null;
  return {
    enabled: true,
    address: inboxAddress(await serverSecret(), spaceId, domain),
    confirmation: confirmation && Date.now() - confirmation.at < CONFIRMATION_SHOWN_MS ? confirmation : null,
  };
}

/** How many guest messages are not read yet, across every conversation. */
export async function unreadMessages(): Promise<number> {
  const [row] = await getDb()
    .select({ total: sum(conversations.unread) })
    .from(conversations);
  return Number(row?.total ?? 0);
}
