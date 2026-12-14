import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("settings", { session: "host" }, () => {
  test("the host gives an address for new reservations, then takes it away", async ({ app, screen }) => {
    await app.open("/settings?tab=connections");
    const address = screen.getByRole("textbox", "Address to post to");
    await address.fill("http://192.168.1.20:8123/api/webhook/e2e");
    await screen.getByRole("button", "Save").tap();
    await screen.getByText("Saved. Reservations that arrive from now on are posted there.").waitFor();
    await expect(screen.getByRole("button", "Send a test")).toBeVisible();

    await screen.getByRole("button", "Remove").tap();
    await screen.getByRole("button", "Send a test").waitFor({ state: "hidden" });
    await expect(address).toHaveValue("");
  });

  test("the interface switches to French and stays so on the next page", async ({ app, screen }) => {
    await app.open("/settings?tab=appearance");
    await screen.getByRole("region", "Appearance").getByRole("radio", "Français").tap();
    await screen.getByRole("navigation").getByRole("link", "Réservations").waitFor();
    await app.open("/reservations");

    await expect(screen.getByRole("heading", "Réservations", { level: 1 })).toBeVisible();
  });

  test("the tabs split the account, its members and the appearance; old links still land", async ({
    app,
    screen,
    browser,
  }) => {
    await app.open("/settings");
    const tabs = screen.getByRole("navigation", "Settings sections");
    await expect(tabs.getByRole("link", "Account")).toHaveAttribute("aria-current", "page");
    await expect(screen.getByRole("region", "Your account")).toBeVisible();
    await expect(screen.getByRole("region", "Sign-in and security")).toBeVisible();
    await expect(screen.getByRole("region", "Members")).toHaveCount(0);
    await expect(screen.getByRole("main").getByRole("radiogroup", "Theme")).toHaveCount(0);

    await tabs.getByRole("link", "Members").tap();
    await screen.getByRole("region", "Members").waitFor();
    await expect(browser).toHaveURL("/settings?tab=members");

    await tabs.getByRole("link", "Appearance").tap();
    await expect(screen.getByRole("main").getByRole("radiogroup", "Theme")).toBeVisible();

    // A bookmark from before, when the first part was "General".
    await app.open("/settings?tab=general");
    await expect(tabs.getByRole("link", "Account")).toHaveAttribute("aria-current", "page");
  });

  test("a self-hosted account keeps its password form and says how the password is kept", async ({
    app,
    screen,
  }) => {
    await app.open("/settings");
    const security = screen.getByRole("region", "Sign-in and security");
    await expect(screen.getByRole("button", "Change password")).toBeVisible();
    await expect(security.getByText(/only a salted scrypt hash/)).toBeVisible();
    await expect(security.getByText("Ways to sign in")).toHaveCount(0);
  });

  test("a hosted account signs in through Clerk: its ways in, and no Innkeep password", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/account/security", (route) =>
      route.fulfill({
        json: {
          provider: "clerk",
          methods: [
            { kind: "email", address: "host@example.com", verified: true },
            { kind: "google", address: "host@gmail.com" },
          ],
          lastSignInAt: Date.UTC(2026, 11, 14, 9, 30),
          twoFactor: false,
          data: { kind: "postgres", region: "eu-west-1" },
        },
      }),
    );
    await app.open("/settings");
    const security = screen.getByRole("region", "Sign-in and security");
    await expect(security.getByText("Code sent by email")).toBeVisible();
    await expect(security.getByText("host@gmail.com")).toBeVisible();
    await expect(security.getByText(/kept by Supabase in Ireland \(EU\)/)).toBeVisible();
    await expect(screen.getByRole("button", "Change password")).toHaveCount(0);
  });
});
