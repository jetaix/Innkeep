import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "./messages";
import { french, frenchSpaces } from "./typography";

const NARROW = " ";
const NBSP = " ";

describe("frenchSpaces", () => {
  it("keeps : ; ? ! and « » with the word before them", () => {
    expect(frenchSpaces("Supprimer ce séjour ?")).toBe(`Supprimer ce séjour${NARROW}?`);
    expect(frenchSpaces("Merci !")).toBe(`Merci${NARROW}!`);
    expect(frenchSpaces("Adresse : 3 rue")).toBe(`Adresse${NBSP}: 3 rue`);
    expect(frenchSpaces("un ; deux")).toBe(`un${NARROW}; deux`);
    expect(frenchSpaces("« Connected »")).toBe(`«${NBSP}Connected${NBSP}»`);
  });

  it("leaves addresses, times and code alone", () => {
    expect(frenchSpaces("https://innkeep.club")).toBe("https://innkeep.club");
    expect(frenchSpaces("10:30")).toBe("10:30");
    expect(frenchSpaces("Authorization: Bearer")).toBe("Authorization: Bearer");
  });
});

describe("french", () => {
  it("reaches strings inside groups, lists and the sentences functions build", () => {
    const words = french({ a: "Oui ?", list: ["Non !"], say: (n: number) => `${n} nuit : libre` });
    expect(words.a).toBe(`Oui${NARROW}?`);
    expect(words.list[0]).toBe(`Non${NARROW}!`);
    expect(words.say(1)).toBe(`1 nuit${NBSP}: libre`);
  });
});

/** Every string a French message holds, functions called with sample values. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (typeof value === "function") {
    try {
      strings(value(...Array.from({ length: value.length }, () => "x")), out);
    } catch {
      // A builder that needs real values (a list, a record) is checked by its own tests.
    }
  } else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, out);
  return out;
}

// docs/FRENCH.md, "Typography": these apply to every French string the host reads.
const RULES: [string, RegExp][] = [
  ["a straight apostrophe (use ’)", /[a-zà-ÿ]'[a-zà-ÿ]/i],
  ["three dots (use …)", /\.\.\./],
  ["a breakable space before : ; ? !", /\S [?!;:](\s|$)/],
  ["English quotes (use « »)", /"[^"]+"/],
];

describe("French text follows docs/FRENCH.md", () => {
  it("in the web app and site", () => {
    const text = strings(MESSAGES.fr).filter((s) => !s.includes("\n")); // prompts for an assistant, kept as written
    for (const [rule, pattern] of RULES) {
      expect(
        text.filter((s) => pattern.test(s)),
        rule,
      ).toEqual([]);
    }
  });

  it("in the iPhone app", () => {
    const fr: Record<string, string> = JSON.parse(readFileSync("mobile/strings/fr.json", "utf8"));
    const text = Object.values(fr);
    for (const [rule, pattern] of RULES) {
      expect(
        text.filter((s) => pattern.test(s)),
        rule,
      ).toEqual([]);
    }
  });
});
