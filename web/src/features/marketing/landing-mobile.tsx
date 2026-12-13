import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import { Glass, GlassField } from "../../brand/glass";
import { pillStyle } from "../../brand/pill";
import { useI18n } from "../../i18n";
import { color, radius } from "../../tokens.stylex";
import { kit } from "./landing-kit";
import { useSettle } from "./settle";
import { Phone, StoreLink } from "./phone";

// StyleX reads a media query only from the file that uses it.
const MD = "@media (min-width: 48rem)";
const SM = "@media (min-width: 40rem)";

const styles = stylex.create({
  field: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [MD]: "minmax(0, 1fr) minmax(0, 1fr)" },
    alignItems: "center",
    gap: { default: "3rem", [MD]: "2rem" },
    paddingTop: { default: "3.5rem", [SM]: "5rem" },
    paddingInline: { default: "1.25rem", [SM]: "3.5rem" },
    borderRadius: "2.5rem",
  },
  text: { paddingBottom: { default: 0, [MD]: "5rem" } },
  fresh: {
    display: "inline-block",
    margin: "0 0 1.25rem",
    padding: "0.25rem 0.75rem",
    borderRadius: radius.full,
    backgroundColor: color.ink,
    color: color.inverse,
    fontSize: "0.8125rem",
    fontWeight: 500,
  },
  lead: { maxWidth: "46ch" },
  points: {
    display: "flex",
    flexDirection: "column",
    gap: "0.625rem",
    margin: "1.75rem 0 0",
    paddingInlineStart: "1.25rem",
    fontSize: "1rem",
    lineHeight: 1.5,
  },
  actions: { alignItems: "center", marginTop: "2.25rem" },
  note: { margin: "1rem 0 0", fontSize: "0.8125rem" },
  // Three phones standing on the bottom edge of the field, which cuts them off.
  phones: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: { default: "0.5rem", [SM]: "1rem" },
    height: { default: "17rem", [SM]: "30rem" },
  },
  // Side by side at any width: each takes half of what there is.
  phone: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  second: { marginTop: { default: "2.5rem", [SM]: "4rem" } },
  // On a phone the text runs the full width: nothing behind it.
  glass: {
    display: { default: "none", [SM]: "block" },
    top: "-5rem",
    right: "-3rem",
    width: "14rem",
    height: "22rem",
    rotate: "18deg",
  },
});

/** The iPhone app, on a field of the colour of a Booking.com stay. */
export function LandingMobile() {
  const { m } = useI18n("mobile");
  const t = m.mobile;
  const field = useSettle("panel");
  return (
    <section id="app" aria-labelledby="app-title" {...stylex.props(kit.section)}>
      <GlassField ref={field.ref} tint="blue" xstyle={[styles.field, field.style]}>
        <Glass tint="blue" plane="view" drift={-36} xstyle={[kit.behind, styles.glass]} />
        <div {...stylex.props(styles.text)}>
          <p {...stylex.props(styles.fresh)}>{t.fresh}</p>
          <h2 id="app-title" {...stylex.props(kit.h2)}>
            {t.landing.title}
          </h2>
          <p {...stylex.props(kit.lead, kit.tinted, styles.lead)}>{t.landing.body}</p>
          <ul {...stylex.props(kit.tinted, styles.points)}>
            {t.landing.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <div {...stylex.props(kit.actions, styles.actions)}>
            <StoreLink />
            <Link to="/app" {...stylex.props(pillStyle("secondary", "lg"))}>
              {t.landing.more}
            </Link>
          </div>
          <p {...stylex.props(kit.tinted, styles.note)}>{t.storeNote}</p>
        </div>
        <div {...stylex.props(styles.phones)}>
          <Phone screen="today" xstyle={styles.phone} />
          <Phone screen="revenue" xstyle={[styles.phone, styles.second]} />
          <Phone screen="cleaning" xstyle={styles.phone} />
        </div>
      </GlassField>
    </section>
  );
}
