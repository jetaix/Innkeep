import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";
import { recordRequest } from "@/features/access/requests";
import { alertAccessRequest } from "@/features/access/notify";

export type AccessState = { status: "idle" | "sent" | "error"; message?: string };

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  /** A field people never see. Anything in it means a script filled the form. */
  company: z.string().max(0).optional(),
});

/**
 * Someone asks for access while sign-up is in beta. The address is kept in
 * the main database, where the operator approves it from the admin page (or
 * the host from Settings), and sent to the host's Telegram chat (the one the
 * cleaning messages use) so they hear of it. One of the two is enough for the
 * request to count; a failure of either is logged, never hidden.
 */
export async function requestAccess(input: unknown, locale: Locale): Promise<AccessState> {
  const t = MESSAGES[locale].marketing.access;
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { status: "error", message: t.invalid };

  const kept = await recordRequest(parsed.data.email, locale).catch((cause) => {
    console.error(`[access] Could not keep the request: ${reason(cause)}`);
    return false;
  });
  const told = await alertAccessRequest(parsed.data.email, locale).then(
    () => true,
    (cause) => {
      console.error(`[access] Telegram alert failed: ${reason(cause)}`);
      return false;
    },
  );
  return kept || told ? { status: "sent", message: t.sent } : { status: "error", message: t.failed };
}

const reason = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));
