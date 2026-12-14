import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

/** Runs in the page: asks for early access the way the landing form does. */
function askForAccess(email: string) {
  const page = globalThis as unknown as {
    fetch(
      url: string,
      init: { method: string; headers: Record<string, string>; body: string },
    ): Promise<unknown>;
  };
  return page
    .fetch("/api/app/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, locale: "fr" }),
    })
    .then(() => true);
}

describe("the operator's page", () => {
  test("approves someone on the early access waitlist", async ({ app, screen, browser }) => {
    const email = `waitlist-${Date.now()}@innkeep.test`;
    await app.open("/admin");
    await screen.getByLabel("Username").fill("operator");
    await screen.getByLabel("Password").fill("innkeep-e2e-operator");
    await screen.getByRole("button", "Sign in").tap();
    await screen.getByRole("heading", "Early access waitlist").waitFor();

    await browser.evaluate(askForAccess, email);
    await app.open("/admin");
    await screen.getByText(email).waitFor();
    await screen.getByRole("button", `Approve, ${email}`).tap();

    // No email is set up here: the page says so and offers to write to them.
    await screen
      .getByRole("status")
      .getByText(/they can sign up now/)
      .waitFor();
    await expect(screen.getByRole("link", "Write to them")).toHaveCount(1);
    await expect(screen.getByRole("button", `Approve, ${email}`)).toHaveCount(0);
    await expect(screen.getByRole("button", `Remove, ${email}`)).toHaveCount(1);
  });
});
