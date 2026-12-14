import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

/**
 * Run with `e2e.clerk.config.ts`: the app has Clerk's development keys, so
 * /login shows Clerk's form. The user exists in Clerk's development instance;
 * a `+clerk_test` address gets no email, and its code is always 424242.
 */
const HOST = "e2e+clerk_test@innkeep.club";
const CODE = "424242";

describe("signing in with Clerk", () => {
  test("a host who signs in lands on the overview, not the landing page", async ({
    app,
    screen,
    browser,
  }) => {
    await app.open("/login");
    await screen.getByLabel("Email address").fill(HOST);
    await screen.getByRole("button", "Continue").tap();
    await screen
      .getByLabel(/verification code/i)
      .first()
      .pressSequentially(CODE);

    await expect(browser).toHaveURL("/overview");
    await expect(screen.getByRole("button", /^Account/)).toBeVisible();
  });
});

/**
 * Runs in the page: what of Clerk's form breaks the door, as a list (empty
 * when nothing does): a control cut off by Clerk's frame, or a footer panel
 * of its own colour. The types are spelled out because the tests are checked
 * without the browser's own.
 */
function brokenLayout(): string[] {
  type Box = { left: number; right: number; top: number; bottom: number };
  type Element = { className: string; getBoundingClientRect(): Box };
  const page = globalThis as unknown as {
    document: { querySelector(s: string): Element | null; querySelectorAll(s: string): Element[] };
    getComputedStyle(e: Element): { overflow: string; backgroundColor: string };
  };
  const frame = page.document.querySelector(".cl-cardBox");
  if (!frame) return ["no form"];
  const broken: string[] = [];
  if (page.getComputedStyle(frame).overflow === "hidden")
    broken.push("the form's frame cuts what overflows it");
  const edge = frame.getBoundingClientRect();
  for (const control of page.document.querySelectorAll(".cl-button, .cl-formFieldInput")) {
    const box = control.getBoundingClientRect();
    if (box.left < edge.left - 0.5 || box.right > edge.right + 0.5)
      broken.push(`${control.className} sticks out`);
  }
  const footer = page.document.querySelector(".cl-footer");
  const ground = footer && page.getComputedStyle(footer).backgroundColor;
  if (ground && ground !== "rgba(0, 0, 0, 0)") broken.push(`the footer has a panel of its own (${ground})`);
  return broken;
}

describe("Clerk's form inside the door", () => {
  for (const width of [390, 1280]) {
    test(`nothing is cut off and the footer has no panel of its own at ${width} px`, async ({
      app,
      screen,
      browser,
    }) => {
      await browser.setViewport({ width, height: 900 });
      await app.open("/login");
      await screen.getByLabel("Email address").waitFor();
      await expect.poll(() => browser.evaluate(brokenLayout)).toEqual([]);

      await screen.getByLabel("Email address").fill(HOST);
      await screen.getByRole("button", "Continue").tap();
      await screen
        .getByLabel(/verification code/i)
        .first()
        .waitFor();
      await expect.poll(() => browser.evaluate(brokenLayout)).toEqual([]);
    });
  }
});
