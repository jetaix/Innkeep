import * as stylex from "@stylexjs/stylex";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense } from "react";
import { Account } from "../../features/settings/account";
import { Members } from "../../features/settings/members";
import { DeleteAccount } from "../../features/settings/delete-account";
import { Security } from "../../features/settings/security";
import { Subscription } from "../../features/settings/subscription";
import {
  billingQuery,
  freshnessQuery,
  membersQuery,
  navQuery,
  propertiesQuery,
  sessionQuery,
  deletionQuery,
  securityQuery,
  settingsQuery,
} from "../../api/queries";
import { TelegramFind } from "../../features/cleaning/telegram-find";
import { TelegramTest } from "../../features/cleaning/telegram-test";
import type { SourceLogoName } from "../../features/marketing/source-logos";
import { DataSection } from "../../features/settings/data-section";
import { Webhook } from "../../features/settings/webhook";
import { loadMessages, useI18n } from "../../i18n";
import { LanguageSwitch, ThemeSwitch } from "../../shell/preferences";
import { VersionLink } from "../../shell/version";
import { site } from "../../site";
import { color, font, radius, shadow, text } from "../../tokens.stylex";
import { CopyButton } from "../../ui/actions";
import { HandOff } from "../../ui/hand-off";
import { buttonStyle } from "../../ui/button";
import { Badge, Hidden, PageHeader } from "../../ui/primitives";

/**
 * The page in six parts, one on screen at a time, from what is closest to the
 * person to what is closest to the server: their account, who shares it, how
 * the app looks, the apps that go with Innkeep, what the server is connected
 * to, the data. The first one the person may see is the default.
 */
const TABS = ["account", "members", "appearance", "apps", "connections", "data"] as const;
type Tab = (typeof TABS)[number];
/** An account and the server's set-up are the host's: a visitor of the demo gets the other three. */
const HOST_ONLY: readonly Tab[] = ["account", "members", "connections"];
/** Parts that were renamed: old links and bookmarks still open the right one. */
const RENAMED: Record<string, Tab> = { assistant: "apps", general: "account" };

export const Route = createFileRoute("/_app/settings")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; subscribed?: true } => {
    const asked = RENAMED[String(search.tab)] ?? search.tab;
    return {
      tab: TABS.find((value) => value === asked),
      // Back from Stripe's Checkout (`src/features/billing/mutations.ts`).
      subscribed: search.subscribed ? true : undefined,
    };
  },
  // Started while this route's code downloads; the components read the same queries.
  loader: async ({ context: { queryClient } }) => {
    void loadMessages("settings", "data", "extension", "cleaning", "mobile", "handoff", "billing");
    const session = await queryClient.ensureQueryData(sessionQuery);
    return Promise.all([
      queryClient.ensureQueryData(freshnessQuery),
      queryClient.ensureQueryData(propertiesQuery),
      session.signedIn ? queryClient.ensureQueryData(settingsQuery) : null,
      session.signedIn ? queryClient.ensureQueryData(membersQuery) : null,
      // Started here so the Account tab opens with its password form already decided.
      session.signedIn ? queryClient.prefetchQuery(securityQuery) : null,
    ]);
  },
  component: SettingsPage,
});

// `@/config/site` reads the server's environment, so the address is written here.
const README = "https://github.com/jetaix/Innkeep#configuration";

const WIDE = "@media (min-width: 40rem)";
const COARSE = "@media (pointer: coarse)";

const DESK = "@media (min-width: 64rem)";

/*
 * The reading register: ground, ink and hairlines, no panels. Each part of
 * the page is a row, its name in the display face on the left and what it
 * holds on the right; on a phone the name sits above.
 */
