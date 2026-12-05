import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, pushDevices } from "@/db";
import { LOCALES } from "@/i18n/config";
import { parse } from "@/lib/form";
import { EXPO_TOKEN } from "./compute";

const device = z.object({
  token: z.string().trim().regex(EXPO_TOKEN),
  locale: z.enum(LOCALES).default("en"),
});

/**
 * Keeps a phone's Expo push token, so it is told about new and cancelled
 * bookings. A phone that registers again (a new language, someone else signed
 * in on it) replaces what was kept for it.
 */
export async function registerPushDevice(input: unknown, userId: number) {
  const { token, locale } = parse(device, input);
  await getDb()
    .insert(pushDevices)
    .values({ token, userId, locale, createdAt: Date.now() })
    .onConflictDoUpdate({ target: pushDevices.token, set: { userId, locale } })
    .run();
}

/** Stops telling a phone: the person turned it off, or signed out on it. Only their own phone. */
export async function forgetPushDevice(input: unknown, userId: number) {
  const { token } = parse(device.pick({ token: true }), input);
  await getDb()
    .delete(pushDevices)
    .where(and(eq(pushDevices.token, token), eq(pushDevices.userId, userId)))
    .run();
}
