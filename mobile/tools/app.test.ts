import { describe, expect, it } from "vitest";
import {
  countdown,
  along,
  cleaningSegs,
  costShare,
  goodMonth,
  calendarLinks,
  guideShown,
  missingNames,
  joinRefusal,
  liveRegistration,
  money,
  monthGrids,
  monthLabel,
  nights,
  origin,
  plain,
  pageShown,
  safariOn,
  settled,
  turnOf,
} from "../app";

describe("the address a host types", () => {
  it("is https unless it says otherwise, and keeps only the origin", () => {
    expect(origin("innkeep.example.com")).toBe("https://innkeep.example.com");
    expect(origin("  https://innkeep.example.com/overview?x=1 ")).toBe("https://innkeep.example.com");
    expect(origin("http://192.168.1.20:3000/")).toBe("http://192.168.1.20:3000");
  });

  it("is refused when it is not one", () => {
    expect(origin("")).toBeNull();
    expect(origin("not an address")).toBeNull();
    expect(origin("ftp://innkeep.example.com")).toBeNull();
  });
});

describe("a stay's figures", () => {
  it("counts nights between two days, across a month's end", () => {
    expect(nights("2026-01-30", "2026-02-02")).toBe(3);
    expect(nights("2026-03-28", "2026-03-30")).toBe(2);
    expect(nights("2026-01-03", "2026-01-03")).toBe(0);
    expect(nights("", "2026-01-03")).toBe(0);
  });

  it("writes minor units as money, without cents when there are none", () => {
    expect(money(123400, "EUR", "en")).toBe("€1,234");
    expect(money(61250, "EUR", "en")).toBe("€612.50");
    expect(money(61250, "EUR", "fr")).toMatch(/^612,50\s€$/);
  });
});

describe("what a person types and reads", () => {
  it("writes an amount back as it would be typed", () => {
    expect(plain(45000)).toBe("450");
    expect(plain(61250)).toBe("612.50");
  });

  it("names a month in the language on screen", () => {
    expect(monthLabel("2026-03", "en")).toBe("March 2026");
    expect(monthLabel("2026-03", "fr")).toBe("mars 2026");
    expect(monthLabel("2026", "en")).toBe("2026");
  });
});

describe("a stay as one slab across its nights", () => {
  const stay = (id: string, propertyId: string, source: string, checkIn: string, checkOut: string) =>
    ({ id, propertyId, source, kind: "stay", checkIn, checkOut }) as Parameters<typeof monthGrids>[0][number];
  const months = monthGrids(
    [
      stay("1", "1", "airbnb", "2026-01-05", "2026-01-08"),
      stay("2", "1", "booking", "2026-01-07", "2026-01-09"),
      stay("3", "2", "direct", "2026-01-30", "2026-02-02"),
    ],
    "2026-01-01",
    "en",
  );
  const lanes = (date: string) =>
    months.flatMap((month) => month.cells).find((cell) => cell.date === date)?.lanes;

  it("gives each place its own lane, with where the stay starts and ends", () => {
    expect(lanes("2026-01-04")).toEqual([
      { key: "1", tone: "", start: false, end: false },
      { key: "2", tone: "", start: false, end: false },
    ]);
    expect(lanes("2026-01-05")?.[0]).toEqual({ key: "1", tone: "airbnb", start: true, end: false });
    expect(lanes("2026-01-06")?.[0]).toEqual({ key: "1", tone: "airbnb", start: false, end: true });
  });

  it("turns the night two stays share into a clash of its own", () => {
    expect(lanes("2026-01-07")?.[0]).toEqual({ key: "1", tone: "clash", start: true, end: true });
    expect(lanes("2026-01-08")?.[0]).toEqual({ key: "1", tone: "booking", start: true, end: true });
  });

  it("carries a slab over the end of a month without cutting it", () => {
    expect(lanes("2026-01-31")?.[1]).toEqual({ key: "2", tone: "direct", start: false, end: false });
    expect(lanes("2026-02-01")?.[1]).toEqual({ key: "2", tone: "direct", start: false, end: true });
  });
});

