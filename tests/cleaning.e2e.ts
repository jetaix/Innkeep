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
    await row.getByRole("combobox", "Status").selectOption("Done");
    await expect(row.getByRole("combobox", "Status")).toHaveValue("done");
    await app.open("/cleaning");

    await expect(
      screen.getByRole("listitem").filter({ hasText: note }).getByRole("combobox", "Status"),
    ).toHaveValue("done");
  });

  test("a new cleaner is given a property right on their line, on the Cleaners tab", async ({
    app,
    screen,
  }) => {
    const name = fresh("Sandrine Morel");
    await app.open("/cleaning?tab=agents");
    await screen.getByRole("button", "Add cleaner").tap();
    const dialog = screen.getByRole("dialog", "Add cleaner");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByRole("button", "Add cleaner").tap();
    await dialog.waitFor({ state: "hidden" });

    const places = screen.getByRole("group", `Places ${name} cleans`);
    await places.getByRole("button", "Pine Cabin").tap();
    await expect(places.getByRole("button", "Pine Cabin")).toHaveAttribute("aria-pressed", "true");
    await app.open("/cleaning?tab=agents");

    await expect(
      screen.getByRole("group", `Places ${name} cleans`).getByRole("button", "Pine Cabin"),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("a cleaning's status goes from message sent to refused and back, and stays so after a reload", async ({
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
    const status = row.getByRole("combobox", "Status");
    // One status per cleaning, changed in place on its row.
    await expect(status).toHaveValue("none");
    for (const [label, value] of [
      ["Message sent", "asked"],
      ["Waiting for reply", "waiting"],
      ["Declined", "refused"],
      ["Confirmed", "confirmed"],
    ] as const) {
      await status.selectOption(label);
      await expect(status).toHaveValue(value);
    }
    await app.open("/cleaning");

    await expect(
      screen.getByRole("listitem").filter({ hasText: note }).getByRole("combobox", "Status"),
    ).toHaveValue("confirmed");
  });
});
