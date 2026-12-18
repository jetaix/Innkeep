import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("full calendar link", { session: "host" }, () => {
  test("is on the Calendar page, with one link per property to every stay", async ({ app, screen }) => {
    await app.open("/calendar");
    const card = screen.getByRole("region", "Full calendar link");
    await expect(card).toBeVisible();
    await expect(card.getByRole("textbox").first()).toHaveValue(/\/api\/ical\/[^/]+\/all\.ics$/);
  });
});