describe("a cleaning, as its bar draws it", () => {
  it("runs from who left to who arrives the same day", () => {
    const segs = cleaningSegs(
      {
        from: "11:00",
        sameDay: true,
        after: { guestName: "Grace", source: "booking" },
        next: { guestName: "Ada", source: "airbnb" },
      },
      "15:00",
    );
    expect(segs.map((seg) => [seg.key, seg.tone, seg.from, seg.to, seg.label])).toEqual([
      ["out", "booking", 0, 21.4, "Grace"],
      ["clean", "clean", 21.4, 60, ""],
      ["in", "airbnb", 60, 100, "Ada"],
    ]);
  });

  it("leaves the window open to the end of the day when nobody arrives", () => {
    const later = cleaningSegs(
      { from: "10:00", sameDay: false, after: { guestName: "Grace" }, next: { guestName: "Ada" } },
      "15:00",
    );
    expect(later.map((seg) => [seg.key, seg.to])).toEqual([
      ["out", 18],
      ["clean", 100],
    ]);
    expect(later[0].tone).toBe("direct");
    expect(cleaningSegs({ from: "10:00", after: null }, "")).toEqual([
      { key: "clean", tone: "clean", from: 0, to: 100, label: "", stay: "" },
    ]);
  });
});

describe("what the costs take out of a month", () => {
  it("is a share of what came in, and nothing to say when nothing did", () => {
    expect(costShare(25_000, 100_000)).toBe(25);
    expect(costShare(150_000, 100_000)).toBe(100);
    expect(costShare(5_000, 0)).toBe(-1);
  });
});

describe("the calendar", () => {
  const stay = (source: string, kind: string, checkIn: string, checkOut: string) =>
    ({ source, kind, checkIn, checkOut }) as Parameters<typeof monthGrids>[0][number];

  it("lays this month and the twelve after it out in weeks that start on Monday", () => {
    const months = monthGrids([], "2026-01-15", "en");
    expect(months).toHaveLength(13);
    expect(months.map((month) => month.key).slice(0, 3)).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(months.at(-1)?.key).toBe("2027-01");
    expect(months.at(-1)?.label).toBe("January 2027");
    expect(months[0].weekdays).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
    // 1 January 2026 is a Thursday: three blanks before it.
    expect(months[0].cells.slice(0, 4).map((cell) => cell.day)).toEqual([0, 0, 0, 1]);
    expect(months[0].cells.filter((cell) => cell.day > 0)).toHaveLength(31);
    expect(months[1].cells.filter((cell) => cell.day > 0)).toHaveLength(28);
    expect(months[0].cells.find((cell) => cell.today)?.date).toBe("2026-01-15");
  });

  it("draws a stay booked eleven months out, in the last months shown", () => {
    const months = monthGrids(
      [stay("booking", "reservation", "2027-11-28", "2027-12-03")],
      "2026-12-14",
      "en",
    );
    const cell = (date: string) => months.flatMap((month) => month.cells).find((each) => each.date === date);
    expect(cell("2027-11-30")?.marks).toEqual(["booking"]);
    expect(cell("2027-12-02")?.marks).toEqual(["booking"]);
    expect(cell("2027-12-03")?.marks).toEqual([]);
    expect(cell("2027-12-31")).toBeDefined();
    expect(cell("2028-01-01")).toBeUndefined();
  });

  it("carries the year over, and marks a night by where it was booked, not the day of departure", () => {
    const months = monthGrids(
      [
        stay("airbnb", "reservation", "2026-12-30", "2027-01-02"),
        stay("direct", "block", "2027-01-01", "2027-01-03"),
      ],
      "2026-12-01",
      "en",
    );
    expect(months.map((month) => month.key).slice(0, 3)).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(months.at(-1)?.key).toBe("2027-12");
    const marks = (date: string) =>
      months.flatMap((month) => month.cells).find((cell) => cell.date === date)?.marks;
    expect(marks("2026-12-29")).toEqual([]);
    expect(marks("2026-12-31")).toEqual(["airbnb"]);
    expect(marks("2027-01-01")).toEqual(["airbnb", "block"]);
    expect(marks("2027-01-02")).toEqual(["block"]);
    expect(marks("2027-01-03")).toEqual([]);
  });
});