const styles = stylex.create({
  page: { display: "flex", flexDirection: "column", gap: "2.5rem", maxWidth: "68rem" },
  version: { marginTop: "-0.5rem" },
  tabs: {
    display: "flex",
    alignSelf: "flex-start",
    gap: "0.125rem",
    maxWidth: "100%",
    padding: "0.1875rem",
    overflowX: "auto",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
    scrollbarWidth: "none",
  },
  tab: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    height: { default: "2rem", [COARSE]: "2.5rem" },
    paddingInline: "0.875rem",
    borderRadius: radius.full,
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.base,
    fontWeight: 500,
    textDecoration: "none",
    whiteSpace: "nowrap",
    transitionProperty: "background-color, box-shadow, color",
    transitionDuration: "200ms",
  },
  current: { backgroundColor: color.panel, color: color.ink, boxShadow: shadow.card },
  count: {
    marginInlineStart: "0.5rem",
    paddingInline: "0.375rem",
    borderRadius: radius.full,
    backgroundColor: color.ink,
    color: color.inverse,
    fontSize: text.xs,
    fontWeight: 600,
    lineHeight: "1rem",
    fontVariantNumeric: "tabular-nums",
  },
  parts: { display: "flex", flexDirection: "column", gap: "3rem" },
  section: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [DESK]: "minmax(0, 16rem) minmax(0, 1fr)" },
    columnGap: "3rem",
    rowGap: "1rem",
    alignItems: "start",
    paddingTop: "1.5rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.lineStrong,
  },
  stacked: { gridTemplateColumns: "minmax(0, 1fr)" },
  sectionTitle: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "0.625rem",
    margin: 0,
    fontFamily: font.display,
    fontSize: "1.375rem",
    fontWeight: 400,
    letterSpacing: "-0.02em",
    lineHeight: 1.25,
  },
  sectionNote: {
    maxWidth: "60ch",
    margin: "0.5rem 0 0",
    color: color.muted,
    fontSize: text.base,
    lineHeight: 1.6,
  },
  sectionBody: { minWidth: 0 },
  // What a part runs on or with, by its mark: there to reassure, so quiet and in the text colour.
  marks: {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.5rem",
    margin: "0.875rem 0 0",
    padding: 0,
    listStyle: "none",
  },
  mark: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.375rem",
    paddingBlock: "0.25rem",
    paddingInline: "0.5rem 0.625rem",
    borderRadius: radius.full,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.line,
    color: color.ink,
    fontSize: text.sm,
    lineHeight: 1.4,
  },
  markLogo: { width: "1rem", height: "1rem" },
  list: { margin: 0, padding: 0, listStyle: "none" },
  divided: {
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  preference: {
    display: "flex",
    flexDirection: { default: "column", [WIDE]: "row" },
    alignItems: { default: "stretch", [WIDE]: "center" },
    justifyContent: "space-between",
    gap: { default: "0.5rem", [WIDE]: "1.5rem" },
    paddingBlock: { default: "1rem", ":first-child": "0 1rem" },
  },
  preferenceText: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  name: { margin: 0, fontSize: "inherit", fontWeight: 500 },
  help: { margin: "0.125rem 0 0", color: color.muted, lineHeight: 1.6 },
  control: { flexShrink: 0, width: { default: "100%", [WIDE]: "15rem" } },
  integration: { paddingBlock: { default: "1.125rem", ":first-child": "0 1.125rem" } },
  integrationHead: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" },
  variable: { marginInlineStart: "auto", color: color.muted, fontFamily: font.mono, fontSize: text.sm },
  body: { maxWidth: "65ch", marginTop: "0.375rem", color: color.muted, lineHeight: 1.6 },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "0.75rem 1.25rem",
    marginTop: "1.25rem",
  },
  tag: { fontFamily: font.sans, letterSpacing: 0 },
  block: { display: "block", marginTop: "0.25rem" },
  link: { color: color.ink, textDecorationColor: color.lineStrong, textUnderlineOffset: 4 },
  footerLink: {
    color: color.ink,
    textDecorationColor: { default: color.lineStrong, ":hover": color.ink },
    textUnderlineOffset: 4,
  },
  mono: { fontFamily: font.mono },
  handOff: { display: "block", marginTop: "0.875rem" },
  steps: { display: "block", marginTop: "0.75rem", color: color.ink, fontSize: text.sm, fontWeight: 500 },
  ordered: {
    display: "flex",
    flexDirection: "column",
    gap: "0.75rem",
    margin: "0.5rem 0 0",
    paddingInlineStart: "1.25rem",
    listStyleType: "decimal",
  },
  step: { "::marker": { color: color.ink, fontWeight: 500 } },
  where: { display: "block", marginTop: "0.5rem" },
  snippet: { display: "flex", alignItems: "flex-start", gap: "0.5rem", marginTop: "0.375rem" },
  // The one white surface of the page: a thing to copy as it is.
  code: {
    position: "relative",
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    margin: 0,
    padding: "0.75rem 0.875rem",
    overflowX: "auto",
    borderRadius: radius.slab,
    backgroundColor: color.panel,
    boxShadow: shadow.card,
    color: color.ink,
    fontFamily: font.mono,
    fontSize: text.sm,
    lineHeight: 1.625,
  },
});

