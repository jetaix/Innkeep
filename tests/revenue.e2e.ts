import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

describe("revenue", { session: "host" }, () => {
  test("a charge added is listed with its amount", async ({ app, screen }) => {
    const name = fresh("Linen rental");
    await app.open("/revenue");
    await screen.getByLabel("Name").first().fill(name);
    await screen.getByLabel("Amount").fill("18");
    await screen.getByRole("button", "Add charge").tap();

    const charge = screen.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Per stay" });
    await expect(charge).toContainText("Per stay, All properties");
    await expect(charge).toContainText("€18");
  });
});
