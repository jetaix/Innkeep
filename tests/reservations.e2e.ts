import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { addStay, fresh } from "./support";

// Books August and September 2027, which no other test uses.
describe("reservations", { session: "host" }, () => {
  test("the chart counts a stay once and splits its nights between the months", async ({ app, screen }) => {
    await app.open("/calendar");
    await addStay(app, screen, {
      checkIn: "2027-08-30",
      checkOut: "2027-09-02",
      guest: fresh("Irène Vasseur"),
    });
    await app.open("/reservations");

    const chart = screen.getByRole("group", "Reservations and nights per month");
    await expect(chart.getByRole("img", "August 2027: 1 reservation")).toBeVisible();
    await expect(chart.getByRole("img", "September 2027: 0 reservations")).toBeVisible();
    await expect(chart.getByRole("img", "August 2027: 2 nights booked")).toBeVisible();
    await expect(chart.getByRole("img", "September 2027: 1 night booked")).toBeVisible();
  });
});
