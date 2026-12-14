import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { InboundEmail } from "./ingest";

/**
 * Emails reach Innkeep in one of two ways, both off until configured:
 *
 * - Resend (the hosted Innkeep): Resend receives mail at INBOUND_EMAIL_DOMAIN
 *   and posts `email.received` to /api/inbound/resend, signed with
 *   RESEND_WEBHOOK_SECRET. The event carries no body, so the email is then read
 *   with RESEND_API_KEY.
 * - Any other mail service or script (self-hosted): it posts the raw email to
 *   /api/inbound/email?to=<address> with `Authorization: Bearer $INBOUND_EMAIL_SECRET`.
 */

/** Resend signs its webhooks the Svix way: HMAC-SHA256 of "id.timestamp.body", base64. */
export function verifyResendSignature(
  secret: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  now = Date.now(),
): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) return false;
  // Five minutes either way, as Svix allows, so an old request cannot be replayed.
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = Buffer.from(
    createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64"),
  );
  return signature.split(" ").some((part) => {
    const sent = Buffer.from(part.replace(/^v1,/, ""));
    return sent.length === expected.length && timingSafeEqual(sent, expected);
  });
}

type ReceivedEmail = {
  from?: string;
  to?: string[];
  received_for?: string[];
  reply_to?: string[] | string | null;
  subject?: string;
  text?: string | null;
  headers?: Record<string, string> | { name: string; value: string }[] | null;
  created_at?: string;
};

/** Reads one received email from Resend's API: its recipients and the parts Innkeep reads. */
export async function fetchResendEmail(
  id: string,
  apiKey: string,
  fetcher: typeof fetch = fetch,
): Promise<{ recipients: string[]; email: InboundEmail }> {
  const response = await fetcher(`https://api.resend.com/emails/receiving/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) throw new Error(`Resend answered ${response.status} for email ${id}`);
  const received = (await response.json()) as ReceivedEmail;
  const header = (name: string): string | null => {
    const all = received.headers;
    if (!all) return null;
    if (Array.isArray(all)) return all.find((h) => h.name.toLowerCase() === name)?.value ?? null;
    const key = Object.keys(all).find((k) => k.toLowerCase() === name);
    return key ? all[key] : null;
  };
  const replyTo = Array.isArray(received.reply_to) ? received.reply_to[0] : received.reply_to;
  const created = received.created_at ? Date.parse(received.created_at) : Number.NaN;
  return {
    // Envelope recipients first: a forwarded email still says "To: the host".
    recipients: [...(received.received_for ?? []), ...(received.to ?? [])],
    email: {
      from: received.from ?? "",
      replyTo: replyTo ?? header("reply-to"),
      subject: received.subject ?? "",
      text: received.text ?? "",
      template: header("x-template"),
      receivedAt: Number.isFinite(created) ? created : Date.now(),
    },
  };
}
