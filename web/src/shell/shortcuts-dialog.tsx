import * as stylex from "@stylexjs/stylex";
import { useNavigate } from "@tanstack/react-router";
import { CornerDownLeft, Volume2, VolumeX, X } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { NAV, type NavId, type NavItem } from "@/config/navigation";
import { useI18n } from "../i18n";
import { color, font, radius, shadow, text } from "../tokens.stylex";
import { Kbd } from "../ui/primitives";
import { play, useSounds } from "../ui/sound";

/**
 * The keyboard shortcuts window: a keyboard to play with above the list of
 * every shortcut.
 *
 * Pressing a real key, or clicking one on the drawing, sinks that key and
 * says on the line below what it does here; "G" waits for the key of a page,
 * and Enter then goes there. Keys are found by their place (`event.code`),
 * and their letters come from the keyboard's own layout where the browser
 * gives it (AZERTY included), or are learnt as they are pressed.
 *
 * The drawing is for the eyes and the mouse only: a screen reader gets the
 * same answers from the line below, which is read aloud, and the list.
 */

const WIDE = "@media (min-width: 48rem)";
const CALM = "@media (prefers-reduced-motion: reduce)";
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

const rise = stylex.keyframes({
  from: { opacity: 0, transform: "translateY(10px) scale(0.98)" },
  to: { opacity: 1, transform: "none" },
});
const fade = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
const swap = stylex.keyframes({
  from: { opacity: 0, transform: "translateY(4px)", filter: "blur(2px)" },
  to: { opacity: 1, transform: "none", filter: "none" },
});
const breathe = stylex.keyframes({
  "0%": { boxShadow: `0 0 0 1px ${color.focus}, 0 2px 0 ${color.lineStrong}` },
  "50%": { boxShadow: `0 0 0 2px ${color.focus}, 0 2px 0 ${color.lineStrong}` },
  "100%": { boxShadow: `0 0 0 1px ${color.focus}, 0 2px 0 ${color.lineStrong}` },
});

const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** One key of the drawing: its place on the keyboard and its width in keys. */
type Cap = { code: string; w: number };
const keys = (codes: string, w = 1): Cap[] => codes.split(" ").map((code) => ({ code, w }));
const letters = (row: string) => [...row].map((letter) => ({ code: `Key${letter}`, w: 1 }));

const ROWS_TOP: Cap[][] = [
  [
    { code: "Escape", w: 1 },
    ...keys("Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal"),
    { code: "Backspace", w: 2 },
  ],
  [
    { code: "Tab", w: 1.5 },
    ...letters("QWERTYUIOP"),
    ...keys("BracketLeft BracketRight"),
    { code: "Backslash", w: 1.5 },
  ],
  [
    { code: "CapsLock", w: 1.75 },
    ...letters("ASDFGHJKL"),
    ...keys("Semicolon Quote"),
    { code: "Enter", w: 2.25 },
  ],
  [
    { code: "ShiftLeft", w: 2.25 },
    ...letters("ZXCVBNM"),
    ...keys("Comma Period Slash"),
    { code: "ShiftRight", w: 2.75 },
  ],
];
// The bottom row differs between a Mac and a PC; both add up to 15 keys wide.
const BOTTOM_MAC: Cap[] = [
  { code: "ControlLeft", w: 1.25 },
  { code: "AltLeft", w: 1.25 },
  { code: "MetaLeft", w: 1.5 },
  { code: "Space", w: 5.5 },
  { code: "MetaRight", w: 1.5 },
  { code: "AltRight", w: 1 },
  ...keys("ArrowLeft Arrows ArrowRight"),
];
const BOTTOM_PC: Cap[] = [
  { code: "ControlLeft", w: 1.5 },
  { code: "MetaLeft", w: 1.25 },
  { code: "AltLeft", w: 1.25 },
  { code: "Space", w: 5.5 },
  { code: "AltRight", w: 1.25 },
  { code: "ControlRight", w: 1.25 },
  ...keys("ArrowLeft Arrows ArrowRight"),
];