function SettingsPage() {
  const t = useI18n("settings").m.settings;
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <Settings />
    </>
  );
}

function Settings() {
  const { m, locale } = useI18n("settings", "data");
  const t = m.settings;
  const { signedIn } = useSuspenseQuery(sessionQuery).data;
  const tabs = TABS.filter((value) => signedIn || !HOST_ONLY.includes(value));
  const first = tabs[0];
  const asked = Route.useSearch().tab ?? first;
  const tab: Tab = tabs.includes(asked) ? asked : first;
  // The count the menu shows on Settings, shown again on the tab that lists those sources.
  const toRefresh = useQuery(navQuery(locale)).data?.toRefresh ?? 0;

  return (
    <div {...stylex.props(styles.page)}>
      <nav aria-label={t.tabs.label} {...stylex.props(styles.tabs)}>
        {tabs.map((value) => (
          <Link
            key={value}
            to="/settings"
            search={{ tab: value === first ? undefined : value }}
            aria-current={value === tab ? "page" : undefined}
            {...stylex.props(styles.tab, value === tab && styles.current)}
          >
            {t.tabs[value]}
            {value === "data" && toRefresh > 0 && (
              <span {...stylex.props(styles.count)}>
                {toRefresh}
                <Hidden> {m.common.nav.needAttention}</Hidden>
              </span>
            )}
          </Link>
        ))}
      </nav>

      {/* A boundary of its own per tab: a part still loading never holds the click back. */}
      <Suspense key={tab} fallback={null}>
        {tab === "account" && <AccountTab />}
        {tab === "members" && <MembersTab />}
        {tab === "appearance" && <Appearance />}
        {tab === "apps" && <Apps />}
        {tab === "connections" && <Connections />}
        {tab === "data" && (
          <Section id="data-heading" title={m.data.title} note={m.data.description} stacked>
            <DataSection />
          </Section>
        )}
      </Suspense>

      {/* Which version this is, under every tab: what a bug report or a question needs first. */}
      <footer {...stylex.props(styles.version)}>
        <VersionLink />
      </footer>
    </div>
  );
}

/** How the app looks and speaks, in this browser. */
function Appearance() {
  const { m } = useI18n("settings");
  const t = m.settings;
  return (
    <Section id="appearance-heading" title={t.appearance.title}>
      <div>
        <Preference label={m.common.preferences.theme} help={t.appearance.themeHelp}>
          <ThemeSwitch withLabels />
        </Preference>
        <Preference label={m.common.preferences.language} help={t.appearance.languageHelp}>
          <LanguageSwitch withLabels />
        </Preference>
      </div>
    </Section>
  );
}

/** The hosted version's subscription: only where billing is on, and only for a space that pays. */
function SubscriptionSection() {
  const { m, fmt } = useI18n("billing");
  const t = m.billing.subscription;
  const { role } = useSuspenseQuery(sessionQuery).data;
  const billing = useQuery(billingQuery).data;
  const thanks = Route.useSearch().subscribed === true;
  if (role !== "admin" || !billing?.enabled || billing.state === "free") return null;
  return (
    <Section
      id="subscription"
      title={t.title}
      note={t.note(fmt.money(billing.price.amount, billing.price.currency))}
      stacked
    >
      <Subscription thanks={thanks} />
    </Section>
  );
}

/** Who is signed in, what they pay, and how their account and data are kept safe. */
function AccountTab() {
  const t = useI18n("settings").m.settings;
  return (
    <div {...stylex.props(styles.parts)}>
      <Section id="account-heading" title={t.account.title} note={t.account.note} stacked>
        <Account />
      </Section>
      <SubscriptionSection />
      <Section id="security-heading" title={t.security.title} note={t.security.note}>
        <Security />
      </Section>
      <DeletionSection />
    </div>
  );
}

/** The way out, last on the Account tab, with what it would remove said beside it. */
function DeletionSection() {
  const t = useI18n("settings").m.settings.deletion;
  const plan = useQuery(deletionQuery).data;
  if (!plan) return null;
  return (
    <Section id="delete-heading" title={t.title} note={plan.allowed ? t.note[plan.scope] : undefined}>
      <DeleteAccount />
    </Section>
  );
}

/** Who else may open this Innkeep. */
function MembersTab() {
  const t = useI18n("settings").m.settings;
  return (
    <div {...stylex.props(styles.parts)}>
      <Section id="members-heading" title={t.members.title} note={t.members.note} stacked>
        <Members />
      </Section>
    </div>
  );
}

