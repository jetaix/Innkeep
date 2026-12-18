import * as stylex from "@stylexjs/stylex";
import { formatMonth, type Month } from "@/features/revenue/compute";
import { INTL_LOCALE } from "@/i18n/config";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";

const HEIGHT = 160; // px of the plot area

const styles = stylex.create({
  // Wider than a phone when there are many months: it scrolls inside its card.
  scroll: { position: "relative", overflowX: "auto" },
  chart: { padding: "1rem 1rem 0.75rem" },
  width: (months: number) => ({ minWidth: `${months * 2.25}rem` }),
  // The key to the two lines, above them.
  key: {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.375rem 1.25rem",
    margin: "0 0 2rem",
    padding: 0,
    listStyle: "none",
    color: color.muted,
    fontSize: text.sm,
    fontWeight: 600,
  },
  keyItem: { display: "flex", alignItems: "center", gap: "0.5rem" },
  // Room under the plot for the reservations' numbers, which sit below their points.
  plot: { position: "relative", height: HEIGHT, marginBottom: "2.25rem" },
  zero: {
    position: "absolute",
    insetInline: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.lineStrong,
  },
  lines: { position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" },
  // Set here, not as attributes: the plot is stretched to its box, the stroke must not be.
  line: {
    fill: "none",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    vectorEffect: "non-scaling-stroke",
  },
  ahead: { strokeDasharray: "1 5", opacity: 0.7 },
  points: { position: "absolute", inset: 0, display: "flex" },
  column: { position: "relative", flexBasis: 0, flexGrow: 1 },
  point: { position: "absolute", inset: 0 },
  dot: {
    position: "absolute",
    left: "50%",
    width: "0.5rem",
    height: "0.5rem",
    borderRadius: radius.full,
    // A ring of the card's own colour lifts the point off the line.
    boxShadow: `0 0 0 2px ${color.panel}`,
    transform: "translate(-50%, -50%)",
  },
  dotAhead: { opacity: 0.7 },
  dotNow: { width: "0.625rem", height: "0.625rem" },
  at: (top: string) => ({ top }),
  count: {
    position: "absolute",
    left: "50%",
    fontSize: text.sm,
    fontVariantNumeric: "tabular-nums",
    transform: "translateX(-50%)",
  },
  now: { fontWeight: 600 },
  labels: { display: "flex", marginTop: "0.5rem" },
  label: {
    flexBasis: 0,
    flexGrow: 1,
    color: color.muted,
    fontSize: text.sm,
    textAlign: "center",
    whiteSpace: "nowrap",
    "::first-letter": { textTransform: "uppercase" },
  },
  labelNow: { color: color.ink, fontWeight: 600 },
  year: { display: "block", fontSize: text.xs },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    margin: "0.75rem 0 0",
    color: color.muted,
    fontSize: text.sm,
  },
  swatch: { flexShrink: 0 },
  // The two series, each in its own colour: nights in ink, reservations in violet.
  nightsStroke: { stroke: color.ink },
  nightsDot: { fill: color.ink },
  nightsFill: { backgroundColor: color.ink },
  nightsText: { color: color.ink },
  bookingsStroke: { stroke: color.focus },
  bookingsDot: { fill: color.focus },
  bookingsFill: { backgroundColor: color.focus },
  bookingsText: { color: color.focus },
  mutedStroke: { stroke: color.muted },
});

type Row = { month: Month; count: number; nights: number };

type Series = {
  id: "nights" | "bookings";
  values: number[];
  labels: string[];
  stroke: stylex.StyleXStyles;
  fill: stylex.StyleXStyles;
  ink: stylex.StyleXStyles;
  /** Where the number sits: above the point, or below it. */
  side: "above" | "below";
};

/**
 * Reservations and booked nights per month, as two lines on one plot.
 *
 * Both lines share one scale, so they can be compared month by month: the
 * nights line runs above, its numbers over its points; the reservations line
 * runs below, its numbers under its points, so the two never collide. Each
 * line has its colour and its name in the key. Every point carries its number,
 * so nothing depends on hovering. The lines are solid up to the current month
 * and dotted from there on, where bookings are still coming in.
 */
