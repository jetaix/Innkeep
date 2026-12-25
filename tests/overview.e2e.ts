import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("overview", { session: "host" }, () => {
  test("the menu leads from the overview to the reservations", async ({ app, screen, browser }) => {
    await app.open("/overview");
    await screen.getByRole("navigation", "Main").getByRole("link", "Reservations").tap();

    await expect(browser).toHaveURL("/reservations");
    await expect(screen.getByRole("heading", "Reservations", { level: 1 })).toBeVisible();
  });
});

describe("overview reservations", { session: "host" }, () => {
  test("a reservation opens in a panel over the overview", async ({ app, screen, browser }) => {
    await app.open("/overview");
    const stays = screen.getByRole("region", "Next reservations");
    await stays.getByRole("listitem").first().getByRole("link").tap();

    await expect(screen.getByRole("complementary", "Reservation")).toBeVisible();
    await expect(browser).toHaveURL(/\/overview\?r=\d+$/);
  });
});

describe("free trial", { session: "host" }, () => {
  test("a self-hosted Innkeep shows no trial and no button to subscribe", async ({ app, screen }) => {
    await app.open("/overview");
    await expect(screen.getByRole("heading", "Overview", { level: 1 })).toBeVisible();

    await expect(screen.getByRole("button", /Subscribe/)).toHaveCount(0);
    await expect(screen.getByText(/days left|Last day/)).toHaveCount(0);
  });
});

describe("overview figures", { session: "host" }, () => {
  test("the occupancy rate looks six months ahead, and the host can pick one or twelve", async ({
    app,
    screen,
  }) => {
    await app.open("/overview");
    const period = screen.getByRole("radiogroup", "Period");
    await expect(period.getByRole("radio", "6 months")).toBeChecked();
    await expect(screen.getByText(/Next 6 months · \d+ propert/)).toBeVisible();

    await period.getByRole("radio", "12 months").tap();
    await expect(screen.getByText(/Next 12 months · \d+ propert/)).toBeVisible();
    await expect(screen.getByText(/gross − .* costs/).first()).toBeVisible();
  });
});

describe("overview nights", { session: "host" }, () => {
  test("the strip shows the next 30 nights and steps 30 nights at a time", async ({ app, screen }) => {
    await app.open("/overview");
    await expect(screen.getByRole("heading", "The next 30 nights")).toBeVisible();
    await expect(screen.getByRole("button", "Previous 30 nights")).toBeDisabled();

    await screen.getByRole("button", "Next 30 nights").tap();
    await expect(screen.getByRole("heading", "The next 30 nights")).toHaveCount(0);
    await expect(screen.getByRole("heading", / – /, { level: 2 })).toBeVisible();
    await expect(screen.getByRole("button", "Previous 30 nights")).toBeEnabled();

    await screen.getByRole("button", "Today").tap();
    await expect(screen.getByRole("heading", "The next 30 nights")).toBeVisible();
  });
});
