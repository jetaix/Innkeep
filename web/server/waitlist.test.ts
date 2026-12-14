import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { appState, getDb } from "../../src/db";
import { sendApprovalEmail } from "../../src/features/access/notify";

const sent = vi.hoisted(() => ({ messages: [] as { text: string; chat: string | null }[], refuse: "" }));
vi.mock("@/lib/telegram", async (original) => ({
  ...(await original<typeof import("../../src/lib/telegram")>()),
  telegramBot: () => Boolean(process.env.TELEGRAM_BOT_TOKEN),
  sendTelegram: async (text: string, chat: string | null) => {
    if (sent.refuse) throw new Error(sent.refuse);
    sent.messages.push({ text, chat });
  },
}));

const { app } = await import("./app");

const call = (method: string, path: string, cookie?: string, body?: unknown) =>
  app.request(`/api/app${path}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

type Waitlist = {
  requests: { id: number; email: string; status: string; locale: string }[];
  email: boolean;
  telegram: boolean;
};

describe("the early access waitlist on the operator's page", () => {
  let cookie = "";
  const emails: { to: string[]; subject: string; text: string }[] = [];

  beforeAll(async () => {
    process.env.ADMIN_USERNAME = "operator";
    process.env.ADMIN_PASSWORD = "a secret";
    process.env.TELEGRAM_BOT_TOKEN = "bot";
    process.env.TELEGRAM_CHAT_ID = "-5540559997";
    process.env.TELEGRAM_LANGUAGE = "fr";
    process.env.APP_URL = "https://innkeep.example/";
    // The group became a supergroup: the cleaning messages already know its new number.
    await getDb()
      .insert(appState)
      .values({ key: "telegram-chat-moved", value: JSON.stringify({ from: "-5540559997", to: "-1009" }) });
    const signedIn = await call("POST", "/admin/session", undefined, {
      username: "operator",
      password: "a secret",
    });
    cookie = signedIn.headers.get("set-cookie")?.split(";")[0] ?? "";
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url !== "https://api.resend.com/emails") throw new Error(`Unexpected ${url}`);
      emails.push(JSON.parse(String(init.body)));
      return Response.json({ id: "email" });
    });
  });
  beforeEach(() => {
    sent.messages.length = 0;
    sent.refuse = "";
    emails.length = 0;
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    for (const name of [
      "ADMIN_USERNAME",
      "ADMIN_PASSWORD",
      "TELEGRAM_BOT_TOKEN",
      "TELEGRAM_CHAT_ID",
      "TELEGRAM_LANGUAGE",
      "APP_URL",
      "RESEND_API_KEY",
      "RESEND_SEND_API_KEY",
      "EMAIL_FROM",
    ]) {
      delete process.env[name];
    }
  });

  it("alerts the chat the group moved to, with a link to approve", async () => {
    const asked = await call("POST", "/access", undefined, { email: "Camille@Example.com", locale: "fr" });
    expect(await asked.json()).toMatchObject({ status: "sent" });
    expect(sent.messages).toHaveLength(1);
    expect(sent.messages[0]?.chat).toBe("-1009");
    expect(sent.messages[0]?.text).toContain("camille@example.com");
    expect(sent.messages[0]?.text).toContain("https://innkeep.example/admin");
  });

  it("logs a refused alert instead of hiding it, and still keeps the request", async () => {
    sent.refuse = "Bad Request: chat not found";
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const asked = await call("POST", "/access", undefined, { email: "lou@example.com", locale: "en" });
    expect(await asked.json()).toMatchObject({ status: "sent" });
    expect(logged).toHaveBeenCalledWith("[access] Telegram alert failed: Bad Request: chat not found");
    logged.mockRestore();
  });

  it("is closed to anyone not signed in as the operator", async () => {
    expect((await call("GET", "/admin/access-requests")).status).toBe(401);
    expect((await call("PUT", "/admin/access-requests/1")).status).toBe(401);
    expect((await call("POST", "/admin/access-requests", undefined, { email: "a@b.co" })).status).toBe(401);
    expect((await call("DELETE", "/admin/access-requests/1")).status).toBe(401);
    expect((await call("POST", "/admin/telegram-test")).status).toBe(401);
  });

  it("approves without email until email is set up", async () => {
    const list = (await (await call("GET", "/admin/access-requests", cookie)).json()) as Waitlist;
    expect(list.email).toBe(false);
    expect(list.telegram).toBe(true);
    const camille = list.requests.find((request) => request.email === "camille@example.com");
    expect(camille).toMatchObject({ status: "pending", locale: "fr" });
    const approved = await call("PUT", `/admin/access-requests/${camille?.id}`, cookie);
    expect(await approved.json()).toEqual({ email: "off", error: null });
    expect(emails).toHaveLength(0);
    const after = (await (await call("GET", "/admin/access-requests", cookie)).json()) as Waitlist;
    expect(after.requests.find((request) => request.id === camille?.id)?.status).toBe("approved");
    expect((await call("PUT", "/admin/access-requests/99999", cookie)).status).toBe(404);
  });

  it("emails the approved person in the language they asked in", async () => {
    process.env.RESEND_SEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Innkeep <hello@innkeep.example>";
    const list = (await (await call("GET", "/admin/access-requests", cookie)).json()) as Waitlist;
    expect(list.email).toBe(true);
    const lou = list.requests.find((request) => request.email === "lou@example.com");
    const approved = await call("PUT", `/admin/access-requests/${lou?.id}`, cookie);
    expect(await approved.json()).toEqual({ email: "sent", error: null });
    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({
      to: ["lou@example.com"],
      subject: "Your Innkeep account is ready to create",
    });
    expect(emails[0]?.text).toContain("https://innkeep.example/signup");
  });

  it("adds and removes an address by hand", async () => {
    expect((await call("POST", "/admin/access-requests", cookie, { email: "nope" })).status).toBe(400);
    expect(
      (await call("POST", "/admin/access-requests", cookie, { email: "Friend@Example.com" })).status,
    ).toBe(200);
    const list = (await (await call("GET", "/admin/access-requests", cookie)).json()) as Waitlist;
    const friend = list.requests.find((request) => request.email === "friend@example.com");
    expect(friend?.status).toBe("approved");
    expect((await call("DELETE", `/admin/access-requests/${friend?.id}`, cookie)).status).toBe(200);
  });

  it("sends a test alert and answers Telegram's reason when refused", async () => {
    expect(await (await call("POST", "/admin/telegram-test", cookie)).json()).toEqual({
      sent: true,
      error: null,
    });
    expect(sent.messages[0]?.chat).toBe("-1009");
    sent.refuse = "Forbidden: bot was kicked from the supergroup chat";
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await (await call("POST", "/admin/telegram-test", cookie)).json()).toEqual({
      sent: false,
      error: "Forbidden: bot was kicked from the supergroup chat",
    });
    logged.mockRestore();
  });
});

describe("the approval email", () => {
  afterAll(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
  });

  it("is written in French for a request made in French, and says why Resend refused", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Innkeep <hello@innkeep.example>";
    let body: { subject?: string } = {};
    await sendApprovalEmail("a@b.co", "fr", (async (_url: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return Response.json({ id: "x" });
    }) as unknown as typeof fetch);
    expect(body.subject).toBe("Votre compte Innkeep vous attend");
    await expect(
      sendApprovalEmail("a@b.co", "en", (async () =>
        Response.json(
          { message: "The innkeep.club domain is not verified." },
          { status: 403 },
        )) as unknown as typeof fetch),
    ).rejects.toThrow("The innkeep.club domain is not verified.");
  });
});
