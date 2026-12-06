import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

/** Each part of Settings, Apps, with the marks of what it runs on or with. The iPhone part also carries its "New" tag. */
const parts = [
  [/^iPhone app/, ["iPhone"]],
  ["Browser extension", ["Google Chrome", "Safari"]],
  ["AI assistant (MCP)", ["Claude", "ChatGPT"]],
] as const;

describe("settings, apps", { session: "host" }, () => {
  test("each part says what it works with, by name and mark", async ({ app, screen }) => {
    await app.open("/settings?tab=apps");

    for (const [part, names] of parts) {
      const marks = screen.getByRole("region", part).getByRole("list", "Works with");
      await expect(marks.getByRole("listitem")).toHaveCount(names.length);
      for (const name of names) await expect(marks.getByText(name, { exact: true })).toBeVisible();
    }
  });
});
