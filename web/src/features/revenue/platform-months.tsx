import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { formatMonth, type Month, type MonthSummary } from "@/features/revenue/compute";
import type { Source } from "@/db/schema";
import { INTL_LOCALE } from "@/i18n/config";
import { useI18n } from "../../i18n";
import { color, radius, shadow, text } from "../../tokens.stylex";
import { SourceDot } from "../../ui/primitives";

const HEIGHT = 140; // px of plot area
const WIDE = "@media (min-width: 40rem)";
const ORDER: Source[] = ["airbnb", "booking", "direct"];

// What a platform's stays left: its own colour.
const kept = stylex.create({
  airbnb: { backgroundColor: color.airbnb },
  booking: { backgroundColor: color.booking },
  direct: { backgroundColor: color.direct },
});

// What its stays cost: the same colour, paler and hatched.
const cost = stylex.create({
  airbnb: {
    backgroundColor: `color-mix(in oklab, ${color.airbnb} 30%, ${color.panel})`,
    backgroundImage: `repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklab, ${color.airbnb} 55%, transparent) 4px 5px)`,
  },
  booking: {
    backgroundColor: `color-mix(in oklab, ${color.booking} 30%, ${color.panel})`,
    backgroundImage: `repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklab, ${color.booking} 55%, transparent) 4px 5px)`,
  },
  direct: {
    backgroundColor: `color-mix(in oklab, ${color.direct} 30%, ${color.panel})`,
    backgroundImage: `repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklab, ${color.direct} 55%, transparent) 4px 5px)`,
  },
});

const styles = stylex.create({
  wrap: { padding: "0.5rem 1.25rem 0" },
  title: { margin: "1rem 0 0", color: color.muted, fontSize: text.sm, fontWeight: 500 },
  chart: { display: "flex", gap: { default: "0.25rem", [WIDE]: "0.625rem" }, paddingTop: "1.5rem" },
  column: {
    position: "relative",
    display: "flex",
    flexBasis: 0,
    flexDirection: "column",
    flexGrow: 1,
    alignItems: "center",
    minWidth: 0,
    borderRadius: radius.md,
    outlineOffset: 4,
  },
  plot: {
    position: "relative",
    display: "flex",
    flexDirection: "column-reverse",
    justifyContent: "flex-start",
    width: "60%",
    maxWidth: "1.75rem",
    height: HEIGHT,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.lineStrong,
  },
  piece: { flexShrink: 0, width: "100%", transitionProperty: "opacity", transitionDuration: "150ms" },
  height: (px: number) => ({ height: px }),
  first: { borderStartStartRadius: radius.md, borderStartEndRadius: radius.md },
  dim: { opacity: 0.6 },
  label: {
    marginTop: "0.5rem",
    color: color.muted,
    fontSize: { default: text.xs, [WIDE]: text.sm },
    whiteSpace: "nowrap",
  },
  labelCurrent: { color: color.ink, fontWeight: 600 },
  sparse: { visibility: { default: "hidden", [WIDE]: "visible" } },
  tip: {
    position: "absolute",
    bottom: "100%",
    left: "50%",
    zIndex: 10,
    width: "13rem",
    marginBottom: "0.25rem",
    padding: "0.625rem",
    transform: "translateX(-50%)",
    borderRadius: radius.md,
    backgroundColor: color.panel,
    boxShadow: shadow.pop,
    fontSize: text.sm,
    pointerEvents: "none",
  },
  tipTitle: { margin: "0 0 0.375rem", fontWeight: 500 },
  lines: {
    display: "grid",
    gridTemplateColumns: "1fr auto",
    columnGap: "0.75rem",
    rowGap: "0.125rem",
    margin: 0,
    fontVariantNumeric: "tabular-nums",
  },
  contents: { display: "contents" },
  term: { display: "flex", alignItems: "center", gap: "0.375rem" },
  muted: { color: color.muted },
  amount: { margin: 0, textAlign: "end" },
  legend: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: "1.25rem",
    rowGap: "0.375rem",
    margin: "1rem 0 0",
    padding: 0,
    listStyle: "none",
    color: color.muted,
    fontSize: text.sm,
  },
  key: { display: "flex", alignItems: "center", gap: "0.5rem" },
  swatch: { width: "0.875rem", height: "0.875rem", borderRadius: radius.sm },
  neutralCost: {
    backgroundColor: `color-mix(in oklab, ${color.ink} 20%, ${color.panel})`,
    backgroundImage: `repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklab, ${color.ink} 45%, transparent) 4px 5px)`,
  },
});

