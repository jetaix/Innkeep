import { describe, expect, it } from "vitest";
import { formEncode, originOf, queryParam } from "./http";
import {
  currency,
  dayMonth,
  dayMonthYear,
  monthYear,
  number,
  percent,
  weekdayDayMonth,
  weekdayDayMonthLong,
} from "./words";

// words.ts writes by hand what Intl wrote before (the iPhone's runtime has none): Node's Intl is
// the reference it must match.
const at = Date.UTC(2026, 11, 7);
const intl = (tag: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(tag, { ...options, timeZone: "UTC" }).format(at);

describe("words", () => {
  it("writes dates as en-GB and fr-FR do", () => {
    for (const [lang, tag] of [
      ["en", "en-GB"],
      ["fr", "fr-FR"],
    ] as const) {
      expect(dayMonthYear(lang, at)).toBe(intl(tag, { day: "numeric", month: "short", year: "numeric" }));
      expect(monthYear(lang, at)).toBe(intl(tag, { month: "long", year: "numeric" }));
      expect(dayMonth(lang, at)).toBe(intl(tag, { day: "numeric", month: "short" }));
      expect(weekdayDayMonthLong(lang, at)).toBe(
        intl(tag, { weekday: "long", day: "numeric", month: "long" }),
      );
      expect(weekdayDayMonth(lang, at)).toBe(intl(tag, { weekday: "short", day: "numeric", month: "short" }));
    }
  });

  it("writes numbers, shares and money as en-GB and fr-FR do", () => {
    for (const [lang, tag] of [
      ["en", "en-GB"],
      ["fr", "fr-FR"],
    ] as const) {
      expect(number(1234567.5, lang)).toBe(new Intl.NumberFormat(tag).format(1234567.5));
      expect(number(4.75, lang)).toBe(new Intl.NumberFormat(tag).format(4.75));
      expect(percent(0.42, lang)).toBe(new Intl.NumberFormat(tag, { style: "percent" }).format(0.42));
      for (const code of ["EUR", "GBP", "USD"])
        for (const [value, digits] of [
          [1234.5, 2],
          [-80, 0],
          [12000, 0],
        ] as const)
          expect(currency(value, code, lang, digits)).toBe(
            new Intl.NumberFormat(tag, {
              style: "currency",
              currency: code,
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
            }).format(value),
          );
    }
  });
});

describe("addresses", () => {
  it("reads an origin as URL does", () => {
    for (const typed of [
      "https://Innkeep.example/x",
      "http://192.168.1.4:8080",
      "https://a.b:443/",
      "https://[::1]:3000/p",
    ])
      expect(originOf(typed)).toBe(new URL(typed).origin);
    expect(originOf("ftp://a.b")).toBeNull();
  });

  it("encodes and reads query parameters as URLSearchParams does", () => {
    const fields = { a: "1 2", "b&": "é=?" };
    expect(formEncode(fields)).toBe(new URLSearchParams(fields).toString());
    expect(queryParam(`app://x/cb?${formEncode(fields)}#h`, "b&")).toBe("é=?");
    expect(queryParam("app://x/cb?a=1", "z")).toBeNull();
  });
});
