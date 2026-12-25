import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("listing title", { session: "host" }, () => {
  test("the title field counts characters against Airbnb's 32", async ({ app, screen }) => {
    await app.open("/properties");
    await screen.getByRole("heading", "Canal Loft").tap();
    await screen.getByRole("link", "Details").tap();
    const title = screen.getByLabel("Listing title");

    await title.fill("Canal loft");
    await expect(screen.getByText("10 of 32 recommended characters")).toBeAttached();

    await title.fill("T2 cosy + balcon | Citadelle à 3 min à pied");
    await expect(screen.getByText("43 of 32 recommended characters")).toBeAttached();
    await expect(title).toHaveAttribute("aria-invalid", "true");
  });
});
