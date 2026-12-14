import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

describe("deleting an account", { session: "host" }, () => {
  test("the main Innkeep's only admin is told why their account stays", async ({ app, screen }) => {
    await app.open("/settings");
    const part = screen.getByRole("region", "Delete your account");
    await expect(part.getByText(/runs the main Innkeep of this server/)).toBeVisible();
    await expect(part.getByRole("button", "Delete my account…")).toHaveCount(0);
  });

  test("a host alone in their Innkeep deletes it after typing their address, and is signed out", async ({
    app,
    screen,
    browser,
  }) => {
    const email = `${fresh("leaver").replace(" ", "-")}@innkeep.test`;
    // Sign-up is in beta: the host lets the address in first.
    await app.open("/settings?tab=members");
    await screen.getByLabel("Give access to an address").fill(email);
    await screen.getByRole("button", "Give access").tap();
    await screen.getByText(email).waitFor();

    await browser.clearCookies();
    await app.open("/signup");
    await screen.getByLabel("Your name").fill("Leaving Host");
    await screen.getByLabel("Your email").fill(email);
    await screen.getByLabel("Choose a password").fill("a long enough password");
    await screen.getByRole("button", "Create account").tap();
    await screen.getByRole("button", "Load sample data").tap();
    await screen.getByRole("button", "Remove sample data").waitFor();

    await app.open("/settings");
    await screen.getByRole("button", "Delete my account…").tap();
    const dialog = screen.getByRole("dialog", "Delete your account?");
    const submit = dialog.getByRole("button", "Delete my account");
    await expect(submit).toBeDisabled();
    await dialog.getByLabel(/^Type .* to confirm$/).fill("someone-else@innkeep.test");
    await expect(submit).toBeDisabled();
    await dialog.getByLabel(/^Type .* to confirm$/).fill(email);
    await submit.tap();

    await screen.getByRole("button", "Sign in").waitFor();
    await expect(browser).toHaveURL("/login?out=true");
  });
});
