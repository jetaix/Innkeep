import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("settings", { session: "host" }, () => {
  test("the interface switches to French and stays so on the next page", async ({ app, screen }) => {
    await app.open("/settings");
    await screen.getByRole("region", "Appearance").getByRole("radio", "Français").tap();
    await screen.getByRole("navigation").getByRole("link", "Réservations").waitFor();
    await app.open("/reservations");

    await expect(screen.getByRole("heading", "Réservations", { level: 1 })).toBeVisible();
  });
});
