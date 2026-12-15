import type { Store } from "./app.contract.d.ts";

/*
 * What Exact 2 handed every source besides its arguments: the store (values kept in the
 * keychain under `secret.keep` grants) and the native modules. Exact 3 calls a source with
 * its arguments only, and its generated types name a `Store` without saying yet how a
 * source reaches it. Until it does, the sources go through these two:
 *
 * - `keptStore()` keeps values for this launch only: signing in works, but not across a
 *   relaunch. Replace its body with Exact 3's store once it is reachable from a source.
 * - `appNative()` answers that no Exact 2 native module is here (Safari extension status,
 *   the guide film in picture in picture, Customer Center, the App Clip, the delete wave):
 *   each caller already does without one. They come back as `exact module` packages.
 */
const values = new Map<string, string>();

const launchStore: Store = {
  get: (name) => values.get(name) ?? null,
  set: (name, value) => {
    values.set(name, value);
  },
  forget: (name) => {
    values.delete(name);
  },
  has: (name) => values.has(name),
  locked: () => false,
  unlock: async (name) => values.get(name) ?? null,
  protect: async () => {},
  unprotect: async () => {},
  keepKey: async () => {
    throw new DOMException("No key is kept in this launch-only store", "NotSupportedError");
  },
  key: async () => null,
};

export function keptStore(): Store {
  return launchStore;
}

export function appNative(): null {
  return null;
}
