import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

/** The pages a host opens from a phone. Each must fit 390 px without the page scrolling sideways. */
const pages = [
  ["/overview", "Overview"],
  ["/calendar", "Calendar"],
  ["/reservations", "Reservations"],
  ["/properties", "Properties"],
  ["/cleaning", "Cleaning"],
  ["/revenue", "Revenue"],
  ["/pricing", "Pricing"],
  ["/reviews", "Reviews"],
  ["/suggestions", "Suggestions"],
  ["/settings", "Settings"],
  ["/settings?tab=apps", "Settings"],
] as const;

/**
 * Runs in the page: how far the page itself can be pushed sideways, 0 when
 * nothing sticks out. The types are spelled out because the tests are checked
 * without the browser's own.
 */
function sideways(): number {
  const page = globalThis as unknown as {
    document: { documentElement: { scrollWidth: number } };
    innerWidth: number;
  };
  return page.document.documentElement.scrollWidth - page.innerWidth;
}

describe("on a phone", { session: "host" }, () => {
  for (const [path, title] of pages) {
    test(`${path} fits 390 px without scrolling sideways`, async ({ app, screen, browser }) => {
      await browser.setViewport({ width: 390, height: 844 });
      await app.open(path);
      await screen.getByRole("heading", title, { level: 1 }).waitFor();

      await expect.poll(() => browser.evaluate(sideways)).toBe(0);
    });
  }
});
