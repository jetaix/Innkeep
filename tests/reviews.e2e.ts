import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

/** The answer of `/reviews` with nothing read yet, and the extension in the given state. */
const noReviews = (extension: "ready" | "missing") => async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as Record<string, unknown>;
  await route.fulfill({ json: { ...answer, reviews: [], extension } });
};

const review = (id: number, fields: Record<string, unknown>) => ({
  id,
  propertyId: 1,
  externalKey: String(id),
  title: "",
  body: "Lovely flat.",
  negative: "",
  reply: "Thank you!",
  stay: "",
  reviewedOn: "2025-12-29",
  seenAt: Date.now(),
  ...fields,
});

/** Two Airbnb reviews out of 5 and two Booking.com reviews out of 10, read from French pages. */
const someReviews = async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as Record<string, unknown>;
  await route.fulfill({
    json: {
      ...answer,
      extension: "ready",
      reviews: [
        review(1, {
          author: "Claire",
          source: "airbnb",
          rating: 4,
          scale: 5,
          stay: "Séjour d'environ une semaine",
        }),
        review(2, { author: "Paul", source: "airbnb", rating: 5, scale: 5 }),
        review(3, { author: "Marco", source: "booking", rating: 8.4, scale: 10 }),
        review(4, {
          author: "André",
          source: "booking",
          rating: 6,
          scale: 10,
          stay: "4 nuits, décembre 2025, Couple",
        }),
      ],
    },
  });
};

describe("reviews", { session: "host" }, () => {
  test("the rating filter means the same on Airbnb's 5 stars and Booking.com's 10", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/reviews", someReviews);
    await app.open("/reviews");

    await screen.getByRole("link", /^Good/).tap();
    await expect(screen.getByRole("heading", "Claire")).toBeVisible();
    await expect(screen.getByRole("heading", "Marco")).toBeVisible();
    await expect(screen.getByRole("heading", "André")).not.toBeVisible();
    await expect(screen.getByText("Good: Airbnb 4 ★, Booking.com 8 to 8.9.")).toBeVisible();

    // 6 out of 10 is mixed, like 3 stars, not "3 stars" of its own.
    await screen.getByRole("link", /^Mixed/).tap();
    await expect(screen.getByRole("heading", "André")).toBeVisible();
    await expect(screen.getByRole("heading", "Claire")).not.toBeVisible();
  });

  test("the stay is said in the app's language, whatever the page's", async ({ app, screen, browser }) => {
    await browser.route("**/api/app/reviews", someReviews);
    await app.open("/reviews");

    await expect(screen.getByText(/^29 December 2025 · 4 nights in December 2025 · Couple\b/)).toBeVisible();
    await expect(screen.getByText(/^29 December 2025 · Stayed about a week\b/)).toBeVisible();
  });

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
