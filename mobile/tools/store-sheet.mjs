/**
 * What App Store Connect is given for one version of the iPhone app, as a
 * page kept in the repository: `releases/<version>.md`, written from
 * `store.config.json` by `bun run release` and committed with the version, so
 * each release's pull request shows its listing and the folder keeps the
 * history of them. `store-sheet.test.ts` fails when the page of the current
 * version no longer matches `store.config.json`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const LANGUAGES = { "en-US": "English (U.S.)", "fr-FR": "French (France)" };

/** Apple's limits, in characters. */
const LIMITS = {
  title: 30,
  subtitle: 30,
  promoText: 170,
  releaseNotes: 4000,
  keywords: 100,
  description: 4000,
};

function block(label, text, limit) {
  const count = limit ? ` (${[...text].length}/${limit})` : "";
  return [`**${label}**${count}`, "", "```text", text, "```", ""];
}

/** A table with its columns aligned, as Biome formats Markdown. */
function table(rows) {
  const widths = rows[0].map((_, at) => Math.max(3, ...rows.map((row) => [...row[at]].length)));
  const line = (cells) => `| ${cells.map((cell, at) => cell.padEnd(widths[at])).join(" | ")} |`;
  return [line(rows[0]), line(widths.map((width) => "-".repeat(width))), ...rows.slice(1).map(line)];
}

/** The page for `store`, the parsed `store.config.json`. */
export function storeSheet(store) {
  const apple = store.apple;
  const lines = [
    `# Innkeep for iPhone ${apple.version}: App Store listing`,
    "",
    "What App Store Connect is given for this version, written from `store.config.json` by",
    "`bun run release`; do not edit it by hand. `docs/APP-STORE.md` covers what is set once",
    "per app (privacy, age rating, review information).",
    "",
    ...table([
      ["Field", "Value"],
      ["Version", apple.version],
      ["Categories", apple.categories.join(", ")],
      ["Copyright", apple.copyright],
      [
        "Release",
        apple.release.automaticRelease ? "Automatically, after approval" : "Manually, after approval",
      ],
      ["Phased release", apple.release.phasedRelease ? "Yes" : "No"],
    ]),
    "",
  ];
  for (const [code, name] of Object.entries(LANGUAGES)) {
    const info = apple.info[code];
    if (!info) continue;
    lines.push(
      `## ${name}`,
      "",
      ...block("Name", info.title, LIMITS.title),
      ...block("Subtitle", info.subtitle, LIMITS.subtitle),
      ...block("Promotional text", info.promoText, LIMITS.promoText),
      ...block("What's new in this version", info.releaseNotes, LIMITS.releaseNotes),
      ...block("Keywords", info.keywords.join(","), LIMITS.keywords),
      ...block("Description", info.description, LIMITS.description),
      ...table([
        ["Link", "Address"],
        ["Support", info.supportUrl],
        ["Marketing", info.marketingUrl],
        ["Privacy policy", info.privacyPolicyUrl],
      ]),
      "",
    );
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

/** Where the page of `version` lives, from the `mobile` folder. */
export function sheetPath(here, version) {
  return path.join(here, "releases", `${version}.md`);
}

/** Writes the page of the version `store.config.json` names; true when it changed. */
export function writeStoreSheet(here) {
  const store = JSON.parse(readFileSync(path.join(here, "store.config.json"), "utf8"));
  const file = sheetPath(here, store.apple.version);
  const text = storeSheet(store);
  let before = null;
  try {
    before = readFileSync(file, "utf8");
  } catch {}
  if (before === text) return false;
  writeFileSync(file, text);
  return true;
}
