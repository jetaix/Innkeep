/**
 * The file iOS reads on the hosted Innkeep before it lets a link open the
 * iPhone app or its App Clip (Apple, "Associating your App Clip with your
 * website"): `/.well-known/apple-app-site-association`, as JSON, never
 * redirected.
 *
 * A member invitation (`/join?token=…`) opens the app when it is installed,
 * and its App Clip when it is not, so the person can join without the App
 * Store. Nothing else on the site leaves the browser.
 *
 * Hosted only: it names the Apple team that signs the app (`APPLE_TEAM_ID`,
 * else `APNS_TEAM_ID`, which the hosted Innkeep already has for Live
 * Activities). An Innkeep someone runs themselves sets neither, and answers
 * "not found", as before.
 */

/** The iPhone app's bundle id (`mobile/app.json`) and its App Clip's (Exact's default, `<id>.Clip`). */
export const APP_ID = "club.innkeep.main";
export const CLIP_ID = `${APP_ID}.Clip`;

/** The team that signs the app, or "" where none is set. A team id is ten capitals and digits. */
export function appleTeam(env: Record<string, string | undefined> = process.env): string {
  const team = (env.APPLE_TEAM_ID || env.APNS_TEAM_ID || "").trim();
  return /^[A-Z0-9]{10}$/.test(team) ? team : "";
}

/** The association for `team`: invitations to the app, and the App Clip. */
export function appleAssociation(team: string) {
  return {
    applinks: {
      details: [
        {
          appIDs: [`${team}.${APP_ID}`],
          components: [{ "/": "/join", "?": { token: "?*" }, comment: "A member invitation" }],
        },
      ],
    },
    appclips: { apps: [`${team}.${CLIP_ID}`] },
  };
}

/** The answer for `/.well-known/apple-app-site-association`. */
export function appleAssociationResponse(env: Record<string, string | undefined> = process.env): Response {
  const team = appleTeam(env);
  if (!team) return new Response(null, { status: 404 });
  return new Response(JSON.stringify(appleAssociation(team)), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
  });
}
