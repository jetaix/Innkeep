import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("suggestions", { session: "host" }, () => {
  test("connecting Claude is folded under one line until asked for", async ({ app, screen }) => {
    await app.open("/suggestions");

    const setup = screen.getByRole("group").filter({ has: screen.getByRole("heading", "Claude") });
    await expect(
      setup.getByText("Connected", { exact: true }).or(setup.getByText("Not connected")),
    ).not.toBeVisible();

    await setup.getByRole("heading", "Claude").tap();
    await expect(
      setup.getByText("Connected", { exact: true }).or(setup.getByText("Not connected")),
    ).toBeVisible();
  });

  test("a link to the setup opens it", async ({ app, screen }) => {
    await app.open("/suggestions#claude");
    const setup = screen.getByRole("group").filter({ has: screen.getByRole("heading", "Claude") });
    await expect(
      setup.getByText("Connected", { exact: true }).or(setup.getByText("Not connected")),
    ).toBeVisible();
  });
});
