import * as stylex from "@stylexjs/stylex";
import { LoaderCircle } from "lucide-react";

const spin = stylex.keyframes({ to: { rotate: "360deg" } });

const styles = stylex.create({
  spinner: {
    flexShrink: 0,
    animationName: spin,
    // Slower, not stopped, for someone who asked for less motion: it still says something is happening.
    animationDuration: { default: "0.8s", "@media (prefers-reduced-motion: reduce)": "2.4s" },
    animationTimingFunction: "linear",
    animationIterationCount: "infinite",
  },
});

/** A turning circle beside the words of a button whose work is under way. Decorative: the words say it. */
export function Spinner({ size = 16 }: { size?: number }) {
  return <LoaderCircle aria-hidden size={size} strokeWidth={2} {...stylex.props(styles.spinner)} />;
}
