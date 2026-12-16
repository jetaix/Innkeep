import { describe, test } from "@e2e-dev/web";
import type { Browser, WebApp } from "@e2e-dev/web";
import { expect, type TestFixtures } from "e2e";
import { fresh } from "./support";

/** Starts the "Add a property" guide and stops on its "Sign in" step, with a property of its own. */
async function openSignInStep(app: WebApp, browser: Browser, screen: TestFixtures["screen"]) {
  await app.open("/properties/new?step=name");
  await screen.getByLabel("Name").fill(fresh("Orchard Cottage"));
  await screen.getByRole("button", "Continue").tap();
  await screen.getByRole("link", "Skip for now").tap();
  await screen.getByRole("heading", "Your reservations are in", { level: 1 }).waitFor();
  await screen.getByRole("link", "Continue").tap();
  await screen.getByRole("heading", "Add the browser extension Optional", { level: 1 }).waitFor();
  const address = new URL(await browser.url());
  address.searchParams.set("step", "accounts");
  await app.open(`${address.pathname}${address.search}`);
  await screen.getByRole("heading", "Sign in to Airbnb and Booking.com", { level: 1 }).waitFor();
}

describe("adding a property", { session: "host" }, () => {
  test("“I've added the extension” says what is missing instead of waiting forever", async ({
    app,
    screen,
  }) => {
    await app.open("/properties/new?step=name");
    await screen.getByLabel("Name").fill(fresh("Olive Grove"));
    await screen.getByRole("button", "Continue").tap();
    await screen.getByRole("link", "Skip for now").tap();
    await screen.getByRole("link", "Continue").tap();
    await screen.getByRole("heading", "Add the browser extension Optional", { level: 1 }).waitFor();
    await screen.getByRole("button", "I've added the extension").tap();

    await expect(
      screen.getByText("Innkeep has not heard from the extension yet.", { exact: false }),
    ).toBeVisible();
    await expect(screen.getByRole("button", "I've added the extension")).toBeEnabled();
  });

  test("the guide does not go on until the host says they are signed in", async ({
    app,
    browser,
    screen,
  }) => {
    await openSignInStep(app, browser, screen);
    await screen.getByRole("button", "Continue").tap();

    await expect(screen.getByRole("alert")).toHaveText(
      "Sign in to at least one platform first, then tick it.",
    );
    await expect(
      screen.getByRole("heading", "Sign in to Airbnb and Booking.com", { level: 1 }),
    ).toBeVisible();
  });

  test("a platform the host is signed in to lets the guide go on to reading the pages", async ({
    app,
    browser,
    screen,
  }) => {
    await openSignInStep(app, browser, screen);
    await screen.getByRole("checkbox", "I’m signed in to Booking.com in this browser").tap();
    await screen.getByRole("button", "Continue").tap();

    await expect(screen.getByRole("heading", "Read your pages", { level: 1 })).toBeVisible();
  });
});

describe("the first run", { session: "host" }, () => {
  test("the calendar step cannot be skipped while the space has no calendar", async ({ app, screen }) => {
    // The host's space has the sample calendars, so this checks the guide's own rule on a new property.
    await app.open("/properties/new?step=name");
    await screen.getByLabel("Name").fill(fresh("Fig Tree House"));
    await screen.getByRole("button", "Continue").tap();
    await screen.getByRole("button", "Save and continue").tap();

    await expect(screen.getByRole("alert")).toHaveText(
      "Paste at least one calendar link, from Airbnb or Booking.com, to continue.",
    );
  });
});