describe("an address that sends its visitors on to another", () => {
  const moved = (to: string) => new Response(null, { status: 308, headers: { location: to } });

  it("is followed by hand, and the app keeps the address that answers", async () => {
    const asked: string[] = [];
    const { server, answer } = await settled("https://innkeep.club", async (at, redirect) => {
      asked.push(`${at} ${redirect}`);
      return at === "https://innkeep.club"
        ? moved("https://www.innkeep.club/api/app/session/native")
        : Response.json({});
    });
    expect(server).toBe("https://www.innkeep.club");
    expect(answer.status).toBe(200);
    expect(asked).toEqual(["https://innkeep.club manual", "https://www.innkeep.club manual"]);
  });

  it("keeps an address that answers itself, asked once", async () => {
    let asks = 0;
    const { server } = await settled("https://inn.test", async () => {
      asks++;
      return Response.json({});
    });
    expect(server).toBe("https://inn.test");
    expect(asks).toBe(1);
  });

  it("leaves a redirect inside the same address to the engine", async () => {
    const asked: string[] = [];
    const { server, answer } = await settled("https://inn.test", async (_at, redirect) => {
      asked.push(redirect);
      return redirect === "manual" ? moved("/api/app/elsewhere") : Response.json({});
    });
    expect(server).toBe("https://inn.test");
    expect(answer.status).toBe(200);
    expect(asked).toEqual(["manual", "follow"]);
  });

  it("gives up on addresses that send on without end", async () => {
    let hop = 0;
    const { answer } = await settled("https://a0.test", async (_at, redirect) =>
      redirect === "manual" ? moved(`https://a${++hop}.test/`) : new Response(null, { status: 508 }),
    );
    expect(answer.status).toBe(508);
  });
});

describe("a place's day, as Today's bar draws it", () => {
  const guest = (id: number, source: string, checkIn: string, checkOut: string) => ({
    id,
    guest: `Guest ${id}`,
    source,
    checkIn,
    checkOut,
  });
  const place = (extra: Record<string, unknown>) => ({
    propertyId: 1,
    name: "Loft",
    checkInTime: "16:00",
    checkOutTime: "11:00",
    leaving: null,
    arriving: null,
    staying: null,
    closed: false,
    clash: false,
    cleaning: null,
    ...extra,
  });
  const today = "2026-01-01";

  it("places a time along 08:00 to 22:00, and nowhere outside it", () => {
    expect(along(8 * 60)).toBe(0);
    expect(along(15 * 60)).toBe(50);
    expect(along(22 * 60)).toBe(100);
    expect(along(7 * 60 + 59)).toBe(-1);
    expect(along(23 * 60)).toBe(-1);
  });

  it("draws a turnover as glass, a window to clean in, then glass", () => {
    const turn = turnOf(
      place({
        leaving: guest(5, "booking", "2025-12-30", today),
        arriving: guest(7, "airbnb", today, "2026-01-06"),
        cleaning: { status: "pending", cleaner: "Marie" },
      }),
      today,
    );
    expect(turn.state).toBe("turnover");
    expect(turn.pill).toBe("clean");
    expect(turn.segs.map((seg) => [seg.key, seg.tone, seg.from, seg.to])).toEqual([
      ["out", "booking", 0, 21.4],
      ["clean", "clean", 21.4, 60],
      ["in", "airbnb", 60, 100],
    ]);
    expect(turn).toMatchObject({ cleaner: "Marie", cleaningKey: "1-2026-01-01", inMinutes: 960 });
  });

  it("draws a guest who stays through as one sheet, and asks nothing", () => {
    const turn = turnOf(place({ staying: guest(4, "direct", "2025-12-28", "2026-01-04") }), today);
    expect(turn).toMatchObject({ state: "stay", pill: "calm", until: "2026-01-04", guest: "Guest 4" });
    expect(turn.segs).toEqual([
      { key: "stay", tone: "direct", from: 0, to: 100, label: "Guest 4", stay: "4" },
    ]);
  });

  it("leaves a free day's bar empty and hatches a closed one", () => {
    expect(turnOf(place({}), today)).toMatchObject({ state: "free", segs: [] });
    expect(turnOf(place({ closed: true }), today).segs.map((seg) => seg.tone)).toEqual(["block"]);
  });

  it("says the cleaning is done, or still to do when nobody arrives", () => {
    const leaving = guest(5, "airbnb", "2025-12-30", today);
    expect(turnOf(place({ leaving, cleaning: { status: "done", cleaner: null } }), today).pill).toBe(
      "cleaned",
    );
    const open = turnOf(place({ leaving, cleaning: { status: "pending", cleaner: null } }), today);
    expect(open).toMatchObject({ state: "departure", pill: "toClean" });
    expect(open.segs.at(-1)).toMatchObject({ key: "clean", to: 100 });
  });

  it("turns tonight's glass violet when two bookings share the night", () => {
    const turn = turnOf(place({ arriving: guest(7, "airbnb", today, "2026-01-06"), clash: true }), today);
    expect(turn.pill).toBe("clash");
    expect(turn.segs.at(-1)?.tone).toBe("clash");
  });

  it("keeps room for a name when a time sits at the bar's end", () => {
    const turn = turnOf(
      place({
        checkOutTime: "08:00",
        checkInTime: "21:30",
        leaving: guest(5, "airbnb", "2025-12-30", today),
        arriving: guest(7, "airbnb", today, "2026-01-06"),
        cleaning: { status: "pending", cleaner: null },
      }),
      today,
    );
    expect(turn.segs.map((seg) => [seg.from, seg.to])).toEqual([
      [0, 18],
      [18, 82],
      [82, 100],
    ]);
  });
});

