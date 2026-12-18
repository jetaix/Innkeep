import * as stylex from "@stylexjs/stylex";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Fragment, useState } from "react";
import type { Charge, Property, Reservation } from "@/db/schema";
import { combineMonths, formatMonth, type MonthSummary } from "@/features/revenue/compute";
import { loanCosts } from "@/features/revenue/loans";
import { INTL_LOCALE } from "@/i18n/config";
import { revenueQuery, revenueYearsQuery } from "../../api/queries";
import { AddCharge, ChargeRow } from "../../features/revenue/charges";
import { AddLoan, LoanRow, type LoanWithTable } from "../../features/revenue/loans";
import { MonthChart } from "../../features/revenue/month-chart";
import { ByPlatform } from "../../features/revenue/by-platform";
import { ProfitCards } from "../../features/revenue/profit";
import { loadMessages, useI18n } from "../../i18n";
import { color, radius, shadow, text } from "../../tokens.stylex";
import { Card, EmptyState, PageHeader, SectionTitle } from "../../ui/primitives";
import { figureStyle } from "../../ui/slab";

/** The last twelve months, this one and the four ahead. */
const months = () => revenueQuery({ back: 12 });

/** Revenue alone by default; the charges, fees and loans, and what is left after them, on their own tab. */
const TABS = ["revenue", "charges"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_app/revenue")({
  validateSearch: (search: Record<string, unknown>): { tab?: "charges"; view?: "years" } => ({
    tab: search.tab === "charges" ? "charges" : undefined,
    view: search.view === "years" ? "years" : undefined,
  }),
  loaderDeps: ({ search }) => ({ view: search.view }),
  // Started while this route's code downloads; the components read the same queries.
  loader: ({ context: { queryClient }, deps }) => {
    void loadMessages("revenue");
    return deps.view === "years"
      ? queryClient.ensureQueryData(revenueYearsQuery)
      : queryClient.ensureQueryData(months());
  },
  component: RevenuePage,
});

const WIDE = "@media (min-width: 40rem)";
const XL = "@media (min-width: 80rem)";

const styles = stylex.create({
  page: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [XL]: "minmax(0, 1.6fr) minmax(0, 1fr)" },
    alignItems: "start",
    columnGap: "2.5rem",
    rowGap: "2rem",
    maxWidth: "76rem",
  },
  // Revenue alone has no column of charges beside it.
  single: { gridTemplateColumns: "minmax(0, 1fr)", maxWidth: "56rem" },
  main: { display: "flex", flexDirection: "column", gap: "1.5rem", minWidth: 0 },
  // The one lifted panel of the page: what the month pays, and the months around it.
  pays: {
    padding: { default: "1.25rem", [WIDE]: "1.75rem" },
    borderRadius: { default: radius.xl, [WIDE]: "28px" },
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  split: {
    display: "flex",
    // The switch goes above the figure when the two do not fit side by side.
    flexWrap: "wrap-reverse",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: "1rem",
  },
  statement: { flexBasis: "18rem", flexGrow: 1, minWidth: 0, maxWidth: "36rem", margin: 0, fontWeight: 400 },
  figure: { display: "block", fontSize: { default: "3rem", [WIDE]: "4rem" } },
  loss: { color: color.critical },
  sentence: {
    display: "block",
    marginTop: "0.5rem",
    color: color.muted,
    fontSize: text.md,
    lineHeight: 1.55,
    textWrap: "pretty",
  },
  // Two views of the same figures, side by side in one pill.
  views: {
    display: "flex",
    flexShrink: 0,
    padding: "0.1875rem",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
  },
  view: {
    display: "flex",
    alignItems: "center",
    height: "1.75rem",
    paddingInline: "0.75rem",
    borderRadius: radius.full,
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.sm,
    fontWeight: 500,
    textDecoration: "none",
    whiteSpace: "nowrap",
    transitionProperty: "background-color, box-shadow, color",
    transitionDuration: "200ms",
  },
  chosen: { backgroundColor: color.panel, color: color.ink, boxShadow: shadow.card },
  head: {
    padding: "0.875rem 1.25rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  hint: { margin: "0.25rem 0 0", color: color.muted, fontSize: text.base, lineHeight: 1.5 },
  scroll: { position: "relative", overflowX: "auto" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "start",
    fontSize: text.md,
    fontVariantNumeric: "tabular-nums",
  },
  caption: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
  columns: { color: color.muted, fontSize: text.sm },
  column: { padding: "0.5rem 0.5rem 0.375rem", fontWeight: 500, textAlign: "end", whiteSpace: "nowrap" },
  // The whole heading is the button: the arrow shows on the sorted column only.
  sort: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.25rem",
    padding: "0.25rem",
    borderWidth: 0,
    borderRadius: radius.sm,
    backgroundColor: { default: "transparent", ":hover": color.sunken },
    color: "inherit",
    font: "inherit",
    whiteSpace: "nowrap",
    cursor: "pointer",
  },
  sortStart: { marginInlineStart: "-0.25rem" },
  sorted: { color: color.ink },
  hiddenArrow: { visibility: "hidden" },
  line: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.line },
  cell: { padding: "0.5625rem 0.75rem", textAlign: "end", whiteSpace: "nowrap" },
  name: { fontWeight: 500, textAlign: "start" },
  start: { paddingInlineStart: "1.25rem", textAlign: "start" },
  end: { paddingInlineEnd: "1.25rem" },
  muted: { color: color.muted },
  strong: { fontWeight: 500 },
  // A month with no stay in it: present, and quiet.
  quiet: { color: color.muted, fontWeight: 400 },
  // The month we are in is told by weight and by words, not by a grey block.
  now: { color: color.ink, fontWeight: 600 },
  below: { display: "block", color: color.muted, fontSize: text.sm, fontWeight: 400 },
  list: { margin: 0, padding: 0, listStyle: "none" },
  figures: { fontVariantNumeric: "tabular-nums" },
  cost: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "1rem",
    padding: "0.5625rem 1.25rem",
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  small: { color: color.muted, fontSize: text.sm },
  // The charges are read and edited on the ground itself: ink and hairlines, no panel.
  aside: { minWidth: 0 },
  asideHead: { paddingBottom: "0.875rem" },
  next: { marginTop: "2.5rem" },
  ruled: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.lineStrong },
  none: { margin: 0, paddingBlock: "1rem", color: color.muted, lineHeight: 1.55 },
});

