import { forget, keep, readKept } from "local/keychain";
import type { Store } from "./app.contract.d.ts";

/*
 * What Exact 2 handed every source besides its arguments: the store (values kept in the
 * Keychain) and the native modules. Exact 3 calls a source with its arguments only, so each
 * call opens the store itself through the app's Keychain module (modules/keychain): it reads the
 * few names the app keeps once, works on that copy, and writes back what changed when it ends.
 *
 * `appNative()` answers that no Exact 2 native module is here (Safari extension status, the
 * guide film in picture in picture, Customer Center, the App Clip, the delete wave): each caller
 * already does without one. They come back as modules of the app's own.
 */

/** Every name the app keeps (app.ts grants `secret.keep` for the same ones). */
const NAMES = ["session", "server", "push", "live", "installation"];

export type OpenStore = { store: Store; close(): Promise<void> };

export async function keptStore(): Promise<OpenStore> {
  const values = new Map((await readKept({ names: NAMES })).map((kept) => [kept.name, kept.value]));
  const changed = new Set<string>();
  const store: Store = {
    get: (name) => values.get(name) ?? null,
    set: (name, value) => {
      values.set(name, value);
      changed.add(name);
    },
    forget: (name) => {
      values.delete(name);
      changed.add(name);
    },
    has: (name) => values.has(name),
    locked: () => false,
    unlock: async (name) => values.get(name) ?? null,
    protect: async () => {},
    unprotect: async () => {},
    keepKey: async () => {
      throw Object.assign(new Error("No key is kept here"), { name: "NotSupportedError" });
    },
    key: async () => null,
  };
  return {
    store,
    close: async () => {
      for (const name of changed) {
        const value = values.get(name);
        if (value == null) await forget({ name });
        else await keep({ name, value });
      }
      changed.clear();
    },
  };
}

export function appNative(): null {
  return null;
}