export function CountChart({ counts, current }: { counts: Row[]; current: Month }) {
  const { locale, m } = useI18n("reservations");
  const t = m.reservations.chart;
  const month = (entry: Row) => formatMonth(entry.month, "long", INTL_LOCALE[locale]);
  const now = counts.findIndex((entry) => entry.month === current);
  const hasAhead = now < counts.length - 1;
  const highest = Math.max(1, ...counts.map((entry) => Math.max(entry.count, entry.nights)));
  // Top of the plot is the highest value of either line; the bottom line is zero.
  const y = (value: number) => 100 - (value / highest) * 100;

  const series: Series[] = [
    {
      id: "nights",
      values: counts.map((entry) => entry.nights),
      labels: counts.map((entry) => t.nightsPoint(month(entry), entry.nights)),
      stroke: styles.nightsStroke,
      fill: styles.nightsFill,
      ink: styles.nightsText,
      side: "above",
    },
    {
      id: "bookings",
      values: counts.map((entry) => entry.count),
      labels: counts.map((entry) => t.point(month(entry), entry.count)),
      stroke: styles.bookingsStroke,
      fill: styles.bookingsFill,
      ink: styles.bookingsText,
      side: "below",
    },
  ];
  const polyline = (values: number[], from: number, to: number) =>
    values
      .slice(from, to)
      .map((value, index) => `${index + from + 0.5},${y(value)}`)
      .join(" ");

  return (
    <div {...stylex.props(styles.scroll)}>
      <div role="group" aria-label={t.title} {...stylex.props(styles.chart, styles.width(counts.length))}>
        <ul aria-hidden {...stylex.props(styles.key)}>
          {[
            { label: t.nights, line: series[0] },
            { label: t.reservations, line: series[1] },
          ].map(({ label, line }) => (
            <li key={line.id} {...stylex.props(styles.keyItem)}>
              <svg width="24" height="10" {...stylex.props(styles.swatch)}>
                <line x1="2" y1="5" x2="22" y2="5" {...stylex.props(styles.line, line.stroke)} />
                <circle
                  cx="12"
                  cy="5"
                  r="3.5"
                  {...stylex.props(line.id === "nights" ? styles.nightsDot : styles.bookingsDot)}
                />
              </svg>
              <span {...stylex.props(line.ink)}>{label}</span>
            </li>
          ))}
        </ul>
        <div {...stylex.props(styles.plot)}>
          <div {...stylex.props(styles.zero)} />
          <svg
            aria-hidden
            viewBox={`0 0 ${counts.length} 100`}
            preserveAspectRatio="none"
            {...stylex.props(styles.lines)}
          >
            {series.map((line) => (
              <g key={line.id}>
                <polyline
                  points={polyline(line.values, 0, now + 1)}
                  {...stylex.props(styles.line, line.stroke)}
                />
                {hasAhead && (
                  <polyline
                    points={polyline(line.values, now, counts.length)}
                    {...stylex.props(styles.line, line.stroke, styles.ahead)}
                  />
                )}
              </g>
            ))}
          </svg>
          <div {...stylex.props(styles.points)}>
            {counts.map((entry, index) => (
              <div key={entry.month} {...stylex.props(styles.column)}>
                {series.map((line) => {
                  const value = line.values[index];
                  return (
                    <div
                      key={line.id}
                      role="img"
                      aria-label={line.labels[index]}
                      {...stylex.props(styles.point)}
                    >
                      <span
                        {...stylex.props(
                          styles.dot,
                          line.fill,
                          index > now && styles.dotAhead,
                          index === now && styles.dotNow,
                          styles.at(`${y(value)}%`),
                        )}
                      />
                      <span
                        {...stylex.props(
                          styles.count,
                          line.ink,
                          index === now && styles.now,
                          styles.at(
                            line.side === "above"
                              ? `calc(${y(value)}% - 1.5rem)`
                              : `calc(${y(value)}% + 0.5rem)`,
                          ),
                        )}
                      >
                        {value}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden {...stylex.props(styles.labels)}>
          {counts.map((entry) => (
            <span
              key={entry.month}
              {...stylex.props(styles.label, entry.month === current && styles.labelNow)}
            >
              {formatMonth(entry.month, "short", INTL_LOCALE[locale])}
              {entry.month.endsWith("-01") && (
                <span {...stylex.props(styles.year)}>{entry.month.slice(0, 4)}</span>
              )}
            </span>
          ))}
        </div>
        {hasAhead && (
          <p {...stylex.props(styles.legend)}>
            <svg aria-hidden width="24" height="4" {...stylex.props(styles.swatch)}>
              <line
                x1="2"
                y1="2"
                x2="22"
                y2="2"
                {...stylex.props(styles.line, styles.mutedStroke, styles.ahead)}
              />
            </svg>
            {t.upcoming}
          </p>
        )}
      </div>
    </div>
  );
}