/** What goes with Innkeep: the phone app for everyone, the extension and an assistant for the host. */
function Apps() {
  const { signedIn } = useSuspenseQuery(sessionQuery).data;
  return (
    <div {...stylex.props(styles.parts)}>
      {signedIn ? <OwnApps /> : <PhoneApp address={window.location.origin} />}
    </div>
  );
}

function OwnApps() {
  const i = useI18n("settings").m.settings.integrations;
  const { appUrl, extensionTokenSet, hostSpace } = useSuspenseQuery(settingsQuery).data;
  return (
    <>
      <PhoneApp address={appUrl ?? window.location.origin} />
      <Section id="extension-heading" title={i.extension.name} marks={BROWSERS}>
        <div {...stylex.props(styles.integrationHead)}>
          <Badge tone={extensionTokenSet ? "good" : "neutral"}>{extensionTokenSet ? i.on : i.off}</Badge>
          {hostSpace && <code {...stylex.props(styles.variable)}>EXTENSION_TOKEN</code>}
        </div>
        <div {...stylex.props(styles.body)}>
          {i.extension.body}{" "}
          <Link to="/extension" {...stylex.props(styles.link)}>
            {i.extension.link}
          </Link>
        </div>
      </Section>
      <Assistant />
    </>
  );
}

/** The iPhone app: where to get it, and the address it asks for. */
/** Product names, the same in every language, as the landing page shows them. */
const PHONES: { name: SourceLogoName; label: string }[] = [{ name: "apple", label: "iPhone" }];
const BROWSERS: { name: SourceLogoName; label: string }[] = [
  { name: "chrome", label: "Google Chrome" },
  { name: "safari", label: "Safari" },
];
const ASSISTANTS: { name: SourceLogoName; label: string }[] = [
  { name: "claude", label: "Claude" },
  { name: "chatgpt", label: "ChatGPT" },
];

function PhoneApp({ address }: { address: string }) {
  const { m } = useI18n("settings", "mobile");
  const t = m.mobile;
  return (
    <Section id="phone-heading" title={t.settings.title} tag={t.fresh} note={t.settings.note} marks={PHONES}>
      <h3 {...stylex.props(styles.name)}>{t.settings.address}</h3>
      <Snippet code={address} />
      <p {...stylex.props(styles.help)}>{t.settings.addressHelp}</p>
      <p {...stylex.props(styles.actions)}>
        <a href={site.appStore} {...stylex.props(buttonStyle({ variant: "primary" }))}>
          {t.store}
        </a>
        <Link to="/app" {...stylex.props(styles.link)}>
          {t.settings.more}
        </Link>
      </p>
    </Section>
  );
}

/** What the server is connected to. Read from its environment, so only the host is shown it. */
function Connections() {
  const { m } = useI18n("settings", "cleaning");
  const t = m.settings;
  const i = t.integrations;
  const state = (on: boolean) => (on ? i.on : i.off);
  const { sync, telegram, claude, webhook, hostSpace } = useSuspenseQuery(settingsQuery).data;
  // The variables are the server's: named only to the host, who can set them.
  const named = (variable: string) => (hostSpace ? variable : undefined);
  const telegramChat = telegram.bot ? telegram.chat : null;
  const telegramOn = telegramChat !== null;

  return (
    <Section id="connections-heading" title={t.tabs.connections} note={hostSpace ? <Footer /> : undefined}>
      <ul {...stylex.props(styles.list)}>
        <Integration
          name={i.sync.name}
          on={sync.hosted ? sync.scheduled : sync.interval > 0}
          status={
            sync.hosted ? i.sync.scheduled : sync.interval > 0 ? i.sync.every(sync.interval) : i.sync.manual
          }
          variable={named(sync.hosted ? "CRON_SECRET" : "SYNC_INTERVAL_MINUTES")}
        >
          {i.sync.body}
          <span {...stylex.props(styles.where)}>{i.sync.onOpen}</span>
          {/* How it runs depends on the server's variables, which only the host can change. */}
          {hostSpace &&
            (sync.hosted ? (
              <>
                <span {...stylex.props(styles.where)}>{i.sync.howHosted}</span>
                <span {...stylex.props(styles.where)}>
                  {sync.scheduled ? i.sync.whoHosted : i.sync.offHosted}
                </span>
              </>
            ) : (
              <span {...stylex.props(styles.where)}>
                {sync.interval > 0 ? i.sync.howSelf(sync.interval) : i.sync.offSelf}
              </span>
            ))}
        </Integration>
        <Integration
          name={i.telegram.name}
          on={telegramOn}
          status={state(telegramOn)}
          variable={named("TELEGRAM_BOT_TOKEN")}
        >
          {i.telegram.body}
          {telegramOn && telegramChat?.title && (
            <span {...stylex.props(styles.block)}>{m.cleaning.telegram.writesTo(telegramChat.title)}</span>
          )}
          {telegramOn && <TelegramTest />}
          {telegram.bot && !telegramChat && <TelegramFind />}
        </Integration>
        <Integration name={i.webhook.name} on={webhook !== null} status={state(webhook !== null)}>
          {i.webhook.body}
          <Webhook address={webhook} />
        </Integration>
        <Integration
          name={i.ai.name}
          on={claude.configured}
          status={claude.configured ? claude.model : i.off}
          variable={named("ANTHROPIC_API_KEY")}
        >
          {i.ai.body}
        </Integration>
      </ul>
    </Section>
  );
}

