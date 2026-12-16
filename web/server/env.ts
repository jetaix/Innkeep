import { HTTPException } from "hono/http-exception";
import type { Role, SpaceRef } from "../../src/db";
import type { Member } from "./scope";

/** What the scope middleware leaves for the handlers. */
export type Env = {
  Variables: {
    signedIn: boolean;
    role: Role | null;
    member: Member | null;
    /** The signed-in person's space; null for a visitor of the demo. */
    space: SpaceRef | null;
  };
};

export const notFound = (what: string) => new HTTPException(404, { message: `${what} was not found.` });
export const badRequest = (message: string) => new HTTPException(400, { message });
export const hostOnly = () => new HTTPException(403, { message: "Only the host can see this." });
export const adminOnly = () => new HTTPException(403, { message: "Only an admin can do this." });

/**
 * The address the host's apps (the extension, Claude, the iPhone app) must be
 * given: APP_URL when it is set. When the browser reached this request at the
 * same name with or without "www.", the request's own address wins: one of
 * the two only redirects to the other, and a redirect drops the token the
 * apps send (and the extension has no permission for the second name).
 */
export function publicOrigin(request: { url: string; header: (name: string) => string | undefined }) {
  const fixed = process.env.APP_URL?.replace(/\/$/, "");
  if (!fixed || !URL.canParse(fixed)) return fixed ?? null;
  const host = request.header("x-forwarded-host") ?? request.header("host");
  if (!host) return fixed;
  const proto = request.header("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const bare = (name: string) => name.toLowerCase().replace(/^www\./, "");
  const configured = new URL(fixed);
  const reached = URL.canParse(`${proto}://${host}`) ? new URL(`${proto}://${host}`) : null;
  return reached &&
    reached.hostname !== configured.hostname &&
    bare(reached.hostname) === bare(configured.hostname) &&
    reached.protocol === configured.protocol
    ? reached.origin
    : fixed;
}
