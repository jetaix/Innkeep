import * as stylex from "@stylexjs/stylex";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { freshnessQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { Button, buttonStyle } from "../../ui/button";
import { Hidden } from "../../ui/primitives";

const KEY = "innkeep:update-prompt-dismissed";
const listeners = new Set<() => void>();

function dismissed() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Hides the prompt until the browser tab is closed, once the host says "Later". */
function dismiss() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Private windows may refuse storage; the prompt then simply stays.
  }
  for (const listener of listeners) listener();
}

const WIDE = "@media (min-width: 48rem)";
const PRINT = "@media print";

const styles = stylex.create({
  // The extension runs in a desktop browser, so a phone is not asked to start it.
  prompt: {
    display: { default: "none", [WIDE]: "flex", [PRINT]: "none" },
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "1rem",
    rowGap: "0.5rem",
    marginTop: "1.25rem",
    marginInline: "1.5rem 2rem",
    padding: "0.5rem 0.5rem 0.5rem 1rem",
    borderRadius: radius.xl,
    backgroundColor: color.sunken,
    fontSize: text.base,
  },
  what: { flexGrow: 1, margin: 0 },
  link: { color: color.ink, textDecorationColor: color.lineStrong, textUnderlineOffset: 2 },
  actions: { display: "flex", alignItems: "center", gap: "0.25rem" },
});

/**
 * One line across the top of every page when the reservations pages were last
 * read seven days ago or more. Bookings themselves come from the calendar
 * links, so the line says what is old (guest names and payouts), that the
 * calendars are current when they are, how long ago, the button that lets the extension
 * read them again in one tab, and "Later". Everything else that is old, and
 * the way to refresh one source alone, are under Settings, Data.
 *
 * It waits for a working extension: while one has to be added or updated,
 * the corner button is the only thing asked.
 *
 * The link is deliberately not `noreferrer`: the extension recognises a tab
 * opened from Innkeep by its referrer, and closes only those.
 */
export function UpdatePrompt() {
  const { m } = useI18n("extension", "data");
  const t = m.extension.prompt.refresh;
  const hidden = useSyncExternalStore(subscribe, dismissed, () => false);
  // The extension's own pages (its setup guide, a run under way) need no reminder to start one.
  const onExtensionPage = useRouterState({
    select: (state) => state.location.pathname.startsWith("/extension"),
  });
  const { data } = useQuery(freshnessQuery);
  const readAt = data?.reservationsReadAt;
  if (hidden || onExtensionPage || !data || data.extension !== "ready" || readAt == null) return null;
  const days = Math.floor((Date.now() - readAt) / 86_400_000);

  return (
    <section aria-label={t.title} {...stylex.props(styles.prompt)}>
      <p {...stylex.props(styles.what)}>
        {t.body(days, data.calendarsFresh)}{" "}
        <Link to="/settings" search={{ tab: "data" }} {...stylex.props(styles.link)}>
          {t.what}
        </Link>
      </p>
      <div {...stylex.props(styles.actions)}>
        <Button size="sm" variant="ghost" onClick={dismiss}>
          {m.common.actions.later}
        </Button>
        {/* A plain link to Innkeep's own start page, which hands over to the extension. */}
        <a
          href="/extension/start?scope=reservations"
          target="_blank"
          rel="noopener"
          {...stylex.props(buttonStyle({ size: "sm", variant: "primary" }))}
        >
          {t.update}
          <Hidden> {m.common.actions.newTab}</Hidden>
        </a>
      </div>
    </section>
  );
}
