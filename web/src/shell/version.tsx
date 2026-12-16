import * as stylex from "@stylexjs/stylex";
import { ArrowUpRight } from "lucide-react";
import { useI18n } from "../i18n";
import { releaseUrl, version } from "../site";
import { color, radius, text } from "../tokens.stylex";

const REDUCED = "@media (prefers-reduced-motion: reduce)";

const styles = stylex.create({
  link: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.375rem",
    borderRadius: radius.full,
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.sm,
    fontVariantNumeric: "tabular-nums",
    textDecoration: "none",
    transitionProperty: "color",
    transitionDuration: "150ms",
  },
  dot: { opacity: 0.5 },
  news: { textDecoration: "underline", textUnderlineOffset: "0.2em", textDecorationThickness: "1px" },
  // The arrow nudges up and right on hover: the link leaves for GitHub.
  arrow: {
    flexShrink: 0,
    transform: {
      default: "none",
      [stylex.when.ancestor(":hover")]: { default: "translate(1px, -1px)", [REDUCED]: "none" },
    },
    transitionProperty: "transform",
    transitionDuration: "150ms",
  },
});

/**
 * "Version 0.3.0 · What's new": which version of Innkeep this is, linked to
 * its GitHub Release (`web-v<version>`), the same page for innkeep.club and a
 * self-hosted server built from that version.
 */
export function VersionLink({ xstyle }: { xstyle?: stylex.StyleXStyles }) {
  const t = useI18n().m.common.version;
  return (
    <a
      href={releaseUrl}
      target="_blank"
      rel="noreferrer"
      aria-label={t.label(version)}
      title={t.label(version)}
      data-testid="version"
      {...stylex.props(styles.link, stylex.defaultMarker(), xstyle)}
    >
      <span>{t.name(version)}</span>
      <span aria-hidden="true" {...stylex.props(styles.dot)}>
        ·
      </span>
      <span {...stylex.props(styles.news)}>{t.whatsNew}</span>
      <ArrowUpRight size={14} aria-hidden="true" {...stylex.props(styles.arrow)} />
    </a>
  );
}
