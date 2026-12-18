import { createHmac } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, listings, properties } from "../../src/db";
import { rawEmail } from "../../src/features/messages/fixtures";
import { server } from "./app";
import { signedUp } from "./testing";

const ORIGIN = "http://innkeep.test";
const SECRET = "the mail service's secret";
const call = async (path: string, init?: RequestInit) => await server.request(`${ORIGIN}${path}`, init);

let session = "";
let address = "";

beforeAll(async () => {
  process.env.INBOUND_EMAIL_DOMAIN = "in.innkeep.test";
  process.env.INBOUND_EMAIL_SECRET = SECRET;
  session = (await signedUp()).cookie;
  const db = getDb();
  const [flat] = await db
    .insert(properties)
    .values({ name: "T2", icalToken: "t2", createdAt: 0 })
    .returning();
  await db.insert(listings).values({ propertyId: flat.id, channel: "airbnb", externalId: "9876543210" });
  const inbox = await call("/api/app/messages", { headers: { cookie: session } }).then((r: Response) =>
    r.json(),
  );
  address = inbox.setup.address;
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.REPLY_FROM_EMAIL;
  process.env.INBOUND_EMAIL_DOMAIN = "in.innkeep.test";
  process.env.INBOUND_EMAIL_SECRET = SECRET;
});

const forward = (to: string, token = SECRET) =>
  call(`/api/inbound/email?to=${encodeURIComponent(to)}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "message/rfc822" },
    body: rawEmail(),
  });

describe("guest messages by email", () => {
  it("gives the signed-in host their own address", () => {
    expect(address).toMatch(/^m\d+-[0-9a-f]{20}@in\.innkeep\.test$/);
  });

  it("is off until configured, and refuses a wrong secret or address", async () => {
    process.env.INBOUND_EMAIL_SECRET = "";
    expect((await forward(address)).status).toBe(503);
    process.env.INBOUND_EMAIL_SECRET = SECRET;
    expect((await forward(address, "a guess")).status).toBe(401);
    expect((await forward(address.replace(/-[0-9a-f]{4}/, "-0000"))).status).toBe(404);
  });

  it("shows a forwarded guest message in the host's conversations, and keeps a reply", async () => {
    expect(await (await forward(address)).json()).toMatchObject({ kind: "message", added: 1 });
    const list = await call("/api/app/messages", { headers: { cookie: session } }).then((r: Response) =>
      r.json(),
    );
    expect(list.conversations).toMatchObject([
      { guestName: "Clara", propertyName: "T2", checkIn: "2027-01-10", unread: 1, last: { direction: "in" } },
    ]);
    const id = list.conversations[0].id;

    const reply = await call(`/api/app/messages/${id}/replies`, {
      method: "POST",
      headers: { cookie: session, "content-type": "application/json" },
      body: JSON.stringify({ body: "Yes, of course." }),
    });
    expect(await reply.json()).toEqual({ sent: false, replyTo: "abc123@reply.airbnb.com" });
    const thread = await call(`/api/app/messages/${id}`, { headers: { cookie: session } }).then(
      (r: Response) => r.json(),
    );
    expect(thread.unread).toBe(0);
    expect(
      thread.messages.map((m: { direction: string; delivery: string }) => [m.direction, m.delivery]),
    ).toEqual([
      ["in", "delivered"],
      ["out", "email"],
    ]);
  });

  it("sends the reply itself through Resend when REPLY_FROM_EMAIL is set", async () => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.REPLY_FROM_EMAIL = "Innkeep <messages@innkeep.test>";
    const list = await call("/api/app/messages", { headers: { cookie: session } }).then((r: Response) =>
      r.json(),
    );
    const id = list.conversations[0].id;
    const thread = () =>
      call(`/api/app/messages/${id}`, { headers: { cookie: session } }).then((r: Response) => r.json());
    expect((await thread()).sendsReplies).toBe(true);
    const reply = (text: string) =>
      call(`/api/app/messages/${id}/replies`, {
        method: "POST",
        headers: { cookie: session, "content-type": "application/json" },
        body: JSON.stringify({ body: text }),
      });

    // Resend refuses it: an error, and nothing kept, so the host can send it again.
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ message: "Domain not verified" }, { status: 403 })),
    );
    const refused = await reply("The bus stops at the door.");
    expect(refused.status).toBe(502);
    expect((await thread()).messages).toHaveLength(2);

    const fetcher = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ id: "email_1" }));
    vi.stubGlobal("fetch", fetcher);
    const sent = await reply("The bus stops at the door.");
    expect(await sent.json()).toEqual({ sent: true });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    expect(JSON.parse(String(init.body))).toEqual({
      from: "Innkeep <messages@innkeep.test>",
      to: ["abc123@reply.airbnb.com"],
      reply_to: address,
      subject: "Re: Clara",
      text: "The bus stops at the door.",
    });
    const after = await thread();
    expect(after.messages.at(-1)).toMatchObject({ direction: "out", delivery: "sent" });
  });

  it("checks Resend's signature before reading anything", async () => {
    process.env.RESEND_WEBHOOK_SECRET = `whsec_${Buffer.from("key").toString("base64")}`;
    process.env.RESEND_API_KEY = "re_test";
    const body = JSON.stringify({ type: "email.received", data: { email_id: "e1" } });
    const fetcher = vi.fn(async () =>
      Response.json({
        from: "news@example.com",
        received_for: [address],
        subject: "Hi",
        text: "Hello",
        headers: {},
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    const unsigned = await call("/api/inbound/resend", { method: "POST", body });
    expect(unsigned.status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled();

    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = `v1,${createHmac("sha256", "key").update(`msg_1.${timestamp}.${body}`).digest("base64")}`;
    const signed = await call("/api/inbound/resend", {
      method: "POST",
      headers: { "svix-id": "msg_1", "svix-timestamp": timestamp, "svix-signature": signature },
      body,
    });
    expect(await signed.json()).toMatchObject({ kind: "ignored" });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
