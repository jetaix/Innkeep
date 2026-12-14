import * as stylex from "@stylexjs/stylex";
import type { OtaChannel } from "@/db/schema";
import { addDays, diffDays, type ISODate, today } from "@/lib/dates";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n";
import { color, font, radius, text } from "../../tokens.stylex";
import { Hidden } from "../../ui/primitives";
import { PLATFORMS } from "./shared";

/** How many days the preview shows: the server sends the stays of the same window (`PREVIEW_DAYS`). */
const DAYS = 28;

const MOVES = "@media (prefers-reduced-motion: no-preference)";
const STILL = "@media (prefers-reduced-motion: reduce)";
const WIDE = "@media (min-width: 48rem)";
/** A confident arrival: fast out, long settle. */
const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";

// A stay slides into its nights, from the left edge of its own bar.
const slide = stylex.keyframes({
  from: { clipPath: "inset(0 100% 0 0 round 999px)", opacity: 0.4 },
  to: { clipPath: "inset(0 0 0 0 round 999px)", opacity: 1 },
});
const fade = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const styles = stylex.create({
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: "1rem",
    padding: { default: "1.25rem 1rem", [WIDE]: "1.75rem 1.5rem" },
    borderRadius: { default: radius.xl, [WIDE]: 0 },
    backgroundColor: { default: color.subtle, [WIDE]: "transparent" },
  },
  heading: { margin: 0, fontSize: text.md, fontWeight: 600 },
  waiting: { margin: "0.25rem 0 0", color: color.muted, fontSize: text.base },
  figure: { display: "flex", alignItems: "baseline", gap: "0.5rem", margin: 0 },
  count: {
    fontFamily: font.display,
    fontSize: "2.5rem",
    fontWeight: 400,
    letterSpacing: "-0.03em",
    lineHeight: 1,
    fontVariantNumeric: "tabular-nums",
  },
  zero: { color: color.faint },
  unit: { color: color.muted, fontSize: text.base },
  card: {
    padding: "0.875rem 0.875rem 0.5rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.line,
    borderRadius: radius.lg,
    backgroundColor: color.panel,
  },
  weeks: { margin: "0 0 0.5rem", color: color.muted, fontSize: text.sm, fontWeight: 500 },
  // The day numbers, one column per day; only the first of each week is written.
  days: {
    display: "grid",
    gridTemplateColumns: `repeat(${DAYS}, 1fr)`,
    color: color.faint,
    fontSize: "0.6875rem",
    fontVariantNumeric: "tabular-nums",
  },
  dayLabel: { whiteSpace: "nowrap" },
  lane: {
    display: "grid",
    gridTemplateColumns: `repeat(${DAYS}, 1fr)`,
    alignItems: "center",
    height: "1.75rem",
    marginTop: "0.25rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  laneName: {
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
    margin: "0.625rem 0 0",
    color: color.muted,
    fontSize: text.sm,
  },
  swatch: { width: "0.5rem", height: "0.5rem", borderRadius: radius.full, flexShrink: 0 },
  // A stay: a pill over its nights, half a day in from each end, as in the calendar.
  bar: {
    height: "0.875rem",
    marginInline: 1,
    borderRadius: radius.full,
    animationName: { [MOVES]: slide, [STILL]: fade },
    animationDuration: { [MOVES]: "700ms", [STILL]: "200ms" },
    animationTimingFunction: EXPO,
    animationFillMode: "both",
  },
  span: (start: number, end: number) => ({ gridColumn: `${start} / ${end}` }),
  after: (ms: number) => ({ animationDelay: `${ms}ms` }),
  airbnb: { backgroundColor: color.airbnb },
  booking: { backgroundColor: color.booking },
  empty: { opacity: 0.45 },
});

type Stay = { source: string; checkIn: ISODate; checkOut: ISODate };

/**
 * Beside the calendar step: the property's next four weeks, one lane per
 * platform. It is empty until a link reads, then the stays slide into their
 * nights and the count of nights taken runs up to its number. Dates and
 * platforms only: no guest name is ever drawn here.
 */
export function CalendarPreview({
  stays,
  linked,
}: {
  stays: readonly Stay[];
  /** The platforms whose calendar link is saved and reads. */
  linked: ReadonlySet<OtaChannel>;
}) {
  const { m, fmt } = useI18n("setup");
  const t = m.setup.preview;
  const start = today();
  const shownStays = stays.filter((stay) => linked.has(stay.source as OtaChannel));
  // Nights taken on any platform: a night closed on both counts once.
  const taken = new Set<number>();
  for (const stay of shownStays) {
    const last = Math.min(DAYS, diffDays(start, stay.checkOut));
    for (let day = Math.max(0, diffDays(start, stay.checkIn)); day < last; day++) taken.add(day);
  }
  const count = taken.size;
  const shown = useCountUp(count);
  return (
    <section aria-labelledby="preview-title" {...stylex.props(styles.panel)}>
      <div>
        <h2 id="preview-title" {...stylex.props(styles.heading)}>
          {t.title}
        </h2>
        {linked.size === 0 && <p {...stylex.props(styles.waiting)}>{t.waiting}</p>}
      </div>
      <p {...stylex.props(styles.figure)}>
        {/* The number runs up on screen; a screen reader hears the result once. */}
        <span aria-hidden {...stylex.props(styles.count, count === 0 && styles.zero)}>
          {shown}
        </span>
        <span aria-hidden {...stylex.props(styles.unit)}>
          {t.nights(count)}
        </span>
        <Hidden>{`${count} ${t.nights(count)}`}</Hidden>
      </p>
      <div {...stylex.props(styles.card)}>
        <p {...stylex.props(styles.weeks)}>{t.weeks}</p>
        <div aria-hidden {...stylex.props(styles.days)}>
          {Array.from({ length: DAYS }, (_, day) => (
            <span key={day} {...stylex.props(styles.dayLabel)}>
              {day % 7 === 0 ? fmt.date(addDays(start, day), { day: "numeric", month: "short" }) : ""}
            </span>
          ))}
        </div>
        {PLATFORMS.map((platform, lane) => {
          const name = m.common.sources[platform];
          const own = shownStays.filter((stay) => stay.source === platform);
          const on = linked.has(platform);
          return (
            <div key={platform} {...stylex.props(!on && styles.empty)}>
              <p {...stylex.props(styles.laneName)}>
                <span aria-hidden {...stylex.props(styles.swatch, styles[platform])} />
                {on ? t.lane(name, own.length) : t.notLinked(name)}
              </p>
              <div aria-hidden {...stylex.props(styles.lane)}>
                {own.map((stay, index) => {
                  const from = Math.max(0, diffDays(start, stay.checkIn));
                  const to = Math.min(DAYS, diffDays(start, stay.checkOut));
                  if (to <= from) return null;
                  return (
                    <span
                      key={`${stay.checkIn}-${stay.checkOut}`}
                      {...stylex.props(
                        styles.bar,
                        styles[platform],
                        styles.span(from + 1, to + 1),
                        // Left to right within a lane, each lane a beat after the one above.
                        styles.after(lane * 120 + Math.min(index, 6) * 60),
                      )}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * The number shown while it runs up to `target`, over 700 ms with the same
 * settle as the stays. Straight to the target when motion is reduced.
 */
function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    from.current = target;
    if (start === target) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(target);
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - began) / 700);
      // Ease-out-expo, as `EXPO`.
      const eased = progress === 1 ? 1 : 1 - 2 ** (-10 * progress);
      setShown(Math.round(start + (target - start) * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}
