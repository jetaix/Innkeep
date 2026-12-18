import { eq } from "drizzle-orm";
import { z } from "zod";
import { conversations, currentSpace, getDb, messages } from "@/db";
import { serverSecret } from "@/features/members/secret";
import { parse } from "@/lib/form";
import { inboxAddress } from "./address";
import { inboxDomain } from "./queries";
import { replySender, sendReply } from "./send";

/** Changes to guest conversations. Called by the API; no framework in here. */

/** The host has read the conversation. */
export async function markRead(id: number) {
  await getDb().update(conversations).set({ unread: 0 }).where(eq(conversations.id, id));
}

/** Resend did not take the reply: nothing is kept, so the host can try again. */
export class ReplyNotSent extends Error {
  name = "ReplyNotSent";
}

/**
 * The host's reply to the platform's reply address. When Innkeep can send
 * email (see `replySender`), it sends it itself and keeps it as sent;
 * otherwise it is handed to the host's mail app, and Innkeep, which cannot
 * see it leave, keeps it as theirs to send.
 */
export async function addReply(
  id: number,
  input: unknown,
  send: typeof sendReply = sendReply,
): Promise<{ sent: true } | { sent: false; replyTo: string } | null> {
  const { body } = parse(z.object({ body: z.string().trim().min(1).max(5000) }), input);
  const db = getDb();
  const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
  if (!conversation?.replyTo) return null;
  const sentAt = Date.now();
  const sender = replySender();
  if (sender) {
    const domain = inboxDomain();
    try {
      await send(sender.apiKey, {
        from: sender.from,
        to: conversation.replyTo,
        replyTo: domain ? inboxAddress(await serverSecret(), currentSpace()?.id ?? 0, domain) : null,
        subject: conversation.guestName ? `Re: ${conversation.guestName}` : "Re:",
        text: body,
        idempotencyKey: `innkeep-reply-${currentSpace()?.id ?? 0}-${id}-${sentAt}`,
      });
    } catch (error) {
      console.error(error);
      throw new ReplyNotSent("The reply could not be sent.");
    }
  }
  await db.transaction(async (tx) => {
    await tx.insert(messages).values({
      conversationId: id,
      direction: "out",
      body,
      delivery: sender ? "sent" : "email",
      sentAt,
      externalKey: `reply:${sentAt}`,
    });
    await tx.update(conversations).set({ unread: 0, lastMessageAt: sentAt }).where(eq(conversations.id, id));
  });
  return sender ? { sent: true } : { sent: false, replyTo: conversation.replyTo };
}
