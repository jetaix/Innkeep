/**
 * When a host adds their Innkeep address as a forwarding address, Gmail sends
 * that address a confirmation code, which the host types back into Gmail.
 * Innkeep keeps it to show it; it never confirms anything itself.
 */
export type ForwardingConfirmation = { code: string; link: string | null; mailbox: string | null };

export function readForwardingConfirmation(email: {
  from: string;
  subject: string;
  text: string;
}): ForwardingConfirmation | null {
  if (!/forwarding-noreply@google\.com/i.test(email.from)) return null;
  const code =
    email.subject.match(/\((?:#|n°\s*|nº\s*)?(\d{6,12})\)/i)?.[1] ?? email.text.match(/\b(\d{9})\b/)?.[1];
  if (!code) return null;
  return {
    code,
    link: email.text.match(/https:\/\/mail(?:-settings)?\.google\.com\/mail\/[^\s<>"\]]+/)?.[0] ?? null,
    mailbox: email.subject.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] ?? null,
  };
}