/** How to let an AI assistant read this Innkeep over MCP. */
function Assistant() {
  const { m } = useI18n("settings", "handoff");
  const t = m.settings;
  const i = t.integrations;
  const { mcpTokenSet: mcpOn, mcpToken, hostSpace, sync, appUrl } = useSuspenseQuery(settingsQuery).data;
  // A space other than the host's has a token of its own, ready in the commands below.
  const token = mcpToken ?? "YOUR_MCP_TOKEN";
  const mcpUrl = `${appUrl ?? window.location.origin}/api/mcp`;
  const bearer = `Authorization: Bearer ${token}`;
  const json = (value: unknown) => JSON.stringify(value, null, 2);
  const mcpSnippets = [
    {
      text: i.mcp.claudeCode(mcpToken != null),
      code: `claude mcp add --transport http innkeep ${mcpUrl} --header "${bearer}"`,
    },
    {
      // Claude Desktop starts servers as local commands: mcp-remote bridges to the HTTP address.
      text: i.mcp.desktop(mcpToken != null),
      code: json({
        mcpServers: {
          innkeep: {
            command: "npx",
            // No space inside the argument: some systems split it there. The value comes from `env`.
            // oxlint-disable-next-line eslint/no-template-curly-in-string -- mcp-remote fills this in, not JavaScript
            args: ["-y", "mcp-remote", mcpUrl, "--header", "Authorization:${AUTH_HEADER}"],
            env: { AUTH_HEADER: `Bearer ${token}` },
          },
        },
      }),
    },
    {
      text: i.mcp.other,
      code: json({
        mcpServers: { innkeep: { type: "http", url: mcpUrl, headers: { Authorization: bearer.slice(15) } } },
      }),
    },
  ];

  return (
    <Section
      id="assistant-heading"
      title={t.apps.assistant}
      note={hostSpace ? <Footer /> : undefined}
      marks={ASSISTANTS}
    >
      <ul {...stylex.props(styles.list)}>
        <Integration
          name={i.mcp.name}
          on={mcpOn}
          status={mcpOn ? i.on : i.off}
          variable={hostSpace ? "MCP_TOKEN" : undefined}
        >
          {i.mcp.body}
          <span {...stylex.props(styles.handOff)}>
            <HandOff
              variant="primary"
              label={m.handoff.mcp.label}
              intro={m.handoff.mcp.intro}
              request={m.handoff.mcp.request({
                url: mcpUrl,
                command: mcpSnippets[0].code,
                config: mcpSnippets[2].code,
                before: mcpToken
                  ? "ready"
                  : mcpOn || !hostSpace
                    ? "ask"
                    : sync.hosted
                      ? "createHosted"
                      : "createSelf",
              })}
              assistants={["claudeCode", "codex"]}
              secret={mcpToken != null}
            />
          </span>
          <span {...stylex.props(styles.steps)}>{i.mcp.steps}</span>
          <ol {...stylex.props(styles.ordered)}>
            <li {...stylex.props(styles.step)}>
              {mcpToken ? (
                i.mcp.tokenOwn
              ) : mcpOn ? (
                <>
                  {i.mcp.tokenSet}
                  <span {...stylex.props(styles.where)}>
                    {sync.hosted ? i.mcp.findHosted : i.mcp.findSelf}
                  </span>
                  <span {...stylex.props(styles.where)}>
                    {sync.hosted ? i.mcp.lostHosted : i.mcp.lostSelf}
                  </span>
                  <Snippet code="openssl rand -hex 32" />
                </>
              ) : (
                <>
                  {i.mcp.token}
                  <Snippet code="openssl rand -hex 32" />
                  <span {...stylex.props(styles.where)}>
                    {sync.hosted ? i.mcp.whereHosted : i.mcp.whereSelf}
                  </span>
                </>
              )}
            </li>
            {mcpSnippets.map((snippet) => (
              <li key={snippet.text} {...stylex.props(styles.step)}>
                {snippet.text}
                <Snippet code={snippet.code} />
              </li>
            ))}
            <li {...stylex.props(styles.step)}>{i.mcp.tryIt}</li>
          </ol>
        </Integration>
      </ul>
    </Section>
  );
}

