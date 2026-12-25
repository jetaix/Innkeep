import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { useState } from "react";
import {
  airbnbSearchLink,
  DEFAULT_RENTAL_SORT,
  MIN_RENTALS,
  type Compared,
  type RentalSort,
  type RentalSortKey,
  type SearchTerms,
  type Standing,
  sortRentals,
  stayProblem,
  toggleRentalSort,
} from "@/features/similar/compute";
import { forgetSimilar, requestSimilar } from "../../api/mutations";
import { similarQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { ConfirmButton } from "../../ui/actions";
import { buttonStyle } from "../../ui/button";
import { Field, Input } from "../../ui/form";
import { Modal } from "../../ui/modal";
import { Badge, Card, Hidden, Loading, Notice, SectionTitle, SourceDot } from "../../ui/primitives";
import { figureStyle } from "../../ui/slab";
import type { SimilarAnswer } from "../properties/shared";

type Current = NonNullable<SimilarAnswer["current"]>;
type Comparison = Current["comparison"];

const WIDE = "@media (min-width: 40rem)";

/** What each standing looks like: an opening is good news, a price over most is a warning. */
const TONE: Record<Standing, "good" | "warn" | "neutral"> = {
  below: "good",
  within: "neutral",
  above: "warn",
  few: "neutral",
  unpriced: "neutral",
};

const place = stylex.create({
  at: (percent: number) => ({ insetInlineStart: `${percent}%` }),
  span: (percent: number) => ({ width: `${percent}%` }),
});

const styles = stylex.create({
  section: { display: "flex", flexDirection: "column", gap: "1.5rem" },
  card: { padding: "1.25rem" },
  intro: { margin: "0.25rem 0 1rem", maxWidth: "68ch", color: color.muted, fontSize: text.base },
  form: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "minmax(0, 11rem) minmax(0, 11rem) auto" },
    alignItems: "end",
    gap: "0.75rem",
  },
  open: { justifySelf: { default: "stretch", [WIDE]: "start" } },
  terms: { margin: "0.75rem 0 0", color: color.muted, fontSize: text.sm },
  blocked: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem", margin: "0.75rem 0 0" },
  quiet: {
    color: { default: color.ink, ":hover": color.ink },
    fontSize: text.sm,
    textDecoration: "underline",
    textDecorationColor: { default: color.lineStrong, ":hover": color.ink },
    textUnderlineOffset: 2,
  },
  // The stays compared: alternatives, one of them current.
  stays: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.375rem" },
  staysLabel: { marginInlineEnd: "0.25rem", color: color.muted, fontSize: text.sm },
  option: {
    display: "flex",
    alignItems: "center",
    height: "1.875rem",
    paddingInline: "0.75rem",
    borderRadius: radius.full,
    backgroundColor: { default: "transparent", ":hover": color.sunken },
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.sm,
    fontWeight: 500,
    textDecoration: "none",
    whiteSpace: "nowrap",
  },
  current: {
    backgroundColor: { default: color.panel, ":hover": color.panel },
    color: color.ink,
    boxShadow: `0 0 0 1px ${color.line}`,
  },
  head: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
    marginBottom: "1rem",
  },
  heading: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" },
  nights: { color: color.muted, fontSize: text.sm, fontWeight: 400 },
  figures: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "1fr 1fr" },
    gap: "1rem",
  },
  figure: { margin: 0 },
  figureLabel: { margin: 0, color: color.muted, fontSize: text.sm },
  figureValue: { margin: "0.25rem 0 0", fontSize: "2rem" },
  figureUnit: { marginInlineStart: "0.375rem", color: color.muted, fontSize: text.base, letterSpacing: 0 },
  figureNote: { margin: "0.25rem 0 0", maxWidth: "40ch", color: color.muted, fontSize: text.sm },
  verdict: { margin: "1.25rem 0 0", maxWidth: "68ch", fontSize: text.md, lineHeight: 1.6 },
  empty: { margin: 0, maxWidth: "68ch", color: color.muted, fontSize: text.base, lineHeight: 1.6 },
  emptyTitle: { margin: "0 0 0.375rem", fontSize: text.md, fontWeight: 500 },
  again: { marginTop: "0.875rem" },

  // The strip: every rental a dot along one axis of nightly price.
  chart: {
    marginTop: "1.5rem",
    paddingTop: "1.25rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  chartTitle: { margin: 0, fontSize: text.sm, fontWeight: 600 },
  plot: { position: "relative", height: "5.5rem", marginTop: "0.5rem", marginInline: "0.75rem" },
  axis: {
    position: "absolute",
    insetInline: 0,
    top: "2.75rem",
    height: 1,
    backgroundColor: color.lineStrong,
  },
  band: {
    position: "absolute",
    top: "2.125rem",
    height: "1.25rem",
    borderRadius: radius.sm,
    backgroundColor: color.sunken,
  },
  medianMark: {
    position: "absolute",
    top: "1.875rem",
    width: 2,
    height: "1.75rem",
    marginInlineStart: -1,
    backgroundColor: color.muted,
  },
  dot: {
    position: "absolute",
    top: "2.75rem",
    width: 10,
    height: 10,
    marginTop: -5,
    marginInlineStart: -5,
    borderRadius: radius.full,
    backgroundColor: color.faint,
    // A ring of the surface keeps two close dots apart.
    boxShadow: `0 0 0 2px ${color.panel}`,
  },
  dotAside: { backgroundColor: "transparent", boxShadow: `inset 0 0 0 1.5px ${color.lineStrong}` },
  you: {
    position: "absolute",
    top: "1.5rem",
    width: 4,
    height: "2.5rem",
    marginInlineStart: -2,
    borderRadius: radius.full,
    backgroundColor: color.ink,
    boxShadow: `0 0 0 2px ${color.panel}`,
  },
  mark: {
    position: "absolute",
    translate: "-50% 0",
    fontSize: text.sm,
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
  },
  markYou: { top: 0, fontWeight: 600 },
  markMedian: { top: "4rem", color: color.muted },
  // A label near an end of the strip leans inward so it stays on the card.
  markStart: { translate: "0 0" },
  markEnd: { translate: "-100% 0" },
  ends: {
    display: "flex",
    justifyContent: "space-between",
    marginInline: "0.75rem",
    color: color.muted,
    fontSize: text.sm,
    fontVariantNumeric: "tabular-nums",
  },
  legend: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: "1rem",
    rowGap: "0.25rem",
    margin: "0.75rem 0 0",
    padding: 0,
    listStyle: "none",
    color: color.muted,
    fontSize: text.sm,
  },
  legendItem: { display: "flex", alignItems: "center", gap: "0.375rem" },
  swatchBand: { width: 14, height: 10, borderRadius: 2, backgroundColor: color.sunken },
  swatchYou: { width: 4, height: 12, borderRadius: radius.full, backgroundColor: color.ink },
  swatchDot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: color.faint },

  // The rentals themselves. Wide: scrolls sideways inside its own box on a phone.
  scroll: { position: "relative", overflowX: "auto", marginTop: "1.25rem" },
  table: { width: "100%", minWidth: "27rem", borderCollapse: "collapse", fontSize: text.base },
  caption: { paddingBottom: "0.5rem", fontSize: text.sm, fontWeight: 600, textAlign: "start" },
  th: {
    padding: "0.375rem 0.5rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
    color: color.muted,
    fontSize: text.sm,
    fontWeight: 500,
    textAlign: "start",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "0.5rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
    verticalAlign: "top",
  },
  thNumber: { textAlign: "end" },
  // The whole heading is the button: the arrow shows on the sorted column only.
  sort: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.25rem",
    margin: "-0.25rem",
    padding: "0.25rem",
    borderWidth: 0,
    borderRadius: radius.sm,
    backgroundColor: { default: "transparent", ":hover": color.sunken },
    color: { default: "inherit", ":hover": color.ink },
    font: "inherit",
    whiteSpace: "nowrap",
    cursor: "pointer",
    transition: "background-color 120ms ease, color 120ms ease",
  },
  sorted: { color: color.ink },
  hiddenArrow: { visibility: "hidden" },
  rowHead: { fontWeight: 400, textAlign: "start" },
  number: { textAlign: "end", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  rowOwn: { backgroundColor: color.subtle },
  rowAside: { color: color.muted },
  name: {
    color: "inherit",
    fontWeight: 500,
    textDecoration: { default: "none", ":hover": "underline" },
    textUnderlineOffset: 2,
  },
  // The name opens the details window: a button that reads as the link it replaces.
  nameButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    font: "inherit",
    textAlign: "start",
    cursor: "pointer",
  },
  sub: { display: "block", color: color.muted, fontSize: text.sm },
  // The details window.
  detailFigures: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "0.75rem",
    margin: 0,
  },
  detailFigure: {
    margin: 0,
    padding: "0.75rem",
    borderRadius: radius.md,
    backgroundColor: color.subtle,
  },
  detailLabel: { margin: 0, color: color.muted, fontSize: text.sm },
  detailValue: {
    margin: "0.125rem 0 0",
    fontSize: text.lg,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  },
  detailSub: { display: "block", color: color.muted, fontSize: text.sm, fontWeight: 400 },
  detailLine: { margin: "1rem 0 0", fontSize: text.base },
  detailActions: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "0.5rem",
    marginTop: "1.25rem",
  },

  was: { display: "block", color: color.muted, fontSize: text.sm, textDecoration: "line-through" },
  foot: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    marginTop: "1rem",
  },
  note: { margin: 0, maxWidth: "68ch", color: color.muted, fontSize: text.sm, lineHeight: 1.6 },
});

