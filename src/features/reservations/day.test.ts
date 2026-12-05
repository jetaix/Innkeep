import { describe, expect, it } from "vitest";
import { dayPlans } from "./day";

const today = "2027-03-15";
const place = { id: 1, name: "Loft", checkInTime: "16:00", checkOutTime: "11:00" };
let nextId = 1;
const stay = (checkIn: string, checkOut: string, extra = {}) => ({
  id: nextId++,
  propertyId: 1,
  kind: "reservation" as const,
  source: "airbnb" as const,
  checkIn,
  checkOut,
  guestName: "Ada",
  ...extra,
});
const plan = (stays: ReturnType<typeof stay>[], schedule: Parameters<typeof dayPlans>[0]["schedule"] = []) =>
  dayPlans({ today, properties: [place], stays, schedule })[0];

describe("dayPlans", () => {
  it("names who leaves and who arrives on a turnover day, with the place's times", () => {
    const day = plan(
      [stay("2027-03-12", today, { guestName: "Inès" }), stay(today, "2027-03-18", { source: "booking" })],
      [{ propertyId: 1, date: today, status: "pending", cleaner: { name: "Elsa" } }],
    );
    expect(day.leaving?.guest).toBe("Inès");
    expect(day.arriving).toMatchObject({ guest: "Ada", source: "booking", checkOut: "2027-03-18" });
    expect(day.staying).toBeNull();
    expect(day).toMatchObject({ checkInTime: "16:00", checkOutTime: "11:00", closed: false, clash: false });
    expect(day.cleaning).toEqual({ status: "pending", cleaner: "Elsa" });
  });

  it("names the guest who stays through, and plans no cleaning", () => {
    const day = plan([stay("2027-03-13", "2027-03-17")]);
    expect(day.staying?.checkOut).toBe("2027-03-17");
    expect(day.leaving).toBeNull();
    expect(day.arriving).toBeNull();
    expect(day.cleaning).toBeNull();
  });

  it("leaves a free day empty", () => {
    expect(plan([stay("2027-03-20", "2027-03-22")])).toMatchObject({
      leaving: null,
      arriving: null,
      staying: null,
      closed: false,
      clash: false,
    });
  });

  it("says a night is closed only when no guest is booked on it", () => {
    const block = { kind: "block" as const, source: "direct" as const, guestName: null };
    expect(plan([stay("2027-03-14", "2027-03-16", block)]).closed).toBe(true);
    const both = plan([stay("2027-03-14", "2027-03-16", block), stay(today, "2027-03-17")]);
    expect(both.closed).toBe(false);
    expect(both.clash).toBe(true);
  });

  it("flags two guests on the same night, not a guest leaving as another arrives", () => {
    expect(plan([stay("2027-03-13", "2027-03-16"), stay(today, "2027-03-17")]).clash).toBe(true);
    expect(plan([stay("2027-03-13", today), stay(today, "2027-03-17")]).clash).toBe(false);
  });

  it("keeps each place's stays to itself and an unnamed guest as null", () => {
    const [loft, cabin] = dayPlans({
      today,
      properties: [place, { ...place, id: 2, name: "Cabin" }],
      stays: [stay(today, "2027-03-17", { propertyId: 2, guestName: null })],
      schedule: [],
    });
    expect(loft.arriving).toBeNull();
    expect(cabin.arriving).toMatchObject({ guest: null });
  });
});
