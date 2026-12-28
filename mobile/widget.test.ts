import { afterEach, describe, expect, it, vi } from "vitest";
import { aheadFigures, compactMoney, keptFigures, monthFigures, nextFigures } from "./app";

/** The phone's keychain, as the data module sees it. */
function keychain(entries: Record<string, string>) {
  const kept = new Map(Object.entries(entries));
  return {
    get: (key: string) => kept.get(key) ?? null,
    set: (key: string, value: string) => void kept.set(key, value),
    forget: (key: string) => void kept.delete(key),
  } as unknown as Parameters<typeof monthFigures>[0];
}

/** The Innkeep's answer to `/api/app/month`, and what the widget asked for. */
function innkeep(status: number, body: unknown = {}) {
  const fetch = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const NOV_29 = Date.UTC(2026, 10, 29, 9);

describe("the This month widget", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the month's net and the share of nights booked, asked with the session", async () => {
    const asked = innkeep(200, { month: "2026-11", currency: "EUR", net: 123456, occupancy: 0.618 });
    const props = await monthFigures(
      keychain({ server: "https://inn.test", session: "s3ss10n" }),
      NOV_29,
      "en-GB",
    );
    expect(props).toEqual({
      heading: "November",
      net: "€1,235",
      netLabel: "after costs",
      occupancy: 0.618,
      occupancyLabel: "62% of nights booked",
      ready: true,
    });
    const [url, init] = asked.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://inn.test/api/app/month");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer s3ss10n");
  });

  it("speaks French on a French phone", async () => {
    innkeep(200, { month: "2026-11", currency: "EUR", net: 50000, occupancy: 0.5 });
    const props = await monthFigures(keychain({ server: "https://inn.test" }), NOV_29, "fr-FR");
    expect(props.heading).toBe("Novembre");
    expect(props.netLabel).toBe("après charges");
    expect(props.occupancyLabel).toMatch(/^50\s?% des nuits réservées$/);
  });

  it("asks to connect when the phone has no Innkeep, without a request", async () => {
    const asked = innkeep(200);
    const props = await monthFigures(keychain({}), NOV_29, "en-US");
    expect(asked).not.toHaveBeenCalled();
    expect(props).toMatchObject({ heading: "November", net: "—", ready: false });
    expect(props.occupancyLabel).toBe("Open Innkeep to connect it");
  });

  it("sends the host to the app when the session is refused or the Innkeep fails", async () => {
    innkeep(401);
    const store = keychain({ server: "https://inn.test", session: "old" });
    expect((await monthFigures(store, NOV_29, "en-US")).occupancyLabel).toBe("Open Innkeep to connect it");
    innkeep(403);
    expect((await monthFigures(store, NOV_29, "en-US")).occupancyLabel).toBe("Open Innkeep to see it");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    );
    expect(await monthFigures(store, NOV_29, "en-US")).toMatchObject({ ready: false, net: "—" });
  });
});

// Friday 11 December 2026, 18:00 on the phone.
const DEC_11 = new Date(2026, 11, 11, 18).getTime();
const stays = [
  { property: "T2", checkIn: "2026-12-09", checkOut: "2026-12-13" },
  { property: "T2", checkIn: "2026-12-19", checkOut: "2026-12-22" },
];

describe("the Next booking widget", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says guests are in until they leave, and when the next ones arrive", async () => {
    const asked = innkeep(200, { today: "2026-12-11", properties: 1, stays });
    const timeline = await nextFigures(
      keychain({ server: "https://inn.test", session: "s" }),
      DEC_11,
      "en-GB",
    );
    expect((asked.mock.calls[0] as unknown as [string])[0]).toBe("https://inn.test/api/app/next");
    expect(timeline[0]).toEqual({
      date: DEC_11,
      props: {
        heading: "Booked now",
        status: "Guests until Sun 13 Dec",
        nextLabel: "Next arrival",
        next: "Sat 19 Dec",
        nextDetail: "in 8 days · 3 nights",
        booked: true,
        ready: true,
      },
    });
  });

  it("turns over at each midnight on its own: free once the guests have left", async () => {
    innkeep(200, { today: "2026-12-11", properties: 1, stays });
    const timeline = await nextFigures(keychain({ server: "https://inn.test" }), DEC_11, "fr-FR");
    expect(timeline).toHaveLength(8);
    expect(timeline[1].date).toBe(new Date(2026, 11, 12).getTime());
    // The 13th, the guests' last morning: no one tonight.
    expect(timeline[2].props).toMatchObject({
      heading: "Libre",
      status: "Personne ce soir",
      nextLabel: "Prochaine arrivée",
      nextDetail: "dans 6 jours · 3 nuits",
      booked: false,
    });
    expect(timeline[7].props.nextDetail).toBe("demain · 3 nuits");
  });

  it("names the place when there are two, and says when nothing is booked", async () => {
    innkeep(200, { today: "2026-12-11", properties: 2, stays: stays.slice(0, 1) });
    const [first] = await nextFigures(keychain({ server: "https://inn.test" }), DEC_11, "en-GB");
    expect(first.props).toMatchObject({
      status: "Guests until Sun 13 Dec · T2",
      next: "—",
      nextDetail: "No booking ahead",
    });
  });

  it("asks to connect when the phone has no Innkeep", async () => {
    const asked = innkeep(200);
    const [only, ...rest] = await nextFigures(keychain({}), DEC_11, "en-GB");
    expect(asked).not.toHaveBeenCalled();
    expect(rest).toEqual([]);
    expect(only.props).toMatchObject({ status: "Open Innkeep to connect it", ready: false });
  });
});

