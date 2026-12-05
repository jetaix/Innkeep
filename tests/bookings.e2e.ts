import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

type Screen = Pick<import("e2e").Screen, "getByRole" | "getByLabel">;

/** Adds a stay to Canal Loft from the calendar's side panel and waits until the panel has closed. */
async function addStay(
  screen: Screen,
  stay: { checkIn: string; checkOut: string; guest?: string; payout?: string; block?: boolean },
) {
  await screen.getByRole("link", /Add booking or block/).tap();
  const add = screen.getByRole("button", "Add to calendar");
  await add.waitFor();
  if (stay.block) await screen.getByRole("radio", "Block dates").check();
  await screen.getByLabel("Check-in").fill(stay.checkIn);
  await screen.getByLabel("Check-out").fill(stay.checkOut);
  if (stay.guest) await screen.getByLabel("Guest name").fill(stay.guest);
  if (stay.payout) await screen.getByLabel("Payout").fill(stay.payout);
  await add.tap();
  await add.waitFor({ state: "hidden" });
}

// Each test books dates of its own, far from the sample data and from the other tests.
describe("bookings", { session: "host" }, () => {
  test.beforeEach(async ({ app }) => {
    await app.open("/calendar");
  });

  test("a direct booking added from the calendar is listed in the reservations", async ({ app, screen }) => {
    const guest = fresh("Odile Marchand");
    await addStay(screen, { checkIn: "2027-03-10", checkOut: "2027-03-13", guest, payout: "450" });
    await app.open("/reservations");

    const row = screen.getByRole("listitem").filter({ hasText: guest });
    await expect(row).toContainText("Direct, Canal Loft");
    await expect(row).toContainText("3 nights");
    await expect(row).toContainText("€450");
  });

  test("a payout entered on a reservation is kept", async ({ app, screen }) => {
    const guest = fresh("Basile Renaud");
    await addStay(screen, { checkIn: "2027-04-06", checkOut: "2027-04-08", guest, payout: "200" });
    await app.open("/reservations");
    await screen.getByRole("link", new RegExp(guest)).tap();
    await screen.getByLabel("Payout (EUR)").fill("275");
    await screen.getByRole("button", "Save").tap();
    await screen.getByRole("listitem").filter({ hasText: guest }).filter({ hasText: "€275" }).waitFor();
    await app.open("/reservations");

    await expect(screen.getByRole("listitem").filter({ hasText: guest })).toContainText("€275");
  });

  test("a deleted reservation leaves the list, and the one beside it stays", async ({
    app,
    screen,
    browser,
  }) => {
    const kept = fresh("Ginette Kept");
    const removed = fresh("Lucien Removed");
    await addStay(screen, { checkIn: "2027-05-04", checkOut: "2027-05-06", guest: kept });
    await app.open("/calendar");
    await addStay(screen, { checkIn: "2027-05-11", checkOut: "2027-05-13", guest: removed });
    await app.open("/reservations");
    await browser.onDialog("accept");
    await screen.getByRole("link", new RegExp(removed)).tap();
    await screen.getByRole("button", "Delete").tap();
    await screen.getByRole("button", "Delete").waitFor({ state: "hidden" });

    await expect(screen.getByRole("listitem").filter({ hasText: removed })).toHaveCount(0);
    await expect(screen.getByRole("listitem").filter({ hasText: kept })).toHaveCount(1);
  });

  test("blocked dates show in the calendar", async ({ app, screen }) => {
    await addStay(screen, { checkIn: "2027-06-08", checkOut: "2027-06-11", block: true });
    await app.open("/calendar?start=2027-06-01");

    await expect(screen.getByRole("link", /Canal Loft, Blocked, .*8 Jun to 11 Jun/).first()).toBeVisible();
  });
});
