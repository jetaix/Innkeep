import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

describe("revenue", { session: "host" }, () => {
  test.beforeEach(async ({ app }) => {
    await app.open("/revenue?tab=charges");
  });

  test("a charge added from its dialog is listed with its amount", async ({ screen }) => {
    const name = fresh("Linen rental");
    await screen.getByRole("button", "Add a charge").tap();
    const dialog = screen.getByRole("dialog", "Add a charge");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Amount").fill("18");
    await dialog.getByRole("button", "Add charge").tap();
    await dialog.waitFor({ state: "hidden" });

    const charge = screen.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Per stay" });
    await expect(charge).toContainText("Per stay, All properties");
    await expect(charge).toContainText("€18");
  });

  test("a charge is changed in place, its other fields kept", async ({ screen }) => {
    const name = fresh("Pool care");
    await screen.getByRole("button", "Add a charge").tap();
    const dialog = screen.getByRole("dialog", "Add a charge");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Amount").fill("18");
    await dialog.getByRole("button", "Add charge").tap();
    await dialog.waitFor({ state: "hidden" });

    const charge = screen.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Per stay" });
    await charge.getByRole("button", "Edit").tap();
    await expect(charge.getByLabel("Name")).toHaveValue(name);
    await expect(charge.getByLabel("Amount")).toHaveValue("18");
    await charge.getByLabel("Amount").fill("24.50");
    await charge.getByRole("button", "Save").tap();

    const changed = screen.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Per stay" });
    await expect(changed).toContainText("€24.50");
    await expect(changed.getByRole("button", "Save")).toBeHidden();
  });

  test("a loan added from its dialog is listed with its terms", async ({ screen }) => {
    const name = fresh("Works loan");
    await screen.getByRole("button", "Add a loan").tap();
    const dialog = screen.getByRole("dialog", "Add a loan");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Amount borrowed").fill("20000");
    await dialog.getByLabel("Monthly payment, insurance included").fill("380");
    await dialog.getByLabel("Rate (% a year)").fill("3.5");
    await dialog.getByLabel("Duration (years)").fill("5");
    await dialog.getByLabel("First payment").fill("2026-01-05");
    await dialog.getByRole("button", "Add loan").tap();
    await dialog.waitFor({ state: "hidden" });

    // The loan's name is also in this month's costs: its row is the one with the terms.
    const loan = screen.getByRole("listitem").filter({ hasText: name }).filter({ hasText: " at " });
    await expect(loan).toContainText("€20,000 at 3.5%");
  });

  test("the forms stay closed until asked for", async ({ screen }) => {
    await expect(screen.getByRole("button", "Add charge")).toBeHidden();
    await expect(screen.getByRole("button", "Add loan")).toBeHidden();
  });

  test("each property's figures say they are a monthly average", async ({ screen }) => {
    const card = screen
      .getByRole("region", "Is it profitable?")
      .getByRole("heading", "Canal Loft", { level: 3 });
    await expect(card).toBeVisible();
    await expect(screen.getByRole("region", "Is it profitable?")).toContainText(
      /Average of the last \d+ months|This month so far/,
    );
  });

  test("the months table lists the newest month first", async ({ screen }) => {
    const table = screen.getByRole("table", "Net revenue by month");
    await expect(table.getByRole("columnheader", "Month")).toHaveAttribute("aria-sort", "descending");
  });

  test("a column heading sorts the table by it, then the other way round", async ({ app, screen }) => {
    await app.open("/revenue");
    const table = screen.getByRole("table", "Revenue by month");
    await table.getByRole("button", "Revenue", { exact: true }).tap();
    await table.getByRole("button", "Revenue", { exact: true }).tap();

    await expect(table.getByRole("columnheader", "Revenue")).toHaveAttribute("aria-sort", "ascending");
    await expect(table.getByRole("columnheader", "Month")).not.toHaveAttribute("aria-sort");
  });

  test("revenue per platform covers the last 12 months, with every platform booked in them", async ({
    app,
    screen,
  }) => {
    await app.open("/revenue");

    const platforms = screen.getByRole("region", "Revenue per platform over the last 12 months");
    await expect(platforms.getByRole("rowheader", /Booking\.com/)).toBeVisible();
    await expect(platforms.getByRole("rowheader", /Airbnb/)).toBeVisible();
  });

  test("the months ahead with nothing booked are left out of the table", async ({ app, screen, browser }) => {
    let answered: (past: number) => void = () => {};
    const counted = new Promise<number>((resolve) => {
      answered = resolve;
    });
    // Every month after this one emptied, so only this one and the ones before it are listed.
    await browser.route("**/api/app/revenue?*", async (route: WebRoute) => {
      const answer = (await (await route.fetch()).json()) as {
        current: string;
        summaries: { month: string; gross: number; bookedNights: number }[];
      };
      const summaries = answer.summaries.map((summary) =>
        summary.month > answer.current ? { ...summary, gross: 0, bookedNights: 0 } : summary,
      );
      await route.fulfill({ json: { ...answer, summaries } });
      answered(summaries.filter((summary) => summary.month <= answer.current).length);
    });
    await app.open("/revenue");
    const past = await counted;

    const table = screen.getByRole("table", "Revenue by month");
    // One row a month up to this one, and the row of headings.
    await expect(table.getByRole("row")).toHaveCount(past + 1);
  });

  test("the page opens on revenue alone, and the charges are on their own tab", async ({ app, screen }) => {
    await app.open("/revenue");

    const tabs = screen.getByRole("navigation", "Figures to show");
    await expect(tabs.getByRole("link", "Revenue")).toHaveAttribute("aria-current", "page");
    const table = screen.getByRole("table", "Revenue by month");
    await expect(table.getByRole("columnheader", "Occupancy")).toBeVisible();
    await expect(table.getByRole("columnheader", "Costs")).toBeHidden();
    await expect(screen.getByRole("button", "Add a charge")).toBeHidden();
    await expect(screen.getByRole("region", "Is it profitable?")).toBeHidden();

    await tabs.getByRole("link", "Charges and fees").tap();
    await expect(tabs.getByRole("link", "Charges and fees")).toHaveAttribute("aria-current", "page");
    await expect(
      screen.getByRole("table", "Net revenue by month").getByRole("columnheader", "Net"),
    ).toBeVisible();
    await expect(screen.getByRole("button", "Add a charge")).toBeVisible();
  });

  test("the Revenue tab stacks each month's costs on what is left, and charts each platform month by month", async ({
    app,
    screen,
  }) => {
    await app.open("/revenue");

    const months = screen.getByRole("group", "Revenue by month");
    await expect(months.getByRole("img").first()).toHaveAttribute(
      "aria-label",
      /revenue, of which .* costs and .* left/,
    );
    const platforms = screen.getByRole("region", "Revenue per platform over the last 12 months");
    const chart = platforms.getByRole("group", "Month by month");
    await expect(chart.getByRole("img", /Airbnb .* of which .* costs/).first()).toBeVisible();
  });
});
