import { test } from "@e2e-dev/web";
import { credentials, expect } from "e2e";

/**
 * The first account of an empty Innkeep, with the sample properties loaded.
 * Tests that name `session: "host"` start signed in as this account.
 */
test.setup(
  "create the host and load the sample data",
  { sessions: ["host"] },
  async ({ app, screen, session }) => {
    const host = credentials.user("host");
    await app.open("/signup");
    await screen.getByLabel("Your name").fill("Camille Host");
    await screen.getByLabel("Your email").fill(host.username);
    await screen.getByLabel("Choose a password").fill(host.password);
    await screen.getByRole("button", "Create account").tap();
    await screen.getByRole("button", "Load sample data").tap();

    await expect(screen.getByRole("button", "Remove sample data")).toBeVisible();
    await session.save("host");
  },
);
