/**
 * For the repository's tests only (vitest.config.mts): `@exact/passkeys` and
 * `@exact/purchases` come from the Exact checkout, which the root's CI does not
 * have. The tests that import app.ts never sign in with Apple or buy anything;
 * one that did would be told so here.
 */
const absent = (): never => {
  throw new Error(
    "No Apple sign-in or App Store in the repository's tests: run the app's own tests for that.",
  );
};
export const credentials = { get: absent, create: absent };
export const unfinishedPurchases = absent;
export const acknowledge = absent;
