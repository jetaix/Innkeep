import * as stylex from "@stylexjs/stylex";
import type { MonthSummary } from "@/features/revenue/compute";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { Card, Hidden, SectionTitle, SourceDot } from "../../ui/primitives";
import { PlatformMonths } from "./platform-months";

const tint = stylex.create({
  airbnb: { backgroundColor: color.airbnb },
  booking: { backgroundColor: color.booking },
  direct: { backgroundColor: color.direct },
});

const size = stylex.create({
  share: (ratio: number) => ({ flexGrow: ratio, flexBasis: 0 }),
});

const styles = stylex.create({
  head: { padding: "1.25rem 1.25rem 0" },
  hint: {
    margin: "0.25rem 0 0",
    maxWidth: "72ch",
    color: color.muted,
    fontSize: text.base,
    lineHeight: 1.55,
  },
  none: { margin: 0, padding: "1rem 1.25rem 1.25rem", color: color.muted },
  // One bar for the whole revenue, a segment per platform in its own colour.
  bar: { display: "flex", gap: 2, height: "0.75rem", margin: "1rem 1.25rem 0" },
  segment: { minWidth: 4, borderRadius: radius.sm },
  // Wide: scrolls sideways inside the card on a phone.
  scroll: { position: "relative", overflowX: "auto", marginTop: "0.5rem" },
  table: { width: "100%", minWidth: "34rem", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" },
  column: {
    padding: "0.625rem 0.5rem",
    color: color.muted,
    fontSize: text.sm,
    fontWeight: 500,
    textAlign: "end",
    whiteSpace: "nowrap",
  },
  cell: {
    padding: "0.75rem 0.5rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
    textAlign: "end",
    whiteSpace: "nowrap",
  },
  start: { paddingInlineStart: "1.25rem", textAlign: "start" },
  end: { paddingInlineEnd: "1.25rem" },
  name: { fontWeight: 500 },
  platform: { display: "inline-flex", alignItems: "center", gap: "0.5rem" },
  muted: { color: color.muted },
  strong: { fontWeight: 600 },
  total: { borderTopColor: color.lineStrong, fontWeight: 600 },
  estimated: { margin: 0, padding: "0.75rem 1.25rem 1.25rem", color: color.muted, fontSize: text.sm },
});

/**
 * The period's revenue split by where each stay came from: a bar of shares,
 * then one line per platform with what its stays cost and what was kept.
 */
export function ByPlatform({
  summary,
  period,
  currency,
  costs = true,
  months,
}: {
  summary: MonthSummary;
  /** The month or year the figures are for, as the page names it. */
  period: string;
  currency: string;
  /** With false, revenue alone: no column for what the stays cost or what was kept. */
  costs?: boolean;
  /** The months to chart one by one, stacked by platform; none, no chart. */
  months?: { summaries: MonthSummary[]; current: string };
}) {
  const { m, fmt } = useI18n("revenue");
  const t = m.revenue.platforms;
  const money = (value: number) => fmt.money(value, currency, { cents: false });
  const lines = summary.bySource;
  const gross = lines.reduce((sum, line) => sum + line.gross, 0);
  const sum = (pick: (line: (typeof lines)[number]) => number) =>
    lines.reduce((total, line) => total + pick(line), 0);
  const share = (value: number) => (gross > 0 ? value / gross : 0);
  const aNight = (kept: number, nights: number) => (nights > 0 ? money(Math.round(kept / nights)) : "–");
  const estimated = sum((line) => line.estimated);

  return (
    <Card>
      <section aria-labelledby="platforms-heading">
        <div {...stylex.props(styles.head)}>
          <SectionTitle id="platforms-heading">{t.title(period)}</SectionTitle>
          <p {...stylex.props(styles.hint)}>{costs ? t.hint : t.grossHint}</p>
        </div>
        {lines.length === 0 ? (
          <p {...stylex.props(styles.none)}>{t.none(period)}</p>
        ) : (
          <>
            {gross > 0 && (
              <>
                <Hidden>
                  {t.shares(
                    lines.map((line) =>
                      t.part(m.common.sources[line.source], fmt.percent(share(line.gross))),
                    ),
                  )}
                </Hidden>
                <div aria-hidden {...stylex.props(styles.bar)}>
                  {lines
                    .filter((line) => line.gross > 0)
                    .map((line) => (
                      <span
                        key={line.source}
                        title={t.part(m.common.sources[line.source], fmt.percent(share(line.gross)))}
                        {...stylex.props(styles.segment, tint[line.source], size.share(line.gross))}
                      />
                    ))}
                </div>
              </>
            )}
            {months && (
              <PlatformMonths summaries={months.summaries} current={months.current} currency={currency} />
            )}
            <div {...stylex.props(styles.scroll)}>
              <table {...stylex.props(styles.table)}>
                <thead>
                  <tr>
                    <th scope="col" {...stylex.props(styles.column, styles.start)}>
                      {t.platform}
                    </th>
                    <th scope="col" {...stylex.props(styles.column)}>
                      {t.revenue}
                    </th>
                    <th scope="col" {...stylex.props(styles.column)}>
                      {t.share}
                    </th>
                    {costs && (
                      <>
                        <th scope="col" {...stylex.props(styles.column)}>
                          {t.costs}
                        </th>
                        <th scope="col" {...stylex.props(styles.column)}>
                          {t.kept}
                        </th>
                      </>
                    )}
                    <th scope="col" {...stylex.props(styles.column)}>
                      {t.stays}
                    </th>
                    <th scope="col" {...stylex.props(styles.column)}>
                      {t.nights}
                    </th>
                    <th scope="col" {...stylex.props(styles.column, styles.end)}>
                      {costs ? t.perNight : t.grossPerNight}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.source}>
                      <th scope="row" {...stylex.props(styles.cell, styles.start, styles.name)}>
                        <span {...stylex.props(styles.platform)}>
                          <SourceDot source={line.source} />
                          {m.common.sources[line.source]}
                        </span>
                      </th>
                      <td {...stylex.props(styles.cell)}>{money(line.gross)}</td>
                      <td {...stylex.props(styles.cell, styles.muted)}>{fmt.percent(share(line.gross))}</td>
                      {costs && (
                        <>
                          <td {...stylex.props(styles.cell, styles.muted)}>{money(line.costs)}</td>
                          <td {...stylex.props(styles.cell, styles.strong)}>{money(line.net)}</td>
                        </>
                      )}
                      <td {...stylex.props(styles.cell, styles.muted)}>{line.arrivals}</td>
                      <td {...stylex.props(styles.cell, styles.muted)}>{line.nights}</td>
                      <td {...stylex.props(styles.cell, styles.end)}>
                        {aNight(costs ? line.net : line.gross, line.nights)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {lines.length > 1 && (
                  <tfoot>
                    <tr>
                      <th scope="row" {...stylex.props(styles.cell, styles.total, styles.start)}>
                        {t.total}
                      </th>
                      <td {...stylex.props(styles.cell, styles.total)}>{money(gross)}</td>
                      <td {...stylex.props(styles.cell, styles.total)} />
                      {costs && (
                        <>
                          <td {...stylex.props(styles.cell, styles.total)}>
                            {money(sum((line) => line.costs))}
                          </td>
                          <td {...stylex.props(styles.cell, styles.total)}>
                            {money(sum((line) => line.net))}
                          </td>
                        </>
                      )}
                      <td {...stylex.props(styles.cell, styles.total)}>{sum((line) => line.arrivals)}</td>
                      <td {...stylex.props(styles.cell, styles.total)}>{sum((line) => line.nights)}</td>
                      <td {...stylex.props(styles.cell, styles.total, styles.end)}>
                        {aNight(
                          sum((line) => (costs ? line.net : line.gross)),
                          sum((line) => line.nights),
                        )}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {estimated > 0 && <p {...stylex.props(styles.estimated)}>{t.estimated(money(estimated))}</p>}
          </>
        )}
      </section>
    </Card>
  );
}
