/**
 * For the repository's tests only (vitest.config.mts): `@exact/push/expo` comes
 * from the Exact checkout, which the root's CI does not have. The tests that
 * import app.ts never exchange a push token; one that did would be told so here.
 */
export async function getExpoPushTokenAsync(): Promise<{ type: "expo"; data: string }> {
  throw new Error("No Expo push token in the repository's tests: run the app's own tests for that.");
}
