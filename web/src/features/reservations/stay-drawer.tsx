import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import type { Property, Reservation } from "@/db/schema";
import { addDays } from "@/lib/dates";
import { useI18n } from "../../i18n";
import { shadow } from "../../tokens.stylex";
import { buttonStyle } from "../../ui/button";
import type { Back } from "../calendar/panels";

const StayPanel = lazy(() => import("../calendar/panels").then((file) => ({ default: file.StayPanel })));

const WIDE = "@media (min-width: 40rem)";

const styles = stylex.create({
  dim: {
    position: "fixed",
    inset: 0,
    zIndex: 40,
    backgroundColor: "rgb(13 15 19 / 0.45)",
  },
  drawer: {
    position: "fixed",
    insetBlock: 0,
    right: 0,
    zIndex: 50,
    width: "100%",
    maxWidth: "24rem",
    padding: { default: "0.5rem", [WIDE]: "0.75rem" },
    overflowY: "auto",
    overscrollBehavior: "contain",
  },
  sheet: { width: "100%", minHeight: "100%", boxShadow: shadow.panel },
  onward: { marginTop: "1rem" },
});

/**
 * A reservation's details in a panel at the right of the page, over a dimmed
 * page. A click beside the panel closes it; Escape and the panel's own button do too.
 */
export function StayDrawer({
  stay,
  property,
  conflict,
  close,
}: {
  stay: Reservation;
  property: Property;
  conflict: boolean;
  close: Back;
}) {
  const t = useI18n("reservations").m.reservations.details;
  return (
    <>
      <Link {...close} resetScroll={false} aria-label={t.close} tabIndex={-1} {...stylex.props(styles.dim)} />
      <div {...stylex.props(styles.drawer)}>
        <Suspense fallback={null}>
          <StayPanel
            stay={stay}
            property={property}
            conflict={conflict}
            close={close}
            xstyle={styles.sheet}
            more={
              // The calendar shows no cancelled stay: nothing to see there.
              stay.status === "confirmed" && (
                <Link
                  to="/calendar"
                  search={{ view: "weeks", start: addDays(stay.checkIn, -3), r: stay.id }}
                  {...stylex.props(buttonStyle({ size: "sm" }), styles.onward)}
                >
                  {t.calendar}
                </Link>
              )
            }
          />
        </Suspense>
      </div>
    </>
  );
}
