import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

const ADDRESS = "m1-0123456789abcdef0123@in.innkeep.test";
const NOW = Date.now();

/** One conversation as `/messages` answers it, a guest's message translated by Airbnb. */
const conversation = {
  id: 7,
  source: "airbnb",
  guestName: "Clara",
  propertyName: "Canal Loft",
  checkIn: "2099-01-10",
  checkOut: "2099-01-13",
  unread: 1,
  lastMessageAt: NOW,
  last: { body: "Hi! Can we drop the bags at noon?", direction: "in" },
};
const thread = {
  ...conversation,
  replyTo: "abc123@reply.airbnb.com",
  reservationId: null,
  externalThreadId: "1234567890",
  messages: [
    {
      id: 1,
      direction: "in",
      author: "Clara",
      body: "Hi! Can we drop the bags at noon?",
      original: "Hallo! Können wir die Taschen um 12 Uhr abstellen?",
      delivery: "delivered",
      sentAt: NOW,
    },
  ],
};

const inbox =
  (answer: { conversations: unknown[]; setup: Record<string, unknown> }) => async (route: WebRoute) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(answer) });

describe("messages", { session: "host" }, () => {
  test("an Innkeep that receives no email says how to switch it on", async ({ app, screen, browser }) => {
    await browser.route(
      "**/api/app/messages",
      inbox({ conversations: [], setup: { enabled: false, address: null, confirmation: null } }),
    );
    await app.open("/messages");

    await expect(screen.getByRole("heading", "Forward your Airbnb emails")).toBeVisible();
    await expect(screen.getByText(/^This Innkeep does not receive emails/)).toBeVisible();
  });

  test("before the first message: the host's address and Gmail's confirmation code", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route(
      "**/api/app/messages",
      inbox({
        conversations: [],
        setup: {
          enabled: true,
          address: ADDRESS,
          confirmation: { code: "123456789", link: null, mailbox: "host@gmail.com", at: NOW },
        },
      }),
    );
    await app.open("/messages");

    await expect(screen.getByText(ADDRESS)).toBeVisible();
    await expect(screen.getByText("123456789")).toBeVisible();
    await expect(screen.getByRole("heading", "No messages yet")).toBeVisible();
  });

  test("when Gmail sends only an approval link, the setup shows it as a button", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route(
      "**/api/app/messages",
      inbox({
        conversations: [],
        setup: {
          enabled: true,
          address: ADDRESS,
          confirmation: {
            code: null,
            link: "https://mail-settings.google.com/mail/vf-abc",
            mailbox: "host@gmail.com",
            at: NOW,
          },
        },
      }),
    );
    await app.open("/messages");

    await expect(screen.getByRole("link", "Approve forwarding")).toBeVisible();
    await expect(screen.getByText("For host@gmail.com")).toBeVisible();
  });

  test("a conversation opens with the stay, Airbnb's original, and a reply box", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route(
      "**/api/app/messages",
      inbox({
        conversations: [conversation],
        setup: { enabled: true, address: ADDRESS, confirmation: null },
      }),
    );
    await browser.route("**/api/app/messages/7", async (route: WebRoute) => route.fulfill({ json: thread }));
    await browser.route("**/api/app/messages/7/read", async (route: WebRoute) =>
      route.fulfill({ json: { ok: true } }),
    );
    await app.open("/messages");

    await screen.getByRole("link", /Clara/).tap();
    await screen.getByText("Translated by Airbnb").tap();

    await expect(screen.getByText("Hallo! Können wir die Taschen um 12 Uhr abstellen?")).toBeVisible();
    await expect(screen.getByText(/^Canal Loft · /)).toBeVisible();
    await expect(screen.getByLabel("Reply to Clara")).toBeVisible();
    await expect(screen.getByRole("link", "Open on Airbnb")).toHaveAttribute(
      "href",
      "https://www.airbnb.com/hosting/thread/1234567890",
    );
  });
});
