import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { TRIAL_DAYS, WEB_PRICE } from "@/features/billing/rules";
import { pillStyle } from "../../brand/pill";
import { useI18n } from "../../i18n";
import { site } from "../../site";
import { color, font, shadow, text } from "../../tokens.stylex";
import { kit } from "./landing-kit";

const SM = "@media (min-width: 40rem)";
const LG = "@media (min-width: 64rem)";

const styles = stylex.create({
  top: {
    maxWidth: "72rem",
    marginInline: "auto",
    paddingTop: { default: "3.5rem", [SM]: "5rem" },
    paddingInline: { default: "1.25rem", [SM]: "2rem" },
  },
  h1: {
    maxWidth: "22ch",
    margin: "0 auto",
    fontFamily: font.display,
    fontSize: { default: "2.5rem", [SM]: "3.75rem" },
    fontWeight: 400,
    lineHeight: 1.04,
    letterSpacing: "-0.035em",
    textAlign: "center",
    textWrap: "balance",
  },
  plans: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [LG]: "repeat(2, minmax(0, 1fr))" },
    gap: "1.25rem",
    maxWidth: "56rem",
    margin: "3rem auto 0",
  },
  plan: {
    display: "flex",
    flexDirection: "column",
    gap: "1rem",
    padding: { default: "1.5rem", [SM]: "2rem" },
    borderRadius: "1.75rem",
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  name: { margin: 0, fontSize: text.md, fontWeight: 600 },
  tagline: { margin: 0, color: color.muted, fontSize: "0.9375rem", lineHeight: 1.55 },
  price: { display: "flex", alignItems: "baseline", gap: "0.375rem", margin: 0 },
  amount: { fontFamily: font.display, fontSize: "3rem", lineHeight: 1, letterSpacing: "-0.03em" },
  per: { color: color.muted, fontSize: text.md },
  points: {
    display: "flex",
    flexDirection: "column",
    gap: "0.625rem",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  point: { display: "flex", alignItems: "flex-start", gap: "0.5rem", fontSize: "0.9375rem", lineHeight: 1.5 },
  tick: { flexShrink: 0, width: "1.125rem", height: "1.125rem", marginTop: "0.125rem", color: color.muted },
  trial: { margin: 0, color: color.muted, fontSize: text.sm, lineHeight: 1.55 },
  cta: { alignSelf: "flex-start", marginTop: "auto" },
  faq: {
    maxWidth: "48rem",
    margin: "0 auto",
    paddingTop: { default: "5rem", [SM]: "7rem" },
    paddingInline: { default: "1.25rem", [SM]: "2rem" },
  },
  questions: { display: "flex", flexDirection: "column", gap: "1.5rem", margin: "2rem 0 0" },
});

function Points({ points }: { points: readonly string[] }) {
  return (
    <ul {...stylex.props(styles.points)}>
      {points.map((point) => (
        <li key={point} {...stylex.props(styles.point)}>
          <Check aria-hidden="true" {...stylex.props(styles.tick)} />
          {point}
        </li>
      ))}
    </ul>
  );
}

/** The pricing page: self-hosted is free, the hosted version is 10 € a month after a free week. */
export function PlansPage() {
  const { m, fmt } = useI18n("billing");
  const t = m.billing.plans;
  const price = fmt.money(WEB_PRICE.amount, WEB_PRICE.currency);
  return (
    <main>
      <section {...stylex.props(styles.top)} aria-labelledby="plans-title">
        <h1 id="plans-title" {...stylex.props(styles.h1)}>
          {t.heading(price)}
        </h1>
        <p {...stylex.props(kit.lead, kit.intro)}>{t.intro}</p>
        <div {...stylex.props(styles.plans)}>
          <article {...stylex.props(styles.plan)} aria-labelledby="plan-self">
            <h2 id="plan-self" {...stylex.props(styles.name)}>
              {t.selfHosted.name}
            </h2>
            <p {...stylex.props(styles.tagline)}>{t.selfHosted.tagline}</p>
            <p {...stylex.props(styles.price)}>
              <span {...stylex.props(styles.amount)}>{t.free}</span>
            </p>
            <Points points={t.selfHosted.points} />
            <a href={`${site.repo}#readme`} {...stylex.props(pillStyle("secondary"), styles.cta)}>
              {t.selfHosted.cta}
            </a>
          </article>
          <article {...stylex.props(styles.plan)} aria-labelledby="plan-hosted">
            <h2 id="plan-hosted" {...stylex.props(styles.name)}>
              {t.hosted.name}
            </h2>
            <p {...stylex.props(styles.tagline)}>{t.hosted.tagline}</p>
            <p {...stylex.props(styles.price)}>
              <span {...stylex.props(styles.amount)}>{price}</span>
              <span {...stylex.props(styles.per)}>{t.perMonth}</span>
            </p>
            <Points points={t.hosted.points} />
            <p {...stylex.props(styles.trial)}>{t.hosted.trial(TRIAL_DAYS, price)}</p>
            <Link to="/signup" {...stylex.props(pillStyle("primary"), styles.cta)}>
              {t.hosted.cta}
            </Link>
          </article>
        </div>
      </section>
      <section {...stylex.props(styles.faq)} aria-labelledby="plans-questions">
        <h2 id="plans-questions" {...stylex.props(kit.h2)}>
          {t.questions}
        </h2>
        <dl {...stylex.props(styles.questions)}>
          {t.faq.map((item) => (
            <div key={item.q}>
              <dt {...stylex.props(kit.term)}>{item.q}</dt>
              <dd {...stylex.props(kit.definition)}>{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
