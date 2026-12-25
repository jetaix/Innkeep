// A browser does not say whether the device saves its battery.
export async function powerState() {
  return { lowPowerMode: false };
}
export async function language() {
  return globalThis.navigator?.language ?? "en";
}
