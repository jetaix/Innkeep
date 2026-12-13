import "server-only";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";
import { central, currentSpace, getDb, isDemo, liveActivityDevices, MAIN_STORE, users } from "@/db";
import { dayPlans } from "@/features/reservations/day";
import { getProperties, getStays } from "@/features/reservations/queries";
import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from "@/i18n/config";
import { createFormat } from "@/i18n/format";
import { MESSAGES } from "@/i18n/messages";
import { getCleaning } from "@/features/cleaning/queries";
import { addDays } from "@/lib/dates";
import { parse } from "@/lib/form";
import { type ApnsMessage, apns, apnsConfigured, tokenGone } from "./apns";
import { digestTimeZone } from "./digest";
import {
  APNS_TOKEN,
  type ApnsEvent,
  apnsBody,
  asLayout1,
  type CleaningPlan,
  eveState,
  instantOf,
  LIVE_LAYOUTS,
  type LiveLayout,
  type LiveState,
  type TodayState,
  todayState,
  wallClock,
} from "./live";

/**
 * The Live Activity on the phones that asked for it. Apple starts it from a
 * push: in the morning of a day when a guest leaves or arrives, with the day's
 * moves, and the evening before a departure, with tomorrow's cleanings. It is
 * then updated as moves pass and bookings or cleanings change, and ended once
 * the day's last move has passed or the next morning has come.
 *
 * A started activity can only be updated or ended with a token the app hands
 * over the next time it is opened: until then it shows what it started with,
 * its times counting on by themselves, and iOS takes it off after some hours.
 */

/**
 * The host's hours, in the summaries' time zone (NOTIFY_TIME_ZONE): the day's moves
 * are put up from 8:00, and tomorrow's cleanings from 18:00 on the eve of a departure.
 * iOS keeps an activity live for 8 hours, and 4 more dimmed on the Lock Screen.
 */
const START_HOUR = 8;
const EVE_HOUR = 18;
/** How long the day's activity stays on the Lock Screen once every move has passed. */
const LINGER_MS = 60 * 60 * 1000;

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
    .onConflictDoUpdate({ target: liveActivityDevices.startToken, set });
  // With the token of the activity on screen, what changed since it started can be sent now.
  await sendTodayActivities().catch((error) => console.error("[innkeep] Live Activity failed", error));
}

/** Stops the day's activity on a phone: the person turned it off, or signed out. Only their own phone. */
export async function forgetLiveActivity(input: unknown, userId: number) {
  const { startToken } = parse(device.pick({ startToken: true }), input);
  const db = getDb();
  const mine = and(eq(liveActivityDevices.startToken, startToken), eq(liveActivityDevices.userId, userId));
  const kept = await db
    .select()
    .from(liveActivityDevices)
    .where(mine)
    .then((rows) => rows[0]);
  if (!kept) return;
  const last = lastSent(kept);
  if (kept.updateToken && last && apnsConfigured()) {
    // Best effort: the one on screen goes too.
    await apns.send([message("end", kept, kept.updateToken, last)]).catch(() => undefined);
  }
  await db.delete(liveActivityDevices).where(mine);
}

const lastSent = (kept: Device): LiveState | null => {
  try {
    return kept.sent ? (JSON.parse(kept.sent) as LiveState | null) : null;
  } catch {
    return null;
  }
};

function message(
  event: ApnsEvent,
  kept: Device,
  to: string,
  state: LiveState,
  staleAt?: number,
  dismissAt?: number,
): ApnsMessage {
  return {
    token: to,
    sandbox: kept.sandbox,
    body: apnsBody(event, kept, state, Date.now(), staleAt, dismissAt),
  };
}

/** Only the space's admins see the bookings: a phone of someone removed, or now a visitor, is forgotten. */
async function forgetFormerAdmins() {
  const spaceId = currentSpace()?.id;
  if (spaceId == null) return;
  const admins = await central(() =>
    getDb()
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.spaceId, spaceId), eq(users.role, "admin"))),
  );
  await getDb()
    .delete(liveActivityDevices)
    .where(
      notInArray(
        liveActivityDevices.userId,
        admins.map((admin) => admin.id),
      ),
    );
}

/** A phone's language, and the layout its app draws. */
const versionOf = (kept: Device) =>
  `${isLocale(kept.locale) ? kept.locale : DEFAULT_LOCALE}:${kept.layout}` as `${Locale}:${LiveLayout}`;

/**
 * What the activity says for each language and layout asked: the day's moves, and
 * the evening before a departure, tomorrow's cleanings.
 */
