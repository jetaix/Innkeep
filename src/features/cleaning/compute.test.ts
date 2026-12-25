import { describe, expect, it } from "vitest";
import type { Cleaner, CleanerAssignment, CleaningRecord } from "@/db/schema";
import {
  buildSchedule,
  CLEANING_STEPS,
  cleaningNotices,
  cleaningStep,
  scheduleDays,
  stepChange,
  unassigned,
} from "./compute";

const place = (id: number, extra = {}) => ({
  id,
  name: `Place ${id}`,
  checkInTime: "16:00",
  checkOutTime: "10:00",
  cleaningEnabled: true,
  ...extra,
});

let nextId = 1;
const stay = (propertyId: number, checkIn: string, checkOut: string, extra = {}) => ({
  id: nextId++,
  propertyId,
  kind: "reservation" as const,
  status: "confirmed" as const,
  checkIn,
  checkOut,
  guestName: "Guest",
  guests: 2,
  source: "airbnb" as const,
  ...extra,
});

const cleaner = (id: number, name: string): Cleaner => ({ id, name, phone: "", createdAt: 0 });
const assign = (propertyId: number, cleanerId: number, priority = 0): CleanerAssignment => ({
  id: nextId++,
  propertyId,
  cleanerId,
  priority,
});
const record = (propertyId: number, date: string, extra: Partial<CleaningRecord> = {}): CleaningRecord => ({
  id: nextId++,
  propertyId,
  date,
  status: "pending",
  cleanerId: null,
  notes: "",
  manual: false,
  doneAt: null,
  notifiedAt: null,
  request: "none",
  ...extra,
});

const schedule = (input: Partial<Parameters<typeof buildSchedule>[0]>) =>
  buildSchedule({
    from: "2027-03-01",
    days: 30,
    properties: [place(1)],
    stays: [],
    records: [],
    cleaners: [],
    assignments: [],
    ...input,
  });

describe("buildSchedule", () => {
  it("plans a cleaning on every check-out day, with the time until the next arrival", () => {
    const result = schedule({
      stays: [stay(1, "2027-03-02", "2027-03-05"), stay(1, "2027-03-07", "2027-03-09")],
    });
    expect(result.map((entry) => entry.date)).toEqual(["2027-03-05", "2027-03-09"]);
    // Free from 10:00 on the 5th to 16:00 on the 7th: two days and six hours.
    expect(result[0]).toMatchObject({ kind: "checkout", from: "10:00", sameDay: false, hours: 54 });
    expect(result[0].next?.checkIn).toBe("2027-03-07");
    expect(result[1]).toMatchObject({ next: null, hours: null });
  });

  it("marks a same-day turnover and its few hours", () => {
    const [first] = schedule({
      stays: [stay(1, "2027-03-02", "2027-03-05"), stay(1, "2027-03-05", "2027-03-08")],
    });
    expect(first).toMatchObject({ sameDay: true, hours: 6 });
  });

  it("ignores cancelled stays, blocked dates, days outside the window and places switched off", () => {
    const result = schedule({
      properties: [place(1), place(2, { cleaningEnabled: false })],
      stays: [
        stay(1, "2027-03-02", "2027-03-05", { status: "cancelled" }),
        stay(1, "2027-03-10", "2027-03-12", { kind: "block" }),
        stay(1, "2027-02-20", "2027-02-27"),
        stay(1, "2027-04-20", "2027-04-27"),
        stay(2, "2027-03-02", "2027-03-05"),
      ],
    });
    expect(result).toEqual([]);
  });

  it("uses the property's usual cleaner, or the one picked for the day", () => {
    const result = schedule({
      stays: [stay(1, "2027-03-02", "2027-03-05"), stay(1, "2027-03-07", "2027-03-09")],
      cleaners: [cleaner(1, "Usual"), cleaner(2, "Other")],
      assignments: [assign(1, 1)],
      records: [record(1, "2027-03-09", { cleanerId: 2, status: "done", notes: "Deep clean" })],
    });
    expect(result[0]).toMatchObject({ reassigned: false, status: "pending" });
    expect(result[0].cleaner?.name).toBe("Usual");
    expect(result[1]).toMatchObject({ reassigned: true, status: "done", notes: "Deep clean" });
    expect(result[1].cleaner?.name).toBe("Other");
  });

  it("adds a cleaning the host planned by hand, unless a guest already leaves that day", () => {
    const result = schedule({
      stays: [stay(1, "2027-03-02", "2027-03-05")],
      records: [record(1, "2027-03-05", { manual: true }), record(1, "2027-03-20", { manual: true })],
    });
    expect(result.map((entry) => [entry.date, entry.kind])).toEqual([
      ["2027-03-05", "checkout"],
      ["2027-03-20", "manual"],
    ]);
  });

  it("flags one cleaner booked for two places on the same day and names a free backup", () => {
    const result = schedule({
      properties: [place(1), place(2)],
      stays: [stay(1, "2027-03-02", "2027-03-05"), stay(2, "2027-03-03", "2027-03-05")],
      cleaners: [cleaner(1, "Usual"), cleaner(2, "Backup")],
      assignments: [assign(1, 1), assign(2, 1), assign(2, 2, 1)],
    });
    expect(result.map((entry) => entry.clash)).toEqual([true, true]);
    expect(result[0].backup).toBeNull();
    expect(result[1].backup?.name).toBe("Backup");
  });

  it("does not flag a clash once one of the two is done", () => {
    const result = schedule({
      properties: [place(1), place(2)],
      stays: [stay(1, "2027-03-02", "2027-03-05"), stay(2, "2027-03-03", "2027-03-05")],
      cleaners: [cleaner(1, "Usual")],
      assignments: [assign(1, 1), assign(2, 1)],
      records: [record(1, "2027-03-05", { status: "done" })],
    });
    expect(result.some((entry) => entry.clash)).toBe(false);
  });
});

