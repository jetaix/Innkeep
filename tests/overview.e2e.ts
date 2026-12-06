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
