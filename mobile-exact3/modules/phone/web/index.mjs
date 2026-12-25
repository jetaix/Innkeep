// A browser does not say whether the device saves its battery.
export async function powerState() {
  return { lowPowerMode: false };
}
export async function language() {
  return globalThis.navigator?.language ?? "en";
}
// The browser's own answer; a page without notifications cannot be asked.
export async function notificationPermission() {
  const asked = globalThis.Notification?.permission;
  if (!asked) return { available: false, state: "unavailable" };
  return { available: true, state: asked === "default" ? "prompt" : asked };
}
