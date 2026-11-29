import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState } from "react";

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

// Text comes into focus, like the first screen does.
const focus = stylex.keyframes({ from: { opacity: 0, translate: "0 28px", filter: "blur(10px)" } });
// A field or a panel is too large to blur: it rises into place.
const rise = stylex.keyframes({ from: { opacity: 0, translate: "0 40px", scale: "0.98" } });

const styles = stylex.create({
  waiting: { opacity: 0 },
  text: {
    animationName: focus,
    animationDuration: "0.9s",
    animationTimingFunction: EASE,
    animationFillMode: "both",
  },
  panel: {
    animationName: rise,
    animationDuration: "1.1s",
    animationTimingFunction: EASE,
    animationFillMode: "both",
  },
  after: (delay: string) => ({ animationDelay: delay }),
});

type State = "still" | "waiting" | "settling";

/**
 * A part of the page that settles into place the first time it is scrolled to.
 *
 * The page is whole without it: a part is hidden only once this has run, only
 * if it is still below the screen, and never for a reader who asked for less
 * motion. What is on screen when the page opens, or already scrolled past,
 * stays as it is.
 */
export function useSettle<T extends HTMLElement = HTMLDivElement>(
  kind: "text" | "panel" = "text",
  delay = 0,
) {
  const ref = useRef<T>(null);
  const [state, setState] = useState<State>("still");

  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    setState("waiting");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const passed = entry.boundingClientRect.bottom < 0;
        if (!entry.isIntersecting && !passed) return;
        setState(passed ? "still" : "settling");
        observer.disconnect();
      },
      // A little way in, so the reader sees it arrive.
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const style =
    state === "waiting"
      ? styles.waiting
      : state === "settling"
        ? [styles[kind], delay > 0 && styles.after(`${delay}ms`)]
        : null;
  return { ref, style };
}
