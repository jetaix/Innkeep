import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { Suspense } from "react";
import { sync } from "../../api/mutations";
import { freshnessQuery, sessionQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, text } from "../../tokens.stylex";
import { Button, buttonStyle } from "../../ui/button";
import { Modal } from "../../ui/modal";
import { Hidden } from "../../ui/primitives";

const WIDE = "@media (min-width: 48rem)";

const styles = stylex.create({
  // Something to do: the arrow takes the warning's colour, and the words say what.
  due: { color: color.warn },
  // The second part, under a hairline of its own.
  next: {
    marginTop: "1.25rem",
    paddingTop: "1.25rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  title: { margin: 0, fontSize: text.base, fontWeight: 600 },
  line: { margin: "0.25rem 0 0", fontSize: text.base, lineHeight: 1.6 },
  muted: { color: color.muted },
  late: { color: color.critical },
  steps: { margin: "0.75rem 0 0", paddingInlineStart: "1.25rem", fontSize: text.base, lineHeight: 1.6 },
  step: { paddingBlock: "0.125rem" },
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem", marginTop: "0.875rem" },
  link: {
    color: color.ink,
    fontSize: text.base,
    textDecorationColor: color.lineStrong,
    textUnderlineOffset: 2,
  },
  // A run of the extension needs a computer: a phone is told so instead.
  computer: { display: { default: "none", [WIDE]: "block" } },
  desktop: { display: { default: "none", [WIDE]: "inline-flex" } },
  phone: { display: { default: "inline", [WIDE]: "none" }, color: color.muted, fontSize: text.sm },
});

/**
 * How old the dates are, at the top right of the pages that show stays, and
 * the way to sync: the web's counterpart of the iPhone app's sync button.
 * Dates come first, since everything else hangs on them: read again at a
 * press. Then the guest names, which calendar links never carry, with what
 * to do before the extension can read them.
 */
export function SyncButton() {
  return (
    <Suspense>
      <Sync />
    </Suspense>
  );
}

function Sync() {
  const { m, fmt } = useI18n("extension");
  const t = m.extension.sync;
  const { data: session } = useQuery(sessionQuery);
  const { data } = useQuery(freshnessQuery);
  const run = useMutation(sync);
  // Only an admin may sync, and with no calendar link there is nothing to.
  if (!session?.signedIn || session.role !== "admin" || !data || data.dates.linked === 0) return null;

  const { at, late } = data.dates;
  const { airbnb, booking } = data.nameless;
  const nameless = airbnb + booking;
  const ago = at == null ? null : fmt.timeAgo(at);
  const label = late ? t.late : nameless > 0 ? t.names(nameless) : ago ? t.synced(ago) : t.notSynced;

  return (
    <Modal
      wide
      title={t.title}
      label={
        <>
          <RefreshCw aria-hidden size={14} {...stylex.props((late || nameless > 0) && styles.due)} />
          {label}
        </>
      }
    >
      <section>
        <h3 {...stylex.props(styles.title)}>{t.dates.title}</h3>
        <p role="status" {...stylex.props(styles.line, late && styles.late)}>
          {late ? t.dates.late : ago ? t.dates.fresh(ago) : t.dates.never}
        </p>
        <p {...stylex.props(styles.line, styles.muted)}>{t.dates.how}</p>
        {run.error && (
          <p role="alert" {...stylex.props(styles.line, styles.late)}>
            {t.dates.failed}
          </p>
        )}
        <div {...stylex.props(styles.actions)}>
          <Button
            variant={nameless > 0 ? "secondary" : "primary"}
            disabled={run.isPending}
            aria-busy={run.isPending}
            onClick={() => run.mutate(false)}
          >
            {run.isPending ? t.dates.running : t.dates.now}
          </Button>
          {late && (
            <Link to="/properties" {...stylex.props(styles.link)}>
              {t.dates.check}
            </Link>
          )}
        </div>
      </section>

      <section {...stylex.props(styles.next)}>
        <h3 {...stylex.props(styles.title)}>{t.guests.title}</h3>
        {data.extension !== "ready" ? (
          <>
            <p {...stylex.props(styles.line)}>
              {data.extension === "outdated" ? t.guests.outdated : t.guests.missing}
            </p>
            <div {...stylex.props(styles.actions)}>
              <Link to="/extension" {...stylex.props(styles.link)}>
                {t.guests.guide}
              </Link>
            </div>
          </>
        ) : nameless === 0 ? (
          <p {...stylex.props(styles.line, styles.muted)}>{t.guests.done}</p>
        ) : (
          <>
            <p {...stylex.props(styles.line)}>{t.guests.count(nameless)}</p>
            <ol {...stylex.props(styles.steps, styles.computer)}>
              <li {...stylex.props(styles.step)}>
                {t.guests.signIn(
                  airbnb > 0 && booking > 0
                    ? t.guests.both
                    : booking > 0
                      ? t.guests.booking
                      : m.common.sources.airbnb,
                )}
              </li>
              <li {...stylex.props(styles.step)}>{t.guests.press}</li>
              <li {...stylex.props(styles.step)}>{t.guests.back}</li>
            </ol>
            <div {...stylex.props(styles.actions)}>
              <a
                // Not `noreferrer`: the extension recognises a tab opened from Innkeep by its referrer.
                href="/extension/start?scope=reservations"
                target="_blank"
                rel="noopener"
                {...stylex.props(buttonStyle({ variant: "primary" }), styles.desktop)}
              >
                {m.extension.prompt.refresh.update}
                <Hidden> {m.common.actions.newTab}</Hidden>
              </a>
              <span {...stylex.props(styles.phone)}>{m.extension.cta.computer}</span>
            </div>
          </>
        )}
      </section>
    </Modal>
  );
}
