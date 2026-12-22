import * as stylex from "@stylexjs/stylex";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { type ReactNode, Suspense, useState } from "react";
import type { Reservation } from "@/db/schema";
import { type Month, occupancyAhead } from "@/features/revenue/compute";
import { addDays, diffDays, type ISODate, rangesOverlap, today } from "@/lib/dates";
import { comingStays } from "@/features/reservations/next";
import { loadSampleData } from "../../api/mutations";
import { propertiesQuery, revenueQuery, staysQuery, suggestionsQuery } from "../../api/queries";
import { Glass } from "../../brand/glass";
import { LogoMark } from "../../brand/logo";
import { SuggestionList } from "../../features/insights/suggestion-list";
import { SyncButton } from "../../features/extension/sync-button";
import { Fortnight } from "../../features/overview/fortnight";
import { StayDrawer } from "../../features/reservations/stay-drawer";
import { StayList } from "../../features/reservations/stay-list";
import { currentLocale, loadMessages, useI18n } from "../../i18n";
import { color, font, shadow, text } from "../../tokens.stylex";
import { SubmitButton } from "../../ui/actions";
import { buttonStyle } from "../../ui/button";
import { Card, Loading, Notice, PageHeader, SectionTitle } from "../../ui/primitives";
import { Segmented } from "../../ui/segmented";
import { figureStyle } from "../../ui/slab";

// Asking from yesterday keeps the stays that end today, for the departures line.
const recentStays = () => staysQuery({ from: addDays(today(), -1) });
const twoMonths = revenueQuery({ back: 0, ahead: 1 });

export const Route = createFileRoute("/_app/overview")({
  validateSearch: (search: Record<string, unknown>): { r?: number } => ({
    // The reservation open in the panel.
    r: Number.isInteger(Number(search.r)) && Number(search.r) > 0 ? Number(search.r) : undefined,
  }),
  // Started while this route's code downloads; the components read the same queries.
  loader: ({ context: { queryClient } }) => {
    void loadMessages("overview", "reservations", "insights");
    // The words of the panel a reservation opens in.
    void loadMessages("calendar");
    return Promise.all([
      queryClient.ensureQueryData(propertiesQuery),
      queryClient.ensureQueryData(recentStays()),
      queryClient.ensureQueryData(twoMonths),
      queryClient.ensureQueryData(suggestionsQuery(currentLocale())),
    ]);
  },
  component: OverviewPage,
});

/** How far ahead the occupancy rate looks, in months; the host's choice is kept in this browser. */
const OCCUPANCY_PERIODS = ["1", "6", "12"] as const;
type OccupancyPeriod = (typeof OCCUPANCY_PERIODS)[number];
const OCCUPANCY_KEY = "innkeep.overview.occupancy";

function storedPeriod(): OccupancyPeriod {
  try {
    const stored = localStorage.getItem(OCCUPANCY_KEY);
    return OCCUPANCY_PERIODS.find((period) => period === stored) ?? "6";
  } catch {
    return "6";
  }
}

function useOccupancyPeriod() {
  const [period, setPeriod] = useState(storedPeriod);
  const choose = (next: OccupancyPeriod) => {
    setPeriod(next);
    try {
      localStorage.setItem(OCCUPANCY_KEY, next);
    } catch {
      // Storage can be refused (private window); the choice then lasts for this page only.
    }
  };
  return [period, choose] as const;
}

