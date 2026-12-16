import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Brand } from "../brand/glass";
import { Logo } from "../brand/logo";
import { pillStyle } from "../brand/pill";
import { loadMessages, useI18n } from "../i18n";
import { LanguageSwitch, ThemeSwitch } from "../shell/preferences";
import { VersionLink } from "../shell/version";
import { landingOnly, site, hostedSite } from "../site";
import { color, text } from "../tokens.stylex";

/**
 * The frame of the public pages (the landing page, the guides, the
 * comparisons): the brand's colours and display face, the header and the
 * footer. A page fills the space between the two.
 */
export const Route = createFileRoute("/_site")({
  // Waited for, so a page's head tags and its static HTML have their words.
  loader: () =>
    loadMessages("marketing", "alternatives", "guides", "ai", "design", "mobile", "handoff", "billing"),
  component: SiteFrame,
});

const TINY = "@media (min-width: 22rem)";
const SMALL = "@media (min-width: 40rem)";
const WIDE = "@media (min-width: 48rem)";
const WIDEST = "@media (min-width: 64rem)";

const styles = stylex.create({
  frame: { minHeight: "100dvh", overflowX: "clip" },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 40,
    paddingTop: "0.75rem",
    paddingInline: { default: "0.75rem", [SMALL]: "1.25rem" },
    // The page scrolls under the bar: above it, the ground fades the text out instead of showing it.
    backgroundImage: `linear-gradient(to bottom, ${color.bg} 0.75rem, color-mix(in oklab, ${color.bg} 0%, transparent))`,
  },
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: { default: "0.5rem", [SMALL]: "1rem" },
    maxWidth: "72rem",
    height: "3.5rem",
    marginInline: "auto",
    paddingInlineStart: { default: "1rem", [SMALL]: "1.25rem" },
    paddingInlineEnd: "0.5rem",
    borderRadius: "999px",
    backgroundColor: `color-mix(in oklab, ${color.bg} 72%, transparent)`,
    boxShadow: `0 0 0 1px color-mix(in oklab, ${color.ink} 7%, transparent)`,
    backdropFilter: "blur(24px) saturate(1.5)",
  },
  home: { borderRadius: "999px", color: color.ink, textDecoration: "none" },
  nav: { display: "flex", alignItems: "center", gap: "0.125rem", fontSize: text.base },
  link: {
    paddingBlock: "0.375rem",
    paddingInline: { default: "0.5rem", [SMALL]: "0.75rem" },
    whiteSpace: "nowrap",
    borderRadius: "999px",
    backgroundColor: {
      default: "transparent",
      ":hover": `color-mix(in oklab, ${color.ink} 6%, transparent)`,
    },
    color: { default: color.muted, ":hover": color.ink },
    textDecoration: "none",
    transitionProperty: "background-color, color",
    transitionDuration: "150ms",
  },
  // The page's own sections fit on a wide screen only; a phone keeps signing in and the one action.
  wideOnly: { display: { default: "none", [WIDE]: "block" } },
  // One link more than a tablet's bar holds: the footer has it at every width.
  widestOnly: { display: { default: "none", [WIDEST]: "block" } },
  // The narrowest phones (320px) hold the logo and the one action only.
  roomy: { display: { default: "none", [TINY]: "block" } },
  action: { marginInlineStart: { default: "0.25rem", [SMALL]: "0.5rem" }, whiteSpace: "nowrap" },
  short: { display: { default: "inline", [SMALL]: "none" } },
  long: { display: { default: "none", [SMALL]: "inline" } },
  footer: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: "2rem",
    rowGap: "1.25rem",
    maxWidth: "72rem",
    marginTop: "6rem",
    marginInline: "auto",
    paddingBlock: "2.5rem",
    paddingInline: { default: "1.25rem", [SMALL]: "2rem" },
    color: color.muted,
    fontSize: text.base,
  },
  ink: { color: color.ink },
  plain: { margin: 0 },
  footNav: { display: "flex", flexWrap: "wrap", columnGap: "1.25rem", rowGap: "0.5rem" },
  footLink: {
    color: { default: "inherit", ":hover": color.ink },
    textDecoration: "none",
    transitionProperty: "color",
    transitionDuration: "150ms",
  },
  switches: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem 0.75rem" },
});

