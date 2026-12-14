import "server-only";
import { central } from "@/db";
import { getTelegramChat, rememberMovedChat } from "@/features/cleaning/telegram-chat";
import { telegramLocale } from "@/features/cleaning/notify";
import { isLocale, type Locale } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";
import { sendTelegram } from "@/lib/telegram";

/**
 * Telling people about early access: the operator on Telegram when someone
 * asks, and the person by email once they are approved.
 */

const origin = () => process.env.APP_URL?.replace(/\/$/, "") || null;

/**
 * Where the operator's alerts go: the same chat as the cleaning messages,
 * including the new number Telegram gave it when the group became a
 * supergroup. Read from the main database, whoever is asking.
 */
const operatorChat = () => central(() => getTelegramChat());

const send = async (text: string) => {
  const chat = await operatorChat();
  // `sendTelegram` says what is missing when there is no chat.
  await sendTelegram(text, chat?.id ?? null, (from, to) => central(() => rememberMovedChat(from, to)));
};

/** Tells the operator on Telegram that someone asked for access. Throws with Telegram's reason. */
export async function alertAccessRequest(email: string, locale: Locale) {
  const m = MESSAGES[telegramLocale()].marketing.access;
  const link = origin() ? `${origin()}/admin` : null;
  await send(m.alert(email, locale, link));
}

/** A real message to the operator's chat, from the admin page. */
export async function testAccessAlert(): Promise<{ sent: boolean; error: string | null }> {
  try {
    await send(MESSAGES[telegramLocale()].marketing.access.test);
    return { sent: true, error: null };
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : String(cause);
    console.error(`[access] Telegram test failed: ${error}`);
    return { sent: false, error };
  }
}

/**
 * Approval emails go out through Resend when `EMAIL_FROM` (an address on a
 * domain verified for sending, e.g. `Innkeep <bonjour@innkeep.club>`) and a
 * key allowed to send are set: `RESEND_SEND_API_KEY`, or else
 * `RESEND_API_KEY` when that one has full access. Off otherwise: the operator
 * then writes to the person themselves.
 */
const sendingKey = () => process.env.RESEND_SEND_API_KEY || process.env.RESEND_API_KEY;

export const approvalEmailOn = () => Boolean(sendingKey() && process.env.EMAIL_FROM);

/** Tells an approved person they can sign up, in the language they asked in. Throws with Resend's reason. */
export async function sendApprovalEmail(
  to: string,
  language: string,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const key = sendingKey();
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("Set RESEND_SEND_API_KEY and EMAIL_FROM");
  const locale: Locale = isLocale(language) ? language : "en";
  const m = MESSAGES[locale].marketing.access.email;
  const link = `${origin() ?? "https://innkeep.club"}/signup`;
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject: m.subject, text: m.body(link) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(answer?.message ?? `Resend answered ${response.status}`);
  }
}