/** Nights from `from` to the same day `months` months later. */
function nightsOver(from: ISODate, months: number): number {
  const end = new Date(`${from}T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth() + months);
  return diffDays(from, end.toISOString().slice(0, 10));
}

const LARGE = "@media (min-width: 64rem)";
const XLARGE = "@media (min-width: 80rem)";

const WIDE = "@media (min-width: 48rem)";

const styles = stylex.create({
  // The one panel the page lifts: today, the fortnight, and the four figures.
  lead: {
    marginBottom: "1.5rem",
    overflow: "hidden",
    borderRadius: { default: "1.25rem", [WIDE]: "1.75rem" },
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  today: {
    maxWidth: "46rem",
    margin: 0,
    padding: { default: "1.25rem 1rem 0.25rem", [WIDE]: "1.75rem 1.5rem 0.25rem" },
    fontFamily: font.display,
    fontSize: { default: "1.375rem", [WIDE]: "1.75rem" },
    fontWeight: 400,
    letterSpacing: "-0.025em",
    lineHeight: 1.2,
    textWrap: "balance",
  },
  // The hairlines between the figures are the grid's own background showing through its gaps.
  stats: {
    display: "grid",
    gridTemplateColumns: { default: "repeat(2, minmax(0, 1fr))", [LARGE]: "repeat(4, minmax(0, 1fr))" },
    gap: 1,
    margin: 0,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
    backgroundColor: color.line,
  },
  stat: {
    display: "block",
    padding: { default: "0.875rem 1rem 1rem", [WIDE]: "1rem 1.5rem 1.25rem" },
    backgroundColor: { default: color.panel, ":hover": color.subtle },
    color: color.ink,
    textDecoration: "none",
    transitionProperty: "background-color",
    transitionDuration: "150ms",
  },
  // The occupancy figure holds its period picker, so it is not one big link like the others.
  still: { backgroundColor: { default: color.panel, ":hover": color.panel } },
  label: { color: color.muted, fontSize: text.sm },
  value: { margin: "0.375rem 0 0", fontSize: { default: "1.625rem", [WIDE]: "2rem" } },
  detail: { margin: "0.25rem 0 0", color: color.muted, fontSize: text.sm },
  control: { margin: "0.75rem 0 0" },
  picker: { maxWidth: "15rem" },
  columns: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [XLARGE]: "minmax(0, 1.4fr) minmax(0, 1fr)" },
    alignItems: "start",
    gap: "1.5rem",
  },
  head: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0.875rem 1rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  all: {
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.sm,
    textDecorationLine: "underline",
    textDecorationColor: color.lineStrong,
    textUnderlineOffset: 3,
  },
  none: { margin: 0, padding: "1.5rem 1rem", color: color.muted },
  // The foot of the card: it takes the card's lower corners, and the list in it follows.
  foot: { borderBottomLeftRadius: "inherit", borderBottomRightRadius: "inherit" },
  // The first run: a door to walk through, the two calendars as glass behind it.
  welcome: {
    position: "relative",
    isolation: "isolate",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "min(40rem, 78dvh)",
    paddingBlock: "2rem",
  },
  glass: {
    position: "absolute",
    zIndex: -1,
    top: "50%",
    left: "50%",
    width: { default: "20rem", [WIDE]: "34rem" },
    height: { default: "28rem", [WIDE]: "36rem" },
    translate: "-50% -50%",
  },
  archOne: { top: 0, left: 0, width: "60%", height: "86%", rotate: "-4deg" },
  archTwo: { bottom: 0, right: 0, width: "60%", height: "86%", rotate: "3deg" },
  door: {
    width: "100%",
    maxWidth: "30rem",
    padding: { default: "1.5rem", [WIDE]: "2.25rem" },
    borderRadius: "1.75rem",
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  mark: { width: "2.25rem", height: "2.25rem" },
  welcomeTitle: {
    margin: "0.875rem 0 0",
    fontFamily: font.display,
    fontSize: { default: "1.75rem", [WIDE]: "2.25rem" },
    fontWeight: 400,
    letterSpacing: "-0.03em",
    lineHeight: 1.1,
    textWrap: "balance",
  },
  welcomeBody: { margin: "0.75rem 0 0", color: color.muted, fontSize: text.md, lineHeight: 1.6 },
  actions: { display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "1.5rem" },
  form: { margin: 0 },
  failed: { marginTop: "0.75rem" },
});

function OverviewPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}

/** Ids of stays that share a night with another stay on the same property. */
function findConflicts(stays: Reservation[]): Set<number> {
  const conflicts = new Set<number>();
  for (const [index, a] of stays.entries()) {
    for (const b of stays.slice(index + 1)) {
      if (a.propertyId === b.propertyId && rangesOverlap(a, b)) conflicts.add(a.id).add(b.id);
    }
  }
  return conflicts;
}

function Overview() {
  const { locale, m, fmt } = useI18n("overview", "reservations");
  const t = m.overview;
  const { properties } = useSuspenseQuery(propertiesQuery).data;
  const { stays: recent } = useSuspenseQuery(recentStays()).data;
  const revenue = useSuspenseQuery(twoMonths).data;
  const { active: suggestions } = useSuspenseQuery(suggestionsQuery(locale)).data;
  const { r } = Route.useSearch();
  const [period, setPeriod] = useOccupancyPeriod();
  if (properties.length === 0) return <Welcome />;

  const now = today();
  const stays = recent.filter((stay) => stay.checkOut > now);
  const conflicts = findConflicts(stays);
  const guests = stays.filter((stay) => stay.kind === "reservation");
  // What the list shows: the guests, and Booking.com's closed periods, which are its bookings until named.
  const coming = comingStays(stays, now);
  const arriving = guests.filter((stay) => stay.checkIn === now);
  const departures = recent.filter((stay) => stay.kind === "reservation" && stay.checkOut === now);
  const inHouse = guests.filter((stay) => stay.checkIn < now);
  const selected = r ? guests.find((stay) => stay.id === r) : undefined;
  const selectedProperty = selected && properties.find((place) => place.id === selected.propertyId);
  const close = { to: "/overview", search: {} } as const;

  const [thisMonth, nextMonth] = revenue.summaries;
  const months = Number(period);
  const nights = nightsOver(now, months);
  const occupancy =
    properties.reduce((sum, property) => sum + occupancyAhead(property.id, guests, now, nights), 0) /
    properties.length;

  const names = (list: typeof guests) =>
    list.map((stay) => stay.guestName || properties.find((p) => p.id === stay.propertyId)?.name).join(", ");
  const todayLine = [
    arriving.length > 0 && t.today.arrive(names(arriving), arriving.length),
    departures.length > 0 && t.today.leave(names(departures), departures.length),
    inHouse.length > 0 && t.today.inProgress(inHouse.length),
  ].filter((part): part is string => Boolean(part));
  // A quiet day still says what comes next.
  const next = coming.find((stay) => stay.checkIn > now);
  if (todayLine.length === 0 && next) {
    const on = fmt.date(next.checkIn, { weekday: "long", day: "numeric", month: "long" });
    const place = properties.find((property) => property.id === next.propertyId)?.name ?? "";
    todayLine.push(
      next.kind === "block" && !next.guestName
        ? t.today.nextClosed(m.common.sources[next.source], on)
        : t.today.next(next.guestName || `${m.common.sources[next.source]}, ${place}`, on),
    );
  }
  const money = (amount: number) => fmt.money(amount, revenue.currency, { cents: false });
  const monthName = (month: Month) => fmt.date(`${month}-01`, { month: "long", year: "numeric" });

  return (
    <>
      <PageHeader title={t.title} beside={<SyncButton />} />

      <div {...stylex.props(styles.lead)}>
        <p {...stylex.props(styles.today)}>
          {t.today.description(fmt.date(now, { weekday: "long", day: "numeric", month: "long" }), todayLine)}
        </p>
        <Fortnight properties={properties} stays={stays} today={now} />
        <dl {...stylex.props(styles.stats)}>
          <Link to="/revenue" search={{ tab: "charges" }} {...stylex.props(styles.stat)}>
            <Stat
              label={t.stats.netRevenue(monthName(thisMonth.month))}
              value={money(thisMonth.net)}
              detail={t.stats.grossMinusCosts(money(thisMonth.gross), money(thisMonth.charges))}
            />
          </Link>
          <Link to="/revenue" search={{ tab: "charges" }} {...stylex.props(styles.stat)}>
            <Stat
              label={t.stats.netRevenue(monthName(nextMonth.month))}
              value={money(nextMonth.net)}
              detail={t.stats.grossMinusCosts(money(nextMonth.gross), money(nextMonth.charges))}
              extra={t.stats.arrivalsBooked(nextMonth.arrivals)}
            />
          </Link>
          <div {...stylex.props(styles.stat, styles.still)}>
            <Stat
              label={t.stats.occupancy}
              value={fmt.percent(occupancy)}
              detail={t.stats.occupancyOver(months, properties.length)}
              extra={
                <Segmented
                  label={t.stats.occupancyPeriod}
                  value={period}
                  onChange={setPeriod}
                  xstyle={styles.picker}
                  options={OCCUPANCY_PERIODS.map((value) => ({
                    value,
                    label: t.stats.months(Number(value)),
                    short: t.stats.monthsShort(Number(value)),
                  }))}
                />
              }
              extraStyle={styles.control}
            />
          </div>
          <Link to="/suggestions" {...stylex.props(styles.stat)}>
            <Stat
              label={t.stats.needsAttention}
              value={String(suggestions.filter((s) => s.severity !== "idea").length)}
              detail={t.stats.moreIdeas(suggestions.filter((s) => s.severity === "idea").length)}
            />
          </Link>
        </dl>
      </div>

      <div {...stylex.props(styles.columns)}>
        <Card role="region" aria-labelledby="next-reservations">
          <div {...stylex.props(styles.head)}>
            <SectionTitle id="next-reservations">{t.reservations.title}</SectionTitle>
            <Link to="/reservations" {...stylex.props(styles.all)}>
              {t.reservations.all}
            </Link>
          </div>
          {coming.length > 0 ? (
            <div {...stylex.props(styles.foot)}>
              <StayList
                stays={coming.slice(0, 6)}
                properties={properties}
                conflicts={conflicts}
                today={now}
                open={close}
                selectedId={selected?.id}
              />
            </div>
          ) : (
            <p {...stylex.props(styles.none)}>{t.reservations.empty}</p>
          )}
        </Card>

        <Card>
          <div {...stylex.props(styles.head)}>
            <SectionTitle>{t.suggestions.title}</SectionTitle>
            <Link to="/suggestions" {...stylex.props(styles.all)}>
              {t.suggestions.all(suggestions.length)}
            </Link>
          </div>
          {suggestions.length > 0 ? (
            <SuggestionList suggestions={suggestions.slice(0, 4)} compact />
          ) : (
            <p {...stylex.props(styles.none)}>{t.suggestions.empty}</p>
          )}
        </Card>
      </div>
      {selected && selectedProperty && (
        <StayDrawer
          stay={selected}
          property={selectedProperty}
          conflict={conflicts.has(selected.id)}
          close={close}
        />
      )}
    </>
  );
}

function Stat({
  label,
  value,
  detail,
  extra,
  extraStyle,
}: {
  label: string;
  value: string;
  detail: string;
  /** A second line under the detail: a fact, or the figure's own control. */
  extra?: ReactNode;
  extraStyle?: stylex.StyleXStyles;
}) {
  return (
    <>
      <dt {...stylex.props(styles.label)}>{label}</dt>
      <dd {...stylex.props(figureStyle, styles.value)}>{value}</dd>
      <dd {...stylex.props(styles.detail)}>{detail}</dd>
      {extra !== undefined && <dd {...stylex.props(styles.detail, extraStyle)}>{extra}</dd>}
    </>
  );
}

function Welcome() {
  const { m } = useI18n("overview");
  const t = m.overview.welcome;
  const load = useMutation(loadSampleData);
  return (
    <div {...stylex.props(styles.welcome)}>
      <div aria-hidden {...stylex.props(styles.glass)}>
        <Glass tint="coral" xstyle={styles.archOne} />
        <Glass tint="blue" xstyle={styles.archTwo} />
      </div>
      <div {...stylex.props(styles.door)}>
        <LogoMark tone="color" xstyle={styles.mark} />
        <h1 {...stylex.props(styles.welcomeTitle)}>{t.title}</h1>
        <p {...stylex.props(styles.welcomeBody)}>{t.body}</p>
        <div {...stylex.props(styles.actions)}>
          <Link to="/properties" {...stylex.props(buttonStyle({ variant: "primary", size: "lg" }))}>
            {t.addProperty}
          </Link>
          <form
            {...stylex.props(styles.form)}
            onSubmit={(event) => {
              event.preventDefault();
              load.mutate();
            }}
          >
            <SubmitButton size="lg" pending={load.isPending} pendingLabel={m.common.loading}>
              {t.loadSample}
            </SubmitButton>
          </form>
        </div>
        {load.error && (
          <Notice tone="critical" role="alert" xstyle={styles.failed}>
            {load.error.message}
          </Notice>
        )}
      </div>
    </div>
  );
}
