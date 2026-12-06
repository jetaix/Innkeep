import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

/** The answer of `/reviews` with nothing read yet, and the extension in the given state. */
const noReviews = (extension: "ready" | "missing") => async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as Record<string, unknown>;
  await route.fulfill({ json: { ...answer, reviews: [], extension } });
};

describe("reviews", { session: "host" }, () => {
  test("nothing read and no extension: one card that says what to do, without empty ratings", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/reviews", noReviews("missing"));
    await app.open("/reviews");

    await expect(screen.getByRole("heading", "No reviews yet")).toBeVisible();
    // Said once, whatever the number of places.
    await expect(screen.getByRole("link", "Connect the browser extension first.")).toHaveCount(1);
    await expect(screen.getByText("No rating read yet")).not.toBeVisible();
  });

  test("nothing read with the extension ready: the card holds the pages to read them from", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/reviews", noReviews("ready"));
    await app.open("/reviews");

    await expect(screen.getByRole("heading", "No reviews yet")).toBeVisible();
    await expect(screen.getByText(/^Press a button below/)).toBeVisible();
    await expect(screen.getByRole("link", "Connect the browser extension first.")).not.toBeVisible();
  });
});
