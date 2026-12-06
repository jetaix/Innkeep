import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

const DAY = 86_400_000;

/**
 * The answer of `/freshness` as the server gives it, with the extension
 * connected and the reservations last read `days` ago (or not old at all).
 * The seven-day rule itself is a unit test (`oldReservations`); this is the
 * line the host sees from it.
 */
const freshness = (days: number | null) => async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as Record<string, unknown>;
  await route.fulfill({
    json: {
      ...answer,
      extension: "ready",
      reservationsReadAt: days == null ? null : Date.now() - days * DAY - 60_000,
    },
  });
};

describe("old reservations", { session: "host" }, () => {
  test("reservations read nine days ago: every page says so, with the button that reads them", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/freshness", freshness(9));
    await app.open("/overview");

    const banner = screen.getByRole("region", "Your reservations are out of date");
    await expect(banner).toContainText("Your reservations were last read 9 days ago");
    await expect(banner.getByRole("link", /^Update reservations/)).toHaveAttribute(
      "href",
      "/extension/start?scope=reservations",
    );

    await banner.getByRole("button", "Later").tap();
    await expect(banner).not.toBeVisible();
  });

  test("reservations read less than seven days ago: no line, whatever else is old", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/freshness", freshness(null));
    await app.open("/overview");
    await expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("region", "Your reservations are out of date")).not.toBeVisible();
  });
});
