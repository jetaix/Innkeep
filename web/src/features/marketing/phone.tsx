import * as stylex from "@stylexjs/stylex";
import { useI18n } from "../../i18n";
import { pillStyle } from "../../brand/pill";
import { site } from "../../site";
import { color } from "../../tokens.stylex";

export type Screen = "today" | "stays" | "cleaning" | "reviews" | "revenue" | "pricing";

const styles = stylex.create({
  // The phone itself: a dark edge around a screen from the real app.
  phone: {
    display: "block",
    width: "100%",
    maxWidth: "16.5rem",
    height: "auto",
    aspectRatio: "660 / 1434",
    borderWidth: "0.375rem",
    borderStyle: "solid",
    borderColor: color.ink,
    borderRadius: "2.5rem",
    backgroundColor: color.panel,
    boxShadow: "0 40px 70px -40px rgb(0 0 0 / 0.55)",
  },
});

/** A screen of Innkeep for iPhone, in the reader's language. */
export function Phone({
  screen,
  eager,
  xstyle,
}: {
  screen: Screen;
  /** For a picture at the top of its page: loaded with it, not when scrolled to. */
  eager?: boolean;
  xstyle?: stylex.StyleXStyles;
}) {
  const { m, locale } = useI18n("mobile");
  return (
    <img
      src={`/app/${locale === "fr" ? "fr" : "en"}/${screen}.webp`}
      alt={m.mobile.screens[screen].alt}
      width={660}
      height={1434}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      {...stylex.props(styles.phone, xstyle)}
    />
  );
}

/** The way to the App Store. */
export function StoreLink({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const { m } = useI18n("mobile");
  return (
    <a href={site.appStore} {...stylex.props(pillStyle(variant, "lg"))}>
      {m.mobile.store}
    </a>
  );
}
