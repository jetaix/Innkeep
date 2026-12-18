import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { addStay, fresh } from "./support";

// Books August and September 2027, which no other test uses.
describe("reservations", { session: "host" }, () => {
  test("the chart counts a stay once and splits its nights between the months", async ({ app, screen }) => {
    await app.open("/calendar");
    await addStay(app, screen, {
      checkIn: "2027-08-30",
      checkOut: "2027-09-02",
      guest: fresh("Irène Vasseur"),
    });
    await app.open("/reservations");

    const chart = screen.getByRole("group", "Reservations and nights per month");
    await expect(chart.getByRole("img", "August 2027: 1 reservation")).toBeVisible();
    await expect(chart.getByRole("img", "September 2027: 0 reservations")).toBeVisible();
    await expect(chart.getByRole("img", "August 2027: 2 nights booked")).toBeVisible();
    await expect(chart.getByRole("img", "September 2027: 1 night booked")).toBeVisible();
  });
});

// Books October 2027, which no other test uses.
describe("reservations tabs", { session: "host" }, () => {
  test("upcoming and past are tabs under the summary, with the platforms' share and nights", async ({
    app,
    screen,
    browser,
  }) => {
    const guest = fresh("Odette Laroche");
    await app.open("/calendar");
    await addStay(app, screen, { checkIn: "2027-10-04", checkOut: "2027-10-09", guest });
    await app.open("/reservations");

    await expect(screen.getByRole("heading", "At a glance")).toBeVisible();
    const platforms = screen.getByRole("region", "Share of reservations");
    await expect(platforms.getByRole("listitem", /^Direct: \d+% of reservations, \d+ stays?$/)).toBeVisible();
    const nights = screen.getByRole("region", "Average nights per reservation");
    await expect(
      nights.getByRole("listitem", /^All platforms: [\d.]+ nights? per reservation on average$/),
    ).toBeVisible();

    const tabs = screen.getByRole("navigation", "Reservations to show");
    await expect(screen.getByRole("listitem").filter({ hasText: guest })).toHaveCount(1);
    await tabs.getByRole("link", /^Past/).tap();
    await expect(browser).toHaveURL("/reservations?tab=past");
    await expect(screen.getByRole("listitem").filter({ hasText: guest })).toHaveCount(0);
    await tabs.getByRole("link", /^Upcoming/).tap();
    await expect(screen.getByRole("listitem").filter({ hasText: guest })).toHaveCount(1);
  });
});
