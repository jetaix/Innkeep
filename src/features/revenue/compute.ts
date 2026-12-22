import type { Charge, CostCategory, Property, Reservation, Source } from "@/db/schema";
import { addDays, diffDays, type ISODate } from "@/lib/dates";
import type { Minor } from "@/lib/money";

/**
 * Revenue estimation. Pure functions over plain rows, so the same numbers
 * back the dashboard, the suggestions and the MCP server.
 *
 * Calendar feeds carry no prices, so a stay is worth the payout the host
 * entered or, failing that, its nights at the property's nightly rate. Stays
 * that span two months are split by night.
 */

export type Month = string; // "YYYY-MM"

type Stay = Pick<Reservation, "propertyId" | "source" | "checkIn" | "checkOut" | "amount">;
type Rate = Pick<Property, "id" | "basePrice">;
/** A charge, or something counted like one: a loan's monthly payment (see `loans.ts`). */
export type Cost = Pick<
  Charge,
  "id" | "propertyId" | "label" | "frequency" | "amount" | "appliesTo" | "startsOn" | "endsOn"
> & { category: CostCategory };

export type MonthSummary = {
  month: Month;
  /** Payouts for the nights that fall in this month. */
  gross: Minor;
  /** Part of `gross` that comes from the nightly rate rather than an entered payout. */
  estimated: Minor;
  charges: Minor;
  net: Minor;
  chargeLines: { id: number; label: string; category: CostCategory; amount: Minor }[];
  bookedNights: number;
  availableNights: number;
  occupancy: number;
  arrivals: number;
  /** The same period, one line per platform that had a stay in it, the largest revenue first. */
  bySource: SourceSummary[];
};

/** What one platform brought in over a period, and what its stays cost. */
export type SourceSummary = {
  source: Source;
  gross: Minor;
  estimated: Minor;
  /**
   * Costs that exist because of this platform's stays: a commission, a cleaning
   * per stay, a tax per night. Costs that fall whatever is booked (a loan, a
   * subscription) belong to no platform and are left out.
   */
  costs: Minor;
  net: Minor;
  nights: number;
  arrivals: number;
};

const SOURCE_ORDER: Source[] = ["airbnb", "booking", "direct"];

export function monthOf(date: ISODate): Month {
  return date.slice(0, 7);
}

export function monthStart(month: Month): ISODate {
  return `${month}-01`;
}