describe("the Safari extension the iPhone app carries", () => {
  const phone = (answer: unknown) => ({ available: true, call: () => answer });

  it("is not there to ask about off the iPhone", () => {
    expect(safariOn(null)).toEqual({ carried: false, safari: false });
    expect(safariOn({ available: false, call: () => ({ carried: true, seenAt: 1 }) })).toEqual({
      carried: false,
      safari: false,
    });
  });

  it("is on once it has left the moment it said so", () => {
    expect(safariOn(phone({ carried: true, seenAt: 0 }))).toEqual({ carried: true, safari: false });
    expect(safariOn(phone({ carried: true, seenAt: 1796500000.5 }))).toEqual({ carried: true, safari: true });
  });

  it("is not on in a build that does not carry it, whatever an older one left", () => {
    expect(safariOn(phone({ carried: false, seenAt: 1796500000 }))).toEqual({
      carried: false,
      safari: false,
    });
  });

  it("is left out when the phone does not answer, and asked again when the build has no answer yet", () => {
    const refuses = (code?: string) => ({
      available: true,
      call: () => {
        throw Object.assign(new Error("no"), { code });
      },
    });
    expect(safariOn(refuses())).toEqual({ carried: false, safari: false });
    expect(() => safariOn(refuses("bake"))).toThrow();
  });
});

describe("the film of the Safari steps", () => {
  it("is asked of the phone, with the guide's address and one of the two languages", async () => {
    const asked: unknown[] = [];
    const phone = {
      available: true,
      later: async (request: unknown) => {
        asked.push(request);
        return { ok: true, error: "" };
      },
    };
    expect(await guideShown(phone, "https://inn.test/extension", "fr")).toBe(true);
    expect(await guideShown(phone, "https://inn.test/extension", "de")).toBe(true);
    expect(asked).toEqual([
      { ask: "guide", url: "https://inn.test/extension", locale: "fr" },
      { ask: "guide", url: "https://inn.test/extension", locale: "en" },
    ]);
  });

  it("opens nothing off the iPhone, or when the phone refuses, so the view opens the link itself", async () => {
    expect(await guideShown(null, "https://inn.test/extension", "en")).toBe(false);
    expect(
      await guideShown({ available: false, later: async () => ({ ok: true }) }, "https://inn.test", "en"),
    ).toBe(false);
    expect(
      await guideShown({ available: true, later: async () => ({ ok: false }) }, "https://inn.test", "en"),
    ).toBe(false);
    const refuses = (code?: string) => ({
      available: true,
      later: async () => {
        throw Object.assign(new Error("no"), { code });
      },
    });
    expect(await guideShown(refuses(), "https://inn.test", "en")).toBe(false);
    await expect(guideShown(refuses("bake"), "https://inn.test", "en")).rejects.toThrow();
  });
});

