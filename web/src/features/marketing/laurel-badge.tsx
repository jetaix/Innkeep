import * as stylex from "@stylexjs/stylex";
import { useI18n } from "../../i18n";
import { color, font } from "../../tokens.stylex";

/**
 * Which of the badge's wordings the landing page shows. Each one is true:
 * never put a number of customers or users here that Innkeep cannot prove
 * (App Review guideline 2.3, and French consumer law on misleading claims).
 * The App Store's first screenshot picks the same way, in
 * `docs/store/images.html` (BADGE).
 */
export const BADGE: BadgeWording = "trial";

export type BadgeWording = "trial" | "sync" | "commission" | "open";

// One laurel branch, the left one; the right one is the same, mirrored.
const STEM = "M34.6 96A46 46 0 0 1 33.3 18.9";
const LEAVES =
  "M30.9 93.4C25.6 89 18.1 89.3 14.1 94.1C18.5 98.5 26 98.2 30.9 93.4ZM30.9 93.4C34 88.5 32.8 82.2 28.3 79.3C25.1 83.6 26.2 89.9 30.9 93.4ZM21.8 84C18.2 78.6 11.1 76.8 6.1 80.1C9 85.4 16 87.2 21.8 84ZM21.8 84C26 80.3 26.6 74.2 23.2 70.4C19.1 73.4 18.5 79.6 21.8 84ZM15.7 72.5C13.8 66.5 7.8 63 2.3 64.7C3.5 70.3 9.5 73.9 15.7 72.5ZM15.7 72.5C20.6 70.2 22.8 64.7 20.7 60.3C16.1 62 13.8 67.5 15.7 72.5ZM13.1 59.8C13 53.7 8.4 48.8 2.9 49C2.4 54.5 7 59.3 13.1 59.8ZM13.1 59.8C18.2 59 21.7 54.5 21 49.9C16.3 50.2 12.7 54.6 13.1 59.8ZM14.2 46.8C15.7 41.2 12.8 35.5 7.7 34.1C5.8 39.1 8.7 44.8 14.2 46.8ZM14.2 46.8C19 47.4 23.5 44.3 24 39.8C19.7 38.8 15.2 42 14.2 46.8ZM18.8 34.6C21.7 29.9 20.6 23.9 16.3 21.3C13.2 25.3 14.4 31.3 18.8 34.6ZM18.8 34.6C23.1 36.5 28 34.8 29.8 30.9C26 28.8 21.1 30.5 18.8 34.6ZM26.7 24.2C30.6 20.7 31.2 14.9 27.9 11.3C24.1 14.2 23.5 20 26.7 24.2ZM26.7 24.2C30.1 27.1 35.1 26.9 37.7 23.7C34.8 20.8 29.9 21.1 26.7 24.2ZM33.3 18.9C39.4 19.8 45.1 16 45.9 10.4C40.4 9 34.7 12.8 33.3 18.9Z";

const styles = stylex.create({
  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.75rem",
    margin: 0,
    // The ink, not coral: colour means Airbnb, Booking.com or a status.
    color: color.ink,
  },
  branch: { flexShrink: 0, width: "2.5rem", height: "4.75rem" },
  mirrored: { scale: "-1 1" },
  words: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    fontFamily: font.display,
    textTransform: "uppercase",
    lineHeight: 1,
  },
  // The small lines in the muted ink, under the big one.
  small: { color: color.muted, fontSize: "0.8125rem", fontWeight: 500, letterSpacing: "0.12em" },
  big: { margin: "0.3rem 0", fontSize: "2.25rem", fontWeight: 600, letterSpacing: "-0.01em" },
});

/** A short, true line of reassurance between two laurel branches. */
export function LaurelBadge({
  wording = BADGE,
  xstyle,
}: {
  wording?: BadgeWording;
  xstyle?: stylex.StyleXStyles;
}) {
  const { m } = useI18n("marketing");
  const t = m.marketing.badge[wording];
  return (
    <p {...stylex.props(styles.badge, xstyle)}>
      <Branch />
      <span {...stylex.props(styles.words)}>
        <span {...stylex.props(styles.small)}>{t.above}</span>
        <span {...stylex.props(styles.big)}>{t.big}</span>
        <span {...stylex.props(styles.small)}>{t.below}</span>
      </span>
      <Branch mirrored />
    </p>
  );
}

function Branch({ mirrored = false }: { mirrored?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 6 49 93" {...stylex.props(styles.branch, mirrored && styles.mirrored)}>
      <path d={STEM} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d={LEAVES} fill="currentColor" />
    </svg>
  );
}