describe("unassigned", () => {
  it("lists pending cleanings nobody is assigned to", () => {
    const result = schedule({
      stays: [stay(1, "2027-03-02", "2027-03-05"), stay(1, "2027-03-07", "2027-03-09")],
      records: [record(1, "2027-03-05", { status: "skipped" })],
    });
    expect(unassigned(result).map((entry) => entry.date)).toEqual(["2027-03-09"]);
  });
});

describe("cleaningNotices", () => {
  const stays = [stay(1, "2027-03-02", "2027-03-05"), stay(1, "2027-03-07", "2027-03-09")];

  it("asks once for each cleaning still to do from today on", () => {
    const records = [record(1, "2027-03-09", { notifiedAt: 1 })];
    const result = cleaningNotices({ today: "2027-03-01", schedule: schedule({ stays, records }), records });
    expect(result.needed.map((entry) => entry.date)).toEqual(["2027-03-05"]);
    expect(result.cancelled).toEqual([]);
  });

  it("leaves out past days and cleanings already done or skipped", () => {
    const records = [record(1, "2027-03-09", { status: "done" })];
    const result = cleaningNotices({ today: "2027-03-06", schedule: schedule({ stays, records }), records });
    expect(result.needed).toEqual([]);
  });

  it("reports a cleaning the host was told about once its stay is gone", () => {
    const records = [record(1, "2027-03-05", { notifiedAt: 1 }), record(1, "2027-03-12", { notifiedAt: 1 })];
    const result = cleaningNotices({
      today: "2027-03-01",
      schedule: schedule({ stays: [stays[0]], records }),
      records,
    });
    expect(result.needed).toEqual([]);
    expect(result.cancelled.map((entry) => entry.date)).toEqual(["2027-03-12"]);
  });
});

describe("scheduleDays", () => {
  it("runs to the last booked departure, however far, so every upcoming stay has its cleaning", () => {
    const stays = [stay(1, "2027-01-23", "2027-01-31"), stay(1, "2027-09-15", "2027-09-17")];
    // 18 Dec 2026 to 17 Sep 2027 is 273 days; the departure day itself is in.
    expect(scheduleDays("2026-12-18", stays, 120)).toBe(274);
  });

  it("is never shorter than the least asked, and cancelled stays and blocks do not stretch it", () => {
    expect(scheduleDays("2026-12-18", [], 120)).toBe(120);
    expect(
      scheduleDays(
        "2026-12-18",
        [
          stay(1, "2027-09-30", "2027-10-06", { status: "cancelled" }),
          stay(1, "2027-12-19", "2028-06-18", { kind: "block" }),
        ],
        120,
      ),
    ).toBe(120);
  });

  it("lets a cancelled stay's cleaning go with it, even one the host already asked about", () => {
    const result = schedule({
      stays: [
        stay(1, "2027-03-02", "2027-03-05", { status: "cancelled" }),
        stay(1, "2027-03-10", "2027-03-12"),
      ],
      records: [record(1, "2027-03-05", { request: "confirmed" })],
    });
    expect(result.map((entry) => entry.date)).toEqual(["2027-03-12"]);
  });
});

describe("cleaning steps", () => {
  it("reads done from the cleaning and the rest from the request", () => {
    expect(cleaningStep({ status: "pending", request: "none" })).toBe("none");
    expect(cleaningStep({ status: "pending", request: "waiting" })).toBe("waiting");
    expect(cleaningStep({ status: "pending", request: "refused" })).toBe("refused");
    expect(cleaningStep({ status: "done", request: "confirmed" })).toBe("done");
  });

  it("stores each step so that reading it back gives the same step", () => {
    for (const step of CLEANING_STEPS) {
      const change = stepChange(step);
      expect(cleaningStep({ status: change.status, request: change.request ?? "confirmed" })).toBe(step);
    }
  });

  it("keeps the request when marked done, and reopens the cleaning for any other step", () => {
    expect(stepChange("done")).toEqual({ status: "done" });
    expect(stepChange("refused")).toEqual({ status: "pending", request: "refused" });
  });
});
