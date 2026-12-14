import { describe, test, type WebRoute } from "@e2e-dev/web";
import type { JsonValue } from "@e2e-dev/core";
import { expect } from "e2e";

/** The answer of `/pricing` as if no platform's prices had been read yet (the sample data has some). */
const noPrices = async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as { pricing: Record<string, unknown> };
  await route.fulfill({
    json: { ...answer, pricing: { ...answer.pricing, coverage: { airbnb: null, booking: null } } },
  });
};

describe("pricing", { session: "host" }, () => {
  test("with no price read yet, how to read them comes before the choices", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/pricing*", noPrices);
    await app.open("/pricing");
    const card = screen.getByRole("heading", "No prices yet");
    const period = screen.getByText("Period", { exact: true });
    await card.waitFor();

    const cardTop = (await card.boundingBox())?.y ?? Number.POSITIVE_INFINITY;
    const periodTop = (await period.boundingBox())?.y ?? 0;
    expect(cardTop).toBeLessThan(periodTop);
  });
});

/** The answer of `/pricing` with what a guest was shown for the first sample stay, on both platforms. */
const withQuotes = async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as {
    pricing: { guestChecks: { quotes: JsonValue }[] };
  };
  const [first] = answer.pricing.guestChecks;
  const seenAt = Date.now() - 3 * 86_400_000;
  first.quotes = {
    airbnb: { total: 25_700, original: 28_800, seenAt },
    booking: { total: 22_600, original: null, seenAt },
  };
  await route.fulfill({ json: answer });
};

describe("pricing: what a guest pays", { session: "host" }, () => {
  test("each sample stay shows both calendars next to what the guest pays", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/pricing*", withQuotes);
    await app.open("/pricing");
    await screen.getByRole("heading", "What a guest really pays").waitFor();

    await expect(screen.getByRole("columnheader", "Your calendar price")).toBeVisible();
    await expect(screen.getByRole("columnheader", "Guest pays")).toBeVisible();
    // The sample data has Booking.com calendar prices: the stay shows their total, not only Airbnb's.
    await expect(screen.getByRole("rowheader", "Booking.com").first()).toBeVisible();
    await expect(screen.getByText("On Booking.com the guest pays €31 less (12%)")).toBeVisible();
    await expect(screen.getByText("Guest totals read 3 days ago.")).toBeVisible();
  });
});
