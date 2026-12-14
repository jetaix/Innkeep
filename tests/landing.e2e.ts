import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

/** The phone widths the public pages are checked at: the smallest iPhone, a common Android, a recent iPhone. */
const widths = [320, 360, 390] as const;

/**
 * Runs in the page: how far the header's last link (the one action) sticks out
 * past the right edge of the window, 0 when it is fully in view. The bar clips
 * what overflows, so the page itself never scrolls sideways: only the link
 * shows it. The types are spelled out because the tests are checked without
 * the browser's own.
 */
function actionOverflow(): number {
  const page = globalThis as unknown as {
    document: { querySelector(selector: string): { getBoundingClientRect(): { right: number } } | null };
    innerWidth: number;
  };
  const action = page.document.querySelector("header nav a:last-of-type");
  return action === null
    ? -1
    : Math.max(0, Math.ceil(action.getBoundingClientRect().right - page.innerWidth));
}

describe("the landing page on a phone", () => {
  for (const width of widths) {
    test(`the header's action fits ${width} px`, async ({ app, screen, browser }) => {
      await browser.setViewport({ width, height: 844 });
      await app.open("/");
      await screen.getByRole("heading", { level: 1 }).waitFor();

      await expect.poll(() => browser.evaluate(actionOverflow)).toBe(0);
    });
  }

  test("the header has no GitHub link", async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open("/");
    await screen.getByRole("heading", { level: 1 }).waitFor();

    await expect(screen.getByRole("banner").getByRole("link", { name: "GitHub" })).toHaveCount(0);
  });

  test("the hero has no laurel badge", async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 320, height: 844 });
    await app.open("/");
    await screen.getByRole("heading", { level: 1 }).waitFor();

    await expect(screen.getByText("no commitment", { exact: true })).toHaveCount(0);
  });

  test("the demo film has a pricing and a reviews scene", async ({ app, screen, browser }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open("/");
    await screen.getByRole("heading", { level: 1 }).waitFor();

    await screen.getByRole("tab", { name: "Your prices, side by side" }).click();
    await expect(screen.getByText("€12 more on Booking.com than on Airbnb")).toBeVisible();
    await screen.getByRole("tab", { name: "What guests say" }).click();
    await expect(screen.getByText("9.2 out of 10")).toBeVisible();
    await expect(screen.getByText("2 reviews without a reply")).toBeVisible();
  });

  test("loans are on the landing page, in the film and in their own panel", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.setViewport({ width: 390, height: 844 });
    await app.open("/");
    await screen.getByRole("heading", { level: 1 }).waitFor();

    await screen.getByRole("tab", { name: "What the month pays" }).click();
    await expect(screen.getByText("Loan repayment")).toBeVisible();
    await expect(screen.getByText("€2,575").first()).toBeVisible();

    const panel = screen.getByRole("heading", { name: "Your loan, in the same sums" });
    await expect(panel).toBeVisible();
    await expect(screen.getByText("€965 a month")).toBeVisible();
    await expect(screen.getByText("Left in November, loan repaid")).toBeVisible();
  });
});
