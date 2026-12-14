import { eq } from "drizzle-orm";
import { z } from "zod";
import { conversations, getDb, messages } from "@/db";
import { parse } from "@/lib/form";

/** Changes to guest conversations. Called by the API; no framework in here. */

/** The host has read the conversation. */
export async function markRead(id: number) {
  await getDb().update(conversations).set({ unread: 0 }).where(eq(conversations.id, id));
}

/**
 * The host's reply, as handed to their mail app to send to the platform's
 * reply address. Innkeep cannot see it leave, so it keeps it as theirs to send.
 */
export async function addReply(id: number, input: unknown) {
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(5000) }), input);
  const db = getDb();
  const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
  if (!conversation?.replyTo) return null;
  const sentAt = Date.now();
  await db.transaction(async (tx) => {
    await tx.insert(messages).values({
      conversationId: id,
      direction: "out",
      body,
      delivery: "email",
      sentAt,
      externalKey: `reply:${sentAt}`,
    });
    await tx.update(conversations).set({ unread: 0, lastMessageAt: sentAt }).where(eq(conversations.id, id));
  });
  return { replyTo: conversation.replyTo };
}
