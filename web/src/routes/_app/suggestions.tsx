import * as stylex from "@stylexjs/stylex";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useLocation } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { restoreSuggestions } from "../../api/mutations";
import { adviceQuery, suggestionsQuery } from "../../api/queries";
import { AdvicePanel } from "../../features/insights/advice-panel";
import { ClaudeSection } from "../../features/insights/claude-section";
import { SuggestionList } from "../../features/insights/suggestion-list";
import { currentLocale, loadMessages, useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { SubmitButton } from "../../ui/actions";
import { Card, Loading, Notice, PageHeader, SectionTitle } from "../../ui/primitives";

export const Route = createFileRoute("/_app/suggestions")({
  // Started while this route's code downloads; the components read the same queries.
  loader: ({ context: { queryClient } }) => {
    void loadMessages("insights", "assistant");
    return Promise.all([
      queryClient.ensureQueryData(suggestionsQuery(currentLocale())),
      queryClient.ensureQueryData(adviceQuery),
    ]);
  },
  component: SuggestionsPage,
});

const styles = stylex.create({
  page: { display: "flex", flexDirection: "column", gap: "2rem", maxWidth: "50rem" },
  head: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    padding: "0.875rem 1rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  form: { margin: 0 },
  failed: { margin: "1rem" },
  clear: { margin: 0, padding: "1.5rem 1rem", color: color.muted },
  claude: {
    paddingTop: "1.5rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.lineStrong,
    scrollMarginTop: "1.5rem",
  },
  claudeSummary: {
    display: "flex",
    alignItems: "flex-start",
    gap: "0.5rem",
    width: "fit-content",
    borderRadius: radius.sm,
    cursor: "pointer",
    listStyle: "none",
    "::-webkit-details-marker": { display: "none" },
  },
  chevron: {
    flexShrink: 0,
    marginTop: "0.25rem",
    color: color.muted,
    transitionProperty: "transform",
    transitionDuration: "150ms",
    transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
  },
  chevronOpen: { transform: "rotate(90deg)" },
  claudeBody: { marginTop: "1rem" },
  claudeTitle: { margin: 0, fontSize: text.lg, fontWeight: 600, letterSpacing: "-0.015em" },
  claudeAbout: {
    margin: "0.25rem 0 0",
    maxWidth: "68ch",
    color: color.muted,
    fontSize: text.base,
    lineHeight: 1.55,
  },
});

function SuggestionsPage() {
  const t = useI18n("insights").m.insights;
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <Suspense fallback={<Loading />}>
        <Suggestions />
      </Suspense>
    </>
  );
}

function Suggestions() {
  const { locale, m, fmt } = useI18n("insights", "assistant");
  const t = m.insights;
  const { active, dismissed } = useSuspenseQuery(suggestionsQuery(locale)).data;
  const { advice: stored, configured } = useSuspenseQuery(adviceQuery).data;
  const restore = useMutation(restoreSuggestions);

  return (
    <div {...stylex.props(styles.page)}>
      <Card>
        <div {...stylex.props(styles.head)}>
          <SectionTitle>{active.length === 0 ? t.list.nothing : t.list.count(active.length)}</SectionTitle>
          {dismissed > 0 && (
            <form
              {...stylex.props(styles.form)}
              onSubmit={(event) => {
                event.preventDefault();
                restore.mutate();
              }}
            >
              <SubmitButton variant="ghost" size="sm" pending={restore.isPending}>
                {t.list.restore(dismissed)}
              </SubmitButton>
            </form>
          )}
        </div>
        {restore.error && (
          <Notice tone="critical" role="alert" xstyle={styles.failed}>
            {restore.error.message}
          </Notice>
        )}
        {active.length > 0 ? (
          <SuggestionList suggestions={active} />
        ) : (
          <p {...stylex.props(styles.clear)}>{t.list.allClear}</p>
        )}
      </Card>

      <AdvicePanel
        configured={configured}
        advice={stored?.advice ?? null}
        generatedLabel={stored ? t.advice.generated(fmt.dateTime(stored.generatedAt), stored.model) : null}
      />

      {/* The advice above is Claude's, set up here: folded away until it is asked for. */}
      <ClaudeSetup title={m.assistant.title} description={m.assistant.description} />
    </div>
  );
}

/**
 * Connecting Claude, folded under one line: it is done once, and the list above
 * is what the page is for. A link to `#claude` opens it.
 */
function ClaudeSetup({ title, description }: { title: string; description: string }) {
  const hash = useLocation({ select: (location) => location.hash });
  const [open, setOpen] = useState(hash === "claude");
  useEffect(() => {
    if (hash === "claude") setOpen(true);
  }, [hash]);

  return (
    <details
      id="claude"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      {...stylex.props(styles.claude)}
    >
      <summary {...stylex.props(styles.claudeSummary)}>
        <ChevronRight aria-hidden size={18} {...stylex.props(styles.chevron, open && styles.chevronOpen)} />
        <div>
          <h2 {...stylex.props(styles.claudeTitle)}>{title}</h2>
          <p {...stylex.props(styles.claudeAbout)}>{description}</p>
        </div>
      </summary>
      <div {...stylex.props(styles.claudeBody)}>
        <ClaudeSection />
      </div>
    </details>
  );
}