export function addMonths(month: Month, count: number): Month {
  const [year, index] = month.split("-").map(Number);
  const total = year * 12 + (index - 1) + count;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/** "Nov" or "November 2026", in the regional format given (see `INTL_LOCALE`). */
export function formatMonth(month: Month, style: "short" | "long" = "short", locale = "en-GB"): string {
  return new Intl.DateTimeFormat(locale, {
    month: style,
    year: style === "long" ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

/** Nights of [checkIn, checkOut) that fall inside [from, to). */
export function nightsWithin(stay: Pick<Stay, "checkIn" | "checkOut">, from: ISODate, to: ISODate): number {
  const start = stay.checkIn > from ? stay.checkIn : from;
  const end = stay.checkOut < to ? stay.checkOut : to;
  return Math.max(0, diffDays(start, end));
}

export function stayValue(stay: Stay, rates: Rate[]): { total: Minor; estimated: boolean } {
  if (stay.amount != null) return { total: stay.amount, estimated: false };
  const nightly = (rates.find((rate) => rate.id === stay.propertyId)?.basePrice ?? 0) * 100;
  return { total: nightly * diffDays(stay.checkIn, stay.checkOut), estimated: true };
}

function isActive(charge: Cost, from: ISODate, to: ISODate): boolean {
  return charge.startsOn < to && (charge.endsOn == null || charge.endsOn >= from);
}

/** Summarises one calendar month. `stays` are confirmed guest reservations, not blocks. */
export function summariseMonth(month: Month, stays: Stay[], charges: Cost[], rates: Rate[]): MonthSummary {
  const from = monthStart(month);
  const to = monthStart(addMonths(month, 1));

  const inMonth = stays
    .map((stay) => {
      const nights = nightsWithin(stay, from, to);
      const length = diffDays(stay.checkIn, stay.checkOut);
      const { total, estimated } = stayValue(stay, rates);
      return {
        stay,
        nights,
        estimated,
        // Share of the payout earned by this month's nights.
        value: length > 0 ? Math.round((total * nights) / length) : 0,
        arrives: stay.checkIn >= from && stay.checkIn < to,
      };
    })
    .filter((entry) => entry.nights > 0);

  const gross = inMonth.reduce((sum, entry) => sum + entry.value, 0);
  const estimated = inMonth.reduce((sum, entry) => sum + (entry.estimated ? entry.value : 0), 0);
  const bookedNights = inMonth.reduce((sum, entry) => sum + entry.nights, 0);

  const chargeLines = charges
    .filter((charge) =>
      charge.frequency === "once"
        ? charge.startsOn >= from && charge.startsOn < to
        : isActive(charge, from, to),
    )
    .map((charge) => {
      const matching = inMonth.filter(
        (entry) =>
          (charge.propertyId == null || charge.propertyId === entry.stay.propertyId) &&
          (charge.appliesTo === "all" || charge.appliesTo === entry.stay.source),
      );
      /** What these stays make the charge come to; null when it falls whatever is booked. */
      const caused = (entries: typeof matching): Minor | null => {
        switch (charge.frequency) {
          case "per_stay":
            return charge.amount * entries.filter((entry) => entry.arrives).length;
          case "per_night":
            return charge.amount * entries.reduce((sum, entry) => sum + entry.nights, 0);
          case "percent":
            return Math.round(
              (entries.reduce((sum, entry) => sum + entry.value, 0) * charge.amount) / 10_000,
            );
          default:
            return null;
        }
      };
      const fixed = charge.frequency === "yearly" ? Math.round(charge.amount / 12) : charge.amount;
      const amount = caused(matching) ?? fixed;
      const perSource = new Map<Source, Minor>(
        SOURCE_ORDER.map((source) => [
          source,
          caused(matching.filter((entry) => entry.stay.source === source)) ?? 0,
        ]),
      );
      return { id: charge.id, label: charge.label, category: charge.category, amount, perSource };
    })
    .filter((line) => line.amount !== 0);

  const bySource = SOURCE_ORDER.map((source): SourceSummary => {
    const own = inMonth.filter((entry) => entry.stay.source === source);
    const brought = own.reduce((sum, entry) => sum + entry.value, 0);
    const costs = chargeLines.reduce((sum, line) => sum + (line.perSource.get(source) ?? 0), 0);
    return {
      source,
      gross: brought,
      estimated: own.reduce((sum, entry) => sum + (entry.estimated ? entry.value : 0), 0),
      costs,
      net: brought - costs,
      nights: own.reduce((sum, entry) => sum + entry.nights, 0),
      arrivals: own.filter((entry) => entry.arrives).length,
    };
  })
    .filter((line) => line.nights > 0)
    .sort((a, b) => b.gross - a.gross);

  const totalCharges = chargeLines.reduce((sum, line) => sum + line.amount, 0);
  const availableNights = diffDays(from, to) * rates.length;

  return {
    month,
    gross,
    estimated,
    charges: totalCharges,
    net: gross - totalCharges,
    chargeLines: chargeLines.map(({ perSource: _split, ...line }) => line),
    bookedNights,
    availableNights,
    occupancy: availableNights > 0 ? bookedNights / availableNights : 0,
    arrivals: inMonth.filter((entry) => entry.arrives).length,
    bySource,
  };
}

/**
 * One year from its twelve months. The result has the shape of a month's
 * summary, with the year ("2026") where the month would be.
 */
export function summariseYear(year: string, stays: Stay[], charges: Cost[], rates: Rate[]): MonthSummary {
  const months = Array.from({ length: 12 }, (_, i) =>
    summariseMonth(`${year}-${String(i + 1).padStart(2, "0")}`, stays, charges, rates),
  );
  return combineMonths(year, months);
}

/**
 * Several months' summaries as one, under `label`: totals added up, each
 * charge and each platform once with its amounts summed.
 */
export function combineMonths(label: string, months: MonthSummary[]): MonthSummary {
  const sum = (pick: (summary: MonthSummary) => number) =>
    months.reduce((total, summary) => total + pick(summary), 0);
  const bookedNights = sum((summary) => summary.bookedNights);
  const availableNights = sum((summary) => summary.availableNights);
  const lines = new Map<number, MonthSummary["chargeLines"][number]>();
  for (const line of months.flatMap((summary) => summary.chargeLines)) {
    const known = lines.get(line.id);
    lines.set(line.id, known ? { ...known, amount: known.amount + line.amount } : line);
  }
  const sources = new Map<Source, SourceSummary>();
  for (const line of months.flatMap((summary) => summary.bySource)) {
    const known = sources.get(line.source);
    sources.set(
      line.source,
      known
        ? {
            source: line.source,
            gross: known.gross + line.gross,
            estimated: known.estimated + line.estimated,
            costs: known.costs + line.costs,
            net: known.net + line.net,
            nights: known.nights + line.nights,
            arrivals: known.arrivals + line.arrivals,
          }
        : line,
    );
  }
  return {
    month: label,
    gross: sum((summary) => summary.gross),
    estimated: sum((summary) => summary.estimated),
    charges: sum((summary) => summary.charges),
    net: sum((summary) => summary.net),
    chargeLines: [...lines.values()],
    bookedNights,
    availableNights,
    occupancy: availableNights > 0 ? bookedNights / availableNights : 0,
    arrivals: sum((summary) => summary.arrivals),
    bySource: [...sources.values()].sort((a, b) => b.gross - a.gross),
  };
}

/** Share of nights booked in the `days` days starting at `from`, per property. */
export function occupancyAhead(propertyId: number, stays: Stay[], from: ISODate, days: number): number {
  const to = addDays(from, days);
  const booked = stays
    .filter((stay) => stay.propertyId === propertyId)
    .reduce((sum, stay) => sum + nightsWithin(stay, from, to), 0);
  return Math.min(1, booked / days);
}

/**
 * What the confirmed guest stays already bring in over [from, to): each stay's
 * payout split by night, as the months split it, so a stay that runs past `to`
 * counts only its nights inside. `stays` are guest reservations, not blocks.
 */
export function bookedWithin(stays: Stay[], rates: Rate[], from: ISODate, to: ISODate) {
  let gross = 0;
  let estimated = 0;
  let nights = 0;
  let count = 0;
  for (const stay of stays) {
    const inside = nightsWithin(stay, from, to);
    const length = diffDays(stay.checkIn, stay.checkOut);
    if (inside <= 0 || length <= 0) continue;
    const { total, estimated: guessed } = stayValue(stay, rates);
    const value = Math.round((total * inside) / length);
    gross += value;
    if (guessed) estimated += value;
    nights += inside;
    count += 1;
  }
  return { gross, estimated, nights, stays: count };
}

/**
 * What the stays already booked leave the host over the twelve months from
 * `from`, step by step: the payouts, then less the charges, then less the
 * loans. Unlike `bookedWithin`, only payouts that are known count: a stay
 * whose amount is not known yet brings nothing here and is counted in
 * `unpriced`, though its cleaning and its nights still cost what they cost.
 *
 * Costs follow the months' rules (see `summariseMonth`). What falls every month
 * or year counts twelve times over, once for each month that starts in the
 * window, so the day the figure is read on never adds or drops a payment.
 */
export function keptWithin(stays: Stay[], costs: Cost[], from: ISODate) {
  const to = addDays(from, 365);
  const firstMonth = monthStart(monthOf(from)) === from ? monthOf(from) : addMonths(monthOf(from), 1);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(firstMonth, i));

  const known = stays
    .map((stay) => {
      const checkIn = stay.checkIn > from ? stay.checkIn : from;
      const checkOut = stay.checkOut < to ? stay.checkOut : to;
      const inside = nightsWithin(stay, from, to);
      const length = diffDays(stay.checkIn, stay.checkOut);
      const amount = inside > 0 && length > 0 ? Math.round(((stay.amount ?? 0) * inside) / length) : 0;
      return { stay, inside, clipped: { ...stay, checkIn, checkOut, amount } };
    })
    .filter((entry) => entry.inside > 0);
  const clipped = known.map((entry) => entry.clipped);
  const arriving = known.filter((entry) => entry.stay.checkIn >= from).map((entry) => entry.clipped);

  const total = (over: Month[], among: Stay[], lines: Cost[]) =>
    over.reduce((sum, month) => sum + summariseMonth(month, among, lines, []).charges, 0);
  // The window ends inside a thirteenth calendar month, which holds nights but no monthly payment.
  const touched = Array.from({ length: 13 }, (_, i) => addMonths(monthOf(from), i));

  const loans = costs.filter((cost) => cost.category === "loan");
  const own = costs.filter((cost) => cost.category !== "loan");
  const kind = (...frequencies: Cost["frequency"][]) =>
    own.filter((cost) => frequencies.includes(cost.frequency));

  const payout = clipped.reduce((sum, stay) => sum + (stay.amount ?? 0), 0);
  const charges =
    total(months, [], kind("monthly", "yearly")) +
    // A guest already in on the first day was counted when they arrived.
    total(touched, arriving, kind("per_stay")) +
    total(touched, clipped, kind("per_night", "percent")) +
    kind("once")
      .filter((cost) => cost.startsOn >= from && cost.startsOn < to)
      .reduce((sum, cost) => sum + cost.amount, 0);
  const loan = total(months, [], loans);

  return {
    /** What the platforms pay out, after their own fees. */
    payout,
    charges,
    loan,
    afterCharges: payout - charges,
    afterLoan: payout - charges - loan,
    /** Stays in the window whose payout is not known yet. */
    unpriced: known.filter((entry) => entry.stay.amount == null).length,
  };
}