describe("the Next 12 months widget", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows what the stays already booked bring in, in whole units", async () => {
    const asked = innkeep(200, { currency: "EUR", gross: 1234567, estimated: 0, nights: 84, stays: 9 });
    const props = await aheadFigures(keychain({ server: "https://inn.test", session: "s" }), "en-GB");
    expect((asked.mock.calls[0] as unknown as [string])[0]).toBe("https://inn.test/api/app/ahead");
    expect(props).toEqual({
      heading: "12 months",
      total: "€12,346",
      label: "booked, before costs",
      detail: "84 nights · 9 stays",
      short: "€12k",
      top: "before",
      round: "costs",
      inline: "€12,346 before costs · 12 mo",
      ready: true,
    });
  });

  it("writes a short amount for the round Lock Screen widget", () => {
    expect(compactMoney(1234567, "EUR", "en")).toBe("€12k");
    expect(compactMoney(123456, "EUR", "en")).toBe("€1.2k");
    expect(compactMoney(98000, "EUR", "en")).toBe("€980");
    expect(compactMoney(12345678, "USD", "en")).toBe("US$123k");
    expect(compactMoney(123456, "EUR", "fr").replace(/\s/g, " ")).toBe("1,2k €");
  });

  it("speaks French, and sends the host to the app when the Innkeep fails", async () => {
    innkeep(200, { currency: "EUR", gross: 100000, nights: 1, stays: 1 });
    const props = await aheadFigures(keychain({ server: "https://inn.test" }), "fr-FR");
    expect(props).toMatchObject({
      heading: "12 mois",
      label: "réservés, avant charges",
      detail: "1 nuit · 1 séjour",
      top: "avant",
      round: "charges",
    });
    expect(props.inline.replace(/\s/g, " ")).toBe("1 000 €/an avant charges");
    innkeep(500);
    expect(await aheadFigures(keychain({ server: "https://inn.test" }), "fr-FR")).toMatchObject({
      total: "—",
      label: "Ouvrez Innkeep pour le voir",
      short: "—",
      inline: "Ouvrez Innkeep pour le voir",
      ready: false,
    });
  });
});

describe("the payouts, after costs and after loan widgets", () => {
  afterEach(() => vi.unstubAllGlobals());

  const kept = { payout: 1_234_049, charges: 210_012, loan: 1_200_000, unpriced: 1 };
  const store = () => keychain({ server: "https://inn.test", session: "s" });
  const plain = (words: string) => words.replace(/\s/g, " ");

  it("writes each step with the sum it comes from, and the three add up", async () => {
    const asked = innkeep(200, { currency: "EUR", kept });
    const payout = await keptFigures(store(), "payout", "en-GB");
    expect((asked.mock.calls[0] as unknown as [string])[0]).toBe("https://inn.test/api/app/ahead");
    expect(payout).toEqual({
      heading: "Payouts",
      total: "€12,340",
      period: "next 12 months",
      months: "12 mo",
      detail: "After platform fees. 1 stay has no payout yet.",
      line: "1 stay without payout",
      short: "€12k+",
      top: "after",
      round: "fees",
      inline: "€12,340+ payouts · 12 mo",
      ready: true,
    });
    expect(await keptFigures(store(), "costs", "en-GB")).toMatchObject({
      heading: "After costs",
      total: "€10,240",
      detail: "€12,340 payouts − €2,100 costs",
    });
    expect(await keptFigures(store(), "loan", "en-GB")).toMatchObject({
      heading: "After loan",
      total: "-€1,760",
      detail: "€10,240 after costs − €12,000 loan",
      short: "-€1.8k",
    });
  });

  it("speaks French", async () => {
    innkeep(200, { currency: "EUR", kept });
    expect((await keptFigures(store(), "payout", "fr-FR")).detail).toBe(
      "Commissions déduites. 1 séjour encore sans montant.",
    );
    const costs = await keptFigures(store(), "costs", "fr-FR");
    expect(costs.heading).toBe("Après charges");
    expect(plain(costs.detail)).toBe("12 340 € de versements − 2 100 € de charges");
    const loan = await keptFigures(store(), "loan", "fr-FR");
    expect(plain(loan.detail)).toBe("10 240 € après charges − 12 000 € de crédit");
    expect(plain(loan.inline)).toBe("-1 760 €/an après crédit");
  });

  it("says when no cost or loan was added, rather than taking off zero", async () => {
    innkeep(200, { currency: "EUR", kept: { payout: 100_000, charges: 0, loan: 0, unpriced: 0 } });
    expect(await keptFigures(store(), "payout", "en-GB")).toMatchObject({
      detail: "After platform fees.",
      line: "after platform fees",
      short: "€1k",
    });
    expect((await keptFigures(store(), "costs", "en-GB")).detail).toBe("€1,000 payouts, no costs added");
    expect((await keptFigures(store(), "loan", "en-GB")).detail).toBe("€1,000 after costs, no loan added");
  });

  it("never shows zero for an Innkeep too old to answer, or one it can't reach", async () => {
    innkeep(200, { currency: "EUR", gross: 100_000 });
    expect(await keptFigures(store(), "loan", "en-GB")).toMatchObject({
      total: "—",
      period: "Update your Innkeep to see it",
      top: "Update",
      round: "Innkeep",
      ready: false,
    });
    innkeep(401);
    expect(await keptFigures(store(), "loan", "fr-FR")).toMatchObject({
      period: "Ouvrez Innkeep pour le connecter",
      top: "Ouvrez",
      round: "Innkeep",
    });
    expect((await keptFigures(keychain({}), "costs", "en-GB")).period).toBe("Open Innkeep to connect it");
  });
});
