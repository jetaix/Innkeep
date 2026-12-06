import { describe, test, type WebRoute } from "@e2e-dev/web";
import { expect } from "e2e";

/**
 * The settings as the server gives them, with MCP_TOKEN set on the server
 * (the test server sets none) and Innkeep on Vercel or not.
 */
const tokenSet = (hosted: boolean) => async (route: WebRoute) => {
  const answer = (await (await route.fetch()).json()) as { sync: Record<string, unknown> };
  await route.fulfill({
    json: { ...answer, mcpTokenSet: true, mcpToken: null, sync: { ...answer.sync, hosted } },
  });
};

describe("AI assistant (MCP)", { session: "host" }, () => {
  test("with MCP_TOKEN set, step 1 says where the token is and how to replace it", async ({
    app,
    screen,
    browser,
  }) => {
    await browser.route("**/api/app/settings", tokenSet(false));
    await app.open("/settings?tab=apps");

    const section = screen.getByRole("region", "AI assistant (MCP)");
    await expect(section).toContainText("Your token is the value of MCP_TOKEN on your server.");
    await expect(section).toContainText("Find it in the .env file of your Innkeep, on the MCP_TOKEN line.");
    await expect(section).toContainText("then restart the server");
    await expect(section).toContainText("openssl rand -hex 32");
  });

  test("on Vercel, step 1 points to its environment variables", async ({ app, screen, browser }) => {
    await browser.route("**/api/app/settings", tokenSet(true));
    await app.open("/settings?tab=apps");

    const section = screen.getByRole("region", "AI assistant (MCP)");
    await expect(section).toContainText(
      "Find it in Vercel: your project, Settings, Environment Variables, MCP_TOKEN.",
    );
    await expect(section).toContainText("then redeploy");
  });
});
