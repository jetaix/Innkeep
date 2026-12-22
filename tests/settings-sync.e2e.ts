import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

/** The settings as the server gives them, as on Vercel, with CRON_SECRET set or not. */
const onVercel = (scheduled: boolean) => async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as { sync: Record<string, unknown> };
  await route.fulfill({ json: { ...answer, sync: { ...answer.sync, hosted: true, scheduled } } });
};

describe("settings, calendar sync", { session: "host" }, () => {
  test("on its own server with the timer off, the card says so and how to turn it on", async ({
    app,
    screen,
  }) => {
    // The test server runs with SYNC_INTERVAL_MINUTES=0.
    await app.open("/settings?tab=connections");
    const section = screen.getByRole("region", "Connections");
    await expect(section).toContainText("also imports them when the last import is more than 10 minutes old");
    await expect(section).toContainText(
      "SYNC_INTERVAL_MINUTES is 0, so nothing imports them in the background.",
    );
  });

  test("on Vercel with CRON_SECRET set, the card says what calls Innkeep and how often", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/settings", onVercel(true));
    await app.open("/settings?tab=connections");
    const section = screen.getByRole("region", "Connections");
    await expect(section.getByText("When the scheduler calls")).toBeVisible();
    await expect(section).toContainText("a scheduler asks for /api/cron with CRON_SECRET as its password");
    await expect(section).toContainText("Vercel calls every 15 minutes");
    await expect(section).toContainText("its Sync workflow then calls Innkeep");
  });

  test("on Vercel without CRON_SECRET, the card says calendars wait for a visit, and where to set it", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/settings", onVercel(false));
    await app.open("/settings?tab=connections");
    const section = screen.getByRole("region", "Connections");
    await expect(section).toContainText("CRON_SECRET is not set, so no scheduler can call Innkeep");
    await expect(section).not.toContainText("Vercel calls every 15 minutes");
  });
});
