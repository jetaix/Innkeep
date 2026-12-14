import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import { LogOut, Settings } from "lucide-react";
import { useId } from "react";
import { signOutStyles, useSignOut } from "../features/auth/sign-out";
import { useI18n } from "../i18n";
import { color, radius, shadow, text } from "../tokens.stylex";
import { Spinner } from "../ui/spinner";
import { LanguageSwitch, ThemeSwitch } from "./preferences";

const COARSE = "@media (pointer: coarse)";

const styles = stylex.create({
  trigger: {
    display: "flex",
    alignItems: "center",
    gap: "0.625rem",
    width: "100%",
    minWidth: 0,
    height: { default: "2.5rem", [COARSE]: "2.75rem" },
    paddingInline: "0.375rem",
    borderWidth: 0,
    borderRadius: radius.full,
    backgroundColor: {
      default: "transparent",
      ":hover": `color-mix(in oklab, ${color.sunken} 70%, transparent)`,
    },
    color: { default: color.muted, ":hover": color.ink },
    fontFamily: "inherit",
    fontSize: text.sm,
    fontWeight: 500,
    textAlign: "start",
    cursor: "pointer",
  },
  avatar: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: "1.75rem",
    height: "1.75rem",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
    color: color.ink,
    fontSize: text.xs,
    fontWeight: 600,
  },
  name: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  // Opens above the avatar, at the foot of the menu.
  menu: {
    position: "fixed",
    insetInline: "0.75rem auto",
    bottom: "4rem",
    top: "auto",
    width: "14rem",
    margin: 0,
    padding: "0.375rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.line,
    borderRadius: radius.lg,
    backgroundColor: color.panel,
    color: color.ink,
    boxShadow: shadow.panel,
  },
  email: {
    margin: 0,
    padding: "0.375rem 0.5rem 0.5rem",
    overflow: "hidden",
    color: color.muted,
    fontSize: text.sm,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  switches: { display: "flex", flexDirection: "column", gap: "0.375rem", padding: "0.25rem" },
  item: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    width: "100%",
    height: { default: "2rem", [COARSE]: "2.5rem" },
    paddingInline: "0.5rem",
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: { default: "transparent", ":hover": color.sunken, ":focus-visible": color.sunken },
    color: color.ink,
    fontFamily: "inherit",
    fontSize: text.sm,
    textAlign: "start",
    textDecoration: "none",
    cursor: "pointer",
  },
});

/** "Jonathan Etaix" → "JE"; an email or a single word gives its first letter. */
export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

/**
 * Who is signed in, as an avatar at the foot of the menu. It opens a small
 * menu: Settings, where the theme and the language are chosen, and the way out.
 * A visitor has no Settings page, so their menu holds the theme and the language.
 */
export function AccountMenu({
  name,
  email,
  hasSettings,
}: {
  name?: string;
  email?: string;
  hasSettings: boolean;
}) {
  const { m } = useI18n();
  const id = useId();
  const leave = useSignOut();
  const shown = name || email || "";
  const hide = () => document.getElementById(id)?.hidePopover();

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={shown ? `${m.common.account.menu}, ${shown}` : m.common.account.menu}
        {...stylex.props(styles.trigger)}
      >
        <span aria-hidden {...stylex.props(styles.avatar)}>
          {initials(shown) || "?"}
        </span>
        <span {...stylex.props(styles.name)}>{shown || m.common.account.menu}</span>
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        aria-label={m.common.account.menu}
        {...stylex.props(styles.menu)}
      >
        {email && <p {...stylex.props(styles.email)}>{email}</p>}
        {hasSettings ? (
          <Link to="/settings" role="menuitem" onClick={hide} {...stylex.props(styles.item)}>
            <Settings aria-hidden size={16} strokeWidth={1.75} />
            {m.common.nav.settings}
          </Link>
        ) : (
          <div {...stylex.props(styles.switches)}>
            <ThemeSwitch />
            <LanguageSwitch />
          </div>
        )}
        <button
          type="button"
          role="menuitem"
          disabled={leave.isPending}
          aria-busy={leave.isPending}
          onClick={() => leave.mutate()}
          {...stylex.props(styles.item, leave.isPending && signOutStyles.busy)}
        >
          {leave.isPending ? <Spinner /> : <LogOut aria-hidden size={16} strokeWidth={1.75} />}
          {leave.isPending ? m.common.account.signingOut : m.common.account.signOut}
        </button>
      </div>
    </>
  );
}
