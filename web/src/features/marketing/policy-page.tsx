import * as stylex from "@stylexjs/stylex";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { POLICY_SLUGS, PRIVACY_UPDATED_ON, type PolicySlug } from "@/features/marketing/privacy";
import { useI18n } from "../../i18n";
import { color, font } from "../../tokens.stylex";

const SMALL = "@media (min-width: 40rem)";

const styles = stylex.create({
  main: {
    maxWidth: "48rem",
    marginInline: "auto",
    paddingInline: { default: "1.25rem", [SMALL]: "2rem" },
  },
  header: { paddingTop: { default: "3rem", [SMALL]: "5rem" }, paddingBottom: "2.5rem" },
  back: { margin: 0, fontSize: "0.8125rem" },
  backLink: { color: { default: color.muted, ":hover": color.ink }, textUnderlineOffset: 4 },
  heading: {
    margin: "1.25rem 0 0",
    fontFamily: font.display,
    fontSize: { default: "2.25rem", [SMALL]: "3.75rem" },
    fontWeight: 400,
    lineHeight: 1.05,
    letterSpacing: "-0.03em",
    textWrap: "balance",
  },
  lead: {
    maxWidth: "62ch",
    margin: "1.75rem 0 0",
    color: color.muted,
    fontSize: "1.25rem",
    lineHeight: 1.625,
    textWrap: "pretty",
  },
  updated: { margin: "1.5rem 0 0", color: color.faint, fontSize: "0.8125rem" },
  section: { paddingTop: "3rem" },
  title: {
    margin: 0,
    fontFamily: font.display,
    fontSize: { default: "1.5rem", [SMALL]: "1.875rem" },
    fontWeight: 400,
    lineHeight: 1.25,
    letterSpacing: "-0.02em",
    textWrap: "balance",
  },
  paragraph: { maxWidth: "68ch", margin: "1rem 0 0", fontSize: "1.0625rem", lineHeight: 1.7 },
  items: {
    maxWidth: "68ch",
    margin: "1.25rem 0 0",
    paddingInlineStart: "1.5rem",
    listStyleType: "disc",
    fontSize: "1.0625rem",
    lineHeight: 1.6,
  },
  item: {
    marginTop: { default: "0.75rem", ":first-child": 0 },
    paddingInlineStart: "0.375rem",
    "::marker": { color: color.faint },
  },
  more: { paddingTop: "4rem" },
  moreTitle: { margin: 0, fontSize: "0.9375rem", fontWeight: 500 },
  moreList: {
    display: "flex",
    flexDirection: "column",
    gap: "0.625rem",
    margin: "1rem 0 0",
    padding: 0,
    listStyle: "none",
    fontSize: "0.9375rem",
  },
  link: {
    color: color.ink,
    textDecorationLine: "underline",
    textDecorationColor: { default: color.lineStrong, ":hover": color.ink },
    textUnderlineOffset: 4,
  },
  address: { overflowWrap: "anywhere" },
});

/** A paragraph of a policy, with the addresses it names turned into links. */
function withLinks(text: string): ReactNode[] {
  return text.split(/(https:\/\/[^\s]*[^\s.,;:])/).map((part) =>
    part.startsWith("https://") ? (
      <a key={part} href={part} {...stylex.props(styles.link, styles.address)}>
        {part.replace("https://", "")}
      </a>
    ) : (
      part
    ),
  );
}

/** One privacy policy as a page of prose: `current` is the policy on screen, absent for the website's own. */
export function PolicyPage({ current }: { current?: PolicySlug }) {
  const { m, fmt } = useI18n("privacy");
  const t = m.privacy;
  const policy = current ? t.policies[current] : t.site;
  const date = fmt.date(PRIVACY_UPDATED_ON, { day: "numeric", month: "long", year: "numeric" });
  const paragraph = (text: string) => (
    <p key={text} {...stylex.props(styles.paragraph)}>
      {withLinks(text)}
    </p>
  );

  return (
    <main {...stylex.props(styles.main)}>
      <article>
        <header {...stylex.props(styles.header)}>
          {current && (
            <p {...stylex.props(styles.back)}>
              <Link to="/privacy" {...stylex.props(styles.backLink)}>
                {t.all}
              </Link>
            </p>
          )}
          <h1 {...stylex.props(styles.heading)}>{policy.title}</h1>
          <p {...stylex.props(styles.lead)}>{policy.lead}</p>
          <p {...stylex.props(styles.updated)}>
            <time dateTime={PRIVACY_UPDATED_ON}>{t.updated(date)}</time>
          </p>
        </header>

        {policy.sections.map((section) => {
          // A sentence ending in a colon introduces the list; any other closes it.
          const [intro, outro] = section.paragraphs?.[0]?.endsWith(":")
            ? [section.paragraphs, []]
            : section.items
              ? [[], section.paragraphs ?? []]
              : [section.paragraphs ?? [], []];
          return (
            <section key={section.heading} {...stylex.props(styles.section)}>
              <h2 {...stylex.props(styles.title)}>{section.heading}</h2>
              {intro.map(paragraph)}
              {section.items && (
                <ul {...stylex.props(styles.items)}>
                  {section.items.map((item) => (
                    <li key={item} {...stylex.props(styles.item)}>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {outro.map(paragraph)}
            </section>
          );
        })}
      </article>

      <nav aria-label={t.others} {...stylex.props(styles.more)}>
        <h2 {...stylex.props(styles.moreTitle)}>{t.others}</h2>
        <ul {...stylex.props(styles.moreList)}>
          {current && (
            <li>
              <Link to="/privacy" {...stylex.props(styles.link)}>
                {t.site.title}
              </Link>
            </li>
          )}
          {POLICY_SLUGS.filter((slug) => slug !== current).map((slug) => (
            <li key={slug}>
              <Link to="/privacy/$slug" params={{ slug }} {...stylex.props(styles.link)}>
                {t.policies[slug].title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
