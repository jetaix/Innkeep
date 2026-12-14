import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("keyboard shortcuts", { session: "host" }, () => {
  test("the key at the foot of the menu opens the shortcuts, where G then C leads to the calendar", async ({
    app,
    screen,
    browser,
  }) => {
    await app.open("/overview");
    await screen.getByRole("button", "Keyboard shortcuts").tap();
    const dialog = screen.getByRole("dialog", "Keyboard shortcuts");
    await expect(dialog.getByText("Search or jump to a page")).toBeVisible();

    await browser.keyboard.press("g");
    await expect(dialog.getByText("Now the key of a page")).toBeVisible();
    await browser.keyboard.press("c");
    await expect(dialog.getByRole("button", "Go to Calendar")).toBeVisible();
    // The keys are only shown: the page behind stays where it is until Enter.
    await expect(browser).toHaveURL("/overview");

    await browser.keyboard.press("Enter");
    await expect(browser).toHaveURL("/calendar");
    await expect(dialog).toBeHidden();
  });

  test("? opens them from any page, and the theme switch sits beside it", async ({
    app,
    screen,
    browser,
  }) => {
    await app.open("/reservations");
    await screen.getByRole("heading", "Reservations", { level: 1 }).waitFor();
    await browser.keyboard.press("Shift+Slash");
    const dialog = screen.getByRole("dialog", "Keyboard shortcuts");
    await expect(dialog).toBeVisible();
    await browser.keyboard.press("n");
    await expect(dialog.getByText("on the Reservations page")).toBeVisible();
    await browser.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await screen.getByRole("radiogroup", "Theme").getByRole("radio", "Dark").tap();
    await expect(screen.getByRole("radiogroup", "Theme").getByRole("radio", "Dark")).toBeChecked();
  });

  test("Settings no longer lists the shortcuts", async ({ app, screen }) => {
    await app.open("/settings?tab=appearance");
    await screen.getByRole("main").getByRole("radiogroup", "Language").waitFor();
    await expect(screen.getByRole("heading", "Keyboard shortcuts")).toBeHidden();
  });
});
