import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import { Glass, GlassField, Panel } from "../../brand/glass";
import { pillStyle } from "../../brand/pill";
import { useI18n } from "../../i18n";
import { landingOnly, site, takesAccessRequests } from "../../site";
import { color, font } from "../../tokens.stylex";
import { Hidden } from "../../ui/primitives";
import { kit } from "./landing-kit";
import { Phone, type Screen, StoreLink } from "./phone";

// StyleX reads a media query only from the file that uses it.
const MD = "@media (min-width: 48rem)";
const SM = "@media (min-width: 40rem)";

const SCREENS: Screen[] = ["today", "stays", "cleaning", "revenue", "pricing", "reviews"];

const styles = stylex.create({
  hero: {
    maxWidth: "72rem",
    marginInline: "auto",
    paddingTop: { default: "4rem", [SM]: "6rem" },
    paddingInline: { default: "1.25rem", [SM]: "2rem" },
    textAlign: "center",
  },
  h1: {
    maxWidth: "16ch",
    margin: "0 auto",
    fontFamily: font.display,
    fontSize: { default: "2.75rem", [SM]: "4.5rem" },
    fontWeight: 400,
    lineHeight: 1.02,
    letterSpacing: "-0.035em",
    textWrap: "balance",
  },
  lead: { maxWidth: "54ch", marginInline: "auto" },
  actions: { justifyContent: "center", marginTop: "2.25rem" },
  note: { margin: "1rem 0 0", color: color.muted, fontSize: "0.8125rem" },

  screens: { paddingTop: { default: "4rem", [SM]: "5rem" } },
  field: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [MD]: "repeat(3, minmax(0, 1fr))" },
    gap: { default: "3.5rem", [MD]: "2rem" },
    margin: 0,
    paddingBlock: { default: "3rem", [SM]: "4rem" },
    paddingInline: { default: "1.25rem", [SM]: "3rem" },
    listStyle: "none",
  },
  rounded: { borderRadius: "2.5rem" },
  glass: { top: "-6rem", left: "-3rem", width: "14rem", height: "22rem", rotate: "-14deg" },
  screen: { display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" },
  screenTitle: { marginTop: "1.75rem" },
  screenBody: { maxWidth: "36ch" },

  split: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [MD]: "minmax(0, 1fr) minmax(0, 1.3fr)" },
    gap: "3rem",
  },
  intro: { maxWidth: "40ch" },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  item: { paddingBlock: "1.5rem" },
  step: { display: "grid", gridTemplateColumns: "2.5rem minmax(0, 1fr)", alignItems: "baseline" },
  number: { color: color.faint, fontFamily: font.display, fontSize: "1.25rem" },
  divided: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.line },
  body: { maxWidth: "62ch" },
  more: { marginTop: "1.5rem" },

  needs: {
    padding: { default: "1.75rem", [SM]: "3rem" },
    borderRadius: "1.75rem",
    textAlign: "center",
  },
  needsTitle: {
    margin: 0,
    fontFamily: font.display,
    fontSize: { default: "1.875rem", [SM]: "2.25rem" },
    fontWeight: 400,
    lineHeight: 1.1,
    letterSpacing: "-0.025em",
  },
  needsBody: { maxWidth: "54ch", marginInline: "auto" },
});

