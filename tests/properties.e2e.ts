import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

describe("properties", { session: "host" }, () => {
  test("a property added by name appears in the list", async ({ app, screen }) => {
    const name = fresh("Vineyard Barn");
    await app.open("/properties");
    await screen.getByRole("button", "Add a property").tap();
    const dialog = screen.getByRole("dialog", "Add a property");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByRole("button", "Add a property").tap();
    await dialog.waitFor({ state: "hidden" });
    await app.open("/properties");

    await expect(screen.getByRole("heading", name)).toBeVisible();
    await expect(screen.getByRole("heading", "Canal Loft")).toBeVisible();
  });
});
