import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Glass, GlassField, Panel, type Tint } from "../../brand/glass";
import { useI18n } from "../../i18n";
import { color, font } from "../../tokens.stylex";
import { kit } from "./landing-kit";
import { useSettle } from "./settle";
import { SourceLogo } from "./source-logos";

// StyleX reads a media query only from the file that uses it.
const MD = "@media (min-width: 48rem)";
const SM = "@media (min-width: 40rem)";

const styles = stylex.create({
  lead: { maxWidth: "58ch", marginInline: "auto" },
  features: {
    display: "flex",
    flexDirection: "column",
    gap: { default: "6rem", [SM]: "9rem" },
    marginTop: { default: "5rem", [SM]: "7rem" },
  },
  told: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [MD]: "repeat(3, minmax(0, 1fr))" },
    columnGap: "3rem",
    margin: { default: "4rem 0 0", [SM]: "5rem 0 0" },
  },
  point: {
    paddingBlock: "1.5rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  note: { margin: "2.5rem 0 0", color: color.muted, fontSize: "0.8125rem", textAlign: "center" },
  feature: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [MD]: "minmax(0, 1fr) minmax(0, 1.25fr)" },
    alignItems: "center",
    gap: { default: "2rem", [MD]: "4rem" },
  },
  title: {
    margin: 0,
    fontFamily: font.display,
    fontSize: { default: "1.875rem", [SM]: "2.25rem" },
    fontWeight: 400,
    lineHeight: 1.08,
    letterSpacing: "-0.025em",
    textWrap: "balance",
  },
  body: {
    maxWidth: "48ch",
    margin: "1.25rem 0 0",
    color: color.muted,
    fontSize: { default: "1rem", [SM]: "1.0625rem" },
    lineHeight: 1.625,
  },
  field: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    placeItems: "center",
    minHeight: { default: "20rem", [SM]: "26rem" },
    padding: { default: "1.25rem", [SM]: "3rem" },
    borderRadius: "1.75rem",
  },
  // The far shape is softer.
  far: { filter: "blur(2px)" },
  card: {
    width: "100%",
    maxWidth: "28rem",
    minWidth: 0,
    padding: { default: "1.25rem", [SM]: "1.75rem" },
    borderRadius: "1rem",
    fontSize: "0.875rem",
    lineHeight: 1.4286,
  },

  plain: { margin: 0, padding: 0, listStyle: "none" },
  first: { paddingBottom: "1rem" },
  middle: { paddingBlock: "1rem" },
  final: { paddingTop: "1rem" },
  divided: { borderTopWidth: 1, borderTopStyle: "solid", borderTopColor: color.line },
  day: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    columnGap: "0.75rem",
    margin: 0,
  },
  strong: { fontWeight: 500 },
  small: { fontSize: "0.8125rem" },
  good: { color: color.good },
  warn: { color: color.warn },
  muted: { color: color.muted },
  under: { margin: "0.25rem 0 0", color: color.muted, fontSize: "0.8125rem" },
  quoteLabel: { margin: 0, color: color.muted, fontSize: "0.8125rem" },
  quote: { margin: "0.25rem 0 0", lineHeight: 1.625 },

  talk: { display: "flex", flexDirection: "column", gap: "1rem" },
  who: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "1.25rem",
    rowGap: "0.5rem",
    margin: 0,
    fontWeight: 500,
  },
  assistant: { display: "flex", alignItems: "center", gap: "0.5rem" },
  exchange: {
    margin: 0,
    paddingTop: "1rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
    lineHeight: 1.625,
  },
  moreLink: { display: "inline-block", alignSelf: "flex-start", fontWeight: 500 },

  // The loan card: how much of the capital is repaid, as a thin bar.
  track: {
    height: "0.375rem",
    margin: "0.75rem 0 0",
    overflow: "hidden",
    borderRadius: "999px",
    backgroundColor: color.line,
  },
  repaid: { height: "100%", borderRadius: "inherit", backgroundColor: color.good },
  left: { fontSize: "1rem", fontWeight: 600, fontVariantNumeric: "tabular-nums" },
});

