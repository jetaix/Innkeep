import * as stylex from "@stylexjs/stylex";
import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type { OtaChannel } from "@/db/schema";
import type { Night, PriceSuggestion } from "@/features/pricing/compute";
import type { Pricing } from "@/features/pricing/queries";
import { useI18n } from "../../i18n";
import { color, text } from "../../tokens.stylex";
import { buttonStyle } from "../../ui/button";
import { Card, Hidden, SectionTitle, SourceDot } from "../../ui/primitives";
import { cheaperOf } from "./gap";

const WIDE = "@media (min-width: 40rem)";

const styles = stylex.create({
  head: {
    padding: "0.875rem 1.25rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  subtitle: {
    maxWidth: "75ch",
    margin: "0.25rem 0 0",
    color: color.muted,
    fontSize: text.base,
    lineHeight: 1.5,
    textWrap: "pretty",
  },
  none: { margin: 0, padding: "1rem 1.25rem", color: color.muted, fontSize: text.base },
  foot: {
    margin: 0,
    padding: "0.75rem 1.25rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
    color: color.muted,
    fontSize: text.sm,
  },
  // A wide table scrolls inside its own frame, never the page.
  scroll: { position: "relative", overflowX: "auto" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "start",
    fontVariantNumeric: "tabular-nums",
  },
  th: { color: color.muted, fontSize: text.sm, fontWeight: 500, textAlign: "start", verticalAlign: "bottom" },
  row: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.line },
  takenRow: { color: color.muted },
  edge: { padding: "0.5rem 1.25rem" },
  // The sample stays: one group of lines per stay, a rule between stays only.
  stays: { minWidth: "21rem" },
  stay: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.line },
  stayHead: { textAlign: "start", fontWeight: 400, paddingTop: "0.75rem", paddingBottom: 0 },
  platform: { textAlign: "start", fontWeight: 400, verticalAlign: "top", whiteSpace: "nowrap" },
  top: { verticalAlign: "top" },
  // On a phone the "lower" word sits above the price, and a check button is its icon alone.
  lowerAbove: {
    display: { default: "block", [WIDE]: "inline" },
    marginInlineEnd: { default: 0, [WIDE]: "0.5rem" },
  },
  tight: { paddingInline: { default: "0.375rem", [WIDE]: "0.75rem" } },
  nowrapWide: { whiteSpace: { default: "normal", [WIDE]: "nowrap" } },
  wideCell: { display: { default: "none", [WIDE]: "table-cell" } },
  phoneCheck: {
    display: { default: "flex", [WIDE]: "none" },
    alignItems: "center",
    gap: "0.25rem",
    marginTop: "0.25rem",
    color: color.muted,
    fontSize: text.sm,
    textDecoration: "underline",
    textUnderlineOffset: "0.2em",
  },
  gapNote: {
    display: { default: "block", [WIDE]: "inline" },
    marginInlineStart: { default: 0, [WIDE]: "0.5rem" },
  },
  was: { marginInlineEnd: "0.375rem", color: color.faint, fontSize: text.sm },
  cell: { padding: "0.5rem 0.75rem" },
  end: { textAlign: "end" },
  nowrap: { whiteSpace: "nowrap" },
  channel: { display: "inline-flex", alignItems: "center", gap: "0.375rem" },
  strong: { fontWeight: 500 },
  muted: { color: color.muted },
  faint: { color: color.faint },
  // The lower of two prices: heavier, and said in words.
  lower: { fontWeight: 600 },
  lowerLabel: { marginInlineEnd: "0.5rem", color: color.muted, fontSize: text.sm, fontWeight: 400 },
  small: { fontSize: text.sm },
  below: { display: "block", color: color.muted, fontSize: text.sm },
  note: { marginInlineStart: "0.5rem", color: color.muted, fontSize: text.sm },
  misaligned: { color: color.warn, fontWeight: 500 },
  advice: { fontSize: text.base },
  // The nights to adjust
  list: { margin: 0, padding: 0, listStyle: "none" },
  item: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "14rem 1fr" },
    columnGap: "1rem",
    rowGap: "0.125rem",
    padding: "0.6875rem 1.25rem",
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
    fontSize: text.base,
  },
  when: { color: color.muted, fontVariantNumeric: "tabular-nums" },
});

const CHANNELS = ["airbnb", "booking"] as const;

/**
 * A few sample stays, comparing the calendar's nightly prices with the total
 * each platform shows a guest. One line per platform under each stay, so
 * Airbnb and Booking.com read the same way. Each check is one page the host
 * opens; Innkeep never loads Airbnb or Booking.com by itself.
 */
