// In a browser the values stay in this tab's local storage, under the app's own prefix.
const key = (name) => `innkeep.kept.${name}`;
export async function readKept({ names }) {
  return names.flatMap((name) => {
    const value = globalThis.localStorage?.getItem(key(name));
    return value == null ? [] : [{ name, value }];
  });
}
export async function keep({ name, value }) {
  globalThis.localStorage?.setItem(key(name), value);
  return true;
}
export async function forget({ name }) {
  globalThis.localStorage?.removeItem(key(name));
  return true;
}