/** The example loan, figured by `loanState` (src/features/revenue/loans.ts): €180,000 at 3.85% over 25 years, 23 payments in. */
const LOAN = {
  principal: 180_000,
  perMonth: 965,
  insurance: 30,
  interest: 551,
  capital: 384,
  paid: 23,
  total: 300,
  remaining: 171_474,
  // The film's November, less the loan: 4,609 − 495 − 324 − 250 − 965.
  left: 2_575,
};

type Shape = "arch" | "pill" | "tile";

// The near shape of each field, by its own form.
const shapes = stylex.create({
  arch: { right: "-2.5rem", bottom: "-6rem", width: "15rem", height: "26rem", rotate: "14deg" },
  pill: { top: "-3rem", right: "-6rem", width: "26rem", height: "10rem", rotate: "-12deg" },
  tile: { right: "-4rem", bottom: "-5rem", width: "20rem", height: "20rem", rotate: "12deg" },
});

/** The far, softer shape of each field: a different place every time. */
const echoes = stylex.create({
  arch: { top: "-2rem", left: "12%", width: "12rem", height: "5rem", rotate: "-6deg" },
  pill: { bottom: "-4rem", left: "-2.5rem", width: "11rem", height: "11rem", rotate: "20deg" },
  tile: { top: "-7rem", left: "38%", width: "9rem", height: "14rem", rotate: "32deg" },
});
const ECHO_SHAPE = { arch: "pill", pill: "tile", tile: "arch" } as const;

/** What Innkeep does, one reading at a time. */
export function LandingFeatures() {
  const { m, fmt } = useI18n("marketing", "cleaning");
  const f = m.marketing.features;
  const intro = useSettle();
  const euros = (amount: number) => fmt.money(amount * 100, "EUR", { cents: false });

  return (
    <section id="features" {...stylex.props(kit.section)}>
      <div ref={intro.ref} {...stylex.props(kit.intro, intro.style)}>
        <h2 {...stylex.props(kit.h2)}>{f.title}</h2>
        <p {...stylex.props(kit.lead, styles.lead)}>{f.intro}</p>
      </div>

      {/* The film above already shows these three at work; here each is said once, in words. */}
      <dl {...stylex.props(styles.told)}>
        {[f.sync, f.money, f.suggestions].map((item, index) => (
          <Point key={item.title} title={item.title} body={item.body} delay={index * 80} />
        ))}
      </dl>

      <div {...stylex.props(styles.features)}>
        <Feature title={f.cleaning.title} body={f.cleaning.body} glass="blue" shape="tile">
          <ul {...stylex.props(styles.plain)}>
            <li {...stylex.props(styles.first)}>
              <p {...stylex.props(styles.day)}>
                <span {...stylex.props(styles.strong)}>
                  {fmt.date("2026-11-12", { weekday: "short", day: "numeric", month: "short" })} · Canal Loft
                </span>
                <span {...stylex.props(styles.small, styles.good)}>
                  {f.cleaning.cleaner} · {m.cleaning.request.status.confirmed}
                </span>
              </p>
              <p {...stylex.props(styles.under)}>{m.cleaning.row.sameDay("11:00", "16:00", 5)}</p>
            </li>
            <li {...stylex.props(styles.middle, styles.divided)}>
              <p {...stylex.props(styles.day)}>
                <span {...stylex.props(styles.strong)}>
                  {fmt.date("2026-11-17", { weekday: "short", day: "numeric", month: "short" })} · Harbour
                  Studio
                </span>
                <span {...stylex.props(styles.small, styles.warn)}>{m.cleaning.row.nobody}</span>
              </p>
              <p {...stylex.props(styles.under)}>
                {m.cleaning.row.from("11:00")} · {m.cleaning.row.days(2)}
              </p>
            </li>
            <li {...stylex.props(styles.final, styles.divided)}>
              <p {...stylex.props(styles.quoteLabel)}>{f.cleaning.message}</p>
              <p {...stylex.props(styles.quote)}>
                {f.cleaning.request(
                  "Canal Loft",
                  fmt.date("2026-11-12", { weekday: "long", day: "numeric", month: "long" }),
                  "11:00",
                  "16:00",
                )}
              </p>
            </li>
          </ul>
        </Feature>

        <Feature title={f.loan.title} body={f.loan.body} glass="green" shape="arch">
          <ul {...stylex.props(styles.plain)}>
            <li {...stylex.props(styles.first)}>
              <p {...stylex.props(styles.day)}>
                <span {...stylex.props(styles.strong)}>{f.loan.name} · Canal Loft</span>
                <span {...stylex.props(styles.strong)}>{f.loan.perMonth(euros(LOAN.perMonth))}</span>
              </p>
              <p {...stylex.props(styles.under)}>
                {f.loan.terms(euros(LOAN.principal))} · {f.loan.insurance(euros(LOAN.insurance))}
              </p>
            </li>
            <li {...stylex.props(styles.middle, styles.divided)}>
              <p {...stylex.props(styles.day)}>
                <span>{f.loan.thisMonth}</span>
                <span {...stylex.props(styles.small, styles.muted)}>
                  {f.loan.split(euros(LOAN.interest), euros(LOAN.capital))}
                </span>
              </p>
              <div aria-hidden {...stylex.props(styles.track)}>
                <div
                  {...stylex.props(styles.repaid)}
                  style={{ width: `${((LOAN.principal - LOAN.remaining) / LOAN.principal) * 100}%` }}
                />
              </div>
              <p {...stylex.props(styles.under)}>
                {f.loan.paid(LOAN.paid, LOAN.total)} · {f.loan.remaining(euros(LOAN.remaining))}
              </p>
            </li>
            <li {...stylex.props(styles.final, styles.divided)}>
              <p {...stylex.props(styles.day)}>
                <span {...stylex.props(styles.strong)}>{f.loan.left}</span>
                <span {...stylex.props(styles.left, styles.good)}>{euros(LOAN.left)}</span>
              </p>
            </li>
          </ul>
        </Feature>

        <Feature title={f.keyboard.title} body={f.keyboard.body} glass="blue" shape="pill">
          <div {...stylex.props(styles.talk)}>
            <p {...stylex.props(styles.who)}>
              <span {...stylex.props(styles.assistant)}>
                <SourceLogo name="claude" />
                Claude
              </span>
            </p>
            <p {...stylex.props(styles.exchange)}>
              <span {...stylex.props(styles.muted)}>{f.keyboard.you}</span> {f.keyboard.request}
              <br />
              <span {...stylex.props(styles.muted)}>{f.keyboard.assistant}</span> {f.keyboard.answer}
            </p>
            <Link to="/ai" {...stylex.props(kit.link, styles.moreLink)}>
              {f.keyboard.more}
            </Link>
          </div>
        </Feature>
      </div>
      <p {...stylex.props(styles.note)}>{f.note}</p>
    </section>
  );
}