/**
 * A property's price set against rentals like it, for one stay: the form that
 * opens the search, the stays compared so far, and where the price stands.
 */
export function SimilarSection({
  propertyId,
  search,
  extensionOn,
}: {
  propertyId: number;
  /** The stay on screen, from the address; the latest when none is named. */
  search: number | undefined;
  extensionOn: boolean;
}) {
  const { m, fmt } = useI18n("similar");
  const t = m.similar;
  const { data } = useQuery({
    ...similarQuery(propertyId, search),
    // The search is read in another tab: look again on the way back, and while one is awaited.
    refetchOnWindowFocus: "always",
    refetchInterval: (query) =>
      query.state.data?.current && !query.state.data.current.readAt ? 4000 : false,
  });
  if (!data) return <Loading />;
  const { current } = data;
  const day = (date: string) => fmt.date(date, { day: "numeric", month: "short" });

  return (
    <div {...stylex.props(styles.section)}>
      <Card xstyle={styles.card}>
        <section aria-labelledby="similar-heading">
          <SectionTitle id="similar-heading">{t.heading}</SectionTitle>
          <p {...stylex.props(styles.intro)}>{t.intro}</p>
          <SearchForm
            // A new stay on screen starts the form from its dates.
            key={current?.id ?? "new"}
            propertyId={propertyId}
            terms={data.terms}
            today={data.today}
            start={current ?? data.suggested}
            extensionOn={extensionOn}
          />
        </section>
      </Card>

      {data.searches.length > 1 && (
        <nav aria-label={t.stays} {...stylex.props(styles.stays)}>
          <span {...stylex.props(styles.staysLabel)}>{t.stays}</span>
          {data.searches.map((stay) => (
            <Link
              key={stay.id}
              to="/properties/$id"
              params={{ id: propertyId }}
              search={{ tab: "similar", search: stay.id }}
              aria-current={stay.id === current?.id ? "true" : undefined}
              {...stylex.props(styles.option, stay.id === current?.id && styles.current)}
            >
              {t.stay(day(stay.checkIn), day(stay.checkOut))}
            </Link>
          ))}
        </nav>
      )}

      <Card xstyle={styles.card}>
        {current ? (
          <Result propertyId={propertyId} current={current} terms={data.terms} currency={data.currency} />
        ) : (
          <>
            <p {...stylex.props(styles.emptyTitle)}>{t.none.title}</p>
            <p {...stylex.props(styles.empty)}>{t.none.body}</p>
          </>
        )}
      </Card>
    </div>
  );
}

