import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  CHARGE_CATEGORIES,
  CHARGE_FREQUENCIES,
  CLEANING_REQUESTS,
  CLEANING_STATUSES,
  getDb,
  listings,
  reservations,
  reviews,
} from "@/db";
import { getCleaning } from "@/features/cleaning/queries";
import * as cleaning from "@/features/cleaning/mutations";
import { getDataSources } from "@/features/freshness/sources";
import * as insights from "@/features/insights/mutations";
import { getAdvice, getSuggestions } from "@/features/insights/queries";
import { getPricing } from "@/features/pricing/queries";
import * as place from "@/features/properties/mutations";
import * as stay from "@/features/reservations/mutations";
import { findConflicts, getCancelledStays, getProperties, getStays } from "@/features/reservations/queries";
import { addMonths, monthOf, monthStart, stayValue, summariseMonth } from "@/features/revenue/compute";
import { monthlyCost } from "@/features/revenue/loans";
import * as revenue from "@/features/revenue/mutations";
import { getCharges, getCosts, getLoans } from "@/features/revenue/queries";
import { getSimilar } from "@/features/similar/queries";
import { addDays, rangesOverlap, today } from "@/lib/dates";

/**
 * Model Context Protocol server: lets an AI assistant (Claude, Cursor, …)
 * read everything the dashboard shows about the host's rentals (calendar,
 * cleanings, revenue and costs, reviews, prices, suggestions, how fresh the
 * data is) and make the everyday changes the host makes there.
 *
 * What it leaves out on purpose: who has access (members, invitations,
 * passwords, requests for access), the keys and tokens of Settings, adding
 * or deleting a property, and anything on Airbnb or Booking.com themselves.
 *
 * A new instance is built per request; all state lives in the database.
 * `TOOLS` below is the list the documentation is checked against.
 */

/** Every tool, and whether it changes anything: what the README and the AI page list. */
export const TOOLS = {
  list_properties: "read",
  list_reservations: "read",
  list_cancelled_reservations: "read",
  get_cleaning_schedule: "read",
  get_revenue: "read",
  list_costs: "read",
  list_reviews: "read",
  get_pricing: "read",
  get_similar_rentals: "read",
  list_suggestions: "read",
  get_advice: "read",
  get_data_freshness: "read",
  block_dates: "write",
  add_reservation: "write",
  update_reservation: "write",
  delete_reservation: "write",
  set_cleaning_status: "write",
  add_cleaning: "write",
  add_cost: "write",
  delete_cost: "write",
  dismiss_suggestion: "write",
  restore_suggestions: "write",
  sync_calendars: "write",
} as const satisfies Record<string, "read" | "write">;

const json = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
});
const isoDate = z.iso.date();
const fail = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });
/** Runs a change, and says in words what was wrong with what was sent instead of failing the call. */
async function change<Result>(run: () => Promise<Result>, done: (result: Result) => unknown) {
  try {
    return json(done(await run()));
  } catch (error) {
    if (error instanceof Error && (error.name === "InvalidInput" || error.name === "ZodError")) {
      return fail(error.name === "InvalidInput" ? error.message : "Check what was sent.");
    }
    if (error instanceof Error && error.name === "DemoReadOnlyError") {
      return fail("This is a demo: changes are not saved.");
    }
    throw error;
  }
}
/** A time kept in milliseconds, as an ISO date and time; null when it never happened. */
const when = (at: number | null | undefined) => (at ? new Date(at).toISOString() : null);

