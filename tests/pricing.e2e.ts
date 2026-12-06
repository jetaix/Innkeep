import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("pricing", { session: "host" }, () => {
  test("with no price read yet, how to read them comes before the choices", async ({ app, screen }) => {
    await app.open("/pricing");
    const card = screen.getByRole("heading", "No prices yet");
    const period = screen.getByText("Period", { exact: true });
    await card.waitFor();

    const cardTop = (await card.boundingBox())?.y ?? Number.POSITIVE_INFINITY;
    const periodTop = (await period.boundingBox())?.y ?? 0;
    expect(cardTop).toBeLessThan(periodTop);
  });
});
