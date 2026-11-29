import { afterEach, describe, expect, it, vi } from "vitest";
import { monthFigures } from "./app";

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
    expect(props.netLabel).toBe("après frais");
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
