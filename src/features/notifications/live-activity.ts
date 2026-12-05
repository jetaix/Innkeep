import "server-only";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";
import { central, currentSpace, getDb, isDemo, liveActivityDevices, MAIN_STORE, users } from "@/db";
import { dayPlans } from "@/features/reservations/day";
import { getProperties, getStays } from "@/features/reservations/queries";
import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from "@/i18n/config";
import { createFormat } from "@/i18n/format";
import { MESSAGES } from "@/i18n/messages";
import { addDays, today } from "@/lib/dates";
import { parse } from "@/lib/form";
import { type ApnsMessage, apns, apnsConfigured, tokenGone } from "./apns";
import { APNS_TOKEN, type ApnsEvent, apnsBody, LIVE_LAYOUT, type TodayState, todayState } from "./live";

/**
 * The day's Live Activity on the phones that asked for it. Apple starts it
 * from a push on a day when a guest leaves or arrives, once the morning has
 * come; it is then updated as the day's bookings change, and ended when the
 * day is over or nobody moves any more.
 *
 * A started activity can only be updated or ended with a token the app hands
 * over the next time it is opened: until then it shows what it started with,
 * and iOS takes it off by itself after some hours.
 */

/** Not before this hour of the server's clock, the one `today()` reads: nobody wants it at midnight. */
const START_HOUR = 5;

type Device = typeof liveActivityDevices.$inferSelect;

/** The spaces whose phones are being sent to right now. */
const sending = new Set<string>();

const token = z.string().trim().regex(APNS_TOKEN);
const device = z.object({
  startToken: token,
  /** The token of the activity on screen, when the app sees one. */
  updateToken: token.nullable().default(null),
  generation: z.string().trim().min(1).max(200),
  shape: z.string().trim().min(1).max(200),
  layout: z.number().int().min(1),
  locale: z.enum(LOCALES).default("en"),
  sandbox: z.boolean().default(false),
});

/** Said to a phone that asks while this Innkeep has no key for Apple's push service. */
export class LiveActivityUnavailable extends Error {}

/**
 * Keeps what a phone needs to be sent the day's activity. It registers again
 * each time something changes: Apple's tokens, the app's version, or the
 * activity it has on screen, whose token lets the Innkeep update it.
 */
export async function registerLiveActivity(input: unknown, userId: number) {
  if (!apnsConfigured()) throw new LiveActivityUnavailable();
  const { startToken, updateToken, generation, shape, layout, locale, sandbox } = parse(device, input);
  const set = { updateToken, userId, locale, sandbox, generation, shape, layout };
  await getDb()
    .insert(liveActivityDevices)
    .values({ startToken, ...set, createdAt: Date.now() })
    .onConflictDoUpdate({ target: liveActivityDevices.startToken, set })
    .run();
  // With the token of the activity on screen, what changed since it started can be sent now.
  await sendTodayActivities().catch((error) => console.error("[innkeep] Live Activity failed", error));
}

/** Stops the day's activity on a phone: the person turned it off, or signed out. Only their own phone. */
export async function forgetLiveActivity(input: unknown, userId: number) {
  const { startToken } = parse(device.pick({ startToken: true }), input);
  const db = getDb();
  const mine = and(eq(liveActivityDevices.startToken, startToken), eq(liveActivityDevices.userId, userId));
  const kept = await db.select().from(liveActivityDevices).where(mine).get();
  if (!kept) return;
  const last = lastSent(kept);
  if (kept.updateToken && last && apnsConfigured()) {
    // Best effort: the one on screen goes too.
    await apns.send([message("end", kept, kept.updateToken, last)]).catch(() => undefined);
  }
  await db.delete(liveActivityDevices).where(mine).run();
}

const lastSent = (kept: Device): TodayState | null => {
  try {
    return kept.sent ? (JSON.parse(kept.sent) as TodayState | null) : null;
  } catch {
    return null;
  }
};

function message(
  event: ApnsEvent,
  kept: Device,
  to: string,
  state: TodayState,
  staleAt?: number,
): ApnsMessage {
  return { token: to, sandbox: kept.sandbox, body: apnsBody(event, kept, state, Date.now(), staleAt) };
}

