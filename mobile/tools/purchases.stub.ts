/**
 * For the repository's tests only (vitest.config.mts): `@exact/purchases` comes
 * from the Exact checkout, which the root's CI does not have. The tests that
 * import app.ts never buy anything; one that did would be told so here.
 */
const absent = (): never => {
  throw new Error("No App Store in the repository's tests: run the app's own tests for that.");
};
export const unfinishedPurchases = absent;
export const acknowledge = absent;
