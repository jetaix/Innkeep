import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

describe("cleaning", { session: "host" }, () => {
  test.beforeEach(async ({ app }) => {
    await app.open("/cleaning");
  });

  test("a cleaning added by hand joins the schedule", async ({ screen }) => {
    const note = fresh("Windows before the season");
    await screen.getByRole("button", "Add a cleaning").tap();
    const dialog = screen.getByRole("dialog", "Add a cleaning by hand");
    await dialog.getByLabel("Date").fill("2027-02-15");
    await dialog.getByLabel("Note (optional)").fill(note);
    await dialog.getByRole("button", "Add cleaning").tap();
    await dialog.waitFor({ state: "hidden" });

    await expect(screen.getByRole("listitem").filter({ hasText: note })).toContainText("Canal Loft");
  });

  test("a cleaning marked done says so after a reload", async ({ app, screen }) => {
    const note = fresh("Oven and fridge");
    await screen.getByRole("button", "Add a cleaning").tap();
    const dialog = screen.getByRole("dialog", "Add a cleaning by hand");
    await dialog.getByLabel("Date").fill("2027-02-22");
    await dialog.getByLabel("Note (optional)").fill(note);
    await dialog.getByRole("button", "Add cleaning").tap();
    await dialog.waitFor({ state: "hidden" });
    const row = screen.getByRole("listitem").filter({ hasText: note });
    await row.getByRole("button", "Mark done").tap();
    await row.getByRole("button", "Mark done").waitFor({ state: "hidden" });
    await app.open("/cleaning");

    await expect(screen.getByRole("listitem").filter({ hasText: note })).toContainText("Done");
  });

  test("a new cleaner can be chosen for a property", async ({ screen }) => {
    const name = fresh("Sandrine Morel");
    await screen.getByRole("button", "Add cleaner").tap();
    const dialog = screen.getByRole("dialog", "Add cleaner");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByRole("button", "Add cleaner").tap();
    await dialog.waitFor({ state: "hidden" });

    const pine = screen
      .getByRole("listitem")
      .filter({ hasText: "Pine Cabin" })
      .filter({ hasText: "Usual cleaner" });
    await expect(pine.getByRole("combobox", "Usual cleaner")).toContainText(name);
  });

  test("a request to the cleaner goes from sent to confirmed and stays so after a reload", async ({
    app,
    screen,
  }) => {
    const note = fresh("Linen change");
    await screen.getByRole("button", "Add a cleaning").tap();
    const dialog = screen.getByRole("dialog", "Add a cleaning by hand");
    await dialog.getByLabel("Date").fill("2027-03-01");
    await dialog.getByLabel("Note (optional)").fill(note);
    await dialog.getByRole("button", "Add cleaning").tap();
    await dialog.waitFor({ state: "hidden" });
    const row = screen.getByRole("listitem").filter({ hasText: note });
    // The status is chosen in one place, under the message for the cleaner.
    await row.getByText("Message for the cleaner").tap();
    await row.getByRole("button", "Request sent").tap();
    await expect(row.getByRole("button", "Request sent")).toHaveAttribute("aria-pressed", "true");
    await row.getByRole("button", "Request confirmed").tap();
    await expect(row.getByRole("button", "Request confirmed")).toHaveAttribute("aria-pressed", "true");
    await app.open("/cleaning");

    await expect(screen.getByRole("listitem").filter({ hasText: note })).toContainText("Request confirmed");
  });
});
