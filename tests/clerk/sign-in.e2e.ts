import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

/**
 * Run with `e2e.clerk.config.ts`: the app has Clerk's development keys, so
 * /login shows Clerk's form. The user exists in Clerk's development instance;
 * a `+clerk_test` address gets no email, and its code is always 424242.
 */
const HOST = "e2e+clerk_test@innkeep.club";
const CODE = "424242";

describe("signing in with Clerk", () => {
  test("a host who signs in lands on the overview, not the landing page", async ({
    app,
    screen,
    browser,
  }) => {
    await app.open("/login");
    await screen.getByLabel("Email address").fill(HOST);
    await screen.getByRole("button", "Continue").tap();
    await screen
      .getByLabel(/verification code/i)
      .first()
      .pressSequentially(CODE);

    await expect(browser).toHaveURL("/overview");
    await expect(screen.getByRole("button", /^Account/)).toBeVisible();
  });
});