/** What each place prints on a US keyboard, until the real layout is known. */
const QWERTY: Record<string, string> = {
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
};
for (let digit = 0; digit <= 9; digit++) QWERTY[`Digit${digit}`] = String(digit);
for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") QWERTY[`Key${letter}`] = letter.toLowerCase();
/** Where "?" is, with Shift, on a US keyboard. */
const QWERTY_SHIFTED: Record<string, string> = { Slash: "?" };

const MODIFIERS = new Set([
  "ShiftLeft",
  "ShiftRight",
  "MetaLeft",
  "MetaRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
]);
const isShift = (code: string) => code.startsWith("Shift");

/** What the line under the keyboard says. */
type Caption =
  | { kind: "idle" }
  | { kind: "waiting" }
  | { kind: "nothing"; key: string }
  | { kind: "action"; keys: string[]; meaning: string; where?: string; go?: NavItem };

const styles = stylex.create({
  dialog: {
    width: "calc(100vw - 2rem)",
    maxWidth: "48rem",
    maxHeight: "calc(100dvh - 2rem)",
    margin: "auto",
    padding: 0,
    overflowY: "auto",
    borderWidth: 0,
    borderRadius: radius.xl,
    backgroundColor: color.panel,
    color: color.ink,
    boxShadow: shadow.panel,
    outlineStyle: "none",
    animationName: { default: rise, [CALM]: fade },
    animationDuration: "320ms",
    animationTimingFunction: EASE,
    "::backdrop": {
      backgroundColor: "rgb(13 15 19 / 0.4)",
      backdropFilter: "blur(6px)",
      animationName: fade,
      animationDuration: "240ms",
    },
  },
  inner: { padding: { default: "1.25rem", [WIDE]: "1.5rem 1.75rem 1.75rem" } },
  header: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1rem" },
  headerButtons: { display: "flex", gap: "0.375rem" },
  title: { margin: 0, fontFamily: font.display, fontSize: text.lg, fontWeight: 600 },
  intro: { margin: "0.25rem 0 0", color: color.muted, fontSize: text.base },
  close: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    width: "2rem",
    height: "2rem",
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.full,
    backgroundColor: { default: color.sunken, ":hover": color.line },
    color: { default: color.muted, ":hover": color.ink },
    cursor: "pointer",
    transitionProperty: "background-color, color",
    transitionDuration: "150ms",
  },

  // The drawing of the keyboard: a tray holding the keys, in quarters of a key.
  board: {
    display: { default: "none", [WIDE]: "grid" },
    gridTemplateColumns: "repeat(60, minmax(0, 1fr))",
    rowGap: "0.3125rem",
    marginTop: "1.25rem",
    padding: "0.625rem 0.46875rem",
    borderRadius: radius.lg,
    backgroundColor: color.sunken,
    boxShadow: `inset 0 1px 2px rgb(0 0 0 / 0.08)`,
    userSelect: "none",
    WebkitUserSelect: "none",
    touchAction: "manipulation",
  },
  cell: (span: number) => ({
    gridColumn: `span ${span}`,
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    paddingInline: "0.15625rem",
  }),
  key: {
    display: "flex",
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 0,
    height: "2.375rem",
    paddingInline: "0.25rem",
    overflow: "hidden",
    borderRadius: "7px",
    backgroundColor: color.panel,
    boxShadow: `0 2px 0 ${color.lineStrong}`,
    color: color.faint,
    fontSize: text.xs,
    fontWeight: 500,
    whiteSpace: "nowrap",
    cursor: "pointer",
    transitionProperty: "background-color, box-shadow, color, translate, opacity",
    transitionDuration: "220ms",
    transitionTimingFunction: EASE,
  },
  half: { height: "1.09375rem", fontSize: "0.5625rem" },
  letter: { fontSize: text.sm, textTransform: "uppercase" },
  // A key with a job: darker, so the eye finds the useful ones first.
  useful: {
    color: color.ink,
    fontWeight: 600,
    backgroundColor: `color-mix(in oklab, ${color.ink} 6%, ${color.panel})`,
  },
  // The keys of what was last pressed, or of the row under the pointer.
  lit: {
    color: color.ink,
    backgroundColor: `color-mix(in oklab, ${color.focus} 22%, ${color.panel})`,
    boxShadow: `0 0 0 1.5px ${color.focus}, 0 2px 0 ${color.lineStrong}, 0 6px 18px -6px ${color.focus}`,
  },
  // After "G": the keys that would open a page call for the next press.
  calling: {
    color: color.ink,
    backgroundColor: `color-mix(in oklab, ${color.focus} 10%, ${color.panel})`,
    animationName: { default: breathe, [CALM]: "none" },
    animationDuration: "1.4s",
    animationIterationCount: "infinite",
  },
  quiet: { opacity: 0.4 },
  down: {
    translate: { default: "0 2px", [CALM]: "none" },
    boxShadow: `0 0 0 1.5px ${color.focus}, 0 0 0 ${color.lineStrong}`,
    transitionDuration: "60ms",
  },

  // The line that says what the keys do.
  caption: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    columnGap: "0.625rem",
    rowGap: "0.375rem",
    minHeight: "3rem",
    margin: { default: "1rem 0 0", [WIDE]: "1rem auto 0" },
    padding: "0.5rem 0.875rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.line,
    borderRadius: radius.lg,
    fontSize: text.md,
  },
  said: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    columnGap: "0.625rem",
    rowGap: "0.375rem",
    animationName: { default: swap, [CALM]: fade },
    animationDuration: "260ms",
    animationTimingFunction: EASE,
  },
  combo: { display: "flex", alignItems: "center", gap: "0.375rem" },
  bigKey: { height: 26, minWidth: 26, fontSize: text.sm, color: color.ink, borderBottomWidth: 2 },
  thenWord: { color: color.muted, fontSize: text.sm },
  arrow: { color: color.faint },
  meaning: { fontWeight: 600 },
  where: { color: color.muted },
  dim: { color: color.muted },
  go: {
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
    height: "1.75rem",
    paddingInline: "0.625rem",
    borderWidth: 0,
    borderRadius: radius.full,
    backgroundColor: {
      default: color.ink,
      ":hover": `color-mix(in oklab, ${color.ink} 85%, ${color.panel})`,
    },
    color: color.inverse,
    fontFamily: "inherit",
    fontSize: text.sm,
    fontWeight: 500,
    cursor: "pointer",
  },

  // The list of every shortcut.
  lists: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [WIDE]: "repeat(3, minmax(0, 1fr))" },
    columnGap: "1.75rem",
    rowGap: "1.25rem",
    marginTop: "1.5rem",
  },
  group: { margin: 0 },
  wide: { gridColumn: { default: "auto", [WIDE]: "span 2" } },
  twoColumns: { columnCount: { default: 1, [WIDE]: 2 }, columnGap: "1.75rem" },
  later: { marginTop: "1.25rem" },
  groupTitle: { margin: "0 0 0.375rem", color: color.faint, fontSize: text.sm, fontWeight: 500 },
  list: { margin: 0 },
  row: {
    breakInside: "avoid",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    minHeight: "1.875rem",
    paddingInline: "0.5rem",
    marginInline: "-0.5rem",
    borderRadius: radius.md,
    backgroundColor: { default: "transparent", ":hover": color.sunken },
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.base,
    transitionProperty: "background-color, color",
    transitionDuration: "150ms",
  },
  term: { minWidth: 0 },
  keys: { display: "flex", flexShrink: 0, gap: "0.25rem", margin: 0 },
});

