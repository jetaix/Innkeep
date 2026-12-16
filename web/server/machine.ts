import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { type Context, Hono } from "hono";
import { appleAssociationResponse } from "./apple-links";
import { getCookie } from "hono/cookie";
import { z } from "zod";
import { CHANNELS } from "../../src/channels";
import { exportEvents, findPropertyByToken, syncAll } from "../../src/channels/sync";
import { OTA_CHANNELS, type OtaChannel, type SpaceRef, withData, withSpace } from "../../src/db";
import { notifyCleanings } from "../../src/features/cleaning/notify";
import { consumeRunKey, createRunKey, type RunScope, runnableSource } from "../../src/features/extension/run";
import { recordExtension, recordFullRun, recordUpdate } from "../../src/features/extension/status";
import { sourceRun, tourSteps } from "../../src/features/extension/tour";
import { createMcpServer } from "../../src/features/mcp/server";
import { sendTodayActivities } from "../../src/features/notifications/live-activity";
import {
  atDigestHour,
  type DigestKind,
  digestTimeZone,
  localClock,
} from "../../src/features/notifications/digest";
import { sendReservationPushes } from "../../src/features/notifications/push";
import { sendDigests } from "../../src/features/notifications/send-digest";
import { sendReservationWebhooks } from "../../src/features/notifications/webhook";
import { latestEventId, notificationsAfter } from "../../src/features/notifications/queries";
import { ingestPrices, ingestQuote, pricesSchema, quoteSchema } from "../../src/features/pricing/ingest";
import { ingestSimilar, similarSchema } from "../../src/features/similar/ingest";
import { ingestListing, listingSchema } from "../../src/features/properties/ingest";
import { identifyListings, identifySchema } from "../../src/features/properties/link";
import { ingestPage, pageSchema } from "../../src/features/properties/pages";
import { ingestPreview, previewIngestSchema } from "../../src/features/properties/preview";
import { ingestReservations, ingestSchema } from "../../src/features/reservations/ingest";
import { reservationLinks } from "../../src/features/reservations/platform-links";
import { ingestReviews, reviewsSchema } from "../../src/features/reviews/ingest";
import { findInboxSpace } from "../../src/features/messages/address";
import { fetchResendEmail, verifyResendSignature } from "../../src/features/messages/inbound";
import { ingestEmail, readRawEmail } from "../../src/features/messages/ingest";
import { inboxDomain } from "../../src/features/messages/queries";
import { DEFAULT_LOCALE, isLocale } from "../../src/i18n/config";
import { MESSAGES } from "../../src/i18n/messages";
import { everySpace, findSpace } from "../../src/features/members/queries";
import { serverSecret } from "../../src/features/members/secret";
import { hasBearerToken } from "../../src/lib/auth";
import { type MachineKind, machineSpace } from "../../src/lib/session";
import { generateICal } from "../../src/lib/ical";
import { decide, SESSION_COOKIE } from "./scope";

/**
 * The routes that machines call: the scheduler, the browser extension, an
 * MCP client, and the channels that import a calendar. Each is guarded by its
 * own token, not by the session, and the token says which space it works on:
 * a machine has no demo to look at.
 *
 * The handlers take a web `Request` and answer with a web `Response`, as the
 * Next.js route handlers they replace did, so what a machine receives has not
 * changed.
 */
type Handler = (request: Request, c: Context) => Response | Promise<Response>;

/** Runs a handler on the main database, whatever the request says about itself. */
const real = (handler: Handler) => (c: Context) => withData("real", async () => handler(c.req.raw, c));

const inSpace = <T>(space: SpaceRef, work: () => Promise<T>) =>
  withData("real", () => withSpace(space, work));