/** Only the space's admins see the bookings: a phone of someone removed, or now a visitor, is forgotten. */
async function forgetFormerAdmins() {
  const spaceId = currentSpace()?.id;
  if (spaceId == null) return;
  const admins = await central(() =>
    getDb()
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.spaceId, spaceId), eq(users.role, "admin")))
      .all(),
  );
  await getDb()
    .delete(liveActivityDevices)
    .where(
      notInArray(
        liveActivityDevices.userId,
        admins.map((admin) => admin.id),
      ),
    )
    .run();
}

/** Today's departures and arrivals at every place, worded for each language asked. */
async function statesToday(now: string, locales: Locale[]) {
  const plans = dayPlans({
    today: now,
    properties: await getProperties(),
    // A stay that ends today is its departure.
    stays: await getStays(addDays(now, -1)),
    schedule: [],
  });
  return new Map(
    locales.map((locale) => [
      locale,
      todayState(
        plans,
        MESSAGES[locale].notifications.live,
        createFormat(locale).date(now, { weekday: "short", day: "numeric", month: "short" }),
      ),
    ]),
  );
}

/**
 * Starts, updates or ends the day's activity on every phone of this space,
 * as each needs. Answers how many pushes Apple took.
 */
export async function sendTodayActivities(at: Date = new Date()): Promise<{ sent: number }> {
  const space = currentSpace()?.store ?? MAIN_STORE;
  if (!apnsConfigured() || (await isDemo()) || sending.has(space)) return { sent: 0 };
  sending.add(space);
  try {
    const db = getDb();
    await forgetFormerAdmins();
    const devices = (await db.select().from(liveActivityDevices).all()).filter(
      (kept) => kept.layout === LIVE_LAYOUT,
    );
    if (devices.length === 0) return { sent: 0 };

    const now = today();
    const localeOf = (kept: Device) => (isLocale(kept.locale) ? kept.locale : DEFAULT_LOCALE);
    const states = await statesToday(now, [...new Set(devices.map(localeOf))]);
    // Past midnight the day's activity says yesterday: iOS dims it from then on.
    const midnight = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1).getTime();

    /** Each push, and what to keep for its phone once Apple has taken it. */
    const work: { kept: Device; to: "start" | "update"; push: ApnsMessage; keep: Partial<Device> }[] = [];
    for (const kept of devices) {
      const state = states.get(localeOf(kept)) ?? null;
      const wording = JSON.stringify(state);
      const last = lastSent(kept);
      if (kept.day !== now) {
        // Yesterday's, where the Innkeep can still reach it, makes room for today's.
        if (kept.updateToken && last) {
          work.push({
            kept,
            to: "update",
            push: message("end", kept, kept.updateToken, last),
            keep: { updateToken: null },
          });
        }
        if (state && at.getHours() >= START_HOUR) {
          work.push({
            kept,
            to: "start",
            push: message("start", kept, kept.startToken, state, midnight),
            keep: { day: now, sent: wording, updateToken: null },
          });
        }
      } else if (wording !== kept.sent && kept.updateToken && state) {
        work.push({
          kept,
          to: "update",
          push: message("update", kept, kept.updateToken, state, midnight),
          keep: { sent: wording },
        });
      } else if (wording !== kept.sent && kept.updateToken && last) {
        // Nobody leaves or arrives any more: a cancellation emptied the day.
        work.push({
          kept,
          to: "update",
          push: message("end", kept, kept.updateToken, last),
          keep: { sent: wording, updateToken: null },
        });
      }
    }
    if (work.length === 0) return { sent: 0 };

    const answers = await apns.send(work.map((item) => item.push));
    let sent = 0;
    const gone = new Set<number>();
    for (const [index, item] of work.entries()) {
      const answer = answers[index];
      const row = eq(liveActivityDevices.id, item.kept.id);
      if (answer?.status === 200) {
        sent += 1;
        if (!gone.has(item.kept.id)) await db.update(liveActivityDevices).set(item.keep).where(row).run();
      } else if (answer && tokenGone(answer)) {
        if (item.to === "start") {
          // The app was removed, or Live Activities turned off for it.
          gone.add(item.kept.id);
          await db.delete(liveActivityDevices).where(row).run();
        } else {
          // The activity is over on the phone.
          await db.update(liveActivityDevices).set({ updateToken: null }).where(row).run();
        }
      } else {
        // Anything else is tried again on the next run.
        console.error("[innkeep] Apple refused a Live Activity push", answer?.status, answer?.reason);
      }
    }
    return { sent };
  } finally {
    sending.delete(space);
  }
}
