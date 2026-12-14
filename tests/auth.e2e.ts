import { describe, test } from "@e2e-dev/web";
import { credentials, expect } from "e2e";

// The session only tells the runner to create the account first: each test starts signed out.
describe("signing in", { session: "host" }, () => {
  test.beforeEach(async ({ app, browser }) => {
    await browser.clearCookies();
    await app.open("/login");
  });

  test("the host signs in with their email and password", async ({ screen, browser }) => {
    const host = credentials.user("host");
    await screen.getByLabel("Email").fill(host.username);
    await screen.getByLabel("Password").fill(host.password);
    await screen.getByRole("button", "Sign in").tap();

    await expect(browser).toHaveURL("/overview");
    await expect(screen.getByRole("button", /^Account/)).toBeVisible();
  });

  test("a wrong password is refused", async ({ screen, browser }) => {
    await screen.getByLabel("Email").fill(credentials.user("host").username);
    await screen.getByLabel("Password").fill("not-the-password");
    await screen.getByRole("button", "Sign in").tap();

    await expect(screen.getByRole("alert")).toContainText("do not match");
    await expect(browser).toHaveURL("/login");
  });
});

describe("signing out", { session: "host" }, () => {
  test("signing out closes the app", async ({ app, screen }) => {
    await app.open("/overview");
    await screen.getByRole("button", /^Account/).tap();
    await screen.getByRole("menuitem", "Sign out").tap();
    await screen.getByRole("button", "Sign in").waitFor();
    await app.open("/reservations");

    await expect(screen.getByRole("button", "Sign in")).toBeVisible();
  });

  test("the menu says it is signing out until the sign-in page opens", async ({ app, screen, browser }) => {
    // The server's answer is held back, so the moment between the press and the sign-in page can be seen.
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await browser.route({ method: "DELETE", url: "**/api/app/session" }, async (route) => {
      await held;
      await route.continue();
    });
    await app.open("/overview");
    await screen.getByRole("button", /^Account/).tap();
    await screen.getByRole("menuitem", "Sign out").tap();
    const leaving = screen.getByRole("menuitem", "Signing out…");
    await leaving.waitFor();
    const disabled = await browser.evaluate<boolean>(
      "document.querySelector('[role=menuitem][aria-busy=true]')?.disabled === true",
    );
    answer();
    await screen.getByRole("button", "Sign in").waitFor();

    expect(disabled).toBe(true);
    await expect(browser).toHaveURL("/login?out=true");
  });
});

describe("account menu", { session: "host" }, () => {
  test("the avatar leads to Settings, whose Appearance tab has the theme and the language", async ({
    app,
    screen,
    browser,
  }) => {
    await app.open("/overview");
    await screen.getByRole("button", /^Account/).tap();
    await screen.getByRole("menuitem", "Settings").tap();

    await expect(browser).toHaveURL("/settings");
    await screen.getByRole("navigation", "Settings sections").getByRole("link", "Appearance").tap();
    // The menu has its own theme switch at its foot; Settings has the other.
    await expect(screen.getByRole("main").getByRole("radiogroup", "Theme")).toBeVisible();
    await expect(screen.getByRole("main").getByRole("radiogroup", "Language")).toBeVisible();
  });
});
