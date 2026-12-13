import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, properties, reservationEvents, reservations, withData, withSpace } from "../../src/db";
import { getWebhook, resolver, sendReservationWebhooks } from "../../src/features/notifications/webhook";
import { app } from "./app";
import { signedUp } from "./testing";

const HOOK = "https://home.example.com/api/webhook/abc";

let session = "";
let space = { id: 0, store: "" };
const send = (method: string, path: string, body?: unknown, cookie = session) =>
  app.request(`/api/app${path}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }),
  });
const inSpace = <T>(work: () => Promise<T>) => withData("real", () => withSpace(space, work));
const run = () => inSpace(() => sendReservationWebhooks());

type Posted = {
  url: string;
  body: { event: string; text: string; reservation: Record<string, unknown> | null };
};
/** The host's address: takes every post, or answers as told. */
function address(answer: () => Response = () => new Response("ok")) {
  const posted: Posted[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      posted.push({ url, body: JSON.parse(String(init.body)) });
      return answer();
    }),
  );
  return posted;
}

/** A booking that arrives, `ago` milliseconds back. */
async function arrives(guestName: string, kind: "new" | "cancelled" = "new", ago = 0) {
  return inSpace(async () => {
    const db = getDb();
    const propertyId =
      (
        await db
          .select()
          .from(properties)
          .then((rows) => rows[0])
      )?.id ??
      (
        await db
          .insert(properties)
          .values({ name: "Maison Colibri", icalToken: "p", createdAt: 0 })
          .returning()
          .then((rows) => rows[0])
      ).id;
    const row = await db
      .insert(reservations)
      .values({
        propertyId,
        source: "airbnb",
        externalUid: `${guestName}-${Math.random()}`,
        guestName,
        checkIn: "2027-03-12",
        checkOut: "2027-03-22",
        createdAt: 0,
      })
      .returning()
      .then((rows) => rows[0]);
    await db
      .insert(reservationEvents)
      .values({ reservationId: row.id, kind, detail: "", at: Date.now() - ago });
    return row.id;
  });
}

describe("the webhook for new reservations", () => {
  beforeAll(async () => {
    process.env.PUBLIC_DEMO = "1";
    const host = await signedUp();
    session = host.cookie;
    space = host.space;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete process.env.VERCEL;
  });

  it("is the host's alone", async () => {
    expect((await send("PUT", "/webhook", { url: HOOK }, "")).status).toBe(403);
    expect((await send("DELETE", "/webhook", {}, "")).status).toBe(403);
    expect((await send("POST", "/webhook/test", {}, "")).status).toBe(403);
  });

  it("posts nothing while no address is kept", async () => {
    const posted = address();
    await arrives("Before");
    expect(await run()).toEqual({ sent: 0 });
    expect(posted).toEqual([]);
  });

  it("refuses what is not a web address", async () => {
    const answer = await send("PUT", "/webhook", { url: "file:///etc/passwd" });
    expect(await answer.json()).toEqual({ kept: false, failure: { kind: "address" } });
    expect(await inSpace(getWebhook)).toBeNull();
  });

  it("refuses an address of the server's own network on a hosted Innkeep", async () => {
    process.env.VERCEL = "1";
    for (const url of ["http://169.254.169.254/latest/meta-data", "http://localhost:3000/hook"]) {
      vi.spyOn(resolver, "addresses").mockResolvedValue(["127.0.0.1"]);
      const answer = await send("PUT", "/webhook", { url });
      expect(await answer.json(), url).toEqual({ kept: false, failure: { kind: "private" } });
    }
    expect(await inSpace(getWebhook)).toBeNull();
  });

  it("keeps a home address on the host's own machine", async () => {
    const answer = await send("PUT", "/webhook", { url: "http://192.168.1.20:8123/api/webhook/abc" });
    expect(await answer.json()).toEqual({ kept: true, failure: null });
    await send("DELETE", "/webhook");
    expect(await inSpace(getWebhook)).toBeNull();
  });

  it("keeps the address, shows it in the settings and starts from now", async () => {
    const posted = address();
    const answer = await send("PUT", "/webhook", { url: HOOK, locale: "fr" });
    expect(await answer.json()).toEqual({ kept: true, failure: null });
    expect(await inSpace(getWebhook)).toEqual({ url: HOOK, locale: "fr" });
    const settings = (await (await send("GET", "/settings")).json()) as { webhook: string | null };
    expect(settings.webhook).toBe(HOOK);
    // The booking that was already there is not announced.
    expect(await run()).toEqual({ sent: 0 });
    expect(posted).toEqual([]);
  });

  it("posts each new booking once, as a sentence in the language asked", async () => {
    const posted = address();
    const id = await arrives("Inès");
    await arrives("Gone", "cancelled");
    expect(await run()).toEqual({ sent: 1 });
    expect(posted).toHaveLength(1);
    expect(posted[0].url).toBe(HOOK);
    expect(posted[0].body).toMatchObject({
      event: "reservation.new",
      text: "Nouvelle réservation sur Airbnb : Inès, 10 nuits à Maison Colibri, du 12 mars au 22 mars.",
      reservation: {
        id,
        source: "airbnb",
        guest: "Inès",
        property: "Maison Colibri",
        checkIn: "2027-03-12",
        checkOut: "2027-03-22",
        nights: 10,
      },
    });
    expect(await run()).toEqual({ sent: 0 });
    expect(posted).toHaveLength(1);
  });

  it("tries again a booking the address did not take", async () => {
    let posted = address(() => new Response("no", { status: 502 }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await arrives("Paul");
    await arrives("Rose");
    expect(await run()).toEqual({ sent: 0 });
    // It stopped at the first one refused.
    expect(posted).toHaveLength(1);

    posted = address();
    expect(await run()).toEqual({ sent: 2 });
    expect(posted.map((post) => post.body.reservation?.guest)).toEqual(["Paul", "Rose"]);
  });

  it("says nothing of a booking that is no longer news", async () => {
    const posted = address();
    await arrives("Old", "new", 3 * 24 * 60 * 60_000);
    await arrives("Fresh");
    expect(await run()).toEqual({ sent: 1 });
    expect(posted.map((post) => post.body.reservation?.guest)).toEqual(["Fresh"]);
  });

  it("does not follow a redirect", async () => {
    const posted = address(
      () => new Response(null, { status: 302, headers: { location: "http://127.0.0.1/" } }),
    );
    const answer = await send("POST", "/webhook/test");
    expect(await answer.json()).toEqual({ sent: false, failure: { kind: "status", status: 302 } });
    expect(posted).toHaveLength(1);
  });

  it("sends a test that says it is one, then forgets the address when asked", async () => {
    const posted = address();
    const answer = await send("POST", "/webhook/test");
    expect(await answer.json()).toEqual({ sent: true, failure: null });
    expect(posted[0].body).toMatchObject({
      event: "test",
      text: "Ceci est un test d’Innkeep. Les nouvelles réservations seront annoncées ici.",
      reservation: null,
    });

    expect((await send("DELETE", "/webhook")).status).toBe(200);
    expect(await inSpace(getWebhook)).toBeNull();
    await arrives("After");
    expect(await run()).toEqual({ sent: 0 });
    expect(posted).toHaveLength(1);
  });
});
