/**
 * Where Clerk sends the person once they are in: back to the door they came
 * through, without `out`, so the door trades Clerk's session for an Innkeep
 * one and opens the app. Left to itself Clerk goes to `/`, the landing page,
 * where nothing makes that trade. Google and Apple leave the page altogether,
 * so the way back must be a full address. Clerk's own steps (`#/factor-one`)
 * are not part of it.
 */
export function doorAddress(href: string): string {
  const here = new URL(href);
  here.searchParams.delete("out");
  here.hash = "";
  return here.toString();
}