describe("what the Innkeep is told to start the day's Live Activity", () => {
  const START = "5a".repeat(32);
  const entry = { kind: "today", generation: "g3n", shape: "sh4pe" };

  it("waits for Apple's token and for the app to publish what it draws", () => {
    expect(liveRegistration(null, "en", false)).toBeNull();
    expect(
      liveRegistration({ pushToStartToken: null, pushToStartActivities: [entry] }, "en", false),
    ).toBeNull();
    expect(liveRegistration({ pushToStartToken: START, pushToStartActivities: [] }, "en", false)).toBeNull();
    expect(
      liveRegistration(
        { pushToStartToken: START, pushToStartActivities: [{ ...entry, kind: "other" }] },
        "en",
        false,
      ),
    ).toBeNull();
  });

  it("is Apple's token and what this version draws, in the phone's language", () => {
    expect(
      liveRegistration(
        { pushToStartToken: START, pushToStartActivities: [entry], activities: [] },
        "fr",
        true,
      ),
    ).toEqual({
      startToken: START,
      updateToken: null,
      generation: "g3n",
      shape: "sh4pe",
      layout: 2,
      locale: "fr",
      sandbox: true,
    });
  });

  it("carries the token of the activity on screen, and of no other", () => {
    const facts = (activities: unknown[]) => ({
      pushToStartToken: START,
      pushToStartActivities: [entry],
      activities,
    });
    const on = { id: "a", kind: "today", activityState: "active", token: "7b7b" };
    expect(liveRegistration(facts([on]), "de", false)).toMatchObject({ updateToken: "7b7b", locale: "en" });
    expect(liveRegistration(facts([{ ...on, activityState: "ended" }]), "en", false)?.updateToken).toBeNull();
    expect(liveRegistration(facts([{ ...on, token: null }]), "en", false)?.updateToken).toBeNull();
    expect(liveRegistration(facts([{ ...on, kind: "other" }]), "en", false)?.updateToken).toBeNull();
  });
});

describe("an invitation the Innkeep refused", () => {
  it("is named by the field its answer points at", () => {
    expect(joinRefusal('Check "invitation".')).toBe("invitation");
    expect(joinRefusal('Check "email".')).toBe("taken");
    expect(joinRefusal('Check "password".')).toBe("input");
    expect(joinRefusal("")).toBe("input");
  });
});

describe("countdown", () => {
  const stay = (checkIn: string, checkOut: string, property = "Loft") => ({
    key: `${checkIn}-${property}`,
    property,
    checkIn,
    checkOut,
    nights: 1,
    now: false,
  });

  it("counts the days to the next arrival and lays both stays on a two-week strip", () => {
    const shown = countdown(
      [stay("2026-01-03", "2026-01-06"), stay("2026-01-10", "2026-01-20", "Cabin")],
      "2026-01-01",
    );
    expect(shown.soon).toBe(2);
    expect(shown.leaving).toBe(false);
    expect(shown.soonAt).toBe("Loft");
    expect(shown.strip).toHaveLength(14);
    expect(shown.strip[0]).toEqual({ key: "2026-01-01", label: "1" });
    expect(shown.stays.map((s) => [s.from, s.to])).toEqual([
      [2, 5],
      [9, 14],
    ]);
  });

  it("counts to the departure while guests are staying", () => {
    const shown = countdown([stay("2025-12-30", "2026-01-02")], "2026-01-01");
    expect(shown).toMatchObject({ soon: 1, leaving: true });
    expect(shown.stays[0]).toMatchObject({ from: 0, to: 1 });
  });

  it("has no count without stays", () => {
    expect(countdown([], "2026-01-01").soon).toBe(-1);
  });
});

describe("goodMonth", () => {
  const months = [
    { month: "2025-11", net: -5_000, arrivals: 1 },
    { month: "2025-12", net: 70_000, arrivals: 3 },
    { month: "2026-01", net: 90_000, arrivals: 2 },
    { month: "2026-02", net: 10_000, arrivals: 1 },
  ];
  it("is the last finished month when it made money with guests", () => {
    expect(goodMonth(months, "2026-01")).toBe("2025-12");
  });
  it("is empty when the last finished month lost money or had nobody", () => {
    expect(goodMonth(months, "2025-12")).toBe("");
    expect(goodMonth([{ month: "2025-12", net: 70_000, arrivals: 0 }], "2026-01")).toBe("");
    expect(goodMonth([], "2026-01")).toBe("");
  });
});