function SiteFrame() {
  return (
    <Brand xstyle={styles.frame}>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
    </Brand>
  );
}

function SiteHeader() {
  const { m } = useI18n("marketing", "alternatives", "guides", "ai", "mobile");
  const t = m.marketing;
  return (
    <header {...stylex.props(styles.header)}>
      <div {...stylex.props(styles.bar)}>
        <Link to="/" {...stylex.props(styles.home)}>
          <Logo tone="color" />
        </Link>
        <nav aria-label={t.nav.label} {...stylex.props(styles.nav)}>
          <Link to="/" hash="features" {...stylex.props(styles.link, styles.wideOnly)}>
            {t.nav.features}
          </Link>
          <Link to="/" hash="limits" {...stylex.props(styles.link, styles.wideOnly)}>
            {t.nav.limits}
          </Link>
          <Link to="/plans" {...stylex.props(styles.link, styles.wideOnly)}>
            {t.nav.pricing}
          </Link>
          <Link to="/app" {...stylex.props(styles.link, styles.widestOnly)}>
            {m.mobile.nav}
          </Link>
          <Link to="/alternatives" {...stylex.props(styles.link, styles.wideOnly)}>
            {m.alternatives.nav.alternatives}
          </Link>
          <Link to="/guides" {...stylex.props(styles.link, styles.wideOnly)}>
            {m.guides.nav}
          </Link>
          <Link to="/ai" {...stylex.props(styles.link, styles.wideOnly)}>
            {m.ai.nav}
          </Link>
          {!landingOnly && (
            <Link to="/login" {...stylex.props(styles.link, styles.roomy)}>
              {t.nav.signIn}
            </Link>
          )}
          {hostedSite ? (
            <Link to="/signup" {...stylex.props(pillStyle("primary"), styles.action)}>
              <span {...stylex.props(styles.short)}>{t.nav.trialShort}</span>
              <span {...stylex.props(styles.long)}>{t.nav.trial}</span>
            </Link>
          ) : (
            <Link to="/overview" {...stylex.props(pillStyle("primary"), styles.action)}>
              {t.nav.dashboard}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  const { m } = useI18n("marketing", "ai", "design", "guides", "mobile");
  const t = m.marketing;
  return (
    <footer {...stylex.props(styles.footer)}>
      <Logo tone="color" xstyle={styles.ink} />
      <p {...stylex.props(styles.plain)}>{t.footer.disclaimer}</p>
      <nav aria-label={t.footer.label} {...stylex.props(styles.footNav)}>
        <Link to="/plans" {...stylex.props(styles.footLink)}>
          {t.nav.pricing}
        </Link>
        <Link to="/app" {...stylex.props(styles.footLink)}>
          {m.mobile.nav}
        </Link>
        <Link to="/alternatives" {...stylex.props(styles.footLink)}>
          {t.footer.alternatives}
        </Link>
        <Link to="/ai" {...stylex.props(styles.footLink)}>
          {m.ai.nav}
        </Link>
        <Link to="/design" {...stylex.props(styles.footLink)}>
          {m.design.nav}
        </Link>
        <Link to="/guides" {...stylex.props(styles.footLink)}>
          {m.guides.nav}
        </Link>
        <Link to="/privacy" {...stylex.props(styles.footLink)}>
          {t.footer.privacy}
        </Link>
        <a href={`${site.repo}/blob/main/LICENSE`} {...stylex.props(styles.footLink)}>
          {t.footer.license}
        </a>
      </nav>
      <div {...stylex.props(styles.switches)}>
        <VersionLink />
        <LanguageSwitch />
        <ThemeSwitch />
      </div>
    </footer>
  );
}
