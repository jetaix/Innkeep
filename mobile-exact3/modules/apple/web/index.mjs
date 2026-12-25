// A browser has no Safari extension to ask, no film to float, no App Clip and no Customer Center:
// the view falls back on its own links.
export async function safariStatus() {
  return { carried: false, seenAt: 0 };
}
export async function showGuide() {
  return false;
}
export async function openPage() {
  return false;
}
export async function deleteWave() {
  return false;
}
export async function inClip() {
  return false;
}
export async function offerFullApp() {
  return false;
}
export async function customerCenter() {
  return false;
}
