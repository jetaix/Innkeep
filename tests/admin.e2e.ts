import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("the operator's page", () => {
  test("lists every account once signed in, with no waitlist left", async ({ app, screen }) => {
    await app.open("/admin");
    await screen.getByLabel("Username").fill("operator");
    await screen.getByLabel("Password").fill("innkeep-e2e-operator");
    await screen.getByRole("button", "Sign in").tap();
    await screen.getByRole("heading", "Operator").waitFor();
    await expect(screen.getByText("Users")).toHaveCount(1);
    await expect(screen.getByText(/waitlist/i)).toHaveCount(0);
  });
});