export function GuestChecks({
  pricing,
  currency,
  links,
  canOpen,
}: {
  pricing: Pick<Pricing, "coverage" | "guestChecks">;
  currency: string;
  /** The public listing for each sample stay, in the order of `pricing.guestChecks`. */
  links: Partial<Record<OtaChannel, string>>[];
  /** Whether the extension is switched on, so a page opened from here is read. */
  canOpen: boolean;
}) {
  const { m, fmt } = useI18n("pricing");
  const t = m.pricing.guest;
  if (!pricing.coverage.airbnb) return null;
  const money = (amount: number) => fmt.money(amount, currency, { cents: false });
  const rows = pricing.guestChecks.map((check, index) => ({ ...check, links: links[index] ?? {} }));

  // When the guest totals were read, said once below the table rather than in every cell.
  const reads = rows.flatMap((row) => CHANNELS.flatMap((channel) => row.quotes[channel]?.seenAt ?? []));
  const newest = reads.length ? fmt.timeAgo(Math.max(...reads)) : null;
  const oldest = reads.length ? fmt.timeAgo(Math.min(...reads)) : null;
  const readNote =
    newest && oldest ? (newest === oldest ? t.readOnce(newest) : t.readSpan(newest, oldest)) : null;

  return (
    <Card>
      <div {...stylex.props(styles.head)}>
        <SectionTitle>{t.title}</SectionTitle>
        <p {...stylex.props(styles.subtitle)}>{t.subtitle}</p>
      </div>
      {rows.length === 0 ? (
        <p {...stylex.props(styles.none)}>{t.none}</p>
      ) : (
        <div {...stylex.props(styles.scroll)}>
          <table {...stylex.props(styles.table, styles.stays)}>
            <thead>
              <tr>
                <th scope="col" {...stylex.props(styles.th, styles.edge)}>
                  {t.stay}
                </th>
                <th scope="col" {...stylex.props(styles.th, styles.cell, styles.tight, styles.end)}>
                  {t.calendar}
                </th>
                <th scope="col" {...stylex.props(styles.th, styles.cell, styles.tight, styles.end)}>
                  {t.paid}
                </th>
                <td {...stylex.props(styles.edge, styles.wideCell)} />
              </tr>
            </thead>
            {rows.map((check) => {
              const { airbnb, booking } = check.quotes;
              const gap = airbnb && booking ? booking.total - airbnb.total : null;
              const cheaper = cheaperOf(airbnb?.total ?? null, booking?.total ?? null);
              const dates = m.pricing.table.range(fmt.date(check.checkIn), fmt.date(check.checkOut));
              const checkLabel = (channel: OtaChannel) =>
                `${t.checkOn(m.common.sources[channel])}, ${dates} (${m.common.actions.newTab})`;
              return (
                <tbody key={check.checkIn} {...stylex.props(styles.stay)}>
                  <tr>
                    <th scope="rowgroup" colSpan={4} {...stylex.props(styles.edge, styles.stayHead)}>
                      <span {...stylex.props(styles.strong)}>{dates}</span>
                      {gap != null && airbnb && (
                        <span {...stylex.props(styles.note, styles.gapNote)} title={t.gapLabel}>
                          {t.gap(money(Math.abs(gap)), fmt.percent(Math.abs(gap) / airbnb.total), gap < 0)}
                        </span>
                      )}
                    </th>
                  </tr>
                  {CHANNELS.map((channel) => {
                    const quote = check.quotes[channel];
                    const calendar = check.calendar[channel];
                    const link = check.links[channel];
                    return (
                      <tr key={channel}>
                        <th scope="row" {...stylex.props(styles.edge, styles.platform)}>
                          <span {...stylex.props(styles.channel)}>
                            <SourceDot source={channel} />
                            {m.common.sources[channel]}
                          </span>
                          {/* On a phone the check link sits under the platform, where there is room for it. */}
                          {link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener"
                              title={t.hint}
                              aria-label={checkLabel(channel)}
                              {...stylex.props(styles.phoneCheck)}
                            >
                              {t.check}
                              <ExternalLink aria-hidden size={12} />
                            </a>
                          ) : null}
                        </th>
                        <td {...stylex.props(styles.cell, styles.tight, styles.end, styles.top)}>
                          {calendar == null ? (
                            <span {...stylex.props(styles.muted, styles.small)}>{t.noCalendar}</span>
                          ) : (
                            <>
                              <span {...stylex.props(styles.nowrap)}>{money(calendar)}</span>
                              <span {...stylex.props(styles.below, styles.nowrap)}>
                                {t.perNight(money(calendar / 3))}
                              </span>
                            </>
                          )}
                        </td>
                        <td {...stylex.props(styles.cell, styles.tight, styles.end, styles.top)}>
                          {quote ? (
                            <span title={t.read(fmt.timeAgo(quote.seenAt))}>
                              <span {...stylex.props(styles.nowrapWide)}>
                                {cheaper === channel && (
                                  <span {...stylex.props(styles.lowerLabel, styles.lowerAbove)}>
                                    {m.pricing.gap.lower}
                                  </span>
                                )}
                                {quote.original ? (
                                  <s {...stylex.props(styles.was)}>
                                    <Hidden>{t.was(money(quote.original))}</Hidden>
                                    <span aria-hidden>{money(quote.original)}</span>
                                  </s>
                                ) : null}
                                <span {...stylex.props(cheaper === channel ? styles.lower : styles.strong)}>
                                  {money(quote.total)}
                                </span>
                              </span>
                              {calendar != null && (
                                <span {...stylex.props(styles.below)}>
                                  {quote.total >= calendar
                                    ? t.extra(money(quote.total - calendar))
                                    : t.less(money(calendar - quote.total))}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span {...stylex.props(styles.muted, styles.small)}>{t.notChecked}</span>
                          )}
                        </td>
                        <td {...stylex.props(styles.edge, styles.end, styles.top, styles.wideCell)}>
                          {link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener"
                              title={t.hint}
                              aria-label={checkLabel(channel)}
                              {...stylex.props(buttonStyle({ size: "sm" }))}
                            >
                              {t.check}
                              <ExternalLink aria-hidden size={14} />
                            </a>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
      {rows.length > 0 && readNote && <p {...stylex.props(styles.foot)}>{readNote}</p>}
      {canOpen && rows.length > 0 && !rows[0].links.booking && (
        <p {...stylex.props(styles.foot)}>{t.noBookingLink}</p>
      )}
    </Card>
  );
}

type Advice = { title: string; why?: string };

/** A suggestion in words: what to do and, when it helps, why. */
function useSuggestionText(currency: string) {
  const { m, fmt } = useI18n("pricing");
  const s = m.pricing.suggestion;
  const money = (amount: number) => fmt.money(amount, currency, { cents: false });
  return (suggestion: PriceSuggestion, night: Night): Advice => {
    switch (suggestion.kind) {
      case "align":
        return suggestion.direction === "raise"
          ? { title: s.raise(money(suggestion.target)), why: s.raiseWhy(money(night.airbnbNet ?? 0)) }
          : { title: s.lower(money(suggestion.target)), why: s.lowerWhy };
      case "lastMinute":
        return { title: s.lastMinute(fmt.percent(suggestion.percent)) };
      case "orphan":
        return { title: s.orphan(suggestion.nights) };
      case "belowHistory":
        return { title: s.belowHistory(money(suggestion.earned)) };
    }
  };
}

const TODO_LIMIT = 10;

/** The free nights worth a change, with nights in a row that call for the same thing shown as one line. */
export function ToAdjust({ nights, currency }: { nights: Night[]; currency: string }) {
  const { m, fmt } = useI18n("pricing");
  const t = m.pricing.todo;
  const describe = useSuggestionText(currency);
  const day = (date: string) => fmt.date(date, { weekday: "short", day: "numeric", month: "short" });

  const groups: ({ first: string; last: string; nights: number } & Advice)[] = [];
  nights.forEach((night, index) => {
    if (night.takenBy || !night.suggestion) return;
    const advice = describe(night.suggestion, night);
    const previous = groups.at(-1);
    if (previous && previous.title === advice.title && nights[index - 1]?.date === previous.last) {
      previous.last = night.date;
      previous.nights++;
    } else groups.push({ first: night.date, last: night.date, nights: 1, ...advice });
  });

  return (
    <Card>
      <div {...stylex.props(styles.head)}>
        <SectionTitle>{t.title}</SectionTitle>
        <p {...stylex.props(styles.subtitle)}>{t.subtitle}</p>
      </div>
      {groups.length === 0 ? (
        <p {...stylex.props(styles.none)}>{t.none}</p>
      ) : (
        <ul {...stylex.props(styles.list)}>
          {groups.slice(0, TODO_LIMIT).map((group) => (
            <li key={group.first} {...stylex.props(styles.item)}>
              <span {...stylex.props(styles.when)}>
                {group.nights === 1
                  ? day(group.first)
                  : `${m.pricing.table.range(day(group.first), day(group.last))} (${m.common.count.nights(group.nights)})`}
              </span>
              <span>
                <span {...stylex.props(styles.strong)}>{group.title}</span>
                {group.why && <span {...stylex.props(styles.muted)}>, {group.why}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {groups.length > TODO_LIMIT && (
        <p {...stylex.props(styles.foot)}>{t.more(groups.length - TODO_LIMIT)}</p>
      )}
    </Card>
  );
}

/** Consecutive taken nights held by the same source become one row; free nights stay one each. */
type Row =
  | { kind: "free"; night: Night }
  | { kind: "taken"; by: NonNullable<Night["takenBy"]>; first: Night; last: Night; nights: number };

function toRows(nights: Night[]): Row[] {
  const rows: Row[] = [];
  for (const night of nights) {
    const previous = rows.at(-1);
    if (!night.takenBy) rows.push({ kind: "free", night });
    else if (previous?.kind === "taken" && previous.by === night.takenBy) {
      previous.last = night;
      previous.nights++;
    } else rows.push({ kind: "taken", by: night.takenBy, first: night, last: night, nights: 1 });
  }
  return rows;
}

/** Every night of the period: the figures the chart draws, as text. */
export function NightTable({ nights, currency }: { nights: Night[]; currency: string }) {
  const { m, fmt } = useI18n("pricing");
  const t = m.pricing.table;
  const money = (amount: number | null) =>
    amount == null ? (
      <span {...stylex.props(styles.faint)}>–</span>
    ) : (
      fmt.money(amount, currency, { cents: false })
    );
  const day = (date: string) => fmt.date(date, { weekday: "short", day: "numeric", month: "short" });

  const describe = useSuggestionText(currency);

  return (
    <Card>
      <div {...stylex.props(styles.scroll)}>
        <table {...stylex.props(styles.table)}>
          <thead>
            <tr>
              <th scope="col" {...stylex.props(styles.th, styles.edge)}>
                {t.night}
              </th>
              {CHANNELS.map((channel) => (
                <th key={channel} scope="col" {...stylex.props(styles.th, styles.cell, styles.end)}>
                  <span {...stylex.props(styles.channel)}>
                    <SourceDot source={channel} />
                    {m.common.sources[channel]}
                  </span>
                </th>
              ))}
              <th scope="col" {...stylex.props(styles.th, styles.cell, styles.end)}>
                {t.gap}
              </th>
              <th scope="col" {...stylex.props(styles.th, styles.edge)}>
                {t.suggestion}
              </th>
            </tr>
          </thead>
          <tbody>
            {toRows(nights).map((row) =>
              row.kind === "taken" ? (
                <tr key={row.first.date} {...stylex.props(styles.row, styles.takenRow)}>
                  <td {...stylex.props(styles.edge, styles.nowrap)}>
                    {row.nights === 1
                      ? day(row.first.date)
                      : t.range(day(row.first.date), day(row.last.date))}
                  </td>
                  <td colSpan={4} {...stylex.props(styles.cell, styles.small)}>
                    {t.taken[row.by]}, {m.common.count.nights(row.nights)}
                  </td>
                </tr>
              ) : (
                <FreeNight
                  key={row.night.date}
                  night={row.night}
                  day={day}
                  money={money}
                  advice={row.night.suggestion ? describe(row.night.suggestion, row.night) : null}
                />
              ),
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function FreeNight({
  night,
  day,
  money,
  advice,
}: {
  night: Night;
  day: (date: string) => string;
  money: (amount: number | null) => ReactNode;
  advice: Advice | null;
}) {
  const { m } = useI18n("pricing");
  const priced = night.airbnb != null || night.booking != null;
  const cheaper = cheaperOf(night.airbnb, night.booking);
  return (
    <tr {...stylex.props(styles.row)}>
      <td {...stylex.props(styles.edge, styles.nowrap)}>
        {day(night.date)}
        {night.note && <span {...stylex.props(styles.note)}>{night.note}</span>}
      </td>
      {CHANNELS.map((channel) => (
        <td key={channel} {...stylex.props(styles.cell, styles.end, styles.nowrap)}>
          {cheaper === channel && <span {...stylex.props(styles.lowerLabel)}>{m.pricing.gap.lower}</span>}
          <span {...stylex.props(cheaper === channel && styles.lower)}>{money(night[channel])}</span>
        </td>
      ))}
      <td
        {...stylex.props(
          styles.cell,
          styles.end,
          styles.nowrap,
          night.suggestion?.kind === "align" ? styles.misaligned : styles.muted,
        )}
      >
        {night.gap == null ? (
          <span {...stylex.props(styles.faint, styles.small)}>{priced ? "–" : m.pricing.table.noPrice}</span>
        ) : (
          <>
            {night.gap > 0 ? "+" : night.gap < 0 ? "−" : ""}
            {money(Math.abs(night.gap))}
          </>
        )}
      </td>
      <td {...stylex.props(styles.edge, styles.advice)}>
        {advice ? (
          <>
            <span {...stylex.props(styles.strong)}>{advice.title}</span>
            {advice.why && <span {...stylex.props(styles.muted)}>, {advice.why}</span>}
          </>
        ) : null}
      </td>
    </tr>
  );
}
