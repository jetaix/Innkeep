import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, pushDevices } from "@/db";
import { LOCALES } from "@/i18n/config";
import { parse } from "@/lib/form";
import { EXPO_TOKEN, PUSH_SOUNDS } from "./compute";
import { refusal, removeWebhook, saveWebhook, type WebhookFailure } from "./webhook";

const device = z.object({
  token: z.string().trim().regex(EXPO_TOKEN),
  locale: z.enum(LOCALES).default("en"),
  // The sound picked in the app; an app from before the choice sends none and keeps the phone's own.
  sound: z.enum(PUSH_SOUNDS).default("default"),
});

/**
 * Keeps a phone's Expo push token, so it is told about new and cancelled
 * bookings. A phone that registers again (a new language, a new sound, someone
 * else signed in on it) replaces what was kept for it.
 */
export async function registerPushDevice(input: unknown, userId: number) {
  const { token, locale, sound } = parse(device, input);
  await getDb()
    .insert(pushDevices)
    .values({ token, userId, locale, sound, createdAt: Date.now() })
    .onConflictDoUpdate({ target: pushDevices.token, set: { userId, locale, sound } });
}

/** Stops telling a phone: the person turned it off, or signed out on it. Only their own phone. */
export async function forgetPushDevice(input: unknown, userId: number) {
  const { token } = parse(device.pick({ token: true }), input);
  await getDb()
    .delete(pushDevices)
    .where(and(eq(pushDevices.token, token), eq(pushDevices.userId, userId)));
}

const webhook = z.object({
  url: z.string().trim().min(1).max(2000),
  locale: z.enum(LOCALES).default("en"),
});

/**
 * Keeps the address new bookings are posted to, in the language its sentences
 * are to be written in. Answers what is wrong with the address when it is not
 * kept.
 */
export async function setWebhook(input: unknown): Promise<{ kept: boolean; failure: WebhookFailure | null }> {
  const { url, locale } = parse(webhook, input);
  const failure = await refusal(url);
  // A name that does not answer yet may be a machine not started: only an address that can never do is refused.
  if (failure && failure.kind !== "unreachable") return { kept: false, failure };
  await saveWebhook({ url, locale });
  return { kept: true, failure: null };
}

export { removeWebhook };
