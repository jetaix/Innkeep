import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";
import { fresh } from "./support";

/** Notes when the wave's canvas (marked `data-dw-skip` by the library) is laid over the page. */
const WATCH_FOR_WAVE = `(() => {
  window.waveSeen = false;
  new MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.addedNodes)
        if (node instanceof HTMLCanvasElement && node.hasAttribute("data-dw-skip")) window.waveSeen = true;
  }).observe(document.body, { childList: true, subtree: true });
  return true;
})()`;

describe("delete wave", { session: "host" }, () => {
  test("a charge removed from Revenue leaves under the colourful wave", async ({ app, browser, screen }) => {
    await app.open("/revenue?tab=charges");
    const name = fresh("Window cleaning");
    await screen.getByRole("button", "Add a charge").tap();
    const dialog = screen.getByRole("dialog", "Add a charge");
    await dialog.getByLabel("Name").fill(name);
    await dialog.getByLabel("Amount").fill("12");
    await dialog.getByRole("button", "Add charge").tap();
    await dialog.waitFor({ state: "hidden" });
    const charge = screen.getByRole("listitem").filter({ hasText: name }).filter({ hasText: "Per stay" });

    // The wave is a canvas the library lays over the list for the length of the run, then takes away.
    await browser.evaluate(WATCH_FOR_WAVE);
    await browser.onDialog("accept");
    await charge.getByRole("button", "Remove").tap();
    await charge.waitFor({ state: "hidden" });

    const seen = await browser.evaluate<boolean>("window.waveSeen === true");
    expect(seen).toBe(true);
  });
});