/** A token that is not set switches its routes off; a wrong one is refused. */
function refusal(request: Request, token: string | undefined, unset: string): Response | null {
  if (!token) return Response.json({ error: unset }, { status: 503 });
  if (!hasBearerToken(request, token)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return null;
}

/**
 * Guards a route with a machine's token and runs it in that token's space.
 * A space's own token carries its number. Any other token is compared with
 * the one set on the server, which opens the host's space.
 */
const guarded =
  (kind: MachineKind, variable: "EXTENSION_TOKEN" | "MCP_TOKEN", unset: string, handler: Handler) =>
  async (c: Context) => {
    const request = c.req.raw;
    const sent = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const id = /^[xc]\d/.test(sent) ? machineSpace(await serverSecret(), kind, sent) : null;
    const space = id == null ? null : await findSpace(id);
    if (space) return inSpace(space, async () => handler(request, c));
    return (
      refusal(request, process.env[variable], unset) ?? withData("real", async () => handler(request, c))
    );
  };

/** The extension's routes: its token, and a note of which version called. */
const extension = (handler: Handler) =>
  guarded(
    "extension",
    "EXTENSION_TOKEN",
    "Set EXTENSION_TOKEN to enable the extension",
    async (request, c) => {
      await recordExtension(request);
      return handler(request, c);
    },
  );

const invalidPayload = (error: z.ZodError) =>
  Response.json({ error: "Invalid payload", issues: error.issues.slice(0, 5) }, { status: 400 });

/** The body as JSON, or null when it is not JSON: the schema then says what is wrong. */
const sent = (request: Request): Promise<unknown> => request.json().catch(() => null);

/**
 * One round of background work, for hosts with no process that stays awake:
 * imports every calendar of every space, then sends the Telegram messages that are due,
 * the phones' push notifications about new and cancelled bookings, the day's
 * Live Activity where a guest leaves or arrives, the host's webhook for new bookings,
 * and the phones' summaries of the bookings: each morning at 9:00 and on Sundays at 10:00,
 * in the host's time zone, on the first run in that hour.
 *
 *   GET /api/cron
 *   Authorization: Bearer $CRON_SECRET
 *
 * Vercel's schedules call `/api/cron/daily` at 9:00 and `/api/cron/weekly` on
 * Sundays at 10:00, Paris time. A call outside that hour does nothing, so a
 * scheduler that only knows UTC can call at both hours that can be the host's.
 *
 *   GET /api/cron/daily
 *   GET /api/cron/weekly
 */
async function cron(request: Request, kind?: DigestKind) {
  const denied = refusal(request, process.env.CRON_SECRET, "Set CRON_SECRET to enable scheduled runs");
  if (denied) return denied;
  if (kind && !atDigestHour(kind, localClock(Date.now(), digestTimeZone()))) {
    return Response.json({ ok: true, skipped: `Not the hour of the ${kind} summary` });
  }

  const round = async () => {
    const sync = await syncAll();
    // A failed message must not hide the sync that worked; it is retried on the next run.
    const failed = (cause: unknown) => ({ error: cause instanceof Error ? cause.message : String(cause) });
    const notified = await notifyCleanings().catch(failed);
    const pushed = await sendReservationPushes().catch(failed);
    const live = await sendTodayActivities().catch(failed);
    const webhook = await sendReservationWebhooks().catch(failed);
    const digests = await sendDigests().catch(failed);
    return { sync, notified, pushed, live, webhook, digests };
  };
  // Every space in turn, the host's first: its result is the one reported, as before.
  const [host, ...others] = await everySpace();
  const first = await inSpace(host, round);
  for (const space of others) {
    await inSpace(space, round).catch((error) => console.error(`[innkeep] space ${space.id} failed`, error));
  }
  return Response.json({ ok: true, ...first, spaces: others.length + 1 });
}

/**
 * The Live Activity alone, without a calendar sync: Vercel's schedule calls it every
 * quarter of an hour through the day, so each check-out and check-in is ticked off
 * soon after its hour, and the evening reminder about tomorrow's cleanings comes at 18:00.
 * A phone with nothing to change is sent nothing.
 *
 *   GET /api/cron/live
 *   Authorization: Bearer $CRON_SECRET
 */
async function liveCron(request: Request) {
  const denied = refusal(request, process.env.CRON_SECRET, "Set CRON_SECRET to enable scheduled runs");
  if (denied) return denied;
  let sent = 0;
  for (const space of await everySpace()) {
    const done = await inSpace(space, () => sendTodayActivities()).catch((error) => {
      console.error(`[innkeep] Live Activity failed in space ${space.id}`, error);
      return { sent: 0 };
    });
    sent += done.sent;
  }
  return Response.json({ ok: true, sent });
}

/**
 * Model Context Protocol endpoint (Streamable HTTP, stateless).
 *
 *   POST /api/mcp
 *   Authorization: Bearer $MCP_TOKEN
 *
 * Disabled until MCP_TOKEN is set, because it exposes the calendar and revenue.
 *
 * Every answer comes back on its POST. An assistant also opens a GET to hear
 * from the server unasked, and a stateless server has nothing to say there:
 * the stream it would open stays silent until the host cuts it, which on
 * Vercel is the function's 60-second limit, every minute for as long as the
 * assistant is connected. The protocol lets a server without that stream
 * answer the GET with 405, and there is no session for a DELETE to end.
 */
async function mcp(request: Request) {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await createMcpServer().connect(transport);
  return transport.handleRequest(request);
}

/**
 * The pages a run of the browser extension should go through.
 *
 *   GET /api/extension/tour?scope=reservations|all   (from the extension's popup)
 *   GET /api/extension/tour?key=…                    (one row of the Data page: see `sourceRun`)
 *   GET /api/extension/tour?key=…                    (from a button in Innkeep)
 *   Authorization: Bearer $EXTENSION_TOKEN
 */
async function tour(request: Request) {
  const url = new URL(request.url);
  // A run started from a button in Innkeep carries a one-time key, which also fixes its scope.
  const key = url.searchParams.get("key");
  const keyed = key ? await consumeRunKey(key) : null;
  if (key && !keyed)
    return Response.json({ error: "This link has expired. Press the button again." }, { status: 410 });
  const scope = keyed ?? (url.searchParams.get("scope") === "all" ? "all" : "reservations");
  if (scope === "all") await recordFullRun();
  const origin = process.env.APP_URL?.replace(/\/$/, "") ?? url.origin;
  const dataPage = `${origin}/settings?tab=data`;

  // One row of the Data page: its own pages, after learning the listing's number when needed.
  if (scope.startsWith("source")) {
    const after = scope.startsWith("source-after:");
    const sourceId = scope.slice(scope.indexOf(":") + 1);
    const { steps, lookup } = await sourceRun(sourceId);
    if (steps.length) return Response.json({ ok: true, steps, doneUrl: dataPage });
    if (lookup && !after) {
      // The run reads the page that names the listing, then comes back here for the pages
      // themselves: ending on a new key starts that second run in the same tab.
      const next = await createRunKey(`source-after:${sourceId}`);
      return Response.json({
        ok: true,
        steps: [lookup],
        doneUrl: `${origin}/extension/run?scope=source&key=${next}`,
      });
    }
    // Still nothing to open (signed out of the platform, or a listing it does not show): back
    // on the Data page, where the row still says it was not read.
    return Response.json({ ok: true, steps: [{ url: dataPage, label: "Innkeep: data" }], doneUrl: dataPage });
  }

  return Response.json({
    ok: true,
    steps: await tourSteps(scope as "reservations" | "all"),
    // Where the run ends: the page that shows what is now up to date.
    doneUrl: scope === "all" ? dataPage : `${origin}/reservations`,
  });
}

const eventsQuery = z.object({
  after: z.coerce.number().int().min(0).optional(),
  lang: z.string().optional(),
});

/**
 * What the browser extension should notify the host about.
 *
 *   GET /api/extension/events?lang=fr            where to start from, and the "notifications are on" text
 *   GET /api/extension/events?after=12&lang=fr   what happened since event 12
 *   Authorization: Bearer $EXTENSION_TOKEN
 */
async function events(request: Request) {
  const parsed = eventsQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return Response.json({ error: "Invalid query" }, { status: 400 });
  const lang = parsed.data.lang?.slice(0, 2).toLowerCase();
  const locale = isLocale(lang) ? lang : DEFAULT_LOCALE;

  if (parsed.data.after == null) {
    return Response.json({
      ok: true,
      last: await latestEventId(),
      notifications: [],
      test: MESSAGES[locale].notifications.test,
    });
  }
  return Response.json({ ok: true, ...(await notificationsAfter(parsed.data.after, locale)) });
}

/**
 * What the extension sends that either lands or names the listing it could
 * not place: one admin page, the public page, nightly prices, a quote, reviews,
 * the rentals of a search.
 *
 *   POST /api/ingest/<kind>   { source, listingId, … }
 *   Authorization: Bearer $EXTENSION_TOKEN
 */
function ingest<Input>(
  schema: z.ZodType<Input>,
  store: (input: Input) => Promise<{ ok: true } | { ok: false; error: string }>,
): Handler {
  return async (request) => {
    const parsed = schema.safeParse(await sent(request));
    if (!parsed.success) return invalidPayload(parsed.error);
    const result = await store(parsed.data);
    return result.ok ? Response.json(result) : Response.json({ error: result.error }, { status: 409 });
  };
}

/**
 * Receives one listing from the Innkeep browser extension.
 *
 *   POST /api/ingest/listing   { source, listingId, listingUrl, title?, description?, details?, … }
 */
async function listing(request: Request) {
  const parsed = listingSchema.safeParse(await sent(request));
  if (!parsed.success) return invalidPayload(parsed.error);
  const result = await ingestListing(parsed.data);
  if (result.status === "unknown") return Response.json({ error: result.error }, { status: 409 });
  return Response.json({ ok: true, ...result });
}

/** The extension's connection test; answers with the host's reservations pages. */
async function reservationsTest() {
  return Response.json({
    ok: true,
    app: "innkeep",
    // Where the extension's settings page sends the host next.
    links: (await reservationLinks()).map((link) => ({
      label: CHANNELS[link.channel].label,
      href: link.href,
    })),
  });
}

/**
 * Receives reservation details from the Innkeep browser extension.
 *
 *   POST /api/ingest/reservations   { source, reservations: [...] }
 */
async function reservations(request: Request) {
  const parsed = ingestSchema.safeParse(await sent(request));
  if (!parsed.success) return invalidPayload(parsed.error);
  const result = await ingestReservations(parsed.data);
  await recordUpdate(parsed.data.source, result.updated + result.unchanged + result.added);
  // A booking the extension just found reaches the phones now, not at the next sync.
  await sendReservationPushes().catch((error) => console.error("[innkeep] push notifications failed", error));
  // So does the host's webhook: a speaker at home says it while the page is still open.
  await sendReservationWebhooks().catch((error) => console.error("[innkeep] the webhook failed", error));
  // And the day's Live Activity follows a booking that changes today.
  await sendTodayActivities().catch((error) => console.error("[innkeep] Live Activity failed", error));
  return Response.json({ ok: true, ...result });
}

/**
 * Public availability feed for one property, imported by the channels:
 *   /api/ical/<token>/airbnb.ics   → everything Airbnb does not know about
 *   /api/ical/<token>/booking.ics  → everything Booking.com does not know about
 *   /api/ical/<token>/all.ics      → every stay (for Google Calendar, cleaners…)
 *
 * The token in the address is the only guard: a channel cannot send a header.
 */
async function ical(token: string, file: string) {
  const target = file.replace(/\.ics$/i, "");
  if (target !== "all" && !(OTA_CHANNELS as readonly string[]).includes(target)) {
    return new Response("Not found", { status: 404 });
  }

  const feed = async () => {
    const property = await findPropertyByToken(token);
    if (!property) return null;
    const body = generateICal(property.name, await exportEvents(property.id, target as OtaChannel | "all"));
    return new Response(body, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  };
  // The host's space first: its links have no prefix. Another space's start with its number.
  const found = await withData("real", feed);
  if (found) return found;
  const id = token.match(/^s(\d{1,10})-/)?.[1];
  const space = id ? await findSpace(Number(id)) : null;
  return (space ? await inSpace(space, feed) : null) ?? new Response("Not found", { status: 404 });
}

/**
 * Where the "Refresh" buttons of Innkeep point. Makes a one-time key and
 * sends the browser to the page the extension watches for.
 *
 * Only a click inside Innkeep counts: a link from another site is refused,
 * so no other page can set a run going. It is a page's address, not an API
 * route, so it takes an admin's session: anyone else
 * is sent to sign in, back to the demo where one is offered, or to the pages
 * their role allows.
 */
async function start(request: Request, c: Context) {
  const url = new URL(request.url);
  const verdict = await decide("GET", getCookie(c, SESSION_COOKIE));
  if ("refuse" in verdict) return Response.redirect(new URL("/login", url), 307);
  if (!verdict.signedIn) return Response.redirect(new URL("/overview", url), 307);
  // Reading the platforms' pages changes the host's data: an admin's to start.
  if (verdict.role !== "admin") return Response.redirect(new URL("/cleaning", url), 303);
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return Response.redirect(new URL("/settings?tab=data", url), 303);
  }
  const asked = url.searchParams.get("scope");
  const source = runnableSource(url.searchParams.get("source"));
  const scope: RunScope =
    asked === "source" && source ? `source:${source}` : asked === "all" ? "all" : "reservations";
  const target = new URL("/extension/run", url);
  target.searchParams.set("scope", asked === "source" && source ? "source" : scope);
  const { space } = verdict;
  if (!space) return Response.redirect(new URL("/overview", url), 307);
  target.searchParams.set("key", await inSpace(space, () => createRunKey(scope)));
  return Response.redirect(target, 303);
}

/** The space a forwarded email is for, from the address it was sent to; null when it is none of ours. */
async function inboxSpaceOf(recipients: string[]) {
  const domain = inboxDomain();
  if (!domain) return null;
  const id = findInboxSpace(await serverSecret(), recipients, domain);
  if (id == null) return null;
  // The host's space has no row of its own when this Innkeep has only one.
  return (await findSpace(id)) ?? (await everySpace()).find((space) => space.id === id) ?? null;
}

/**
 * A guest's message forwarded from the host's mailbox, raw, by any mail
 * service or script (see `features/messages/inbound.ts`).
 *
 *   POST /api/inbound/email?to=<the space's inbox address>
 *   Authorization: Bearer $INBOUND_EMAIL_SECRET
 *   Content-Type: message/rfc822
 */
async function inboundRaw(request: Request) {
  const denied = refusal(
    request,
    process.env.INBOUND_EMAIL_SECRET,
    "Set INBOUND_EMAIL_SECRET to receive emails",
  );
  if (denied) return denied;
  if (!inboxDomain())
    return Response.json({ error: "Set INBOUND_EMAIL_DOMAIN to receive emails" }, { status: 503 });
  const to = new URL(request.url).searchParams.get("to") ?? "";
  const space = await inboxSpaceOf([to]);
  if (!space) return Response.json({ error: "Unknown address" }, { status: 404 });
  const email = await readRawEmail(await request.arrayBuffer());
  return Response.json(await inSpace(space, () => ingestEmail(email)));
}

/**
 * Resend's webhook for an email received at INBOUND_EMAIL_DOMAIN. Anything
 * not for one of the spaces' addresses is acknowledged and dropped, so Resend
 * does not retry it.
 *
 *   POST /api/inbound/resend   (event `email.received`, signed with RESEND_WEBHOOK_SECRET)
 */
async function inboundResend(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  const apiKey = process.env.RESEND_API_KEY;
  if (!secret || !apiKey || !inboxDomain()) {
    return Response.json(
      { error: "Set RESEND_WEBHOOK_SECRET, RESEND_API_KEY and INBOUND_EMAIL_DOMAIN" },
      { status: 503 },
    );
  }
  const body = await request.text();
  const signed = verifyResendSignature(
    secret,
    {
      id: request.headers.get("svix-id"),
      timestamp: request.headers.get("svix-timestamp"),
      signature: request.headers.get("svix-signature"),
    },
    body,
  );
  if (!signed) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const event = z
    .object({ type: z.string(), data: z.object({ email_id: z.string().min(1).max(100) }).partial() })
    .safeParse(
      (() => {
        try {
          return JSON.parse(body);
        } catch {
          return null;
        }
      })(),
    );
  if (!event.success || event.data.type !== "email.received" || !event.data.data.email_id) {
    return Response.json({ ok: true, skipped: "Not a received email" });
  }
  const { recipients, email } = await fetchResendEmail(event.data.data.email_id, apiKey);
  const space = await inboxSpaceOf(recipients);
  if (!space) return Response.json({ ok: true, skipped: "Not for a known address" });
  return Response.json(await inSpace(space, () => ingestEmail(email)));
}

/** Next.js answered a method a route does not take with an empty 405; a machine that probes gets the same. */
const notAllowed = () => new Response(null, { status: 405 });

const mcpRoute = guarded("mcp", "MCP_TOKEN", "Set MCP_TOKEN to enable the MCP server", mcp);

export const machine = new Hono()
  .get(
    "/api/cron",
    real((request) => cron(request)),
  )
  .get(
    "/api/cron/live",
    real((request) => liveCron(request)),
  )
  .get(
    "/api/cron/:kind{daily|weekly}",
    real((request, c) => cron(request, c.req.param("kind") as DigestKind)),
  )
  .on(["GET", "POST", "DELETE"], "/api/mcp", mcpRoute)
  .get("/api/extension/tour", extension(tour))
  .get("/api/extension/events", extension(events))
  .post("/api/ingest/identify", extension(ingest(identifySchema, identifyListings)))
  .post("/api/ingest/listing", extension(listing))
  .post("/api/ingest/page", extension(ingest(pageSchema, ingestPage)))
  .post("/api/ingest/preview", extension(ingest(previewIngestSchema, ingestPreview)))
  .post("/api/ingest/prices", extension(ingest(pricesSchema, ingestPrices)))
  .post("/api/ingest/quote", extension(ingest(quoteSchema, ingestQuote)))
  .get("/api/ingest/reservations", extension(reservationsTest))
  .post("/api/ingest/reservations", extension(reservations))
  .post("/api/ingest/reviews", extension(ingest(reviewsSchema, ingestReviews)))
  .post("/api/ingest/similar", extension(ingest(similarSchema, ingestSimilar)))
  .post("/api/inbound/email", real(inboundRaw))
  .post("/api/inbound/resend", real(inboundResend))
  .get("/api/ical/:token/:file", (c) => ical(c.req.param("token"), c.req.param("file")))
  .get("/extension/start", real(start))
  // The iPhone app and its App Clip open member invitations (apple-links.ts).
  .get("/.well-known/apple-app-site-association", () => appleAssociationResponse())
  .all("/api/cron", notAllowed)
  .all("/api/cron/:kind{daily|weekly|live}", notAllowed)
  .all("/api/mcp", notAllowed)
  .all("/api/extension/:route{tour|events}", notAllowed)
  .all(
    "/api/ingest/:kind{identify|listing|page|preview|prices|quote|reservations|reviews|similar}",
    notAllowed,
  )
  .all("/api/inbound/:kind{email|resend}", notAllowed)
  .all("/api/ical/:token/:file", notAllowed)
  .all("/extension/start", notAllowed)
  .all("/.well-known/apple-app-site-association", notAllowed);
