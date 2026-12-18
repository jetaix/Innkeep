import "server-only";

/**
 * Replies sent by Innkeep itself, through Resend, instead of the host's mail
 * app. Off unless RESEND_API_KEY and REPLY_FROM_EMAIL are set: REPLY_FROM_EMAIL
 * is an address on a domain Resend can send from, like
 * `Innkeep <messages@innkeep.club>`. Without them the reply opens the host's
 * mail app, as before.
 */
export function replySender(): { apiKey: string; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.REPLY_FROM_EMAIL?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

export type OutgoingReply = {
  from: string;
  /** The platform's address for this conversation, e.g. `<token>@reply.airbnb.com`. */
  to: string;
  /** Where an answer or a bounce notice comes back: the space's Innkeep address, when there is one. */
  replyTo: string | null;
  subject: string;
  text: string;
  /** The same reply asked twice (a retry) is sent once. */
  idempotencyKey: string;
};

/** Sends one reply with Resend's API; throws when Resend refuses it. */
export async function sendReply(
  apiKey: string,
  reply: OutgoingReply,
  fetcher: typeof fetch = fetch,
): Promise<{ id: string }> {
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": reply.idempotencyKey,
    },
    body: JSON.stringify({
      from: reply.from,
      to: [reply.to],
      ...(reply.replyTo ? { reply_to: reply.replyTo } : {}),
      subject: reply.subject,
      text: reply.text,
    }),
  });
  const answer = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!response.ok || !answer.id) {
    throw new Error(
      `Resend refused the reply (${response.status}${answer.message ? `: ${answer.message}` : ""})`,
    );
  }
  return { id: answer.id };
}
