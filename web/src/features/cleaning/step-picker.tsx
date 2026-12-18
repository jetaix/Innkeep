import * as stylex from "@stylexjs/stylex";
import { ChevronDown } from "lucide-react";
import { CLEANING_STEPS, type CleaningStep } from "@/features/cleaning/compute";
import type { Messages } from "@/i18n/messages";
import { color, radius, text } from "../../tokens.stylex";

const COARSE = "@media (pointer: coarse)";

const styles = stylex.create({
  // A badge that is also a menu: the status reads as it always did, and a click changes it.
  pick: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    borderRadius: radius.full,
    transitionProperty: "background-color, color, box-shadow",
    transitionDuration: "150ms",
    boxShadow: { default: "none", ":hover": `inset 0 0 0 1px ${color.lineStrong}` },
  },
  select: {
    appearance: "none",
    // As wide as the status it shows, not as the longest one it offers.
    fieldSizing: "content",
    margin: 0,
    paddingBlock: { default: "0.1875rem", [COARSE]: "0.375rem" },
    paddingInlineStart: "0.625rem",
    paddingInlineEnd: "1.5rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: radius.full,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    // 16 px on a phone, so Safari does not zoom in when it opens.
    fontSize: { default: text.sm, [COARSE]: text.field },
    fontWeight: 500,
    lineHeight: 1.3,
    cursor: "pointer",
    outline: { default: "none", ":focus-visible": `2px solid ${color.focus}` },
    outlineOffset: 2,
  },
  busy: { opacity: 0.6, cursor: "progress" },
  chevron: { position: "absolute", insetInlineEnd: "0.5rem", pointerEvents: "none" },
});

const tones = stylex.create({
  none: { boxShadow: `inset 0 0 0 1px ${color.line}`, color: color.muted },
  asked: { boxShadow: `inset 0 0 0 1px ${color.lineStrong}`, color: color.ink },
  waiting: { backgroundColor: color.warnBg, color: color.warn },
  confirmed: { backgroundColor: `color-mix(in oklab, ${color.good} 10%, transparent)`, color: color.good },
  refused: { backgroundColor: color.criticalBg, color: color.critical },
  done: { backgroundColor: color.good, color: color.inverse },
});

/**
 * The one status of a cleaning, changed in place: message sent, waiting for a reply,
 * confirmed, refused or done. "Not asked yet" is only offered while it is the status.
 */
export function StepPicker({
  value,
  words,
  busy,
  onChange,
}: {
  value: CleaningStep | "none";
  words: Messages["cleaning"]["request"]["status"];
  busy: boolean;
  onChange: (step: CleaningStep) => void;
}) {
  const options = value === "none" ? (["none", ...CLEANING_STEPS] as const) : CLEANING_STEPS;
  return (
    <span {...stylex.props(styles.pick, tones[value], busy && styles.busy)}>
      <select
        value={value}
        aria-label={words.label}
        aria-busy={busy}
        disabled={busy}
        onChange={(event) => {
          const step = event.currentTarget.value;
          if (step !== "none") onChange(step as CleaningStep);
        }}
        {...stylex.props(styles.select, busy && styles.busy)}
      >
        {options.map((option) => (
          <option key={option} value={option} disabled={option === "none"}>
            {words[option]}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden size={12} strokeWidth={2} {...stylex.props(styles.chevron)} />
    </span>
  );
}
