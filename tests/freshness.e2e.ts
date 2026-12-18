import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

const DAY = 86_400_000;

/**
 * The answer of `/freshness` as the server gives it, with the extension
 * connected and the reservations last read `days` ago (or not old at all).
 * The seven-day rule itself is a unit test (`oldReservations`); this is the
 * line the host sees from it.
 */
const freshness =
  (days: number | null, calendarsFresh = true) =>
  async (route: WebRoute) => {
    const answer = (await (await route.fetch()).json()) as Record<string, unknown>;
    await route.fulfill({
      json: {
        ...answer,
        extension: "ready",
        calendarsFresh,
        reservationsReadAt: days == null ? null : Date.now() - days * DAY - 60_000,
      },
    });
  };

describe("old reservations", { session: "host" }, () => {
  test("reservations read nine days ago: every page says what is old, with the button that reads it", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/freshness", freshness(9));
    await app.open("/overview");

    const banner = screen.getByRole("region", "Guest names and payouts are out of date");
    // A booking made since then is in the calendar: the line must not suggest it could be missing.
    await expect(banner).toContainText("Your calendars are up to date, so no booking is missing.");
    await expect(banner).toContainText("Guest names and payouts were last read 9 days ago");
    await expect(banner.getByRole("link", /^Update names and payouts/)).toHaveAttribute(
      "href",
      "/extension/start?scope=reservations",
    );

    await banner.getByRole("button", "Later").tap();
    await expect(banner).not.toBeVisible();
  });

  test("calendars not imported lately: the line makes no promise about them", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/freshness", freshness(9, false));
    await app.open("/overview");
    const banner = screen.getByRole("region", "Guest names and payouts are out of date");
    await expect(banner).toContainText("Guest names and payouts were last read 9 days ago");
    await expect(banner).not.toContainText("no booking is missing");
  });

  test("reservations read less than seven days ago: no line, whatever else is old", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/freshness", freshness(null));
    await app.open("/overview");
    await expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("region", "Guest names and payouts are out of date")).not.toBeVisible();
  });
});

describe("a platform stay with no guest name", { session: "host" }, () => {
  test("its panel says why and offers the run that reads that platform's reservations", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/freshness", freshness(null));
    // The sample stays have names: the first coming one is shown as the calendar link brings it.
    await browser.route("**/api/app/stays*", async (route) => {
      const answer = (await (await route.fetch()).json()) as { stays: Record<string, unknown>[] };
      const first = answer.stays.find((stay) => stay.kind === "reservation" && stay.status === "confirmed");
      if (first) Object.assign(first, { source: "airbnb", guestName: "", externalCode: null });
      await route.fulfill({ json: answer as never });
    });
    await app.open("/reservations");
    await screen
      .getByRole("link", /^Guest name missing/)
      .first()
      .tap();

    const panel = screen.getByRole("complementary", "Reservation");
    await expect(panel).toContainText("The calendar link gives dates only.");
    await expect(panel.getByRole("link", /^Sync details/)).toHaveAttribute(
      "href",
      "/extension/start?scope=source&source=reservations:airbnb",
    );
  });
});
