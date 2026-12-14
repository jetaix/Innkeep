import * as stylex from "@stylexjs/stylex";
import { Keyboard } from "lucide-react";
import { lazy, Suspense, useSyncExternalStore } from "react";
import type { NavId } from "@/config/navigation";
import { useI18n } from "../i18n";
import { color, radius } from "../tokens.stylex";

const COARSE = "@media (pointer: coarse)";

/**
 * The keyboard shortcuts window. Its code and its text download the first
 * time it opens, so the frame of every page carries only this switch.
 */
const ShortcutsDialog = lazy(() => import("./shortcuts-dialog"));

let shown = false;
const listeners = new Set<() => void>();
const set = (value: boolean) => {
  shown = value;
  for (const listener of listeners) listener();
};

/** Opens the window from anywhere: the button, the "?" key, the command menu. */
export const openShortcuts = () => set(true);

/** Starts downloading the window, so it opens at once when pressed. */
export const prepareShortcuts = () => void import("./shortcuts-dialog");

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Where the window opens: once in the frame, beside the command menu. */
export function ShortcutsHost({ only }: { only?: readonly NavId[] }) {
  const open = useSyncExternalStore(
    subscribe,
    () => shown,
    () => false,
  );
  if (!open) return null;
  return (
    <Suspense>
      <ShortcutsDialog only={only} onClose={() => set(false)} />
    </Suspense>
  );
}

const styles = stylex.create({
  button: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    width: { default: "1.75rem", [COARSE]: "2.5rem" },
    height: { default: "1.75rem", [COARSE]: "2.5rem" },
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.full,
    backgroundColor: { default: color.sunken, ":hover": color.panel },
    color: { default: color.muted, ":hover": color.ink },
    cursor: "pointer",
    transitionProperty: "background-color, color, scale",
    transitionDuration: "150ms",
    scale: { default: 1, ":active": 0.92 },
  },
});

/** The round key at the foot of the menu, beside the theme switch. */
export function ShortcutsButton() {
  const { m } = useI18n();
  const label = m.common.shortcutsButton;
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts="Shift+?"
      title={`${label} (?)`}
      aria-haspopup="dialog"
      onPointerEnter={prepareShortcuts}
      onFocus={prepareShortcuts}
      onClick={openShortcuts}
      {...stylex.props(styles.button)}
    >
      <Keyboard aria-hidden size={15} strokeWidth={1.75} />
    </button>
  );
}
