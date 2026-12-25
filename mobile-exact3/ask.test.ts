import { describe, expect, it } from "vitest";
import { cleaningAsk, smsLink } from "./innkeep";

describe("the request to the cleaner", () => {
  it("names the place, the day and the time, in French, and no guest", () => {
    expect(
      cleaningAsk({ cleaner: "Sandrine", place: "T2", date: "2027-01-31", from: "10:00", until: "" }, "fr"),
    ).toBe(
      "Bonjour Sandrine,\n\nPouvez-vous me confirmer qu’il vous est possible de faire le ménage le dimanche 31 janvier, à partir de 10 h, dans le logement T2 ?\n\nMerci !",
    );
  });

  it("gives the window when the next guests arrive the same day, in English", () => {
    expect(
      cleaningAsk({ cleaner: "", place: "Loft", date: "2027-01-31", from: "11:00", until: "16:30" }, "en"),
    ).toBe(
      "Hello,\n\nCould you confirm that you can clean Loft on Sunday 31 January, between 11:00 and 16:30?\n\nThank you!",
    );
  });

  it("writes 10:30 as 10 h 30 in French", () => {
    expect(
      cleaningAsk({ cleaner: "", place: "T2", date: "2027-02-01", from: "10:30", until: "15:00" }, "fr"),
    ).toContain("entre 10 h 30 et 15 h");
  });

  it("opens Messages on the cleaner's number, or on nobody yet", () => {
    expect(smsLink("+33 6 12-34", "a b?")).toBe("sms:+3361234&body=a%20b%3F");
    expect(smsLink("", "Hi")).toBe("sms:&body=Hi");
  });
});
