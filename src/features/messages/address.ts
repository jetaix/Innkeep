import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The address a space's platform emails are forwarded to:
 * `m<space>-<20 hex>@<domain>`. The hex part is signed with the server's
 * secret, so the address cannot be guessed from the space's number, and a
 * forwarded email says by itself which space it is for.
 */
const local = (secret: string, spaceId: number) =>
  `m${spaceId}-${createHmac("sha256", secret).update(`innkeep-inbox-v1:${spaceId}`).digest("hex").slice(0, 20)}`;

export const inboxAddress = (secret: string, spaceId: number, domain: string) =>
  `${local(secret, spaceId)}@${domain.toLowerCase()}`;

/** The space an address is for, when it is one of ours and genuine; otherwise null. */
export function inboxSpace(secret: string, address: string, domain: string): number | null {
  const match = address
    .trim()
    .toLowerCase()
    .match(/^(m(\d{1,10})-[0-9a-f]{20})@(.+)$/);
  if (!match || match[3] !== domain.toLowerCase()) return null;
  const expected = Buffer.from(local(secret, Number(match[2])));
  const sent = Buffer.from(match[1]);
  return sent.length === expected.length && timingSafeEqual(sent, expected) ? Number(match[2]) : null;
}

/** The first of the addresses an email was delivered to that is one of ours. */
export function findInboxSpace(secret: string, recipients: string[], domain: string): number | null {
  for (const recipient of recipients) {
    const bare = (recipient.match(/<([^>]+)>/)?.[1] ?? recipient).trim();
    const id = inboxSpace(secret, bare, domain);
    if (id != null) return id;
  }
  return null;
}
