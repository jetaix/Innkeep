import * as stylex from "@stylexjs/stylex";
import { type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { glassStyle, type Shape, type Tint } from "../../brand/glass";
import { color } from "../../tokens.stylex";

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

// How far from the pointer a letter turns to glass, in the title's own em.
const REACH = 0.8;

const TINTS: Tint[] = ["coral", "blue", "green"];
const SHAPES: Shape[] = ["arch", "tile", "pill", "arch", "pill"];
const TURNS = ["-10deg", "7deg", "-4deg", "12deg", "-7deg", "4deg", "9deg"];

const styles = stylex.create({
  title: { position: "relative" },
  word: { whiteSpace: "nowrap" },
  // A letter leaves fast and comes back slowly, so the pointer leaves a short trail.
  letter: {
    transitionProperty: "opacity, filter",
    transitionDuration: "0.45s",
    transitionTimingFunction: "ease-in-out",
  },
  gone: { opacity: 0, filter: "blur(2px)", transitionDuration: "0.15s" },
  // Smaller than a slab of the page, so its cast shadow is too.
  piece: {
    translate: "-50% -54%",
    scale: "0.3",
    opacity: 0,
    pointerEvents: "none",
    boxShadow: `inset 0 1px 0 ${color.glassHi}, inset 0 0 0 1px color-mix(in oklab, ${color.glassHi} 55%, transparent), inset 0 -0.2em 0.25em -0.2em rgb(0 0 0 / 0.22), 0 0.16em 0.22em -0.12em color-mix(in oklab, var(--g) 75%, transparent)`,
    transitionProperty: "opacity, scale, rotate",
    transitionDuration: "0.45s",
    transitionTimingFunction: EASE,
  },
  at: (left: number, top: number) => ({ left, top }),
  here: { scale: "1", opacity: 0.9, transitionDuration: "0.25s" },
  turned: (turn: string) => ({ rotate: turn }),
});

const sizes = stylex.create({
  arch: { width: "0.56em", height: "0.76em" },
  pill: { width: "0.44em", height: "0.8em" },
  tile: { width: "0.62em", height: "0.62em" },
});

type Part = { key: string; char: string; n: number | null };

/** Words, then their characters. Only letters and digits turn to glass: each has a number. */
function split(text: string) {
  let n = 0;
  let at = 0;
  return text.split(" ").map((word) => {
    const parts: Part[] = Array.from(word, (char) => {
      const part = { key: `${at}`, char, n: /[\p{L}\p{N}]/u.test(char) ? n++ : null };
      at += 1;
      return part;
    });
    at += 1;
    return { key: `w${at}`, parts };
  });
}

type Spot = { left: number; top: number };

/**
 * The landing page's title. Under a mouse, the letters near the pointer turn
 * into small pieces of glass, and turn back once it has passed.
 *
 * The title is read from its label, so the split letters are only drawn. A
 * letter is a bare span and the glass is laid over the title, not put between
 * the letters: anything between two letters undoes their kerning, and the line
 * has to be set exactly as plain text would be.
 */
export function GlassTitle({ text, xstyle }: { text: string; xstyle?: stylex.StyleXStyles }) {
  const words = useMemo(() => split(text), [text]);
  const title = useRef<HTMLHeadingElement>(null);
  const letters = useRef<(HTMLSpanElement | null)[]>([]);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [near, setNear] = useState<ReadonlySet<number>>(new Set());

  // Where the middle of each letter is, for the glass that takes its place.
  const measure = useCallback(() => {
    const frame = title.current?.getBoundingClientRect();
    if (!frame) return;
    const next = letters.current.map((letter) => {
      const box = letter?.getBoundingClientRect();
      if (!box) return { left: 0, top: 0 };
      return {
        left: Math.round(box.left + box.width / 2 - frame.left),
        top: Math.round(box.top + box.height / 2 - frame.top),
      };
    });
    setSpots((now) =>
      now.length === next.length && next.every((s, n) => s.left === now[n]?.left && s.top === now[n]?.top)
        ? now
        : next,
    );
  }, []);

  // The lines break elsewhere when the title changes width, or once its face has loaded.
  useEffect(() => {
    const element = title.current;
    if (!element || !("ResizeObserver" in window)) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [measure]);

  function follow(event: PointerEvent<HTMLHeadingElement>) {
    if (event.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reach = Number.parseFloat(getComputedStyle(event.currentTarget).fontSize) * REACH;
    const next = new Set<number>();
    letters.current.forEach((letter, n) => {
      if (!letter) return;
      const box = letter.getBoundingClientRect();
      const x = box.left + box.width / 2 - event.clientX;
      const y = box.top + box.height / 2 - event.clientY;
      if (x * x + y * y < reach * reach) next.add(n);
    });
    setNear((now) => (now.size === next.size && [...next].every((n) => now.has(n)) ? now : next));
  }

  function leave() {
    setNear((now) => (now.size === 0 ? now : new Set()));
  }

  return (
    <h1
      ref={title}
      aria-label={text}
      onPointerEnter={measure}
      onPointerMove={follow}
      onPointerLeave={leave}
      onPointerCancel={leave}
      {...stylex.props(styles.title, xstyle)}
    >
      <span aria-hidden>
        {words.map((word, i) => (
          <span key={word.key}>
            {i > 0 && " "}
            <span {...stylex.props(styles.word)}>
              {word.parts.map(({ key, char, n }) =>
                n === null ? (
                  char
                ) : (
                  <span
                    key={key}
                    ref={(element) => {
                      letters.current[n] = element;
                    }}
                    {...stylex.props(styles.letter, near.has(n) && styles.gone)}
                  >
                    {char}
                  </span>
                ),
              )}
            </span>
          </span>
        ))}
      </span>
      <span aria-hidden>
        {spots.map((spot, n) => {
          const on = near.has(n);
          const shape = SHAPES[n % SHAPES.length] ?? "arch";
          return (
            <span
              key={n}
              {...stylex.props(
                glassStyle(TINTS[n % TINTS.length] ?? "coral", shape),
                styles.piece,
                sizes[shape],
                styles.at(spot.left, spot.top),
                on && styles.here,
                on && styles.turned(TURNS[n % TURNS.length] ?? "0deg"),
              )}
            />
          );
        })}
      </span>
    </h1>
  );
}
