import type { DayPlan } from "@/features/reservations/day";

/**
 * The phone's Live Activity for the day: who leaves and who arrives, on the
 * Lock Screen and in the Dynamic Island. Apple starts it from a push while the
 * app is closed, so every word is written here, in the phone's language.
 *
 * The fields are the app's `TodayState` (mobile/app.contract), in its order.
 * A change to either is a new LIVE_LAYOUT: a phone says which one it draws,
 * and is only sent the one it knows.
 */
export const LIVE_LAYOUT = 1;
/** The activity's `kind` in the app's `live_activities`. */
export const LIVE_KIND = "today";
/** The lines the Lock Screen has room for. */
const LINES = 3;

export type TodayState = {
  heading: string;
  date: string;
  outs: string;
  ins: string;
  total: string;
  outsLabel: string;
  insLabel: string;
  first: string;
  second: string;
  third: string;
};

export type LiveWords = {
  heading: string;
  departures: (count: number) => string;
  arrivals: (count: number) => string;
  out: string;
  in: string;
  more: (count: number) => string;
};

/**
 * The day in a few lines, the earliest first, a departure before an arrival
 * at the same hour. Null on a day when nobody leaves or arrives: there is
 * nothing to put on the Lock Screen.
 */
export function todayState(plans: DayPlan[], words: LiveWords, date: string): TodayState | null {
  const moves = plans
    .flatMap((plan) => [
      ...(plan.leaving
        ? [{ out: true, time: plan.checkOutTime, who: plan.leaving.guest, place: plan.name }]
        : []),
      ...(plan.arriving
        ? [{ out: false, time: plan.checkInTime, who: plan.arriving.guest, place: plan.name }]
        : []),
    ])
    .sort((a, b) => a.time.localeCompare(b.time) || Number(b.out) - Number(a.out));
  if (moves.length === 0) return null;

  const outs = moves.filter((move) => move.out).length;
  const ins = moves.length - outs;
  const line = (move: (typeof moves)[number]) =>
    [`${move.time} ${move.out ? words.out : words.in}`, move.who, move.place].filter(Boolean).join(" · ");
  // One line stands in for the rest when the day has more than fit.
  const shown = moves.length > LINES ? moves.slice(0, LINES - 1) : moves;
  const lines = shown.map(line);
  if (moves.length > shown.length) lines.push(words.more(moves.length - shown.length));

  return {
    heading: words.heading,
    date,
    outs: String(outs),
    ins: String(ins),
    total: String(moves.length),
    outsLabel: words.departures(outs),
    insLabel: words.arrivals(ins),
    first: lines[0] ?? "",
    second: lines[1] ?? "",
    third: lines[2] ?? "",
  };
}

/** What the app said it draws: Exact's attributes for a start, as `exactActivities()` lists them. */
export type LiveEntry = { generation: string; shape: string };

export type ApnsEvent = "start" | "update" | "end";

/**
 * The body Apple takes for a Live Activity, in Exact's envelope: the state
 * beside its shape's digest, and for a start the attributes that name the
 * activity. A start must carry an alert; without a sound it arrives quietly.
 * An end takes the activity off the Lock Screen at once.
 *
 * https://developer.apple.com/documentation/activitykit/starting-and-updating-live-activities-with-activitykit-push-notifications
 */
export function apnsBody(
  event: ApnsEvent,
  entry: LiveEntry,
  state: TodayState,
  now: number,
  staleAt?: number,
) {
  const seconds = Math.floor(now / 1000);
  return {
    aps: {
      timestamp: seconds,
      event,
      "content-state": { shape: entry.shape, state },
      ...(event === "start"
        ? {
            "attributes-type": "ExactActivityAttributes",
            attributes: { kind: LIVE_KIND, generation: entry.generation, shape: entry.shape },
            alert: {
              title: `${state.heading} · ${state.date}`,
              body: `${state.outsLabel} · ${state.insLabel}`,
            },
          }
        : {}),
      ...(event === "end" ? { "dismissal-date": seconds } : {}),
      ...(staleAt && event !== "end" ? { "stale-date": Math.floor(staleAt / 1000) } : {}),
    },
  };
}

/** A token as ActivityKit gives it: bytes in hexadecimal. */
export const APNS_TOKEN = /^[0-9a-f]{16,400}$/i;
