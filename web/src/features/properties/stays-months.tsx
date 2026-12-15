import * as stylex from "@stylexjs/stylex";
import type { OtaChannel } from "@/db/schema";
import { addDays, type ISODate, today } from "@/lib/dates";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { Hidden } from "../../ui/primitives";
import { PLATFORMS } from "./shared";

/** At most this many months: as far as Airbnb and Booking.com open their calendars. */
const MOST = 13;
/** At least this many, so a quiet calendar still reads as a calendar. */
const LEAST = 2;

const MOVES = "@media (prefers-reduced-motion: no-preference)";
const STILL = "@media (prefers-reduced-motion: reduce)";
/** A confident arrival: fast out, long settle. */
const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";

// A month arrives a beat after the one before it.
const rise = stylex.keyframes({
  from: { opacity: 0, transform: "translateY(0.5rem)" },
  to: { opacity: 1, transform: "none" },
});
const fade = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const styles = stylex.create({
  months: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(14.5rem, 1fr))",
    gap: "1rem",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  month: {
    padding: "0.875rem 0.75rem 0.75rem",
    borderRadius: radius.xl,
    backgroundColor: color.subtle,
    animationName: { [MOVES]: rise, [STILL]: fade },
    animationDuration: { [MOVES]: "600ms", [STILL]: "200ms" },
    animationTimingFunction: EXPO,
    animationFillMode: "both",
  },
  after: (ms: number) => ({ animationDelay: `${ms}ms` }),
  name: { margin: "0 0 0.5rem 0.25rem", fontSize: text.sm, fontWeight: 600, textTransform: "capitalize" },
  // Seven columns, no gap across a week: a stay reads as one slab from night to night.
  grid: { display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", rowGap: "0.25rem" },
  weekday: { color: color.muted, fontSize: text.xs, textAlign: "center" },
  day: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "0.125rem",
    paddingBlock: "0.125rem",
    color: color.ink,
    fontSize: text.xs,
    fontVariantNumeric: "tabular-nums",
  },
  past: { color: color.muted },
  today: { fontWeight: 700 },
  // The night's lane: empty, or filled with the platform's colour.
  night: { alignSelf: "stretch", height: "0.375rem" },
  start: { marginLeft: 2, borderTopLeftRadius: radius.full, borderBottomLeftRadius: radius.full },
  end: { marginRight: 2, borderTopRightRadius: radius.full, borderBottomRightRadius: radius.full },
  airbnb: { backgroundColor: color.airbnb },
  booking: { backgroundColor: color.booking },
  key: {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.375rem 1rem",
    margin: "0 0 1rem",
    padding: 0,
    color: color.muted,
    fontSize: text.sm,
    listStyle: "none",
  },
  keyItem: { display: "flex", alignItems: "center", gap: "0.375rem" },
  swatch: { width: "0.875rem", height: "0.375rem", borderRadius: radius.full },
});

export type MonthStay = { source: string; kind: string; checkIn: ISODate; checkOut: ISODate };

/** The first of the month `ahead` months after the month of `day`. */
function monthStart(day: ISODate, ahead: number): ISODate {
  const [year, month] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + ahead, 1)).toISOString().slice(0, 10) as ISODate;
}

/**
 * Every coming stay the calendar links brought in, month by month: from this
 * month to the last one that holds a stay. One lane per night, in the colour
 * of the platform it came from. Dates and platforms only: never a name.
 */
export function StaysMonths({ stays }: { stays: readonly MonthStay[] }) {
  const { m, fmt, locale } = useI18n("setup");
  const t = m.setup.stays;
  const now = today();
  const last = stays.reduce<ISODate>((end, stay) => (stay.checkOut > end ? stay.checkOut : end), now);
  const [year, month] = now.split("-").map(Number);
  const [lastYear, lastMonth] = last.split("-").map(Number);
  const count = Math.min(MOST, Math.max(LEAST, (lastYear - year) * 12 + lastMonth - month + 1));
  // The platform that holds a night, if any (Airbnb first where both do).
  const held = (date: ISODate) =>
    stays.find((stay) => stay.checkIn <= date && date < stay.checkOut)?.source as OtaChannel | undefined;
  const narrow = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
  // 2024-01-01 was a Monday: weeks start on Monday.
  const weekdays = Array.from({ length: 7 }, (_, i) => narrow.format(new Date(Date.UTC(2024, 0, 1 + i))));
  const used = PLATFORMS.filter((platform) => stays.some((stay) => stay.source === platform));
  return (
    <div>
      {used.length > 0 && (
        <ul aria-hidden {...stylex.props(styles.key)}>
          {used.map((platform) => (
            <li key={platform} {...stylex.props(styles.keyItem)}>
              <span {...stylex.props(styles.swatch, styles[platform])} />
              {m.common.sources[platform]}
            </li>
          ))}
        </ul>
      )}
      <ol {...stylex.props(styles.months)}>
        {Array.from({ length: count }, (_, ahead) => {
          const first = monthStart(now, ahead);
          const days = daysIn(first);
          const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
          const inMonth = stays.filter(
            (stay) => stay.checkIn < monthStart(now, ahead + 1) && stay.checkOut > first,
          );
          return (
            <li
              key={first}
              {...stylex.props(styles.month, styles.after(Math.min(ahead, 6) * 70))}
              data-testid={`stays-month-${first.slice(0, 7)}`}
            >
              <h3 {...stylex.props(styles.name)}>{fmt.date(first, { month: "long", year: "numeric" })}</h3>
              <Hidden>{t.month(inMonth.length)}</Hidden>
              <div aria-hidden {...stylex.props(styles.grid)}>
                {weekdays.map((day, i) => (
                  <span key={`w${i}`} {...stylex.props(styles.weekday)}>
                    {day}
                  </span>
                ))}
                {Array.from({ length: lead }, (_, i) => (
                  <span key={`b${i}`} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const date = addDays(first, i);
                  const source = held(date);
                  const before = held(addDays(date, -1));
                  const next = held(addDays(date, 1));
                  return (
                    <span
                      key={date}
                      {...stylex.props(styles.day, date < now && styles.past, date === now && styles.today)}
                    >
                      {i + 1}
                      <span
                        {...stylex.props(
                          styles.night,
                          source && styles[source],
                          source && before !== source && styles.start,
                          source && next !== source && styles.end,
                        )}
                      />
                    </span>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function daysIn(first: ISODate): number {
  const [year, month] = first.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
