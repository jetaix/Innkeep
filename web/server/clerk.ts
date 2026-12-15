import { type Context, Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  type ClerkCheck,
  type ClerkPerson,
  clerkEnabled,
  memberOfClerk,
  openHandoff,
  sealHandoff,
} from "../../src/features/members/clerk";
import { UnverifiedEmailError } from "../../src/features/members/identity";
import { bringOwnerHome, NoAccessError } from "../../src/features/members/mutations";
import { findAccount } from "../../src/features/members/queries";
import { serverSecret } from "../../src/features/members/secret";
import type { Env } from "./env";

/**
 * Signing in with Clerk, on the hosted Innkeep (`src/features/members/clerk.ts`).
 *
 *   POST /api/app/session/clerk          {token}             the browser's Clerk session opens an Innkeep one
 *   POST /api/app/session/clerk/handoff  {token, challenge}  the same, for the iPhone app (its handoff page or its
 *                                                            own Clerk sign-in): a code to take back
 *   POST /api/app/session/clerk/redeem   {code, verifier}    the app trades the code for its session token
 *
 * Off (not found) wherever Clerk's keys are not set.
 */
type Holder = { id: number; passwordHash: string };
type Open = (c: Context, member: Holder) => Promise<void>;
type Guard = <T>(work: () => Promise<T>) => Promise<T>;

const tokenSent = z.object({ token: z.string().min(1).max(8192) });
const handoffSent = tokenSent.extend({ challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const redeemSent = z.object({ code: z.string().min(1).max(512), verifier: z.string().min(43).max(128) });

/** The pages a Clerk token may come from: this Innkeep's address, as set and as asked. */
function origins(c: Context): string[] {
  const asked = new URL(c.req.url);
  const proto = c.req.header("x-forwarded-proto") ?? asked.protocol.replace(":", "");
  const own = `${proto}://${asked.host}`;
  const page = c.req.header("origin");
  // A proxy in front (Vite's, locally) may change the port: the page's own address counts on this host.
  const pageOrigin =
    page && URL.canParse(page) && new URL(page).hostname === asked.hostname ? new URL(page).origin : null;
  const fixed = process.env.APP_URL?.replace(/\/$/, "");
  return [...new Set([fixed, own, pageOrigin].filter((value): value is string => Boolean(value)))];
}

export const clerk = (
  open: Open,
  token: (member: Holder) => Promise<string>,
  limited: Guard,
  // Tests stand in for Clerk here.
  ask: { check?: ClerkCheck; person?: ClerkPerson } = {},
) => {
  async function member(c: Context, sent: string, native = false) {
    return limited(async () => bringOwnerHome(await memberOfClerk(sent, origins(c), { ...ask, native }))).catch(
      (error: unknown) => {
        if (error instanceof NoAccessError || error instanceof UnverifiedEmailError)
          throw new HTTPException(403, { message: error.message });
        if (error instanceof HTTPException) throw error;
        throw new HTTPException(401, { message: "That sign-in could not be checked. Try again." });
      },
    );
  }

  async function parse<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
    if (!clerkEnabled()) throw new HTTPException(404, { message: "This sign-in is not set up here." });
    const found = schema.safeParse(await c.req.json().catch(() => null));
    if (!found.success) throw new HTTPException(400, { message: "Check what was sent." });
    return found.data;
  }

  return new Hono<Env>()
    .post("/session/clerk", async (c) => {
      const sent = await parse(c, tokenSent);
      const found = await member(c, sent.token);
      await open(c, found);
      return c.json({ ok: true as const, role: found.role });
    })
    .post("/session/clerk/handoff", async (c) => {
      const sent = await parse(c, handoffSent);
      // From the app's handoff page or from the app itself (Clerk's Native API).
      const found = await member(c, sent.token, true);
      return c.json({ ok: true as const, code: sealHandoff(await serverSecret(), found.id, sent.challenge) });
    })
    .post("/session/clerk/redeem", async (c) => {
      const sent = await parse(c, redeemSent);
      const userId = openHandoff(await serverSecret(), sent.code, sent.verifier);
      const account = userId == null ? null : await findAccount(userId);
      if (!account)
        throw new HTTPException(401, { message: "That sign-in could not be checked. Try again." });
      return c.json({ ok: true as const, role: account.user.role, token: await token(account.user) });
    });
};