/** Where the variables named on the cards are changed. */
function Footer() {
  const i = useI18n("settings").m.settings.integrations;
  return (
    <>
      {i.footer.beforeFile} <code {...stylex.props(styles.mono)}>.env</code> {i.footer.afterFile}{" "}
      <a href={README} {...stylex.props(styles.footerLink)}>
        {i.footer.link}
      </a>{" "}
      {i.footer.after}
    </>
  );
}

/** One part of the page: its name and what to know about it beside what it holds. */
function Section({
  id,
  title,
  tag,
  note,
  stacked,
  marks,
  children,
}: {
  id: string;
  title: string;
  /** What the part runs on or with, shown by its mark under the note. */
  marks?: { name: SourceLogoName; label: string }[];
  /** A word beside the name, for a part that is new. */
  tag?: string;
  note?: ReactNode;
  /** The name above instead of beside, for a part too wide to share a row. */
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} {...stylex.props(styles.section, stacked && styles.stacked)}>
      <div>
        <h2 id={id} {...stylex.props(styles.sectionTitle)}>
          {title}
          {tag && <Badge xstyle={styles.tag}>{tag}</Badge>}
        </h2>
        {note && <p {...stylex.props(styles.sectionNote)}>{note}</p>}
        {marks && <Marks marks={marks} />}
      </div>
      <div {...stylex.props(styles.sectionBody)}>{children}</div>
    </section>
  );
}

// The brands' marks are 6 kB of paths, drawn a moment after the page: kept off its first view.
const SourceLogo = lazy(() =>
  import("../../features/marketing/source-logos").then((module) => ({ default: module.SourceLogo })),
);

function Marks({ marks }: { marks: { name: SourceLogoName; label: string }[] }) {
  const { m } = useI18n("settings");
  return (
    <ul aria-label={m.settings.apps.worksWith} {...stylex.props(styles.marks)}>
      {marks.map(({ name, label }) => (
        <li key={name} {...stylex.props(styles.mark)}>
          <Suspense fallback={<span aria-hidden {...stylex.props(styles.markLogo)} />}>
            <SourceLogo name={name} xstyle={styles.markLogo} />
          </Suspense>
          {label}
        </li>
      ))}
    </ul>
  );
}

/** One appearance choice: what it is and how long it lasts on the left, the switch on the right. */
function Preference({ label, help, children }: { label: string; help: string; children: ReactNode }) {
  return (
    <div {...stylex.props(styles.divided, styles.preference)}>
      <div {...stylex.props(styles.preferenceText)}>
        <h3 {...stylex.props(styles.name)}>{label}</h3>
        <p {...stylex.props(styles.help)}>{help}</p>
      </div>
      <div {...stylex.props(styles.control)}>{children}</div>
    </div>
  );
}

function Integration({
  name,
  on,
  status,
  variable,
  children,
}: {
  name: string;
  on: boolean;
  status: string;
  /** The server's variable that switches it on, for the host who can set it. */
  variable?: string;
  children: ReactNode;
}) {
  return (
    <li {...stylex.props(styles.divided, styles.integration)}>
      <div {...stylex.props(styles.integrationHead)}>
        <h3 {...stylex.props(styles.name)}>{name}</h3>
        <Badge tone={on ? "good" : "neutral"}>{status}</Badge>
        {variable && <code {...stylex.props(styles.variable)}>{variable}</code>}
      </div>
      <div {...stylex.props(styles.body)}>{children}</div>
    </li>
  );
}

/** A command or a piece of configuration to copy as it is. */
function Snippet({ code }: { code: string }) {
  return (
    <span {...stylex.props(styles.snippet)}>
      <pre {...stylex.props(styles.code)}>{code}</pre>
      <CopyButton value={code} />
    </span>
  );
}