async function states(date: string, minute: number, versions: string[]) {
  const zone = digestTimeZone();
  const tomorrow = addDays(date, 1);
  const properties = await getProperties();
  // A stay that ends today is its departure.
  const stays = await getStays(addDays(date, -1));
  const plans = dayPlans({ today: date, properties, stays, schedule: [] });
  const eve = minute >= EVE_HOUR * 60;
  const tomorrowPlans = eve ? dayPlans({ today: tomorrow, properties, stays, schedule: [] }) : [];
  const cleanings: CleaningPlan[] = eve
    ? (await getCleaning()).schedule
        .filter((cleaning) => cleaning.date === tomorrow && cleaning.kind === "checkout")
        .map((cleaning) => ({
          propertyId: cleaning.propertyId,
          request: cleaning.request,
          cleaner: cleaning.cleaner?.name ?? null,
        }))
    : [];
  const result = new Map<string, { today: LiveState | null; eve: LiveState | null }>();
  for (const version of versions) {
    const [locale, layout] = version.split(":") as [Locale, string];
    const words = MESSAGES[locale].notifications.live;
    const label = (day: string) =>
      createFormat(locale).date(day, { weekday: "short", day: "numeric", month: "short" });
    const shaped = (state: TodayState | null) => (state && layout === "1" ? asLayout1(state) : state);
    const today = todayState(plans, words, {
      date: label(date),
      minute,
      instant: (time) => instantOf(date, time, zone),
    });
    const evening = eve
      ? eveState(tomorrowPlans, cleanings, words, {
          date: label(tomorrow),
          minute: 0,
          instant: (time) => instantOf(tomorrow, time, zone),
        })
      : null;
    result.set(version, { today: shaped(today), eve: shaped(evening) });
  }
  return result;
}

/** Whether every row of the activity has passed, or been arranged. */
const allDone = (state: LiveState) => ("left" in state ? state.left : state.total) === "0";

/**
 * Starts, updates or ends the activity on every phone of this space, as each
 * needs. From the morning of a day when guests leave or arrive until its last
 * move has passed, it is the day's moves; from the evening before a departure
 * until the next morning, tomorrow's cleanings. Answers how many pushes Apple took.
 */
export async function sendTodayActivities(at: Date = new Date()): Promise<{ sent: number }> {
  const space = currentSpace()?.store ?? MAIN_STORE;
  if (!apnsConfigured() || (await isDemo()) || sending.has(space)) return { sent: 0 };
  sending.add(space);
  try {
    const db = getDb();
    await forgetFormerAdmins();
    const devices = (await db.select().from(liveActivityDevices)).filter((kept) =>
      (LIVE_LAYOUTS as readonly number[]).includes(kept.layout),
    );
    if (devices.length === 0) return { sent: 0 };

    const zone = digestTimeZone();
    const { date, minute } = wallClock(at.getTime(), zone);
    const tomorrow = addDays(date, 1);
    const byVersion = await states(date, minute, [...new Set(devices.map(versionOf))]);
    // Past midnight the day's activity says yesterday: iOS dims it from then on.
    const midnight = instantOf(tomorrow, "00:00", zone);
    // What is left on the Lock Screen once all is done, before it goes.
    const linger = at.getTime() + LINGER_MS;
    const eveKey = (day: string) => `eve:${day}`;

    /** Each push, and what to keep for its phone once Apple has taken it. */
    const work: { kept: Device; to: "start" | "update"; push: ApnsMessage; keep: Partial<Device> }[] = [];
    for (const kept of devices) {
      const { today, eve } = byVersion.get(versionOf(kept)) ?? { today: null, eve: null };
      const last = lastSent(kept);
      const morning = minute >= START_HOUR * 60;
      // What should be on screen now, if anything.
      const want =
        today && morning && !allDone(today)
          ? { key: date, state: today, staleAt: midnight }
          : eve
            ? {
                key: eveKey(tomorrow),
                state: eve,
                staleAt: instantOf(tomorrow, `${String(START_HOUR).padStart(2, "0")}:00`, zone),
              }
            : null;

      if (want && kept.day === want.key) {
        const wording = JSON.stringify(want.state);
        if (wording !== kept.sent && kept.updateToken) {
          work.push({
            kept,
            to: "update",
            push: message("update", kept, kept.updateToken, want.state, want.staleAt),
            keep: { sent: wording },
          });
        }
        continue;
      }
      // Today's is on screen and no longer wanted: its last move passed, or a cancellation emptied the day.
      if (kept.day === date) {
        const wording = JSON.stringify(today);
        if (wording !== kept.sent && kept.updateToken && (today || last)) {
          work.push({
            kept,
            to: "update",
            // All ticked, it stays a little; an emptied day goes at once.
            push: message(
              "end",
              kept,
              kept.updateToken,
              today ?? (last as LiveState),
              undefined,
              today ? linger : undefined,
            ),
            keep: { sent: wording, updateToken: null },
          });
        }
        if (!want) continue;
      } else if (kept.day && kept.updateToken && last && (want || morning || kept.day !== eveKey(date))) {
        // Yesterday's, or last evening's reminder once the morning has come, makes room.
        work.push({
          kept,
          to: "update",
          push: message("end", kept, kept.updateToken, last),
          keep: { updateToken: null },
        });
      }
      if (want) {
        work.push({
          kept,
          to: "start",
          push: message("start", kept, kept.startToken, want.state, want.staleAt),
          keep: { day: want.key, sent: JSON.stringify(want.state), updateToken: null },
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
        if (!gone.has(item.kept.id)) await db.update(liveActivityDevices).set(item.keep).where(row);
      } else if (answer && tokenGone(answer)) {
        if (item.to === "start") {
          // The app was removed, or Live Activities turned off for it.
          gone.add(item.kept.id);
          await db.delete(liveActivityDevices).where(row);
        } else {
          // The activity is over on the phone.
          await db.update(liveActivityDevices).set({ updateToken: null }).where(row);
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
