// Keeps every full-screen page of the iPhone app clear of the status bar, the Dynamic Island and
// the home indicator. In December 2026 the notifications step of the first steps sized itself with
// min-height="100%", which iOS resolves against the whole screen rather than the safe area: its
// button fell under the home indicator, and overflow hidden hid it. The rules are in
// mobile/docs/EXACT.md, "Safe areas"; this test fails as soon as a screen skips them.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../app.contract"), "utf8");

type Line = { n: number; indent: number; text: string };

// The contract's lines, comments and blank lines left out, with their indentation.
export function contractLines(text: string): Line[] {
  return text
    .split("\n")
    .map((raw, i) => ({ n: i + 1, indent: raw.length - raw.trimStart().length, text: raw.trim() }))
    .filter((l) => l.text !== "" && !l.text.startsWith("//"));
}

// A line and everything indented under it.
export function subtree(lines: Line[], at: number): Line[] {
  const head = lines[at];
  const out = [head];
  for (let i = at + 1; i < lines.length && lines[i].indent > head.indent; i++) out.push(lines[i]);
  return out;
}

// A node's line with its attribute lines (the deeper lines that go on with `name=`).
function withAttributes(lines: Line[], at: number): string {
  let text = lines[at].text;
  for (
    let i = at + 1;
    i < lines.length && lines[i].indent > lines[at].indent && /^-?[\w-]+=/.test(lines[i].text);
    i++
  )
    text += ` ${lines[i].text}`;
  return text;
}

// The component each line belongs to.
function componentOf(lines: Line[], at: number): string {
  for (let i = at; i >= 0; i--) {
    const m = /^component (\w+)/.exec(lines[i].text);
    if (lines[i].indent === 0 && m) return m[1];
  }
  return "";
}

// Lengths iOS resolves against the whole screen, not the safe area the page is laid out in.
// (height="100%" on a child filling a fixed box, such as an image in its frame, stays allowed.)
const SCREEN_SIZED = /\b(min-height|height|max-height)=("100%"|100%|"\d+[dsl]?vh"|"calc\([^"]*\d+[dsl]?vh)/;

// The full-screen pages drawn over the app in App's view (`position="absolute" inset=0` under `main`),
// by testId, and how each keeps clear of the safe areas. A new page fails until it is added here:
// - "full": its component is laid out by FullScreen (pinned buttons, fits one screen);
// - "scroll": a `scroll` whose content pads by the bottom inset (a native scroller clears the bands);
// - "centered": a short centred message, far from both edges.
const PAGES: Record<string, { kind: "full" | "scroll" | "centered"; component?: string }> = {
  locked: { kind: "centered" },
  setup: { kind: "scroll" },
  notify: { kind: "full", component: "NotifyAsk" },
  trial: { kind: "full", component: "TrialOffer" },
  paywall: { kind: "scroll", component: "Paywall" },
  "signing-out": { kind: "centered" },
};

describe("safe areas on the iPhone", () => {
  const lines = contractLines(source);

  it("no box takes its height from the whole screen", () => {
    const found = lines
      .filter((l) => SCREEN_SIZED.test(l.text))
      .filter((l) => !/(^|\s)height="100%"/.test(l.text) || /min-height="100%"/.test(l.text))
      .map((l) => `line ${l.n}: ${l.text}`);
    expect(found).toEqual([]);
  });

  it("reads the safe area with var(--exact-safe-area-inset-*), never env()", () => {
    // env(safe-area-inset-*) is the document's inset: 0 on a native host under viewport-fit auto.
    expect(lines.filter((l) => l.text.includes("env(safe-area-inset-")).map((l) => `line ${l.n}`)).toEqual(
      [],
    );
  });

  it("only FullScreen clips a page's height, so no other box can hide a button below the screen", () => {
    const clipping = lines
      .map((l, i) => ({ l, c: componentOf(lines, i) }))
      .filter(({ l }) => /overflow-y=.*"hidden"/.test(l.text))
      .filter(({ c }) => c !== "FullScreen")
      .map(({ l, c }) => `${c} line ${l.n}`);
    expect(clipping).toEqual([]);
  });

  it("FullScreen grows from the screen and pads by both insets", () => {
    const at = lines.findIndex((l) => l.text === "component FullScreen");
    expect(at).toBeGreaterThanOrEqual(0);
    const body = subtree(lines, at)
      .map((l) => l.text)
      .join("\n");
    expect(body).toContain('flex="1 0 auto"');
    expect(body).toContain("var(--exact-safe-area-inset-top)");
    expect(body).toContain("var(--exact-safe-area-inset-bottom)");
    expect(body).toContain("children");
  });

  it("every page over the app is known and keeps clear of both edges", () => {
    const main = lines.findIndex(
      (l) => l.text.startsWith("main ") && componentOf(lines, lines.indexOf(l)) === "App",
    );
    expect(main).toBeGreaterThanOrEqual(0);
    const mainTree = subtree(lines, main);
    // The pages are the boxes each `if` right under `main` draws over the whole app.
    const top = mainTree[0].indent;
    const pages = mainTree
      .map((l, i) => ({ l: { ...l, text: withAttributes(mainTree, i) }, i }))
      .filter(
        ({ l }) =>
          l.indent === top + 4 && mainTree.some((p) => p.indent === top + 2 && p.text.startsWith("if ")),
      )
      .filter(({ l }) => l.text.includes('position="absolute" inset=0') && /testId="([\w-]+)"/.test(l.text));
    const seen = pages.map(({ l }) => /testId="([\w-]+)"/.exec(l.text)?.[1] ?? "");
    expect(seen.sort()).toEqual(Object.keys(PAGES).sort());

    for (const { l, i } of pages) {
      const id = /testId="([\w-]+)"/.exec(l.text)?.[1] ?? "";
      const page = PAGES[id];
      const tree = subtree(mainTree, i);
      const text = tree.map((t) => t.text).join("\n");
      if (page.kind === "centered") {
        expect(l.text, id).toContain('justify-content="center"');
        continue;
      }
      // The page's content: inline, or the component it draws.
      let content = text;
      if (page.component) {
        expect(text, id).toContain(`${page.component}(`);
        const at = lines.findIndex((c) => c.text === `component ${page.component}`);
        content = subtree(lines, at)
          .map((c) => c.text)
          .join("\n");
      }
      if (page.kind === "full") {
        expect(content, id).toMatch(/\bFullScreen\(/);
      } else {
        expect(content, id).toMatch(/^scroll\b/m);
        expect(content, id).toContain("var(--exact-safe-area-inset-bottom)");
      }
    }
  });

  it("a route that takes its safe area pads by the top and bottom insets itself", () => {
    const routes = lines
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => l.text.includes('-exact-safe-area-ignore="container'));
    expect(routes.length).toBeGreaterThan(0);
    for (const { l, i } of routes) {
      const text = subtree(lines, i)
        .map((t) => t.text)
        .join("\n");
      const ignored = /-exact-safe-area-ignore="container([^"]*)"/.exec(l.text)?.[1].trim() ?? "";
      const edges =
        ignored === ""
          ? ["top", "bottom"]
          : ignored.split(/\s+/).filter((e) => e === "top" || e === "bottom");
      for (const edge of edges)
        expect(text, `line ${l.n} (${edge})`).toContain(`var(--exact-safe-area-inset-${edge})`);
    }
  });
});
