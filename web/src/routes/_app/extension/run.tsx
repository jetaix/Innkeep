import * as stylex from "@stylexjs/stylex";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { extensionQuery, sessionQuery } from "../../../api/queries";
import { loadMessages, useI18n } from "../../../i18n";
import { color, text } from "../../../tokens.stylex";
import { buttonStyle } from "../../../ui/button";
import { Card, PageHeader } from "../../../ui/primitives";

/**
 * The page the browser extension watches for. When it sees this address it
 * takes the tab through the host's pages. If the extension is missing or too
 * old nothing happens: after ten seconds the page says, step by step, what
 * to do, with a button to try again.
 *
 * The extension reads the address only (`/extension/run?scope=…&key=…`), so
 * the route declares no search of its own: the router leaves the address as
 * `/extension/start` wrote it.
 */
export const Route = createFileRoute("/_app/extension/run")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.ensureQueryData(sessionQuery);
    if (!session.signedIn) throw redirect({ to: "/overview" });
  },
  loader: ({ context: { queryClient } }) => {
    void loadMessages("extension");
    return queryClient.ensureQueryData(extensionQuery);
  },
  component: RunPage,
});

const styles = stylex.create({
  card: { maxWidth: "36rem", padding: "1.5rem" },
  starting: { margin: 0, fontSize: text.md, fontWeight: 500 },
  keep: { margin: "0.5rem 0 0", color: color.muted, fontSize: text.base, lineHeight: 1.625 },
  stuckTitle: { margin: 0, color: color.ink, fontWeight: 500 },
  intro: { margin: "0.25rem 0 0" },
  steps: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    margin: "0.5rem 0 0",
    paddingInlineStart: "1.25rem",
    listStyleType: "decimal",
  },
  buttons: { display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "1rem" },
});

/** How long the extension has to take the tab away before the page asks for help. */
const PATIENCE_MS = 10_000;

/**
 * Starts the same run again with a new key. A run of one Data row cannot be
 * named again from here (its address says only "source"), so that one
 * reloads the page, which works while its key is fresh.
 */
function retry() {
  const scope = new URLSearchParams(window.location.search).get("scope");
  if (scope === "all" || scope === "reservations") window.location.assign(`/extension/start?scope=${scope}`);
  else window.location.reload();
}

function RunPage() {
  const t = useI18n("extension").m.extension.run;
  const { required } = useSuspenseQuery(extensionQuery).data;
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setStuck(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <Card xstyle={styles.card}>
        {stuck ? (
          <div role="status">
            <p {...stylex.props(styles.stuckTitle)}>{t.stuck.title}</p>
            <p {...stylex.props(styles.keep, styles.intro)}>{t.stuck.intro}</p>
            <ol {...stylex.props(styles.keep, styles.steps)}>
              <li>{t.stuck.install}</li>
              <li>{t.stuck.reload(required)}</li>
              <li>{t.stuck.retry}</li>
            </ol>
            <div {...stylex.props(styles.buttons)}>
              <button
                type="button"
                onClick={retry}
                {...stylex.props(buttonStyle({ size: "sm", variant: "primary" }))}
              >
                {t.stuck.again}
              </button>
              <Link to="/extension" {...stylex.props(buttonStyle({ size: "sm" }))}>
                {t.stuck.guide}
              </Link>
              <Link
                to="/settings"
                search={{ tab: "data" }}
                {...stylex.props(buttonStyle({ size: "sm", variant: "ghost" }))}
              >
                {t.stuck.data}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <p role="status" {...stylex.props(styles.starting)}>
              {t.starting}
            </p>
            <p {...stylex.props(styles.keep)}>{t.keepOpen}</p>
          </>
        )}
      </Card>
    </>
  );
}
