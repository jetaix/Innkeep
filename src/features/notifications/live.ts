import type { CleaningRequest } from "@/db/schema";
import type { DayPlan } from "@/features/reservations/day";

/**
 * The phone's Live Activity, on the Lock Screen and in the Dynamic Island.
 * On a day when guests leave or arrive it lists the day's check-outs and
 * check-ins in time order, each with its place and hour, and ticks each off
 * as it passes. The evening before a departure it lists tomorrow's check-outs
 * and whether each cleaning is agreed with a cleaner: a gentle reminder.
 * Apple starts it from a push while the app is closed, so every word is
 * written here, in the phone's language. It shows on a locked phone: it names
 * places and cleaners, never guests.
 *
 * The fields are the app's `TodayState` (mobile/app.contract), in its order.
 * A change to either is a new LIVE_LAYOUT: a phone says which one it draws,
 * and is only sent the one it knows. Layout 1 is what the app drew up to
 * 0.1.10: three lines of text, written here from the same moves.
 */
export const LIVE_LAYOUT = 2;
/** Every layout a phone may still draw. */
export const LIVE_LAYOUTS = [1, 2] as const;
export type LiveLayout = (typeof LIVE_LAYOUTS)[number];
/** The activity's `kind` in the app's `live_activities`. */
export const LIVE_KIND = "today";
/** The rows the Lock Screen has room for, a line that says how many more included. */
const ROWS = 4;
/** Layout 1's lines. */
const LINES = 3;

/** One check-out or check-in on the activity. */
export type TodayMove = {
  key: string;
  /** "HH:MM", the place's own time. */
  time: string;
  /** The same instant, in epoch milliseconds, for the phone to count down to. */
  at: number;
  out: boolean;
  /** "Check-out · Maison Colibri" */
  label: string;
  /** The evening before: where the cleaning stands. Empty on the day itself. */
  note: string;
  /** Passed, on the day; agreed with the cleaner, the evening before. */
  done: boolean;
};

export type TodayState = {
  heading: string;
  date: string;
  /** "1 departure · 2 arrivals", or the evening before "2 departures · 1 cleaning to arrange". */
  summary: string;
  /** How many rows are not done yet, for the Dynamic Island. */
  left: string;
  leftLabel: string;
  /** The next row not done: its time, and whether it is a check-out. Empty when all are done. */
  next: string;
  nextOut: boolean;
  moves: TodayMove[];
  /** "and 2 more", when the rows do not all fit. */
  more: string;
};

/** What the app drew up to 0.1.10 (layout 1). */
export type TodayStateV1 = {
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
  tomorrow: string;
  departures: (count: number) => string;
  arrivals: (count: number) => string;
  out: string;
  in: string;
  more: (count: number) => string;
  left: (count: number) => string;
  toArrange: (count: number) => string;
  cleaning: {
    confirmed: (cleaner: string) => string;
    asked: (cleaner: string) => string;
    refused: (cleaner: string) => string;
    notAsked: (cleaner: string) => string;
    nobody: string;
  };
};

/** Minutes since midnight of an "HH:MM". */
export const minutesOf = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
};

/** What a day's activity needs besides the places: how to say the date, the hour it is, and when an "HH:MM" falls. */
export type LiveDay = {
  /** "Sat 6 Dec" */
  date: string;
  /** Minutes since the host's midnight; past the day, 24 × 60 or more. */
  minute: number;
  /** The instant an "HH:MM" of that day falls at, in the host's time zone. */
  instant: (time: string) => number;
};

type Move = Omit<TodayMove, "key" | "label" | "at"> & { place: string; propertyId: number };

const byTime = (a: Move, b: Move) => a.time.localeCompare(b.time) || Number(b.out) - Number(a.out);

/**
 * The rows that fit: all of them when they do, else the ones still to come, with
 * the last one passed before them, and a line for the rest.
 */
function rowsThatFit(moves: TodayMove[], words: LiveWords) {
  if (moves.length <= ROWS) return { shown: moves, more: "" };
  const room = ROWS - 1;
  const pending = moves.findIndex((move) => !move.done);
  const from = Math.max(0, Math.min((pending === -1 ? moves.length : pending) - 1, moves.length - room));
  const shown = moves.slice(from, from + room);
  const after = moves.length - from - shown.length;
  return { shown, more: after > 0 ? words.more(after) : "" };
}

function stateOf(
  heading: string,
  summary: string,
  leftLabel: (count: number) => string,
  moves: Move[],
  words: LiveWords,
  day: LiveDay,
): TodayState {
  const rows = moves.map(
    (move, index): TodayMove => ({
      key: `${move.propertyId}-${move.out ? "out" : "in"}-${index}`,
      time: move.time,
      at: day.instant(move.time),
      out: move.out,
      label: `${move.out ? words.out : words.in} · ${move.place}`,
      note: move.note,
      done: move.done,
    }),
  );
  const left = rows.filter((row) => !row.done);
  const { shown, more } = rowsThatFit(rows, words);
  return {
    heading,
    date: day.date,
    summary,
    left: String(left.length),
    leftLabel: leftLabel(left.length),
    next: left[0]?.time ?? "",
    nextOut: left[0]?.out ?? false,
    moves: shown,
    more,
  };
}

/**
 * The day's check-outs and check-ins, the earliest first, a departure before an
 * arrival at the same hour, each done once its hour has come. Null on a day when
 * nobody leaves or arrives: there is nothing to put on the Lock Screen.
 */