function RevenuePage() {
  const t = useI18n("revenue").m.revenue;
  const { view, tab = "revenue" } = Route.useSearch();
  return (
    <>
      <PageHeader title={t.title} description={tab === "charges" ? t.chargesDescription : t.description}>
        <nav aria-label={t.tabs.label} {...stylex.props(styles.views)}>
          {TABS.map((option) => (
            <Link
              key={option}
              to="/revenue"
              search={{ tab: option === "charges" ? "charges" : undefined, view }}
              aria-current={option === tab ? "page" : undefined}
              {...stylex.props(styles.view, option === tab && styles.chosen)}
            >
              {t.tabs[option]}
            </Link>
          ))}
        </nav>
      </PageHeader>
      {/* Keyed by tab: each tab sorts its own table from scratch. */}
      {view === "years" ? <ByYear key={tab} tab={tab} /> : <ByMonth key={tab} tab={tab} />}
    </>
  );
}

function ByMonth({ tab }: { tab: Tab }) {
  return <Revenue {...useSuspenseQuery(months()).data} tab={tab} />;
}

function ByYear({ tab }: { tab: Tab }) {
  return <Revenue {...useSuspenseQuery(revenueYearsQuery).data} tab={tab} byYear />;
}

const REVENUE_VIEWS = ["months", "years"] as const;

type SortKey = "month" | "stays" | "revenue" | "charges" | "net" | "nights" | "occupancy";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const SORT_VALUE: Record<SortKey, (summary: MonthSummary) => number | string> = {
  month: (summary) => summary.month,
  stays: (summary) => summary.arrivals,
  revenue: (summary) => summary.gross,
  charges: (summary) => summary.charges,
  net: (summary) => summary.net,
  nights: (summary) => summary.bookedNights,
  occupancy: (summary) => summary.occupancy,
};

/** A new column starts with its largest first; the same column again turns the order round. */
const toggle = (sort: Sort, key: SortKey): Sort =>
  sort.key === key ? { key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" };

/** Ties keep the newest month first. */
function sortSummaries(summaries: MonthSummary[], sort: Sort): MonthSummary[] {
  const value = SORT_VALUE[sort.key];
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...summaries].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x !== y) return (x < y ? -1 : 1) * sign;
    return a.month < b.month ? 1 : -1;
  });
}

