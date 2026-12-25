import { afterEach, describe, expect, it, vi } from "vitest";
import { checkSignInCode, sendSignInCode } from "./innkeep";

// The e-mail code sign-in on the hosted Innkeep: Clerk's own API, then Innkeep's handoff. The
// Contract tests answer these two sources directly, so the exchange itself is checked here.

type Answer = { status: number; body: unknown; headers?: Record<string, string> };

/** Clerk and the hosted Innkeep, answering by path (the longest match wins), and what was asked. */
function servers(answers: Record<string, Answer>) {
  const asked: { url: string; body: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: { body?: string }) => {
      asked.push({ url: String(url), body: String(init?.body ?? "") });
      const path = Object.keys(answers)
        .filter((p) => String(url).includes(p))
        .sort((a, b) => b.length - a.length)[0];
      const answer = path ? answers[path] : { status: 404, body: {} };
      return new Response(JSON.stringify(answer.body), {
        status: answer.status,
        headers: { "content-type": "application/json", ...answer.headers },
      });
    }),
  );
  return asked;
}

const sendCode = sendSignInCode as unknown as (email: string) => Promise<Record<string, unknown>>;
const checkCode = checkSignInCode as unknown as (
  attempt: string,
  code: string,
) => Promise<Record<string, unknown>>;

const SIGN_IN: Record<string, Answer> = {
  "/v1/client/sign_ins?": {
    status: 200,
    headers: { authorization: "d3v1c3" },
    body: {
      response: {
        id: "sia_1",
        status: "needs_first_factor",
        supported_first_factors: [{ strategy: "email_code", email_address_id: "idn_1" }],
      },
    },
  },
  "/v1/client/sign_ins/sia_1/prepare_first_factor": {
    status: 200,
    body: { response: { id: "sia_1", status: "needs_first_factor" } },
  },
  "/v1/client/sessions/sess_1/tokens": { status: 200, body: { object: "token", jwt: "j.w.t" } },
  "/api/app/session/clerk/handoff": { status: 200, body: { ok: true, code: "c0d3" } },
  "/api/app/session/clerk/redeem": { status: 200, body: { ok: true, role: "admin", token: "s3ss10n" } },
};

describe("signing in with a code sent by e-mail", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the code to a known address, and keeps Clerk's device for the next step", async () => {
    const asked = servers(SIGN_IN);
    const sent = await sendCode(" ada@inn.test ");
    expect(sent.ok).toBe(true);
    expect(JSON.parse(String(sent.attempt))).toEqual({ kind: "in", id: "sia_1", device: "d3v1c3" });
    expect(asked.map((a) => new URL(a.url).pathname)).toEqual([
      "/v1/client/sign_ins",
      "/v1/client/sign_ins/sia_1/prepare_first_factor",
    ]);
  });

  it("refuses a wrong code in words, then signs in to the hosted Innkeep with the right one", async () => {
    servers({
      ...SIGN_IN,
      "/v1/client/sign_ins/sia_1/attempt_first_factor": {
        status: 422,
        body: { errors: [{ code: "form_code_incorrect" }] },
      },
    });
    const attempt = JSON.stringify({ kind: "in", id: "sia_1", device: "d3v1c3" });
    expect(await checkCode(attempt, "000000")).toMatchObject({ ok: false, error: "code" });

    servers({
      ...SIGN_IN,
      "/v1/client/sign_ins/sia_1/attempt_first_factor": {
        status: 200,
        body: { response: { id: "sia_1", status: "complete", created_session_id: "sess_1" } },
      },
    });
    expect(await checkCode(attempt, "123456")).toEqual({
      ok: true,
      error: "",
      server: "https://www.innkeep.club",
      role: "admin",
    });
  });

  it("makes the account when Clerk does not know the address", async () => {
    const asked = servers({
      "/v1/client/sign_ins?": { status: 422, body: { errors: [{ code: "form_identifier_not_found" }] } },
      "/v1/client/sign_ups?": {
        status: 200,
        body: { response: { id: "sua_1", status: "missing_requirements" } },
      },
      "/v1/client/sign_ups/sua_1/prepare_verification": {
        status: 200,
        body: { response: { id: "sua_1", status: "missing_requirements" } },
      },
    });
    const sent = await sendCode("new@inn.test");
    expect(sent.ok).toBe(true);
    expect(JSON.parse(String(sent.attempt))).toMatchObject({ kind: "up", id: "sua_1" });
    expect(asked.map((a) => new URL(a.url).pathname)).toContain("/v1/client/sign_ups");
  });

  it("refuses something that is not an e-mail address before anything is sent", async () => {
    const asked = servers({});
    expect(await sendCode("not an address")).toEqual({ ok: false, error: "email", attempt: "" });
    expect(asked).toEqual([]);
  });
});
