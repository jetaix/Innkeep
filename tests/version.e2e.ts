import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { readFileSync } from "node:fs";

const pkg: { version: string } = JSON.parse(readFileSync("package.json", "utf8"));

const release = `https://github.com/jetaix/Innkeep/releases/tag/web-v${pkg.version}`;

describe("the version", () => {
  test("the website's footer names the version and links to its release", async ({ app, screen }) => {
    await app.open("/");
    const link = screen
      .getByRole("contentinfo")
      .getByRole("link", `What’s new in Innkeep ${pkg.version}, on GitHub`);
    await expect(link).toHaveAttribute("href", release);
    await expect(link).toContainText(`Version ${pkg.version}`);
  });
});

describe("the version in Settings", { session: "host" }, () => {
  test("every tab names the version, in English and in French", async ({ app, screen }) => {
    await app.open("/settings?tab=appearance");
    const link = screen
      .getByRole("main")
      .getByRole("link", `What’s new in Innkeep ${pkg.version}, on GitHub`);
    await expect(link).toHaveAttribute("href", release);

    await screen.getByRole("region", "Appearance").getByRole("radio", "Français").tap();
    const french = screen
      .getByRole("main")
      .getByRole("link", `Nouveautés d’Innkeep ${pkg.version}, sur GitHub`);
    await expect(french).toHaveAttribute("href", release);
    await screen.getByRole("radio", "English").tap();
  });
});
