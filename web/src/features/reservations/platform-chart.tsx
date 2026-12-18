import * as stylex from "@stylexjs/stylex";
import type { Source } from "@/db/schema";
import type { PlatformStats } from "@/features/reservations/platforms";
import { INTL_LOCALE } from "@/i18n/config";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { SourceDot } from "../../ui/primitives";

const WIDE = "@media (min-width: 40rem)";
const REDUCED = "@media (prefers-reduced-motion: reduce)";

// The bars grow from their start once, when the page opens: a beat, then still.
const grow = stylex.keyframes({ from: { transform: "scaleX(0)" }, to: { transform: "none" } });

const styles = stylex.create({
  grid: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [WIDE]: "minmax(0, 1fr) minmax(0, 1fr)" },
  },
  part: {
    display: "flex",
    flexDirection: "column",
    gap: "0.875rem",
    padding: "1rem",
    minWidth: 0,
  },
  second: {
    borderTopWidth: { default: 1, [WIDE]: 0 },
    borderLeftWidth: { default: 0, [WIDE]: 1 },
    borderTopStyle: "solid",
    borderLeftStyle: "solid",
    borderTopColor: color.line,
    borderLeftColor: color.line,
  },
  title: { margin: 0, color: color.muted, fontSize: text.sm, fontWeight: 600 },
  // One bar of the whole, cut in the platforms' shares, a hairline between each.
  stack: {
    display: "flex",
    gap: 2,
    height: "0.75rem",
    overflow: "hidden",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
  },
  segment: {
    display: "block",
    height: "100%",
    transformOrigin: "left",
    animationName: grow,
    animationDuration: "520ms",
    animationTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    animationFillMode: "both",
    [REDUCED]: { animationName: "none" },
  },
  width: (ratio: number) => ({ width: `${ratio * 100}%` }),
  delay: (index: number) => ({ animationDelay: `${index * 60}ms` }),
  list: { display: "flex", flexDirection: "column", gap: "0.5rem", margin: 0, padding: 0, listStyle: "none" },
  row: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "baseline",
    columnGap: "0.75rem",
  },
  name: { display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 },
  figure: { fontVariantNumeric: "tabular-nums", textAlign: "end", whiteSpace: "nowrap" },
  strong: { fontWeight: 600 },
  small: { color: color.muted, fontSize: text.sm },
  // A row of the averages: name and figure above, its bar below.
  average: { display: "flex", flexDirection: "column", gap: "0.375rem" },
  track: {
    display: "block",
    height: "0.5rem",
    overflow: "hidden",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
  },
  fill: {
    display: "block",
    height: "100%",
    borderRadius: radius.full,
    transformOrigin: "left",
    animationName: grow,
    animationDuration: "520ms",
    animationTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    animationFillMode: "both",
    [REDUCED]: { animationName: "none" },
  },
  all: { paddingTop: "0.625rem", borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.line },
  airbnb: { backgroundColor: color.airbnb },
  booking: { backgroundColor: color.booking },
  direct: { backgroundColor: color.direct },
  ink: { backgroundColor: color.ink },
});

const fills: Record<Source, stylex.StyleXStyles> = {
  airbnb: styles.airbnb,
  booking: styles.booking,
  direct: styles.direct,
};

/**
 * Where the reservations come from, in two parts side by side: each platform's
 * share of them as one bar of the whole, and how many nights its guests book
 * on average, against all platforms together. Every figure is written out:
 * the colours only repeat the names beside them.
 */
export function PlatformChart({ stats }: { stats: PlatformStats }) {
  const { m, fmt, locale } = useI18n("reservations");
  const t = m.reservations.platforms;
  const decimal = new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 1 });
  const nights = (value: number) => t.averageNights(decimal.format(value), value);
  const longest = Math.max(stats.total.averageNights, ...stats.rows.map((row) => row.averageNights), 1);

  return (
    <div {...stylex.props(styles.grid)}>
      <section aria-labelledby="platforms-share" {...stylex.props(styles.part)}>
        <h3 id="platforms-share" {...stylex.props(styles.title)}>
          {t.share}
        </h3>
        <div aria-hidden {...stylex.props(styles.stack)}>
          {stats.rows.map((row, index) => (
            <span
              key={row.source}
              {...stylex.props(
                styles.segment,
                fills[row.source],
                styles.width(row.share),
                styles.delay(index),
              )}
            />
          ))}
        </div>
        <ul {...stylex.props(styles.list)}>
          {stats.rows.map((row) => (
            <li
              key={row.source}
              aria-label={t.shareLabel(m.common.sources[row.source], fmt.percent(row.share), row.stays)}
              {...stylex.props(styles.row)}
            >
              <span aria-hidden {...stylex.props(styles.name)}>
                <SourceDot source={row.source} />
                {m.common.sources[row.source]}
              </span>
              <span aria-hidden {...stylex.props(styles.figure)}>
                <span {...stylex.props(styles.strong)}>{fmt.percent(row.share)}</span>{" "}
                <span {...stylex.props(styles.small)}>{m.common.count.stays(row.stays)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="platforms-nights" {...stylex.props(styles.part, styles.second)}>
        <h3 id="platforms-nights" {...stylex.props(styles.title)}>
          {t.nights}
        </h3>
        <ul {...stylex.props(styles.list)}>
          {stats.rows.map((row, index) => (
            <li
              key={row.source}
              aria-label={t.nightsLabel(m.common.sources[row.source], nights(row.averageNights))}
              {...stylex.props(styles.average)}
            >
              <span aria-hidden {...stylex.props(styles.row)}>
                <span {...stylex.props(styles.name)}>
                  <SourceDot source={row.source} />
                  {m.common.sources[row.source]}
                </span>
                <span {...stylex.props(styles.figure, styles.strong)}>{nights(row.averageNights)}</span>
              </span>
              <span aria-hidden {...stylex.props(styles.track)}>
                <span
                  {...stylex.props(
                    styles.fill,
                    fills[row.source],
                    styles.width(row.averageNights / longest),
                    styles.delay(index),
                  )}
                />
              </span>
            </li>
          ))}
          <li
            aria-label={t.nightsLabel(t.all, nights(stats.total.averageNights))}
            {...stylex.props(styles.average, styles.all)}
          >
            <span aria-hidden {...stylex.props(styles.row)}>
              <span {...stylex.props(styles.strong)}>{t.all}</span>
              <span {...stylex.props(styles.figure, styles.strong)}>{nights(stats.total.averageNights)}</span>
            </span>
            <span aria-hidden {...stylex.props(styles.track)}>
              <span
                {...stylex.props(
                  styles.fill,
                  styles.ink,
                  styles.width(stats.total.averageNights / longest),
                  styles.delay(stats.rows.length),
                )}
              />
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
