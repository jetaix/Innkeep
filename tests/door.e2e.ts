import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("the door", () => {
  test("a visitor who is not signed in is asked to sign in", async ({ app, screen }) => {
    await app.open("/reservations");

    await expect(screen.getByRole("button", "Sign in")).toBeVisible();
  });
});