describe("the stays a calendar link brought in without a guest name", () => {
  const HOUR = 3_600_000;
  const now = Date.parse("2026-12-22T20:00:00Z");
  const read = (channel: string, hours: number | null, type = "run") => ({
    kind: "reservations",
    channel,
    at: hours == null ? null : now - hours * HOUR,
    action: { type },
  });
  const stay = (more: object) => ({
    source: "airbnb",
    kind: "reservation",
    guestName: "",
    checkIn: "2026-12-24",
    checkOut: "2026-12-26",
    createdAt: now - HOUR,
    ...more,
  });
  const names = (sources: object[], stays: object[]) =>
    missingNames(sources as never, stays as never, now, "2026-12-22");

  it("are counted once their platform has gone unread for 12 hours, or was never read", () => {
    expect(names([read("airbnb", 12)], [stay({})])).toMatchObject({ count: 1, airbnb: true, booking: false });
    expect(names([read("airbnb", null)], [stay({})])).toMatchObject({ count: 1, airbnbAt: 0 });
    expect(names([read("airbnb", 11.9)], [stay({})]).count).toBe(0);
  });

  it("leave out named stays, past ones, other platforms and pages the extension cannot open", () => {
    const old = [read("airbnb", 48), read("booking", 48)];
    expect(names(old, [stay({ guestName: "Ada" })]).count).toBe(0);
    expect(names(old, [stay({ checkOut: "2026-12-22" })]).count).toBe(0);
    expect(names(old, [stay({ source: "direct" })]).count).toBe(0);
    expect(names([read("airbnb", 48, "blocked")], [stay({})]).count).toBe(0);
  });

  it("count a Booking.com closed period only when it appeared after the last read", () => {
    const closed = (hours: number) =>
      stay({ source: "booking", kind: "block", createdAt: now - hours * HOUR });
    expect(names([read("booking", 24)], [closed(2)])).toMatchObject({ count: 1, booking: true });
    expect(names([read("booking", 24)], [closed(48)]).count).toBe(0);
    // Airbnb tells the two apart itself: a night the host closed is never a guest's.
    expect(names([read("airbnb", 24)], [stay({ kind: "block" })]).count).toBe(0);
  });
});

describe("a platform's page, opened in Safari", () => {
  it("is asked of the phone, and refused anywhere else or by a build that does not know how", async () => {
    const asked: unknown[] = [];
    const phone = (answer: unknown) => ({
      available: true,
      later: async (request: unknown) => {
        asked.push(request);
        return answer;
      },
    });
    expect(await pageShown(phone({ ok: true }), "https://www.airbnb.fr/hosting")).toBe(true);
    expect(asked).toEqual([{ ask: "page", url: "https://www.airbnb.fr/hosting" }]);
    expect(await pageShown(phone({ carried: true, seenAt: 0 }), "https://www.airbnb.fr/hosting")).toBe(false);
    expect(await pageShown(null, "https://www.airbnb.fr/hosting")).toBe(false);
  });
});

describe("the calendar links", () => {
  const HOUR = 3_600_000;
  const now = Date.parse("2026-12-22T20:00:00Z");
  const link = (hours: number, more: object = {}) => ({
    kind: "calendar",
    at: now - hours * HOUR,
    state: hours < 0.5 ? "fresh" : "stale",
    action: { type: "sync" },
    ...more,
  });

  it("are late when the oldest goes unread for 12 hours or one fails", () => {
    expect(calendarLinks([link(0.1), link(0.2)], now)).toMatchObject({
      calendarsFresh: true,
      calendarsLate: false,
    });
    expect(calendarLinks([link(0.1), link(3)], now)).toMatchObject({
      calendarsFresh: false,
      calendarsLate: false,
    });
    expect(calendarLinks([link(0.1), link(12)], now)).toMatchObject({ calendarsLate: true });
    expect(calendarLinks([link(0.1, { error: "404", state: "stale" })], now)).toMatchObject({
      calendarsLate: true,
    });
  });

  it("have nothing to say of a place without a link", () => {
    expect(calendarLinks([link(99, { action: { type: "blocked" } })], now)).toEqual({
      calendarsFresh: false,
      calendarsLate: false,
      calendarsAt: 0,
    });
  });
});