/**
 * Revenue month by month, one bar a month stacked by platform: each platform's
 * part in its colour for what its stays left, and paler and hatched for what
 * they cost (its commission, the cleanings and fees of its stays). Every bar
 * is focusable with the figures per platform in a tooltip.
 */
export function PlatformMonths({
  summaries,
  current,
  currency,
}: {
  summaries: MonthSummary[];
  current: Month;
  currency: string;
}) {
  const { locale, m, fmt } = useI18n("revenue");
  const t = m.revenue.platforms;
  const [pointed, setPointed] = useState<Month | null>(null);
  const money = (value: number) => fmt.money(value, currency, { cents: false });
  const range = Math.max(1, ...summaries.map((s) => s.bySource.reduce((sum, line) => sum + line.gross, 0)));
  const px = (amount: number) => (amount > 0 ? Math.max(1, Math.round((amount / range) * HEIGHT)) : 0);
  const nowIndex = Math.max(
    0,
    summaries.findIndex((s) => s.month === current),
  );
  const used = ORDER.filter((source) =>
    summaries.some((s) => s.bySource.some((l) => l.source === source && l.gross > 0)),
  );
  if (used.length === 0) return null;

  return (
    <div {...stylex.props(styles.wrap)}>
      <p {...stylex.props(styles.title)}>{t.byMonth}</p>
      <div role="group" aria-label={t.byMonth} {...stylex.props(styles.chart)}>
        {summaries.map((summary, index) => {
          const lines = ORDER.flatMap((source) => summary.bySource.filter((line) => line.source === source));
          const isCurrent = summary.month === current;
          const month = formatMonth(summary.month, "long", INTL_LOCALE[locale]);
          // The pieces from the baseline up; the last one drawn gets the rounded top.
          const pieces = lines.flatMap((line) => {
            const share = Math.min(line.costs, line.gross);
            return [
              { key: `${line.source}-kept`, style: kept[line.source], amount: line.gross - share },
              { key: `${line.source}-cost`, style: cost[line.source], amount: share },
            ];
          });
          const shown = pieces.filter((piece) => px(piece.amount) > 0);
          return (
            <div
              key={summary.month}
              tabIndex={0}
              role="img"
              aria-label={t.monthBar(
                m.revenue.months.label(month),
                lines
                  .filter((line) => line.gross > 0)
                  .map((line) =>
                    t.monthPart(m.common.sources[line.source], money(line.gross), money(line.costs)),
                  ),
              )}
              onMouseEnter={() => setPointed(summary.month)}
              onMouseLeave={() => setPointed(null)}
              onFocus={() => setPointed(summary.month)}
              onBlur={() => setPointed(null)}
              {...stylex.props(styles.column)}
            >
              <div {...stylex.props(styles.plot)}>
                {shown.map((piece, i) => (
                  <div
                    key={piece.key}
                    {...stylex.props(
                      styles.piece,
                      piece.style,
                      styles.height(px(piece.amount)),
                      i === shown.length - 1 && styles.first,
                      pointed != null && pointed !== summary.month && styles.dim,
                    )}
                  />
                ))}
              </div>
              {pointed === summary.month && (
                <div role="presentation" {...stylex.props(styles.tip)}>
                  <p {...stylex.props(styles.tipTitle)}>{m.revenue.months.label(month)}</p>
                  {lines.length === 0 ? (
                    <p {...stylex.props(styles.amount, styles.muted)}>{t.noStay}</p>
                  ) : (
                    <dl {...stylex.props(styles.lines)}>
                      {lines.map((line) => (
                        <div key={line.source} {...stylex.props(styles.contents)}>
                          <dt {...stylex.props(styles.term)}>
                            <SourceDot source={line.source} />
                            {m.common.sources[line.source]}
                          </dt>
                          <dd {...stylex.props(styles.amount)}>
                            {money(line.gross)}{" "}
                            <span {...stylex.props(styles.muted)}>(−{money(line.costs)})</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              )}
              <span
                {...stylex.props(
                  styles.label,
                  isCurrent && styles.labelCurrent,
                  (index - nowIndex) % 2 !== 0 && styles.sparse,
                )}
              >
                {m.revenue.months.label(formatMonth(summary.month, "short", INTL_LOCALE[locale]))}
              </span>
            </div>
          );
        })}
      </div>
      <ul {...stylex.props(styles.legend)}>
        {used.map((source) => (
          <li key={source} {...stylex.props(styles.key)}>
            <span aria-hidden {...stylex.props(styles.swatch, kept[source])} />
            {m.common.sources[source]}
          </li>
        ))}
        <li {...stylex.props(styles.key)}>
          <span aria-hidden {...stylex.props(styles.swatch, styles.neutralCost)} />
          {t.costsPart}
        </li>
      </ul>
    </div>
  );
}