export function createMcpServer(): McpServer {
  const server = new McpServer({ name: "innkeep", version: "0.2.0" });

  server.registerTool(
    "list_properties",
    {
      title: "List properties",
      description:
        "The host's rental properties: capacity, nightly rate, the listing's title, description and house rules, and each platform's listing with the state of its calendar link.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const all = await getDb().select().from(listings);
      return json(
        (await getProperties()).map((property) => ({
          id: property.id,
          name: property.name,
          address: property.address,
          sleeps: property.maxGuests,
          bedrooms: property.bedrooms,
          bathrooms: property.bathrooms,
          nightlyRate: property.basePrice,
          currency: property.currency,
          checkInFrom: property.checkInTime,
          checkOutBy: property.checkOutTime,
          title: property.title,
          description: property.description,
          houseRules: property.houseRules,
          cleaningPlanned: property.cleaningEnabled,
          listings: all
            .filter((listing) => listing.propertyId === property.id)
            .map((listing) => ({
              platform: listing.channel,
              url: listing.listingUrl || null,
              calendarLinked: Boolean(listing.icalUrl),
              calendarLastRead: when(listing.lastSyncedAt),
              calendarError: listing.lastSyncError || null,
            })),
        })),
      );
    },
  );

  server.registerTool(
    "list_reservations",
    {
      title: "List reservations",
      description:
        "Confirmed stays and blocked dates that overlap a date range, across Airbnb, Booking.com and direct bookings. Check-out dates are exclusive. Amounts are in minor units (cents); 'estimated' means the payout was derived from the nightly rate.",
      inputSchema: {
        from: isoDate.optional().describe("First day, YYYY-MM-DD. Defaults to today."),
        to: isoDate
          .optional()
          .describe("Last day (exclusive), YYYY-MM-DD. Defaults to 90 days after `from`."),
        propertyId: z.number().int().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ from, to, propertyId }) => {
      const start = from ?? today();
      const properties = await getProperties();
      const stays = await getStays(start, to ?? addDays(start, 90));
      const conflicts = findConflicts(stays);
      return json(
        stays
          .filter((stay) => propertyId == null || stay.propertyId === propertyId)
          .map((stay) => {
            const value = stayValue(stay, properties);
            return {
              id: stay.id,
              property: properties.find((p) => p.id === stay.propertyId)?.name,
              source: stay.source,
              kind: stay.kind,
              guestName: stay.guestName || null,
              guests: stay.guests,
              confirmationCode: stay.externalCode || null,
              checkIn: stay.checkIn,
              checkOut: stay.checkOut,
              notes: stay.notes || null,
              payout:
                stay.kind === "reservation" ? { amount: value.total, estimated: value.estimated } : null,
              doubleBooked: conflicts.has(stay.id),
            };
          }),
      );
    },
  );

  server.registerTool(
    "get_revenue",
    {
      title: "Get revenue estimate",
      description:
        "Revenue, costs, net and occupancy per calendar month, with what each platform (Airbnb, Booking.com, direct) brought in and what its stays cost. Amounts are in minor units (cents) of the account currency.",
      inputSchema: {
        month: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional()
          .describe("First month, YYYY-MM. Defaults to the current month."),
        months: z
          .number()
          .int()
          .min(1)
          .max(12)
          .optional()
          .describe("How many months to return. Defaults to 3."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ month, months }) => {
      const properties = await getProperties();
      const first = month ?? monthOf(today());
      const stays = (await getStays(monthStart(first))).filter((stay) => stay.kind === "reservation");
      const charges = await getCosts();
      return json({
        currency: properties[0]?.currency ?? "EUR",
        months: Array.from({ length: months ?? 3 }, (_, index) => {
          const summary = summariseMonth(addMonths(first, index), stays, charges, properties);
          return {
            month: summary.month,
            revenue: summary.gross,
            ofWhichEstimated: summary.estimated,
            costs: summary.charges,
            net: summary.net,
            bookedNights: summary.bookedNights,
            occupancy: Math.round(summary.occupancy * 100) / 100,
            arrivals: summary.arrivals,
            byPlatform: summary.bySource.map((line) => ({
              platform: line.source,
              revenue: line.gross,
              costs: line.costs,
              net: line.net,
              nights: line.nights,
              arrivals: line.arrivals,
            })),
          };
        }),
      });
    },
  );

  server.registerTool(
    "list_suggestions",
    {
      title: "List suggestions",
      description:
        "Open issues and ideas Innkeep found: double bookings, calendars that stopped syncing, listings that read poorly, pricing signals. Each has a `key`, which `dismiss_suggestion` takes. `dismissed` counts the ones put aside.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const found = await getSuggestions();
      return json({
        dismissed: found.dismissed,
        suggestions: found.active.map(({ key, severity, area, title, body }) => ({
          key,
          severity,
          area,
          title,
          detail: body,
        })),
      });
    },
  );

  server.registerTool(
    "block_dates",
    {
      title: "Block dates",
      description:
        "Blocks nights on a property so they cannot be booked. Airbnb and Booking.com close the dates the next time they read the export link (not instantly). Refuses if the dates overlap an existing stay.",
      inputSchema: {
        propertyId: z.number().int(),
        checkIn: isoDate.describe("First blocked night, YYYY-MM-DD."),
        checkOut: isoDate.describe("Day the block ends (exclusive), YYYY-MM-DD."),
        reason: z.string().max(200).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ propertyId, checkIn, checkOut, reason }) => {
      if (checkOut <= checkIn) return fail("checkOut must be after checkIn.");
      if (!(await getProperties()).some((property) => property.id === propertyId))
        return fail("Unknown propertyId.");

      const clash = (await getStays(checkIn, checkOut)).find(
        (stay) => stay.propertyId === propertyId && rangesOverlap(stay, { checkIn, checkOut }),
      );
      if (clash) {
        return fail(
          `Those dates overlap an existing ${clash.kind} from ${clash.checkIn} to ${clash.checkOut}.`,
        );
      }

      const row = await (
        await getDb()
      )
        .insert(reservations)
        .values({
          propertyId,
          source: "direct",
          kind: "block",
          checkIn,
          checkOut,
          notes: reason ?? "",
          createdAt: Date.now(),
        })
        .returning({ id: reservations.id })
        .then((rows) => rows[0]);
      return json({ id: row.id, propertyId, checkIn, checkOut, status: "blocked" });
    },
  );

  server.registerTool(
    "list_cancelled_reservations",
    {
      title: "List cancelled reservations",
      description:
        "Guest stays that were cancelled. They are kept, and left out of the calendar and of every figure.",
      inputSchema: {
        from: isoDate.optional().describe("Earliest check-in, YYYY-MM-DD. Defaults to a year ago."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ from }) => {
      const properties = await getProperties();
      return json(
        (await getCancelledStays(from ?? addDays(today(), -365))).map((cancelled) => ({
          id: cancelled.id,
          property: properties.find((p) => p.id === cancelled.propertyId)?.name,
          source: cancelled.source,
          guestName: cancelled.guestName || null,
          checkIn: cancelled.checkIn,
          checkOut: cancelled.checkOut,
          amount: cancelled.amount,
        })),
      );
    },
  );

  server.registerTool(
    "get_cleaning_schedule",
    {
      title: "Get the cleaning schedule",
      description:
        "A cleaning for each departure, and the ones added by hand: the day, the time the place is free from, whether the next guest arrives the same day, who cleans, whether it is to do, done or skipped, and where the request to the cleaner stands (none, asked = message sent, waiting = waiting for a reply, confirmed, refused). Also lists the cleaners.",
      inputSchema: {
        from: isoDate.optional().describe("First day, YYYY-MM-DD. Defaults to today."),
        to: isoDate
          .optional()
          .describe("Last day (inclusive), YYYY-MM-DD. Defaults to 30 days after `from`."),
        propertyId: z.number().int().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ from, to, propertyId }) => {
      const data = await getCleaning();
      const start = from ?? data.today;
      const end = to ?? addDays(start, 30);
      const name = (id: number) => data.properties.find((p) => p.id === id)?.name;
      return json({
        today: data.today,
        cleaners: data.cleaners.map((cleaner) => ({
          id: cleaner.id,
          name: cleaner.name,
          phone: cleaner.phone,
        })),
        cleanings: data.schedule
          .filter((item) => item.date >= start && item.date <= end)
          .filter((item) => propertyId == null || item.propertyId === propertyId)
          .map((item) => ({
            propertyId: item.propertyId,
            property: name(item.propertyId),
            date: item.date,
            freeFrom: item.from,
            sameDayArrival: item.sameDay,
            hoursToClean: item.hours,
            status: item.status,
            request: item.request,
            addedByHand: item.kind === "manual",
            cleaner: item.cleaner?.name ?? null,
            leaving: item.after?.guestName || null,
            arrivingNext: item.next
              ? { guestName: item.next.guestName || null, checkIn: item.next.checkIn }
              : null,
            notes: item.notes || null,
          })),
      });
    },
  );

  server.registerTool(
    "list_costs",
    {
      title: "List costs and loans",
      description:
        "What is counted against revenue: each cost with how often it falls (once, monthly, yearly, per stay, per night, or a percentage of each stay) and each loan with what it costs a month. Amounts are in minor units (cents); a percentage is in basis points (1500 = 15%).",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const properties = await getProperties();
      const name = (id: number | null) =>
        id == null ? null : (properties.find((p) => p.id === id)?.name ?? null);
      return json({
        costs: (await getCharges()).map((charge) => ({
          id: charge.id,
          label: charge.label,
          category: charge.category,
          frequency: charge.frequency,
          amount: charge.amount,
          appliesTo: charge.appliesTo,
          property: name(charge.propertyId),
          startsOn: charge.startsOn,
          endsOn: charge.endsOn,
        })),
        loans: (await getLoans()).map((loan) => ({
          id: loan.id,
          label: loan.label,
          property: name(loan.propertyId),
          borrowed: loan.principal,
          yearlyRateBasisPoints: loan.rate,
          monthlyPayments: loan.months,
          costPerMonth: monthlyCost(loan),
          startsOn: loan.startsOn,
          fromTheBanksTable: loan.schedule.length > 0,
        })),
      });
    },
  );

  server.registerTool(
    "list_reviews",
    {
      title: "List guest reviews",
      description:
        "What guests wrote on Airbnb and Booking.com, newest first, with the host's reply when there is one. Airbnb scores out of 5, Booking.com out of 10. Read by the browser extension: empty until it has run.",
      inputSchema: { propertyId: z.number().int().optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ propertyId }) => {
      const properties = await getProperties();
      const all = await getDb().select().from(reviews);
      return json(
        all
          .filter((review) => propertyId == null || review.propertyId === propertyId)
          .sort((a, b) => (b.reviewedOn ?? "").localeCompare(a.reviewedOn ?? ""))
          .map((review) => ({
            property: properties.find((p) => p.id === review.propertyId)?.name,
            platform: review.source,
            author: review.author,
            rating: review.rating,
            outOf: review.scale,
            reviewedOn: review.reviewedOn,
            stay: review.stay || null,
            title: review.title || null,
            text: review.body || null,
            disliked: review.negative || null,
            hostReply: review.reply || null,
          })),
      );
    },
  );

  server.registerTool(
    "get_pricing",
    {
      title: "Get nightly prices",
      description:
        "For one property: the nightly price each platform shows for the nights ahead, what the host keeps after the platform's cut, where the two platforms disagree, and Innkeep's pricing signals. Amounts are in minor units (cents). Prices are read by the browser extension: nights without a price have not been read.",
      inputSchema: {
        propertyId: z.number().int(),
        days: z.number().int().min(1).max(365).optional().describe("How many nights ahead. Defaults to 60."),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ propertyId, days }) => {
      if (!(await getProperties()).some((property) => property.id === propertyId)) {
        return fail("Unknown propertyId.");
      }
      const pricing = await getPricing(propertyId, undefined, 365);
      return json({
        today: pricing.today,
        fees: pricing.fees,
        summary: pricing.summary,
        nights: pricing.nights.slice(0, days ?? 60).map((night) => ({
          date: night.date,
          takenBy: night.takenBy,
          airbnb: night.airbnb,
          booking: night.booking,
          airbnbKept: night.airbnbNet,
          bookingKept: night.bookingNet,
          gap: night.gap,
          suggestion: night.suggestion,
        })),
      });
    },
  );

  server.registerTool(
    "get_similar_rentals",
    {
      title: "Get similar rentals",
      description:
        "For one property: how its price for a stay compares with similar rentals nearby on Airbnb, for the stays the host asked to compare. Read by the browser extension from a search the host starts on the property's page: empty until then.",
      inputSchema: { propertyId: z.number().int() },
      annotations: { readOnlyHint: true },
    },
    async ({ propertyId }) => {
      const property = (await getProperties()).find((candidate) => candidate.id === propertyId);
      if (!property) return fail("Unknown propertyId.");
      const similar = await getSimilar(property);
      return json({
        currency: similar.currency,
        searchedFor: similar.terms,
        staysCompared: similar.searches.map((search) => ({
          checkIn: search.checkIn,
          checkOut: search.checkOut,
          readAt: when(search.readAt),
        })),
        latest: similar.current,
      });
    },
  );

  server.registerTool(
    "get_advice",
    {
      title: "Get Claude's last advice",
      description:
        "The recommendations and listing audits Claude last wrote for this host from the dashboard's Suggestions page, with when and by which model. Null when none was asked for yet. This tool only reads it: it never asks for new advice.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const stored = await getAdvice();
      return json(
        stored && { writtenAt: when(stored.generatedAt), model: stored.model, advice: stored.advice },
      );
    },
  );

  server.registerTool(
    "get_data_freshness",
    {
      title: "Get how fresh the data is",
      description:
        "When each piece of data read from the platforms was last read (calendar links, reservations, reviews, prices, listings) and whether it is fresh, stale or never read. Calendar links are read by Innkeep itself; the rest by the host's browser extension.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const properties = await getProperties();
      return json(
        (await getDataSources()).map((source) => ({
          what: source.kind,
          property:
            source.propertyId == null ? null : properties.find((p) => p.id === source.propertyId)?.name,
          platform: source.channel,
          lastRead: when(source.at),
          state: source.state,
          readByInnkeepItself: source.automatic,
          error: source.error ?? null,
        })),
      );
    },
  );

  server.registerTool(
    "add_reservation",
    {
      title: "Add a direct reservation",
      description:
        "Adds a stay the host took directly (not through a platform). Airbnb and Booking.com close the dates the next time they read the export link. To close dates without a guest, use block_dates.",
      inputSchema: {
        propertyId: z.number().int(),
        guestName: z.string().max(200).optional(),
        checkIn: isoDate.describe("Arrival, YYYY-MM-DD."),
        checkOut: isoDate.describe("Departure (exclusive), YYYY-MM-DD."),
        amount: z
          .string()
          .max(20)
          .optional()
          .describe('What the stay pays, in units of the currency: "450" or "612.50".'),
        notes: z.string().max(2000).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ propertyId, guestName, checkIn, checkOut, amount, notes }) => {
      if (!(await getProperties()).some((property) => property.id === propertyId)) {
        return fail("Unknown propertyId.");
      }
      const clash = (await getStays(checkIn, checkOut)).find(
        (existing) => existing.propertyId === propertyId && rangesOverlap(existing, { checkIn, checkOut }),
      );
      if (clash) {
        return fail(
          `Those dates overlap an existing ${clash.kind} from ${clash.checkIn} to ${clash.checkOut}.`,
        );
      }
      return change(
        () =>
          stay.createReservation({
            propertyId,
            kind: "reservation",
            guestName: guestName ?? "",
            checkIn,
            checkOut,
            amount: amount ?? "",
            notes: notes ?? "",
          }),
        (id) => ({ id, propertyId, checkIn, checkOut, status: "added" }),
      );
    },
  );

  server.registerTool(
    "update_reservation",
    {
      title: "Change a reservation",
      description:
        "Changes a stay's guest name, notes and payout; send all three, as they replace what is there. The dates change only for a stay the host added: a platform's booking keeps the dates the platform gave it.",
      inputSchema: {
        id: z.number().int(),
        guestName: z.string().max(200),
        notes: z.string().max(2000),
        amount: z.string().max(20).describe('In units of the currency: "450". Empty for none.'),
        checkIn: isoDate.optional(),
        checkOut: isoDate.optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ id, checkIn, checkOut, ...fields }) => {
      const existing = (await getStays("0000-01-01")).find((candidate) => candidate.id === id);
      if (!existing) return fail("Unknown reservation id.");
      if (existing.source !== "direct" && (checkIn || checkOut)) {
        return fail(`This is a booking from ${existing.source}: its dates are changed on the platform.`);
      }
      return change(
        // The dates left out stay as they are.
        () =>
          stay.updateReservation(id, {
            ...fields,
            checkIn: checkIn ?? existing.checkIn,
            checkOut: checkOut ?? existing.checkOut,
          }),
        () => ({ id, status: "changed" }),
      );
    },
  );

  server.registerTool(
    "delete_reservation",
    {
      title: "Delete a reservation or a block",
      description:
        "Removes a stay or blocked dates the host added. A platform's booking is refused: it would come back at the next sync, and is cancelled on the platform.",
      inputSchema: { id: z.number().int() },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    async ({ id }) => {
      const existing = (await getStays("0000-01-01")).find((candidate) => candidate.id === id);
      if (!existing) return fail("Unknown reservation id.");
      if (existing.source !== "direct") {
        return fail(`This is a booking from ${existing.source}: cancel it on the platform.`);
      }
      return change(
        () => stay.deleteReservation(id),
        () => ({ id, status: "deleted" }),
      );
    },
  );

  server.registerTool(
    "set_cleaning_status",
    {
      title: "Mark a cleaning",
      description:
        "Says a cleaning is done, skipped (not needed this time) or to do again, and/or where the request to the cleaner stands: asked (message sent), waiting (for a reply), confirmed, refused, or none.",
      inputSchema: {
        propertyId: z.number().int(),
        date: isoDate.describe("The cleaning's day, YYYY-MM-DD, as get_cleaning_schedule gives it."),
        status: z.enum(CLEANING_STATUSES).optional(),
        request: z.enum(CLEANING_REQUESTS).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ propertyId, date, status, request }) => {
      if (!status && !request) return fail("Give a status, a request, or both.");
      return change(
        async () => {
          if (status) await cleaning.setCleaningStatus(propertyId, date, status);
          if (request) await cleaning.setCleaningRequest(propertyId, date, request);
        },
        () => ({ propertyId, date, status, request }),
      );
    },
  );

  server.registerTool(
    "add_cleaning",
    {
      title: "Add a cleaning",
      description:
        "Plans a cleaning no departure asks for: after the host's own stay, or before a first guest.",
      inputSchema: {
        propertyId: z.number().int(),
        date: isoDate,
        notes: z.string().max(500).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ propertyId, date, notes }) =>
      change(
        () => cleaning.addManualCleaning({ propertyId, date, notes: notes ?? "" }),
        () => ({ propertyId, date, status: "added" }),
      ),
  );

  server.registerTool(
    "add_cost",
    {
      title: "Add a cost",
      description:
        'Adds a cost counted against revenue. `amount` is in units of the currency ("55" is 55.00), or a percentage ("15" is 15%) when the frequency is `percent`.',
      inputSchema: {
        label: z.string().min(1).max(200),
        amount: z.string().min(1).max(20),
        frequency: z.enum(CHARGE_FREQUENCIES),
        category: z.enum(CHARGE_CATEGORIES).optional().describe("Defaults to other."),
        appliesTo: z
          .enum(["all", "direct", "airbnb", "booking"])
          .optional()
          .describe("Which stays it counts for. Defaults to all."),
        propertyId: z.number().int().optional().describe("One property; every property when left out."),
        startsOn: isoDate.optional().describe("Defaults to today."),
        endsOn: isoDate.optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ label, amount, frequency, category, appliesTo, propertyId, startsOn, endsOn }) =>
      change(
        () =>
          revenue.addCharge({
            label,
            amount,
            frequency,
            category: category ?? "other",
            appliesTo: appliesTo ?? "all",
            propertyId: propertyId ?? "",
            startsOn: startsOn ?? today(),
            endsOn: endsOn ?? "",
          }),
        (id) => ({ id, label, status: "added" }),
      ),
  );

  server.registerTool(
    "delete_cost",
    {
      title: "Delete a cost",
      description: "Removes a cost by its id (from list_costs). Loans are changed in the dashboard.",
      inputSchema: { id: z.number().int() },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
    },
    async ({ id }) => {
      if (!(await getCharges()).some((charge) => charge.id === id)) return fail("Unknown cost id.");
      return change(
        () => revenue.deleteCharge(id),
        () => ({ id, status: "deleted" }),
      );
    },
  );

  server.registerTool(
    "dismiss_suggestion",
    {
      title: "Dismiss a suggestion",
      description: "Puts a suggestion aside once it is dealt with, by its `key` from list_suggestions.",
      inputSchema: { key: z.string().min(1).max(200) },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ key }) => {
      if (!(await getSuggestions()).active.some((item) => item.key === key)) {
        return fail("No open suggestion has that key.");
      }
      return change(
        () => insights.dismissSuggestion(key),
        () => ({ key, status: "dismissed" }),
      );
    },
  );

  server.registerTool(
    "restore_suggestions",
    {
      title: "Bring back dismissed suggestions",
      description: "Shows again every suggestion that was put aside.",
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async () =>
      change(
        () => insights.restoreSuggestions(),
        () => ({ status: "restored" }),
      ),
  );

  server.registerTool(
    "sync_calendars",
    {
      title: "Sync calendars now",
      description:
        "Reads every calendar link again, now, instead of waiting for the next scheduled read. It fetches the platforms' public calendar exports and changes nothing on them.",
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async () =>
      change(
        () => place.syncEverything(),
        () => ({ status: "synced" }),
      ),
  );

  return server;
}