/** One of the three things said in words. They arrive one after the other, as a list does. */
function Point({ title, body, delay }: { title: string; body: string; delay: number }) {
  const settles = useSettle("text", delay);
  return (
    <div ref={settles.ref} {...stylex.props(styles.point, settles.style)}>
      <dt {...stylex.props(kit.term)}>{title}</dt>
      <dd {...stylex.props(kit.definition)}>{body}</dd>
    </div>
  );
}

/** One reading per panel: the text states it, the white card shows it over a field of its colour. */
function Feature({
  title,
  body,
  glass,
  shape,
  children,
}: {
  title: string;
  body: string;
  glass: Tint;
  shape: Shape;
  children: ReactNode;
}) {
  const text = useSettle();
  const field = useSettle("panel", 120);
  return (
    <article {...stylex.props(styles.feature)}>
      <div ref={text.ref} {...stylex.props(text.style)}>
        <h3 {...stylex.props(styles.title)}>{title}</h3>
        <p {...stylex.props(styles.body)}>{body}</p>
      </div>
      <GlassField ref={field.ref} tint={glass} xstyle={[styles.field, field.style]}>
        <Glass tint={glass} shape={shape} plane="view" drift={-36} xstyle={[kit.behind, shapes[shape]]} />
        <Glass
          tint={glass}
          shape={ECHO_SHAPE[shape]}
          plane="view"
          opacity={0.5}
          xstyle={[kit.behind, styles.far, echoes[shape]]}
        />
        <Panel xstyle={styles.card}>{children}</Panel>
      </GlassField>
    </article>
  );
}
