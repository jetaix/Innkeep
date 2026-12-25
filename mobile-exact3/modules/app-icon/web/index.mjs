// A browser has no Home Screen icon to change.
export async function appIcon() {
  return { available: false, icon: null, icons: [] };
}
export async function setAppIcon() {
  return { available: false, icon: null, icons: [] };
}
