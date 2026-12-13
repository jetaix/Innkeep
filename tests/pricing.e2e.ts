import { describe, test, type WebRoute } from "@e2e-dev/web";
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
