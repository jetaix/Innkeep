import { describe, test } from "@e2e-dev/web";
import { credentials, expect } from "e2e";
import { fresh } from "./support";

describe("members", { session: "host" }, () => {
  test("someone who joins as a visitor gets the cleaning and not the revenue", async ({
    app,
    screen,
    browser,
  }) => {
    const cleaner = credentials.user("cleaner");
    // An address of its own, so a second attempt is not refused as already taken.
    const email = `${fresh("cleaner").replace(" ", "-")}@innkeep.test`;
    await app.open("/settings?tab=account");
    await screen.getByRole("button", "Create the invitation link").tap();
    const link = await screen.getByText(/\/join\?token=/).textContent();
    if (!link) throw new Error("The invitation link was not shown.");
    // The invited person is someone else: they arrive signed out.
    await browser.clearCookies();
    await browser.goto(link.trim());
    await screen.getByLabel("Your name").fill("Sandrine Morel");
    await screen.getByLabel("Your email").fill(email);
    await screen.getByLabel("Choose a password").fill(cleaner.password);
    await screen.getByRole("button", "Join").tap();
    const menu = screen.getByRole("navigation", "Main");
    await menu.getByRole("link", "Cleaning").waitFor();
    await app.open("/revenue");
    await menu.getByRole("link", "Cleaning").waitFor();

    await expect(menu.getByRole("link", "Revenue")).toHaveCount(0);
    await expect(menu.getByRole("link", "Reservations")).toHaveCount(0);
    await expect(screen.getByRole("heading", "Revenue", { level: 1 })).toHaveCount(0);
  });
});
