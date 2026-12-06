import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

describe("revenue", { session: "host" }, () => {
  test.beforeEach(async ({ app }) => {
    await app.open("/revenue");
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

  test("each property's figures say they are a monthly average", async ({ app, screen }) => {
    await app.open("/revenue");

    const card = screen
      .getByRole("region", "Is it profitable?")
      .getByRole("heading", "Canal Loft", { level: 3 });
    await expect(card).toBeVisible();
    await expect(screen.getByRole("region", "Is it profitable?")).toContainText(
      /Average of the last \d+ months|This month so far/,
    );
  });

  test("the months table lists the newest month first", async ({ app, screen }) => {
    await app.open("/revenue");

    const table = screen.getByRole("table", "Net revenue by month");
    await expect(table.getByRole("columnheader", "Month")).toHaveAttribute("aria-sort", "descending");
  });

  test("a column heading sorts the table by it, then the other way round", async ({ app, screen }) => {
    await app.open("/revenue");
    const table = screen.getByRole("table", "Net revenue by month");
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
});