/** Numbered steps, each a short title and what to do. */
function Steps({ steps }: { steps: { term: string; body: string }[] }) {
  return (
    <ol {...stylex.props(styles.list)}>
      {steps.map((step, index) => (
        <li key={step.term} {...stylex.props(styles.item, styles.step, index > 0 && styles.divided)}>
          <span aria-hidden {...stylex.props(styles.number)}>
            {index + 1}
          </span>
          <div>
            <h3 {...stylex.props(kit.term)}>{step.term}</h3>
            <p {...stylex.props(kit.definition, styles.body)}>{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The page of Innkeep for iPhone: what it shows, how to connect it, what it keeps. */
export function MobilePage() {
  const { m } = useI18n("mobile");
  const t = m.mobile;
  const p = t.page;
  return (
    <main>
      <header {...stylex.props(styles.hero)}>
        <h1 {...stylex.props(styles.h1)}>{p.heading}</h1>
        <p {...stylex.props(kit.lead, styles.lead)}>{p.lead}</p>
        <div {...stylex.props(kit.actions, styles.actions)}>
          <StoreLink />
        </div>
        <p {...stylex.props(styles.note)}>{t.storeNote}</p>
      </header>

      <section aria-labelledby="screens-title" {...stylex.props(kit.section, styles.screens)}>
        <h2 id="screens-title">
          <Hidden>{p.screens}</Hidden>
        </h2>
        <GlassField tint="blue" xstyle={styles.rounded}>
          <Glass tint="blue" xstyle={[kit.behind, styles.glass]} />
          <ul {...stylex.props(styles.field)}>
            {SCREENS.map((screen, index) => (
              <li key={screen} {...stylex.props(styles.screen)}>
                <Phone screen={screen} eager={index === 0} />
                <h3 {...stylex.props(kit.term, styles.screenTitle)}>{t.screens[screen].title}</h3>
                <p {...stylex.props(kit.definition, kit.tinted, styles.screenBody)}>
                  {t.screens[screen].body}
                </p>
              </li>
            ))}
          </ul>
        </GlassField>
      </section>

      <section aria-labelledby="connect-title" {...stylex.props(kit.section, styles.split)}>
        <div>
          <h2 id="connect-title" {...stylex.props(kit.h2)}>
            {p.connect.title}
          </h2>
          <p {...stylex.props(kit.lead, styles.intro)}>{p.connect.intro}</p>
        </div>
        <Steps steps={p.connect.steps} />
      </section>

      <section aria-labelledby="extension-title" {...stylex.props(kit.section, styles.split)}>
        <div>
          <h2 id="extension-title" {...stylex.props(kit.h2)}>
            {p.extension.title}
          </h2>
          <p {...stylex.props(kit.lead, styles.intro)}>{p.extension.intro}</p>
        </div>
        <Steps steps={p.extension.steps} />
      </section>

      <section aria-labelledby="private-title" {...stylex.props(kit.section, styles.split)}>
        <div>
          <h2 id="private-title" {...stylex.props(kit.h2)}>
            {p.privacy.title}
          </h2>
          <Link
            to="/privacy/$slug"
            params={{ slug: "app" }}
            {...stylex.props(kit.link, kit.more, styles.more)}
          >
            {p.privacy.link}
          </Link>
        </div>
        <dl {...stylex.props(styles.list)}>
          {p.privacy.items.map((item, index) => (
            <div key={item.term} {...stylex.props(styles.item, index > 0 && styles.divided)}>
              <dt {...stylex.props(kit.term)}>{item.term}</dt>
              <dd {...stylex.props(kit.definition, styles.body)}>{item.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="needs-title" {...stylex.props(kit.section)}>
        <Panel xstyle={styles.needs}>
          <h2 id="needs-title" {...stylex.props(styles.needsTitle)}>
            {p.needs.title}
          </h2>
          <p {...stylex.props(kit.lead, styles.needsBody)}>{p.needs.body}</p>
          <div {...stylex.props(kit.actions, styles.actions)}>
            {takesAccessRequests ? (
              <Link to="/" hash="access" {...stylex.props(pillStyle("primary", "lg"))}>
                {p.needs.access}
              </Link>
            ) : (
              !landingOnly && (
                <Link to="/overview" {...stylex.props(pillStyle("primary", "lg"))}>
                  {p.needs.dashboard}
                </Link>
              )
            )}
            <a href={site.repo} {...stylex.props(pillStyle("secondary", "lg"))}>
              {p.needs.self}
            </a>
          </div>
        </Panel>
      </section>
    </main>
  );
}
