// A browser has no device lock to ask for.
export async function lockAbility() {
  return { canProtectSecrets: false, biometry: "none" };
}
export async function unlock() {
  return false;
}
