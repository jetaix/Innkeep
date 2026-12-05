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
    await app.open("/settings");
    await screen.getByRole("region", "Appearance").getByRole("radio", "Français").tap();
    await screen.getByRole("navigation").getByRole("link", "Réservations").waitFor();
    await app.open("/reservations");

    await expect(screen.getByRole("heading", "Réservations", { level: 1 })).toBeVisible();
  });
});
