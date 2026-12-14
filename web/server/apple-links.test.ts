import { afterEach, describe, expect, it } from "vitest";
import { appleAssociationResponse, appleTeam } from "./apple-links";
import { server } from "./app";
import { SERVER_PATHS } from "./pages";

const PATH = "/.well-known/apple-app-site-association";

describe("the Apple association file", () => {
  afterEach(() => {
    delete process.env.APPLE_TEAM_ID;
  });

  it("is not there on an Innkeep that names no Apple team", async () => {
    expect(appleTeam({})).toBe("");
    expect(appleTeam({ APPLE_TEAM_ID: "not a team" })).toBe("");
    expect(appleAssociationResponse({}).status).toBe(404);
  });

  it("opens member invitations in the app, and names its App Clip", async () => {
    expect(appleTeam({ APNS_TEAM_ID: " ABCDE12345 " })).toBe("ABCDE12345");
    process.env.APPLE_TEAM_ID = "ABCDE12345";
    expect(SERVER_PATHS.test(PATH)).toBe(true);
    const answer = await server.request(PATH);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-type")).toBe("application/json");
    expect(await answer.json()).toEqual({
      applinks: {
        details: [
          {
            appIDs: ["ABCDE12345.club.innkeep.main"],
            components: [{ "/": "/join", "?": { token: "?*" }, comment: "A member invitation" }],
          },
        ],
      },
      appclips: { apps: ["ABCDE12345.club.innkeep.main.Clip"] },
    });
  });
});
