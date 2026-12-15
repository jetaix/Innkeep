/**
 * For the repository's tests only (vitest.config.mts): `@exact/passkeys` comes
 * from the Exact checkout, which the root's CI does not have. The tests that
 * import app.ts never sign in with Apple; one that did would be told so here.
 */
export const credentials = {
  get: (): never => {
    throw new Error("No Apple sign-in in the repository's tests: run the app's own tests for that.");
  },
};
