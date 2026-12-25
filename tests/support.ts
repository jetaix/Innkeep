/**
 * A name no earlier attempt has used: "Odile Marchand k3f9a".
 *
 * Every test of a run shares one Innkeep, and a retry runs against what the
 * failed attempt left behind. A name of its own keeps a test's row the only match.
 */
export const fresh = (name: string): string => `${name} ${Math.random().toString(36).slice(2, 7)}`;

type Screen = Pick<import("e2e").Screen, "getByRole" | "getByLabel">;
type App = { open: (path: string) => Promise<unknown> };

/** Adds a stay to Canal Loft from the calendar's side panel and waits until the panel has closed. */
export async function addStay(
  app: App,
  screen: Screen,
  stay: { checkIn: string; checkOut: string; guest?: string; payout?: string; block?: boolean },
) {
  // The panel the search's "Add a booking or block dates" opens, and a click on an empty night.
  await app.open("/calendar?new=1");
  const add = screen.getByRole("button", "Add to calendar");
  await add.waitFor();
  if (stay.block) await screen.getByRole("radio", "Block dates").check();
  await screen.getByLabel("Check-in").fill(stay.checkIn);
  await screen.getByLabel("Check-out").fill(stay.checkOut);
  if (stay.guest) await screen.getByLabel("Guest name").fill(stay.guest);
  if (stay.payout) await screen.getByLabel("Payout").fill(stay.payout);
  await add.tap();
  await add.waitFor({ state: "hidden" });
}