function SearchForm({
  propertyId,
  terms,
  today,
  start,
  extensionOn,
}: {
  propertyId: number;
  terms: SearchTerms;
  today: string;
  start: { checkIn: string; checkOut: string };
  extensionOn: boolean;
}) {
  const { m } = useI18n("similar");
  const t = m.similar.form;
  const [checkIn, setCheckIn] = useState(start.checkIn);
  const [checkOut, setCheckOut] = useState(start.checkOut);
  const [refused, setRefused] = useState(false);
  const request = useMutation(requestSimilar);
  const problem = checkIn && checkOut ? stayProblem(checkIn, checkOut, today) : "order";

  if (!terms.place) {
    return (
      <div {...stylex.props(styles.blocked)}>
        <Notice tone="warn">{t.noAddress}</Notice>
        <Link
          to="/properties/$id"
          params={{ id: propertyId }}
          search={{ tab: "details" }}
          {...stylex.props(buttonStyle({ size: "sm" }))}
        >
          {t.toDetails}
        </Link>
      </div>
    );
  }

  return (
    <>
      <div {...stylex.props(styles.form)}>
        <Field label={t.checkIn} htmlFor="similar-check-in">
          <Input
            id="similar-check-in"
            type="date"
            min={today}
            value={checkIn}
            onChange={(event) => setCheckIn(event.target.value)}
          />
        </Field>
        <Field label={t.checkOut} htmlFor="similar-check-out">
          <Input
            id="similar-check-out"
            type="date"
            min={checkIn || today}
            value={checkOut}
            onChange={(event) => setCheckOut(event.target.value)}
          />
        </Field>
        {/* A link, so the browser opens the tab itself; not `noreferrer`: the extension
            recognises a tab opened from Innkeep by its referrer. */}
        <a
          href={problem ? undefined : airbnbSearchLink(terms, checkIn, checkOut)}
          target="_blank"
          rel="noopener"
          aria-disabled={problem ? true : undefined}
          onClick={(event) => {
            if (problem) {
              event.preventDefault();
              setRefused(true);
              return;
            }
            setRefused(false);
            // Told at the same moment, so the results that come back are known to be this property's.
            request.mutate({ property: propertyId, checkIn, checkOut });
          }}
          {...stylex.props(buttonStyle({ variant: "primary" }), styles.open)}
        >
          <SourceDot source="airbnb" />
          {t.open}
          <ExternalLink aria-hidden size={14} />
          <Hidden>{m.common.actions.newTab}</Hidden>
        </a>
      </div>
      {refused && problem && (
        <Notice tone="critical" role="alert">
          {t.problems[problem]}
        </Notice>
      )}
      {request.error && (
        <Notice tone="critical" role="alert">
          {request.error.message}
        </Notice>
      )}
      <p {...stylex.props(styles.terms)}>{t.terms(terms.place, terms.guests, terms.bedrooms)}</p>
      {!extensionOn && (
        <div {...stylex.props(styles.blocked)}>
          <Notice tone="warn">{t.noExtension}</Notice>
          <Link to="/extension" {...stylex.props(buttonStyle({ size: "sm" }))}>
            {t.toExtension}
          </Link>
        </div>
      )}
    </>
  );
}