const codeAt = (target: EventTarget) =>
  target instanceof HTMLElement ? target.closest<HTMLElement>("[data-code]")?.dataset.code : undefined;

type Row = { label: string; keys: string[]; codes: string[] };

export default function ShortcutsDialog({ only, onClose }: { only?: readonly NavId[]; onClose: () => void }) {
  const { m } = useI18n("shortcuts");
  const t = m.shortcuts;
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const mac = useMemo(isMac, []);
  const command = mac ? "⌘" : "Ctrl";
  const commandCodes = mac ? ["MetaLeft", "MetaRight"] : ["ControlLeft", "ControlRight"];
  const pages = NAV.filter((item) => !only || only.includes(item.id));
  const has = (id: NavId) => pages.some((item) => item.id === id);
  const pageName = (id: NavId) => m.common.nav[id];

  // The letter each place prints: the real layout where known, else QWERTY.
  const [printed, setPrinted] = useState<Record<string, string>>(QWERTY);
  const [shifted, setShifted] = useState<Record<string, string>>(QWERTY_SHIFTED);
  useEffect(() => {
    const keyboard = (navigator as { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } })
      .keyboard;
    keyboard
      ?.getLayoutMap?.()
      .then((map) => setPrinted((before) => ({ ...before, ...Object.fromEntries(map) })))
      .catch(() => {});
  }, []);
  const where = useMemo(() => {
    const byChar = new Map<string, string>();
    for (const [code, char] of Object.entries(printed)) byChar.set(char.toLowerCase(), code);
    return (char: string) => byChar.get(char.toLowerCase());
  }, [printed]);
  const questionCode = Object.entries(shifted).find(([, char]) => char === "?")?.[0];

  const [down, setDown] = useState<ReadonlySet<string>>(new Set());
  const [lit, setLit] = useState<readonly string[]>([]);
  const [preview, setPreview] = useState<readonly string[] | null>(null);
  const [caption, setCaption] = useState<Caption>({ kind: "idle" });
  const [count, setCount] = useState(0);
  const awaitingGo = useRef(false);
  // Modifiers clicked on the drawing stay held until the next key.
  const [sounds, setSounds] = useSounds();
  const [latched, setLatched] = useState<ReadonlySet<string>>(new Set());

  const pageCodes = pages.map((item) => where(item.key)).filter((code): code is string => !!code);
  const useful = new Set<string>([
    ...pageCodes,
    ...[where("g"), where("k"), where("n"), where("t"), questionCode].filter(
      (code): code is string => !!code,
    ),
    "Escape",
    "ArrowLeft",
    "ArrowRight",
    ...commandCodes,
    "ShiftLeft",
    "ShiftRight",
  ]);

  const say = (next: Caption, codes: string[]) => {
    setCaption(next);
    setLit(codes);
    setCount((n) => n + 1);
  };

  /** What a key does, pressed for real or clicked on the drawing. */
  function interpret(code: string, char: string, { command: withCommand }: { command: boolean }) {
    const lower = char.toLowerCase();
    if (withCommand) {
      if (lower === "k")
        say({ kind: "action", keys: [command, "K"], meaning: t.search }, [commandCodes[0] as string, code]);
      return;
    }
    if (awaitingGo.current) {
      awaitingGo.current = false;
      const item = pages.find((entry) => entry.key === lower);
      if (item) {
        say({ kind: "action", keys: ["G", item.key.toUpperCase()], meaning: pageName(item.id), go: item }, [
          where("g") ?? "KeyG",
          code,
        ]);
        return;
      }
    }
    if (lower === "g") {
      awaitingGo.current = true;
      say({ kind: "waiting" }, [code]);
    } else if (char === "?") {
      say({ kind: "action", keys: ["?"], meaning: t.caption.thisWindow }, ["ShiftLeft", code]);
    } else if (lower === "n" && !only) {
      say(
        { kind: "action", keys: ["N"], meaning: t.add, where: t.caption.onPage(pageName("reservations")) },
        [code],
      );
    } else if (lower === "t" && has("calendar")) {
      say({ kind: "action", keys: ["T"], meaning: t.today, where: t.caption.onPage(pageName("calendar")) }, [
        code,
      ]);
    } else if ((code === "ArrowLeft" || code === "ArrowRight") && has("calendar")) {
      say(
        {
          kind: "action",
          keys: [code === "ArrowLeft" ? "←" : "→"],
          meaning: t.move,
          where: t.caption.onPage(pageName("calendar")),
        },
        [code],
      );
    } else if (code === "Escape") {
      say({ kind: "action", keys: ["Esc"], meaning: t.close }, [code]);
    } else {
      say({ kind: "nothing", key: nameOf(code, char) }, [code]);
    }
  }

  function nameOf(code: string, char = printed[code] ?? "") {
    const k = t.keys;
    const names: Record<string, string> = {
      Escape: k.esc,
      Tab: k.tab,
      CapsLock: k.caps,
      ShiftLeft: k.shift,
      ShiftRight: k.shift,
      Enter: k.enter,
      Backspace: k.backspace,
      Space: k.space,
      AltLeft: mac ? k.option : k.alt,
      AltRight: mac ? k.option : k.alt,
      ControlLeft: mac ? k.control : k.ctrl,
      ControlRight: mac ? k.control : k.ctrl,
      MetaLeft: mac ? "⌘" : k.win,
      MetaRight: mac ? "⌘" : k.win,
      ArrowLeft: "←",
      ArrowRight: "→",
      ArrowUp: "↑",
      ArrowDown: "↓",
    };
    return names[code] ?? char.toUpperCase();
  }

  const go = (item: NavItem) => {
    dialog.current?.close();
    void navigate({ to: item.href });
  };

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    // The window itself takes the keys first, so Enter goes to the page and not to the close button.
    node?.focus();
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    const { code, key } = event;
    if (code === "Escape" || key === "Tab") return;
    // The browser's own shortcuts (⌘R, ⌘W, ⌘L…) still work; only ⌘K is played here.
    const withCommand = mac ? event.metaKey : event.ctrlKey;
    if (withCommand && key.toLowerCase() !== "k") return;
    if (key === "Enter") {
      if (event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      if (caption.kind === "action" && caption.go) go(caption.go);
      return;
    }
    event.preventDefault();
    if (!event.repeat) play("key");
    // Keep ⌘K from opening the command menu behind this window.
    event.stopPropagation();
    setDown((before) => new Set(before).add(code));
    if (MODIFIERS.has(code)) return;
    // Learn what this keyboard prints at that place.
    if (key.length === 1) {
      if (event.shiftKey)
        setShifted((before) => (before[code] === key ? before : { ...before, [code]: key }));
      else if (!event.altKey && !withCommand)
        setPrinted((before) => (before[code] === key ? before : { ...before, [code]: key }));
    }
    interpret(code, key.length === 1 ? key : "", { command: withCommand });
  }

  function onKeyUp(event: KeyboardEvent<HTMLDialogElement>) {
    // A Mac sends no key-up for the keys pressed while ⌘ is held.
    if (event.key === "Meta") return setDown(new Set());
    setDown((before) => {
      const next = new Set(before);
      next.delete(event.code);
      return next;
    });
  }

  function onKeyClick(code: string) {
    if (code === "Arrows") return;
    if (MODIFIERS.has(code)) {
      setLatched((before) => {
        const next = new Set(before);
        if (next.has(code)) next.delete(code);
        else next.add(code);
        return next;
      });
      return;
    }
    const shift = [...latched].some(isShift);
    const withCommand = [...latched].some((held) => commandCodes.includes(held));
    setLatched(new Set());
    if (code === "Enter") {
      if (caption.kind === "action" && caption.go) go(caption.go);
      return;
    }
    const char = shift ? (shifted[code] ?? printed[code] ?? "") : (printed[code] ?? "");
    interpret(code, char, { command: withCommand });
  }

  function onPointerDown(code: string) {
    play("key");
    setDown((before) => new Set(before).add(code));
    const release = () => {
      window.setTimeout(
        () =>
          setDown((before) => {
            const next = new Set(before);
            next.delete(code);
            return next;
          }),
        90,
      );
      window.removeEventListener("pointerup", release);
    };
    window.addEventListener("pointerup", release);
  }

  const rows = [...ROWS_TOP, mac ? BOTTOM_MAC : BOTTOM_PC];
  const shown = new Set(preview ?? lit);
  const waiting = caption.kind === "waiting" && !preview;

  function drawKey(code: string, half = false) {
    const label = nameOf(code);
    const single = label.length === 1 && /\p{L}/u.test(label);
    const pressed = down.has(code) || latched.has(code);
    return (
      <div
        key={code}
        data-code={code}
        {...stylex.props(
          styles.key,
          half && styles.half,
          single && styles.letter,
          useful.has(code) && styles.useful,
          waiting && pageCodes.includes(code) && styles.calling,
          waiting && !pageCodes.includes(code) && !shown.has(code) && styles.quiet,
          (shown.has(code) || pressed) && styles.lit,
          pressed && styles.down,
        )}
      >
        {code === "Space" ? "" : label}
      </div>
    );
  }

  const everywhere: Row[] = [
    { label: t.search, keys: [command, "K"], codes: [commandCodes[0] as string, where("k") ?? "KeyK"] },
    { label: t.help, keys: ["?"], codes: ["ShiftLeft", questionCode ?? "Slash"] },
    { label: t.close, keys: ["Esc"], codes: ["Escape"] },
  ];
  const goTo: Row[] = pages.map((item) => ({
    label: pageName(item.id),
    keys: ["G", item.key.toUpperCase()],
    codes: [where("g") ?? "KeyG", where(item.key) ?? ""],
  }));
  const onPages: Row[] = [
    ...(has("calendar")
      ? [
          { label: t.move, keys: ["←", "→"], codes: ["ArrowLeft", "ArrowRight"] },
          { label: t.today, keys: ["T"], codes: [where("t") ?? "KeyT"] },
        ]
      : []),
    ...(only ? [] : [{ label: t.add, keys: ["N"], codes: [where("n") ?? "KeyN"] }]),
  ];

  return (
    <dialog
      ref={dialog}
      aria-labelledby="shortcuts-title"
      aria-describedby="shortcuts-intro"
      tabIndex={-1}
      onClose={onClose}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDown(new Set());
      }}
      // A click on the backdrop lands on the dialog element itself.
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      {...stylex.props(styles.dialog)}
    >
      <div {...stylex.props(styles.inner)}>
        <header {...stylex.props(styles.header)}>
          <div>
            <h2 id="shortcuts-title" {...stylex.props(styles.title)}>
              {t.title}
            </h2>
            <p id="shortcuts-intro" {...stylex.props(styles.intro)}>
              {t.intro}
            </p>
          </div>
          <div {...stylex.props(styles.headerButtons)}>
            <button
              type="button"
              aria-pressed={sounds}
              aria-label={t.sounds}
              title={t.sounds}
              onClick={() => setSounds(!sounds)}
              {...stylex.props(styles.close)}
            >
              {sounds ? (
                <Volume2 aria-hidden size={16} strokeWidth={1.75} />
              ) : (
                <VolumeX aria-hidden size={16} strokeWidth={1.75} />
              )}
            </button>
            <button
              type="button"
              aria-label={m.common.actions.close}
              onClick={() => dialog.current?.close()}
              {...stylex.props(styles.close)}
            >
              <X aria-hidden size={16} strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* The drawing is for the mouse; the real keyboard plays the same keys. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: hidden from assistive technology, which reads the line below */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard itself is the keyboard way in */}
        <div
          aria-hidden
          onPointerDown={(event) => {
            const code = codeAt(event.target);
            if (code) onPointerDown(code);
          }}
          onClick={(event) => {
            const code = codeAt(event.target);
            if (code) onKeyClick(code);
          }}
          {...stylex.props(styles.board)}
        >
          {rows.flatMap((row) =>
            row.map(({ code, w }) => (
              <div key={code} {...stylex.props(styles.cell(w * 4))}>
                {code === "Arrows" ? [drawKey("ArrowUp", true), drawKey("ArrowDown", true)] : drawKey(code)}
              </div>
            )),
          )}
        </div>

        <div aria-live="polite" aria-atomic {...stylex.props(styles.caption)}>
          <div key={count} {...stylex.props(styles.said)}>
            {captionContent()}
          </div>
        </div>

        <div {...stylex.props(styles.lists)}>
          <div>
            <Group title={t.groups.everywhere} rows={everywhere} onHover={setPreview} />
            {onPages.length > 0 && (
              <div {...stylex.props(styles.later)}>
                <Group
                  title={`${pageName("calendar")} · ${pageName("reservations")}`}
                  rows={onPages}
                  onHover={setPreview}
                />
              </div>
            )}
          </div>
          <Group title={t.groups.goTo} rows={goTo} onHover={setPreview} wide />
        </div>
      </div>
    </dialog>
  );

  function captionContent(): ReactNode {
    switch (caption.kind) {
      case "idle":
        return <span {...stylex.props(styles.dim)}>{t.caption.idle}</span>;
      case "waiting":
        return (
          <>
            <span {...stylex.props(styles.combo)}>
              <Kbd xstyle={styles.bigKey}>G</Kbd>
              <span {...stylex.props(styles.thenWord)}>{t.caption.thenWord}</span>
            </span>
            <span {...stylex.props(styles.dim)}>{t.caption.waiting}</span>
          </>
        );
      case "nothing":
        return <span {...stylex.props(styles.dim)}>{t.caption.nothing(caption.key)}</span>;
      case "action":
        return (
          <>
            <span {...stylex.props(styles.combo)}>
              {caption.keys.map((key, index) => (
                <span key={key} {...stylex.props(styles.combo)}>
                  {index > 0 && caption.keys[0] === "G" && (
                    <span {...stylex.props(styles.thenWord)}>{t.caption.thenWord}</span>
                  )}
                  <Kbd xstyle={styles.bigKey}>{key}</Kbd>
                </span>
              ))}
            </span>
            <span aria-hidden {...stylex.props(styles.arrow)}>
              →
            </span>
            <span {...stylex.props(styles.meaning)}>{caption.meaning}</span>
            {caption.where && <span {...stylex.props(styles.where)}>{caption.where}</span>}
            {caption.go && (
              <button
                type="button"
                aria-label={t.caption.goButton(caption.meaning)}
                onClick={() => caption.go && go(caption.go)}
                {...stylex.props(styles.go)}
              >
                <CornerDownLeft aria-hidden size={13} strokeWidth={2} />
                {t.caption.go}
              </button>
            )}
          </>
        );
    }
  }
}

function Group({
  title,
  rows,
  onHover,
  wide = false,
}: {
  title: string;
  rows: Row[];
  onHover: (codes: readonly string[] | null) => void;
  /** Spread over two columns of the list. */
  wide?: boolean;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} {...stylex.props(styles.group, wide && styles.wide)}>
      <h3 id={id} {...stylex.props(styles.groupTitle)}>
        {title}
      </h3>
      <dl {...stylex.props(styles.list, wide && styles.twoColumns)}>
        {rows.map((row) => (
          <div
            key={row.label}
            onPointerEnter={() => onHover(row.codes)}
            onPointerLeave={() => onHover(null)}
            {...stylex.props(styles.row)}
          >
            <dt {...stylex.props(styles.term)}>{row.label}</dt>
            <dd {...stylex.props(styles.keys)}>
              {row.keys.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