function Revenue({
  currency,
  current,
  summaries,
  charges,
  loans,
  properties,
  guestStays,
  tab,
  byYear = false,
}: {
  currency: string;
  current: string;
  summaries: MonthSummary[];
  charges: Charge[];
  loans: LoanWithTable[];
  properties: Property[];
  guestStays: Reservation[];
  tab: Tab;
  byYear?: boolean;
}) {
  const withCosts = tab === "charges";
  const { locale, m, fmt } = useI18n("revenue");
  const t = m.revenue;
  const view = byYear ? "years" : "months";
  // Newest first; any column can sort the table, a second click turns the order round.
  const [sort, setSort] = useState<Sort>({ key: "month", dir: "desc" });
  if (properties.length === 0) {
    return <EmptyState title={t.empty.title}>{t.empty.body}</EmptyState>;
  }
  // The month or year we are in: its figures head the card and its costs are listed.
  const thisMonth = summaries.find((summary) => summary.month === current) ?? summaries[0];
  const money = (value: number) => fmt.money(value, currency, { cents: false });
  const monthName = (month: string) => (byYear ? month : formatMonth(month, "long", INTL_LOCALE[locale]));

  // A month with no stay and no revenue is listed, quietly.
  const empty = (summary: MonthSummary) => summary.gross === 0 && summary.bookedNights === 0;
  // The months ahead are listed only once something is booked in them: a row of zeros says nothing yet.
  const listed = byYear
    ? summaries
    : summaries.filter((summary) => summary.month <= current || !empty(summary));

  // Revenue: what came in and how full the place was. Charges: what came in, what went out, what is left.
  const columns = (
    withCosts
      ? [
          { key: "month", label: byYear ? t.years.year : t.months.month },
          { key: "revenue", label: t.months.revenue },
          { key: "charges", label: t.months.costs },
          { key: "net", label: t.months.net },
        ]
      : [
          { key: "month", label: byYear ? t.years.year : t.months.month },
          ...(byYear ? [{ key: "stays", label: t.years.stays } as const] : []),
          { key: "revenue", label: t.months.revenue },
          { key: "nights", label: t.months.nights },
          { key: "occupancy", label: t.months.occupancy },
        ]
  ) satisfies readonly { key: SortKey; label: string }[];
  const tableTitle = withCosts
    ? byYear
      ? t.years.title
      : t.months.title
    : byYear
      ? t.years.grossTitle
      : t.months.grossTitle;
  const rows = sortSummaries(listed, sort);

  // The platforms over the months the table looks back on, so a platform with no stay this month still shows.
  const lookedBack = summaries.filter((summary) => summary.month <= current).slice(-12);
  const platforms = byYear ? thisMonth : combineMonths(current, lookedBack);
  const platformPeriod = byYear ? t.platforms.inPeriod(current) : t.platforms.lastMonths(lookedBack.length);

  const cell = (summary: MonthSummary, key: SortKey, last: boolean, quiet: boolean, isNow: boolean) => {
    const end = last && styles.end;
    switch (key) {
      case "stays":
        return <td {...stylex.props(styles.cell, styles.muted, end)}>{summary.arrivals}</td>;
      case "revenue":
        return (
          <td
            {...stylex.props(
              styles.cell,
              !withCosts && styles.strong,
              quiet && styles.quiet,
              isNow && styles.now,
              end,
            )}
          >
            {money(summary.gross)}
          </td>
        );
      case "charges":
        return <td {...stylex.props(styles.cell, styles.muted, end)}>{money(summary.charges)}</td>;
      case "net":
        return (
          <td
            {...stylex.props(
              styles.cell,
              styles.strong,
              quiet && styles.quiet,
              isNow && styles.now,
              // A loss is a state only where there were stays to pay for it.
              !quiet && summary.net < 0 && styles.loss,
              end,
            )}
          >
            {money(summary.net)}
          </td>
        );
      case "nights":
        return <td {...stylex.props(styles.cell, styles.muted, end)}>{summary.bookedNights}</td>;
      case "occupancy":
        return <td {...stylex.props(styles.cell, styles.muted, end)}>{fmt.percent(summary.occupancy)}</td>;
      default:
        return null;
    }
  };

  const estimated = thisMonth.estimated > 0 ? money(thisMonth.estimated) : null;

  return (
    <div {...stylex.props(styles.page, !withCosts && styles.single)}>
      <div {...stylex.props(styles.main)}>
        {withCosts && (
          <ProfitCards
            properties={properties}
            stays={guestStays}
            costs={[...charges, ...loanCosts(loans)]}
            currency={currency}
          />
        )}
        <section {...stylex.props(styles.pays)}>
          <div {...stylex.props(styles.split)}>
            <h2 {...stylex.props(styles.statement)}>
              {withCosts ? (
                <>
                  <span {...stylex.props(figureStyle, styles.figure, thisMonth.net < 0 && styles.loss)}>
                    {money(thisMonth.net)}
                  </span>
                  <span {...stylex.props(styles.sentence)}>
                    {t.months.leaves(
                      monthName(current),
                      money(thisMonth.gross),
                      money(thisMonth.charges),
                      estimated,
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span {...stylex.props(figureStyle, styles.figure)}>{money(thisMonth.gross)}</span>
                  <span {...stylex.props(styles.sentence)}>
                    {t.months.bringsIn(
                      monthName(current),
                      thisMonth.bookedNights,
                      fmt.percent(thisMonth.occupancy),
                      estimated,
                    )}
                  </span>
                </>
              )}
            </h2>
            <nav aria-label={t.view.label} {...stylex.props(styles.views)}>
              {REVENUE_VIEWS.map((option) => (
                <Link
                  key={option}
                  to="/revenue"
                  search={{
                    tab: withCosts ? "charges" : undefined,
                    view: option === "years" ? "years" : undefined,
                  }}
                  aria-current={option === view ? "page" : undefined}
                  {...stylex.props(styles.view, option === view && styles.chosen)}
                >
                  {t.view[option]}
                </Link>
              ))}
            </nav>
          </div>
          <MonthChart
            summaries={summaries}
            current={current}
            currency={currency}
            unit={byYear ? "year" : "month"}
            show={withCosts ? "net" : "stacked"}
          />
        </section>

        <Card>
          <div {...stylex.props(styles.scroll)}>
            <table {...stylex.props(styles.table)}>
              <caption {...stylex.props(styles.caption)}>{tableTitle}</caption>
              <thead {...stylex.props(styles.columns)}>
                <tr>
                  {columns.map((column, index) => {
                    const sorted = sort.key === column.key;
                    const Arrow = sort.dir === "asc" ? ArrowUp : ArrowDown;
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        aria-sort={sorted ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                        {...stylex.props(
                          styles.column,
                          index === 0 && styles.start,
                          index === columns.length - 1 && styles.end,
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setSort(toggle(sort, column.key))}
                          {...stylex.props(
                            styles.sort,
                            index === 0 && styles.sortStart,
                            sorted && styles.sorted,
                          )}
                        >
                          {column.label}
                          <Arrow aria-hidden size={12} {...stylex.props(!sorted && styles.hiddenArrow)} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((summary) => {
                  const isNow = summary.month === current;
                  const quiet = empty(summary) && !isNow;
                  return (
                    <tr
                      key={summary.month}
                      aria-current={isNow ? "date" : undefined}
                      {...stylex.props(styles.line)}
                    >
                      <th
                        scope="row"
                        {...stylex.props(
                          styles.cell,
                          styles.name,
                          styles.start,
                          quiet && styles.quiet,
                          isNow && styles.now,
                        )}
                      >
                        {t.months.label(monthName(summary.month))}
                        {isNow && (
                          <span {...stylex.props(styles.below)}>
                            {byYear ? t.years.inProgress : t.months.now}
                          </span>
                        )}
                      </th>
                      {columns.slice(1).map((column, index) => (
                        <Fragment key={column.key}>
                          {cell(summary, column.key, index === columns.length - 2, quiet, isNow)}
                        </Fragment>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <ByPlatform
          summary={platforms}
          period={platformPeriod}
          currency={currency}
          costs={withCosts}
          months={byYear ? undefined : { summaries, current }}
        />

        {withCosts && thisMonth.chargeLines.length > 0 && (
          <Card>
            <div {...stylex.props(styles.head)}>
              <SectionTitle>{t.costsIn(monthName(current))}</SectionTitle>
            </div>
            <ul {...stylex.props(styles.list, styles.figures)}>
              {[...thisMonth.chargeLines]
                .sort((a, b) => b.amount - a.amount)
                .map((line) => (
                  <li key={line.id} {...stylex.props(styles.cost)}>
                    <span>
                      {line.label} <span {...stylex.props(styles.small)}>({t.category[line.category]})</span>
                    </span>
                    <span>{fmt.money(line.amount, currency)}</span>
                  </li>
                ))}
            </ul>
          </Card>
        )}
      </div>

      {withCosts && (
        <section {...stylex.props(styles.aside)}>
          <div {...stylex.props(styles.asideHead)}>
            <SectionTitle>{t.charges.title}</SectionTitle>
            <p {...stylex.props(styles.hint)}>{t.charges.hint}</p>
          </div>
          {charges.length > 0 ? (
            <ul {...stylex.props(styles.list, styles.ruled)}>
              {charges.map((charge) => (
                <ChargeRow key={charge.id} charge={charge} properties={properties} currency={currency} />
              ))}
            </ul>
          ) : (
            <p {...stylex.props(styles.none, styles.ruled)}>{t.charges.empty}</p>
          )}
          <AddCharge properties={properties} />

          <div {...stylex.props(styles.asideHead, styles.next)}>
            <SectionTitle>{t.loans.title}</SectionTitle>
            <p {...stylex.props(styles.hint)}>{t.loans.hint}</p>
          </div>
          {loans.length > 0 ? (
            <ul {...stylex.props(styles.list, styles.ruled)}>
              {loans.map((loan) => (
                <LoanRow key={loan.id} loan={loan} properties={properties} currency={currency} />
              ))}
            </ul>
          ) : (
            <p {...stylex.props(styles.none, styles.ruled)}>{t.loans.empty}</p>
          )}
          <AddLoan properties={properties} />
        </section>
      )}
    </div>
  );
}