function Result({
  propertyId,
  current,
  terms,
  currency,
}: {
  propertyId: number;
  current: Current;
  terms: SearchTerms;
  currency: string;
}) {
  const { m, fmt, locale } = useI18n("similar");
  const t = m.similar;
  const forget = useMutation(forgetSimilar);
  const { comparison } = current;
  const money = (amount: number) => fmt.money(amount, currency, { cents: false });
  const day = (date: string) => fmt.date(date, { day: "numeric", month: "short" });
  const { own, spread, standing, counted } = comparison;
  const cheaper = comparison.cheaper ?? 0;
  const link = airbnbSearchLink(terms, current.checkIn, current.checkOut);
  // Cheapest first; any heading sorts the table, a second click turns the order round.
  const [sort, setSort] = useState<RentalSort>(DEFAULT_RENTAL_SORT);
  const rows = sortRentals(comparison.rentals, sort, locale);
  const columns = [
    { key: "name", label: t.table.rental, number: false },
    { key: "rating", label: t.table.rating, number: false },
    { key: "nightly", label: t.table.perNight, number: true },
    { key: "total", label: t.table.stay, number: true },
  ] satisfies readonly { key: RentalSortKey; label: string; number: boolean }[];

  const head = (
    <div {...stylex.props(styles.head)}>
      <SectionTitle xstyle={styles.heading}>
        {t.stay(day(current.checkIn), day(current.checkOut))}
        <span {...stylex.props(styles.nights)}>{t.nights(comparison.nights)}</span>
      </SectionTitle>
      {current.readAt && <Badge tone={TONE[standing]}>{t.label[standing]}</Badge>}
    </div>
  );
  const foot = (
    <div {...stylex.props(styles.foot)}>
      <p {...stylex.props(styles.note)}>
        {current.readAt ? `${t.readAt(fmt.timeAgo(current.readAt))} ${t.caveat}` : t.caveat}
      </p>
      <ConfirmButton
        message={t.forgetConfirm}
        pending={forget.isPending}
        onConfirm={() => forget.mutate({ property: propertyId, search: current.id })}
      >
        {t.forget}
      </ConfirmButton>
    </div>
  );

  if (!current.readAt || comparison.rentals.length === 0) {
    return (
      <>
        {head}
        <p {...stylex.props(styles.emptyTitle)}>{t.waiting.title}</p>
        <p role="status" {...stylex.props(styles.empty)}>
          {t.waiting.body}
        </p>
        <a
          href={link}
          target="_blank"
          rel="noopener"
          {...stylex.props(buttonStyle({ size: "sm" }), styles.again)}
        >
          {t.waiting.again}
          <ExternalLink aria-hidden size={14} />
          <Hidden>{m.common.actions.newTab}</Hidden>
        </a>
        {foot}
      </>
    );
  }

  return (
    <>
      {head}
      <div {...stylex.props(styles.figures)}>
        <div {...stylex.props(styles.figure)}>
          <p {...stylex.props(styles.figureLabel)}>{t.yours}</p>
          <p {...stylex.props(figureStyle, styles.figureValue)}>
            {own ? money(own.nightly) : "–"}
            <span {...stylex.props(styles.figureUnit)}>{t.perNight}</span>
          </p>
          {own && (
            <p {...stylex.props(styles.figureNote)}>
              {own.basis === "search" ? t.basis.search(own.position) : t.basis[own.basis]}
            </p>
          )}
        </div>
        <div {...stylex.props(styles.figure)}>
          <p {...stylex.props(styles.figureLabel)}>{t.median}</p>
          <p {...stylex.props(figureStyle, styles.figureValue)}>
            {spread ? money(spread.median) : "–"}
            <span {...stylex.props(styles.figureUnit)}>{t.perNight}</span>
          </p>
          <p {...stylex.props(styles.figureNote)}>{t.ofRentals(counted)}</p>
        </div>
      </div>

      <p {...stylex.props(styles.verdict)}>
        {standing === "below" && t.standing.below(cheaper, counted, money(comparison.room ?? 0))}
        {standing === "within" && t.standing.within(cheaper, counted)}
        {standing === "above" && t.standing.above(cheaper, counted)}
        {standing === "few" && t.standing.few(counted, MIN_RENTALS)}
        {standing === "unpriced" && t.standing.unpriced}
      </p>

      {spread && <Strip comparison={comparison} money={money} />}

      <div {...stylex.props(styles.scroll)}>
        <table {...stylex.props(styles.table)}>
          <caption {...stylex.props(styles.caption)}>{t.table.caption[sort.key][sort.dir]}</caption>
          <thead>
            <tr>
              {columns.map((column) => {
                const sorted = sort.key === column.key;
                const Arrow = sort.dir === "asc" ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={sorted ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                    {...stylex.props(styles.th, column.number && styles.thNumber)}
                  >
                    <button
                      type="button"
                      onClick={() => setSort(toggleRentalSort(sort, column.key))}
                      {...stylex.props(styles.sort, sorted && styles.sorted)}
                    >
                      {column.number && (
                        <Arrow aria-hidden size={12} {...stylex.props(!sorted && styles.hiddenArrow)} />
                      )}
                      {column.label}
                      {!column.number && (
                        <Arrow aria-hidden size={12} {...stylex.props(!sorted && styles.hiddenArrow)} />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((rental) => (
              <tr
                key={rental.externalId}
                {...stylex.props(
                  rental.own && styles.rowOwn,
                  rental.otherSize && !rental.own && styles.rowAside,
                )}
              >
                <th scope="row" {...stylex.props(styles.td, styles.rowHead)}>
                  <RentalDetails
                    rental={rental}
                    href={`${terms.origin}/rooms/${rental.externalId}?check_in=${current.checkIn}&check_out=${current.checkOut}&adults=${current.guests}`}
                    stay={t.details.forStay(
                      t.stay(day(current.checkIn), day(current.checkOut)),
                      current.guests,
                    )}
                    ownNightly={own?.nightly ?? null}
                    money={money}
                    rating={(rating) =>
                      rating.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 })
                    }
                  />{" "}
                  {rental.own && <Badge>{t.table.yours}</Badge>}
                  {rental.name && rental.title && <span {...stylex.props(styles.sub)}>{rental.title}</span>}
                  {rental.otherSize && !rental.own && rental.bedrooms != null && (
                    <span {...stylex.props(styles.sub)}>{t.table.otherSize(rental.bedrooms)}</span>
                  )}
                </th>
                <td {...stylex.props(styles.td)}>
                  {rental.rating == null
                    ? t.table.noRating
                    : t.table.reviews(
                        rental.rating.toLocaleString(locale, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 2,
                        }),
                        rental.reviews,
                      )}
                </td>
                <td {...stylex.props(styles.td, styles.number)}>{money(rental.nightly)}</td>
                <td {...stylex.props(styles.td, styles.number)}>
                  {money(rental.total)}
                  {rental.original && (
                    <span {...stylex.props(styles.was)}>{t.table.was(money(rental.original))}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {comparison.setAside > 0 && <p {...stylex.props(styles.note)}>{t.setAside(comparison.setAside)}</p>}
      {forget.error && (
        <Notice tone="critical" role="alert">
          {forget.error.message}
        </Notice>
      )}
      {foot}
    </>
  );
}

/**
 * Every rental as a dot along one axis of nightly price, with the middle half
 * shaded, the median marked, and the host's own price standing over them.
 * The same figures are in the sentence above and the table below.
 */
function Strip({ comparison, money }: { comparison: Comparison; money: (amount: number) => string }) {
  const { m } = useI18n("similar");
  const t = m.similar.chart;
  const { spread, own, rentals } = comparison;
  if (!spread) return null;
  const others = rentals.filter((rental) => !rental.own);
  const from = Math.min(others[0]?.nightly ?? spread.low, own?.nightly ?? spread.low);
  const to = Math.max(others.at(-1)?.nightly ?? spread.high, own?.nightly ?? spread.high);
  const at = (nightly: number) => (to === from ? 50 : ((nightly - from) / (to - from)) * 100);
  const lean = (percent: number) => (percent < 12 ? styles.markStart : percent > 88 ? styles.markEnd : null);
  // The two labels sit on different rows, so they can share a place on the axis.
  const medianAt = at(spread.median);

  return (
    <div {...stylex.props(styles.chart)}>
      <p {...stylex.props(styles.chartTitle)}>{t.title}</p>
      <Hidden>
        {t.summary(
          money(spread.low),
          money(spread.q1),
          money(spread.median),
          money(spread.q3),
          money(spread.high),
        )}
      </Hidden>
      <div aria-hidden {...stylex.props(styles.plot)}>
        <span
          {...stylex.props(
            styles.band,
            place.at(at(spread.q1)),
            place.span(Math.max(at(spread.q3) - at(spread.q1), 0.5)),
          )}
        />
        <span {...stylex.props(styles.axis)} />
        <span {...stylex.props(styles.medianMark, place.at(medianAt))} />
        {others.map((rental) => (
          <span
            key={rental.externalId}
            title={t.rental(rental.name || rental.title, money(rental.nightly))}
            {...stylex.props(styles.dot, rental.otherSize && styles.dotAside, place.at(at(rental.nightly)))}
          />
        ))}
        <span {...stylex.props(styles.mark, styles.markMedian, lean(medianAt), place.at(medianAt))}>
          {t.medianShort} {money(spread.median)}
        </span>
        {own && (
          <>
            <span {...stylex.props(styles.you, place.at(at(own.nightly)))} />
            <span
              {...stylex.props(styles.mark, styles.markYou, lean(at(own.nightly)), place.at(at(own.nightly)))}
            >
              {t.you} {money(own.nightly)}
            </span>
          </>
        )}
      </div>
      <div aria-hidden {...stylex.props(styles.ends)}>
        <span>{money(from)}</span>
        <span>{money(to)}</span>
      </div>
      <ul aria-hidden {...stylex.props(styles.legend)}>
        {own && (
          <li {...stylex.props(styles.legendItem)}>
            <span {...stylex.props(styles.swatchYou)} />
            {t.you}
          </li>
        )}
        <li {...stylex.props(styles.legendItem)}>
          <span {...stylex.props(styles.swatchDot)} />
          {m.similar.table.rental}
        </li>
        <li {...stylex.props(styles.legendItem)}>
          <span {...stylex.props(styles.swatchBand)} />
          {t.half}
        </li>
      </ul>
    </div>
  );
}

/**
 * A rental's name, opening what was read about it in a window over the page.
 * Airbnb refuses to be shown inside another site (X-Frame-Options), so the
 * listing itself is one button away, in a new tab.
 */
function RentalDetails({
  rental,
  href,
  stay,
  ownNightly,
  money,
  rating,
}: {
  rental: Compared;
  href: string;
  /** "8 Jan – 10 Jan, 2 guests" */
  stay: string;
  ownNightly: number | null;
  money: (amount: number) => string;
  rating: (rating: number) => string;
}) {
  const { m } = useI18n("similar");
  const t = m.similar;
  const name = rental.name || rental.title || t.table.unnamed;
  const gap = ownNightly == null || rental.own ? null : rental.nightly - ownNightly;

  return (
    <Modal
      label={name}
      title={name}
      description={rental.name && rental.title ? `${rental.title} · ${stay}` : stay}
      trigger={[styles.nameButton, styles.name]}
      wide
    >
      <dl {...stylex.props(styles.detailFigures)}>
        <div {...stylex.props(styles.detailFigure)}>
          <dt {...stylex.props(styles.detailLabel)}>{t.details.night}</dt>
          <dd {...stylex.props(styles.detailValue)}>{money(rental.nightly)}</dd>
        </div>
        <div {...stylex.props(styles.detailFigure)}>
          <dt {...stylex.props(styles.detailLabel)}>{t.details.stay}</dt>
          <dd {...stylex.props(styles.detailValue)}>
            {money(rental.total)}
            {rental.original && (
              <span {...stylex.props(styles.was)}>{t.table.was(money(rental.original))}</span>
            )}
          </dd>
        </div>
        <div {...stylex.props(styles.detailFigure)}>
          <dt {...stylex.props(styles.detailLabel)}>{t.details.rating}</dt>
          <dd {...stylex.props(styles.detailValue)}>
            {rental.rating == null ? t.table.noRating : rating(rental.rating)}
            <span {...stylex.props(styles.detailSub)}>
              {rental.reviews ? t.details.reviews(rental.reviews) : t.details.noReviews}
            </span>
          </dd>
        </div>
      </dl>
      {rental.own && <p {...stylex.props(styles.detailLine)}>{t.details.ownListing}</p>}
      {gap != null && (
        <p {...stylex.props(styles.detailLine)}>
          {gap > 0 ? t.details.more(money(gap)) : gap < 0 ? t.details.less(money(-gap)) : t.details.same}
        </p>
      )}
      {rental.otherSize && !rental.own && rental.bedrooms != null && (
        <p {...stylex.props(styles.detailLine)}>{t.table.otherSize(rental.bedrooms)}</p>
      )}
      <div {...stylex.props(styles.detailActions)}>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          {...stylex.props(buttonStyle({ variant: "primary" }))}
        >
          {t.details.open}
          <ExternalLink aria-hidden size={14} />
          <Hidden>{m.common.actions.newTab}</Hidden>
        </a>
        <p {...stylex.props(styles.note)}>{t.details.note}</p>
      </div>
    </Modal>
  );
}