export function todayState(plans: DayPlan[], words: LiveWords, day: LiveDay): TodayState | null {
  const moves = plans
    .flatMap((plan): Move[] =>
      [
        ...(plan.leaving ? [{ out: true, time: plan.checkOutTime }] : []),
        ...(plan.arriving ? [{ out: false, time: plan.checkInTime }] : []),
      ].map((move) => ({
        ...move,
        place: plan.name,
        propertyId: plan.propertyId,
        note: "",
        done: day.minute >= minutesOf(move.time),
      })),
    )
    .sort(byTime);
  if (moves.length === 0) return null;
  const outs = moves.filter((move) => move.out).length;
  const summary = `${words.departures(outs)} · ${words.arrivals(moves.length - outs)}`;
  return stateOf(words.heading, summary, words.left, moves, words, day);
}

/** Tomorrow's cleaning at a place, as the cleaning schedule has it. */
export type CleaningPlan = { propertyId: number; request: CleaningRequest; cleaner: string | null };

/**
 * The evening before: tomorrow's check-outs at the places the host has cleaned,
 * each ticked once its cleaner said yes. Null when nobody leaves tomorrow from a
 * place with cleaning.
 */
export function eveState(
  plans: DayPlan[],
  cleanings: CleaningPlan[],
  words: LiveWords,
  day: LiveDay,
): TodayState | null {
  const note = (cleaning: CleaningPlan) =>
    !cleaning.cleaner
      ? words.cleaning.nobody
      : cleaning.request === "confirmed"
        ? words.cleaning.confirmed(cleaning.cleaner)
        : cleaning.request === "refused"
          ? words.cleaning.refused(cleaning.cleaner)
          : cleaning.request === "asked" || cleaning.request === "waiting"
            ? words.cleaning.asked(cleaning.cleaner)
            : words.cleaning.notAsked(cleaning.cleaner);
  const moves = plans
    .flatMap((plan): Move[] => {
      const cleaning = cleanings.find((entry) => entry.propertyId === plan.propertyId);
      if (!plan.leaving || !cleaning) return [];
      return [
        {
          out: true,
          time: plan.checkOutTime,
          place: plan.name,
          propertyId: plan.propertyId,
          note: note(cleaning),
          done: cleaning.cleaner != null && cleaning.request === "confirmed",
        },
      ];
    })
    .sort(byTime);
  if (moves.length === 0) return null;
  const open = moves.filter((move) => !move.done).length;
  const summary = `${words.departures(moves.length)} · ${words.toArrange(open)}`;
  return stateOf(words.tomorrow, summary, words.toArrange, moves, words, day);
}

/** The same activity in the three lines an older app draws: a tick before what is done. */
export function asLayout1(state: TodayState): TodayStateV1 {
  const [outsLabel = "", insLabel = ""] = state.summary.split(" · ");
  const lines = state.moves.map(
    (move) => `${move.done ? "✓ " : ""}${move.time} ${move.label}${move.note ? ` · ${move.note}` : ""}`,
  );
  if (state.more) lines.push(state.more);
  const kept = lines.length > LINES ? [...lines.slice(0, LINES - 1), state.more || lines[LINES - 1]] : lines;
  return {
    heading: state.heading,
    date: state.date,
    outs: String(state.moves.filter((move) => move.out).length),
    ins: String(state.moves.filter((move) => !move.out).length),
    total: state.left,
    outsLabel,
    insLabel,
    first: kept[0] ?? "",
    second: kept[1] ?? "",
    third: kept[2] ?? "",
  };
}

export type LiveState = TodayState | TodayStateV1;

/** What the app said it draws: Exact's attributes for a start, as `exactActivities()` lists them. */
export type LiveEntry = { generation: string; shape: string };

export type ApnsEvent = "start" | "update" | "end";

/** The alert a start carries: the heading and date, and what the day holds. */
const alertOf = (state: LiveState) => ({
  title: `${state.heading} · ${state.date}`,
  body: "summary" in state ? state.summary : `${state.outsLabel} · ${state.insLabel}`,
});

/**
 * The body Apple takes for a Live Activity, in Exact's envelope: the state
 * beside its shape's digest, and for a start the attributes that name the
 * activity. A start must carry an alert; without a sound it arrives quietly.
 * An end takes the activity off the Lock Screen at `dismissAt`, at once when
 * not given.
 *
 * https://developer.apple.com/documentation/activitykit/starting-and-updating-live-activities-with-activitykit-push-notifications
 */
export function apnsBody(
  event: ApnsEvent,
  entry: LiveEntry,
  state: LiveState,
  now: number,
  staleAt?: number,
  dismissAt?: number,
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
            alert: alertOf(state),
          }
        : {}),
      ...(event === "end" ? { "dismissal-date": dismissAt ? Math.floor(dismissAt / 1000) : seconds } : {}),
      ...(staleAt && event !== "end" ? { "stale-date": Math.floor(staleAt / 1000) } : {}),
    },
  };
}

/** A token as ActivityKit gives it: bytes in hexadecimal. */
export const APNS_TOKEN = /^[0-9a-f]{16,400}$/i;

/** The host's wall clock at `now`: the date, and minutes since midnight. */
export function wallClock(now: number, timeZone: string): { date: string; minute: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(now))
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** The instant `time` ("HH:MM") of `date` falls at in `timeZone`. */
export function instantOf(date: string, time: string, timeZone: string): number {
  const [year, month, dayOfMonth] = date.split("-").map(Number);
  const wanted = Date.UTC(year, month - 1, dayOfMonth) + minutesOf(time) * 60_000;
  // The zone's offset at a guess, then at the answer, which differs only across a change of hour.
  let at = wanted;
  for (let step = 0; step < 2; step += 1) {
    const seen = wallClock(at, timeZone);
    const [y, m, d] = seen.date.split("-").map(Number);
    at += wanted - (Date.UTC(y, m - 1, d) + seen.minute * 60_000);
  }
  return at;
}
