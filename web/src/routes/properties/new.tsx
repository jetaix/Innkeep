import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import type { OtaChannel } from "@/db/schema";
import { Check, LogOut, Volume2, VolumeX, X } from "lucide-react";
import { type FormEvent, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import { connectCalendars, createProperty, loadSampleData, startCheckout } from "../../api/mutations";
import {
  billingQuery,
  extensionQuery,
  propertiesQuery,
  sessionQuery,
  setupProgressQuery,
  setupQuery,
} from "../../api/queries";
import { WEB_PRICE } from "@/features/billing/rules";
import { GlassTitle } from "../../features/marketing/glass-title";
import { play, useSounds } from "../../ui/sound";
import { Logo } from "../../brand/logo";
import { signOutStyles, useSignOut } from "../../features/auth/sign-out";
import { ChromeSteps, RunButtons, Steps } from "../../features/extension/guide-parts";
import { CalendarPreview } from "../../features/properties/calendar-preview";
import { StaysMonths } from "../../features/properties/stays-months";
import type { ISODate } from "@/lib/dates";
import { PLATFORMS } from "../../features/properties/shared";
import { loadMessages, useI18n } from "../../i18n";
import { color, font, radius, text } from "../../tokens.stylex";
import { SubmitButton } from "../../ui/actions";
import { buttonStyle } from "../../ui/button";
import { Field, Input } from "../../ui/form";
import { Badge, Hidden, Loading, Notice } from "../../ui/primitives";
import { Spinner } from "../../ui/spinner";

const STEPS = ["name", "calendars", "stays", "extension", "accounts", "read", "plan"] as const;
type StepName = (typeof STEPS)[number];
/**
 * The steps the progress counts. Signing in and reading the pages belong to
 * the extension's step, and the free week at the very end is an offer, not a
 * step. A first run has no name to ask for: its place takes a name it can
 * change later.
 */
const COUNTED: readonly StepName[] = ["name", "calendars", "stays", "extension"];
const COUNTED_FIRST: readonly StepName[] = ["calendars", "stays", "extension"];
const COUNTS_AS: Partial<Record<StepName, StepName>> = {
  accounts: "extension",
  read: "extension",
  plan: "extension",
};
type Search = { step?: StepName; id?: number; problem?: 1; check?: "outdated" | "waiting" };

/**
 * The "Add a property" guide: one screen per step, from the name to the
 * extension. It takes the whole screen, without the menu, and is the host's
 * own: a visitor of the demo is sent back to it.
 *
 * It is also a new host's first run, as short as it can be: the calendar
 * links, the reservations they brought in, the extension (which can wait),
 * then the free week and the dashboard. While their space has no calendar
 * link (`session.setup`, see `getOnboarding`), every page of the app leads
 * here, the calendar step cannot be skipped, and the way out is signing out.
 */
export const Route = createFileRoute("/properties/new")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const id = Number(search.id);
    return {
      step: STEPS.find((name) => name === search.step),
      id: Number.isInteger(id) && id > 0 ? id : undefined,
      problem: search.problem ? 1 : undefined,
      check: search.check === "outdated" || search.check === "waiting" ? search.check : undefined,
    };
  },
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.ensureQueryData(sessionQuery);
    if (!session.signedIn) throw redirect({ to: session.demo ? "/overview" : "/login" });
    // Adding a property is an admin's.
    if (session.role === "visitor") throw redirect({ to: "/properties" });
  },
  loaderDeps: ({ search }) => ({ step: search.step, id: search.id }),
  loader: async ({ context: { queryClient }, deps }) => {
    void loadMessages("setup", "properties", "extension");
    const first = (await queryClient.ensureQueryData(sessionQuery)).setup != null;
    if (deps.step === "name") return;
    // A first run starts on its calendars: the place is made, with a name, as they are saved.
    if (!deps.id && first && (deps.step ?? "calendars") === "calendars") return;
    // The later steps are about one property: without it, start from its name.
    if (!deps.id) throw redirect({ to: "/properties/new", search: { step: "name" } });
    try {
      await Promise.all([
        queryClient.ensureQueryData(setupQuery(deps.id)),
        deps.step === "calendars" ? null : queryClient.ensureQueryData(extensionQuery),
      ]);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        throw redirect({ to: "/properties/new", search: { step: "name" } });
      }
      throw error;
    }
  },
  component: () => (
    <Suspense fallback={<Loading />}>
      <Guide />
    </Suspense>
  ),
});

/** Whether this is the new host's first run, which ends once a calendar link is saved. */
function useFirstRun(): boolean {
  return useSuspenseQuery(sessionQuery).data.setup != null;
}

/** At the end of the guide: the first property of the space, which ends a first run, leads to the calendar. */
function useFirstRunEnded(): boolean {
  return useSuspenseQuery(propertiesQuery).data.properties.length <= 1;
}

const WIDE = "@media (min-width: 48rem)";
const MOVES = "@media (prefers-reduced-motion: no-preference)";
/** A confident arrival: fast out, long settle (the preview and the count use the same). */
const EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
const grow = stylex.keyframes({ from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } });
// The tick in a calendar field that has read: drawn along its stroke.
const draw = stylex.keyframes({ from: { strokeDashoffset: 24 }, to: { strokeDashoffset: 0 } });
const appear = stylex.keyframes({
  from: { opacity: 0, transform: "scale(0.6)" },
  to: { opacity: 1, transform: "scale(1)" },
});

/** The step reached last on this page, so only a newly reached segment fills with motion. */
let lastReached = 0;

/*
 * The first run, in the reading register: the ground, ink and hairlines.
 * The colour mark and the display title are the only brand on the screen,
 * and each step has one ink pill.
 */
const styles = stylex.create({
  screen: { display: "flex", flexDirection: "column", minHeight: "100dvh" },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    padding: { default: "0.75rem 1rem", [WIDE]: "1rem 1.5rem" },
  },
  where: {
    minWidth: 0,
    margin: "0 0 0 auto",
    overflow: "hidden",
    color: color.muted,
    fontSize: text.base,
    fontVariantNumeric: "tabular-nums",
    fontWeight: 500,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  close: { width: "2rem", paddingInline: 0 },
  leave: { gap: "0.375rem" },
  optional: { marginInlineStart: "0.5rem", verticalAlign: "0.0625rem" },
  // What each link brought in, above the months.
  foundList: {
    display: "flex",
    flexDirection: "column",
    gap: "0.375rem",
    margin: "0 0 1.25rem",
    padding: 0,
    listStyle: "none",
  },
  foundItem: {
    display: "flex",
    alignItems: "baseline",
    gap: "0.5rem",
    color: color.muted,
    fontSize: text.base,
  },
  foundDot: { flexShrink: 0, width: "0.5rem", height: "0.5rem", borderRadius: radius.full },
  dotAirbnb: { backgroundColor: color.airbnb },
  dotBooking: { backgroundColor: color.booking },
  sample: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", margin: "1.5rem 0 0" },
  sampleText: { color: color.muted, fontSize: text.base },
  sampleButton: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: color.ink,
    font: "inherit",
    fontSize: text.base,
    fontWeight: 500,
    textDecorationLine: "underline",
    textDecorationColor: color.lineStrong,
    textUnderlineOffset: 4,
    cursor: "pointer",
  },
  // One segment per step: those reached are ink, the one just reached fills from its left edge.
  track: {
    display: "grid",
    gridAutoColumns: "1fr",
    gridAutoFlow: "column",
    gap: 3,
    paddingInline: { default: "1rem", [WIDE]: "1.5rem" },
  },
  segment: { height: 3, borderRadius: radius.full, backgroundColor: color.line, overflow: "hidden" },
  fill: { display: "block", height: "100%", backgroundColor: color.ink, transformOrigin: "left" },
  filling: {
    animationName: { [MOVES]: grow },
    animationDuration: "500ms",
    animationTimingFunction: EXPO,
    animationFillMode: "both",
  },
  body: { display: "flex", flexDirection: "column", flexGrow: 1 },
  // A calendar field that has read: a tick at its end, and what it brought in below.
  linkBox: { position: "relative" },
  linkRead: { paddingInlineEnd: "2.75rem" },
  tick: {
    position: "absolute",
    top: "50%",
    insetInlineEnd: "0.75rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "1.5rem",
    height: "1.5rem",
    marginTop: "-0.75rem",
    borderRadius: radius.full,
    backgroundColor: color.good,
    color: color.inverse,
    animationName: appear,
    animationDuration: { default: "300ms", [MOVES]: "400ms" },
    animationTimingFunction: EXPO,
    animationFillMode: "both",
  },
  tickPath: {
    strokeDasharray: 24,
    animationName: { [MOVES]: draw },
    animationDuration: "450ms",
    animationDelay: "150ms",
    animationTimingFunction: EXPO,
    animationFillMode: "both",
  },
  point: { alignItems: "center" },
  pointTick: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    width: "1.5rem",
    height: "1.5rem",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
  },
  found: { margin: "0.5rem 0 0", color: color.good, fontSize: text.base, fontWeight: 500 },
  // A step with a panel beside it: the form on the left, the panel on the right, one under the other on a phone.
  split: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "minmax(0, 1fr) minmax(0, 26rem)" },
    flexGrow: 1,
    width: "100%",
  },
  aside: {
    padding: { default: "0 1rem 2rem", [WIDE]: 0 },
    borderLeftWidth: { default: 0, [WIDE]: 1 },
    borderLeftStyle: "solid",
    borderLeftColor: color.line,
    // The panel's ground runs the column's whole height.
    backgroundColor: { default: "transparent", [WIDE]: color.subtle },
  },
  asideInner: { position: { default: "static", [WIDE]: "sticky" }, top: 0 },
  main: {
    flexGrow: 1,
    width: "100%",
    maxWidth: "38rem",
    marginInline: "auto",
    padding: { default: "2rem 1rem", [WIDE]: "3.5rem 1rem" },
  },
  title: {
    margin: 0,
    fontFamily: font.display,
    fontSize: { default: "1.75rem", [WIDE]: "2.25rem" },
    fontWeight: 400,
    letterSpacing: "-0.03em",
    lineHeight: 1.1,
    textWrap: "balance",
  },
  intro: {
    maxWidth: "60ch",
    margin: "0.75rem 0 0",
    color: color.muted,
    fontSize: text.md,
    lineHeight: 1.6,
    textWrap: "pretty",
  },
  content: { marginTop: "2rem" },
  footer: {
    position: "sticky",
    bottom: 0,
    padding: "0.75rem 1rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
    backgroundColor: color.bg,
  },
  footerRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
    maxWidth: "38rem",
    marginInline: "auto",
  },
  next: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "0.5rem",
    marginInlineStart: "auto",
  },
  expect: { margin: 0, fontSize: text.md, fontWeight: 600 },
  items: { margin: "0.5rem 0 0", padding: 0, listStyle: "none" },
  item: {
    display: "flex",
    gap: "0.875rem",
    paddingBlock: "1rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  number: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    width: "1.5rem",
    height: "1.5rem",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
    fontSize: text.sm,
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  },
  itemTitle: { margin: 0, fontSize: text.md, fontWeight: 500, lineHeight: "1.5rem" },
  itemBody: { margin: "0.125rem 0 0", color: color.muted, fontSize: text.base, lineHeight: 1.625 },
  fields: { display: "flex", flexDirection: "column", gap: "1.25rem" },
  field: { height: "2.75rem" },
  link: {
    fontFamily: { default: "inherit", [WIDE]: font.mono },
    fontSize: { default: text.field, [WIDE]: text.sm },
  },
  below: { marginTop: "0.5rem" },
  above: { marginBottom: "1rem" },
  plain: { margin: 0 },
  // What a waiting step says while it watches: a quiet line on the ground, announced once.
  waiting: {
    padding: "0.75rem 0.875rem",
    borderRadius: radius.field,
    backgroundColor: color.subtle,
    fontSize: text.base,
    lineHeight: 1.625,
  },
  strong: { fontWeight: 500 },
  quiet: { display: "block", marginTop: "0.125rem", color: color.muted },
  rule: {
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.lineStrong,
  },
  other: { margin: "1rem 0 0", color: color.muted, fontSize: text.base },
  // A platform to sign in to: its name, the button that opens it, and the box the host ticks.
  account: { flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
  open: { gap: "0.375rem" },
  check: {
    display: "flex",
    alignItems: "flex-start",
    gap: "0.625rem",
    fontSize: text.md,
    lineHeight: 1.5,
    cursor: "pointer",
  },
  box: { flexShrink: 0, width: "1.25rem", height: "1.25rem", margin: "0.125rem 0 0", accentColor: color.ink },
  readList: { margin: "0.25rem 0 0", paddingInlineStart: "1.25rem" },
  inkLink: {
    color: color.ink,
    fontWeight: 500,
    textDecorationColor: color.lineStrong,
    textUnderlineOffset: 4,
  },
  desktop: {
    display: { default: "none", [WIDE]: "flex" },
    flexWrap: "wrap",
    gap: "0.5rem",
    margin: "1rem 0 0",
  },
  desktopBlock: { display: { default: "none", [WIDE]: "block" }, marginTop: "1.5rem" },
  phone: {
    display: { default: "block", [WIDE]: "none" },
    margin: "1rem 0 0",
    color: color.muted,
    fontSize: text.base,
  },
  result: {
    paddingTop: "1.25rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.lineStrong,
  },
  figure: { margin: 0, fontSize: text.lg, fontWeight: 600, letterSpacing: "-0.01em" },
  named: { margin: "0.25rem 0 0", color: color.muted, fontSize: text.base },
  unnamed: {
    maxWidth: "60ch",
    margin: "0.75rem 0 0",
    color: color.muted,
    fontSize: text.base,
    lineHeight: 1.625,
  },
});

/** One screen of the guide: what it is called, where it stands, its content and its two buttons. */
function Screen({
  step,
  title,
  intro,
  onSubmit,
  back,
  next,
  children,
  aside,
  glass,
  optional,
}: {
  step: StepName;
  title: string;
  /** A step that can wait: said beside its title. */
  optional?: boolean;
  /** The title turns to glass under the pointer, as the landing page's: the guide's first and last screens. */
  glass?: boolean;
  intro: string;
  /** When the step saves something, the whole screen is its form. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  back?: Search;
  next: ReactNode;
  children: ReactNode;
  /** A panel beside the step's content (below it on a phone). */
  aside?: ReactNode;
}) {
  const { m } = useI18n("setup");
  const t = m.setup;
  const first = useFirstRun();
  const counted = first ? COUNTED_FIRST : COUNTED;
  const position = counted.indexOf(COUNTS_AS[step] ?? step) + 1;
  // A new step starts at its top, as a new page would.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the step changes, not on every draw
  useEffect(() => window.scrollTo(0, 0), [step]);

  const [before] = useState(() => lastReached);
  useEffect(() => {
    lastReached = position;
  }, [position]);
  const content = (
    <main id="main" {...stylex.props(styles.main)}>
      {glass ? (
        <GlassTitle text={title} xstyle={styles.title} />
      ) : (
        <h1 {...stylex.props(styles.title)}>
          {title}
          {optional && <Badge xstyle={styles.optional}>{t.optional}</Badge>}
        </h1>
      )}
      <p {...stylex.props(styles.intro)}>{intro}</p>
      <div {...stylex.props(styles.content)}>{children}</div>
    </main>
  );
  const inner = (
    <>
      {aside ? (
        <div {...stylex.props(styles.split)}>
          {content}
          <div {...stylex.props(styles.aside)}>
            <div {...stylex.props(styles.asideInner)}>{aside}</div>
          </div>
        </div>
      ) : (
        content
      )}
      <footer {...stylex.props(styles.footer)}>
        {/* Going on is acknowledged with a soft tap. */}
        <div
          onClickCapture={(event) => {
            if ((event.target as HTMLElement).closest("a, button")) play("tap");
          }}
          {...stylex.props(styles.footerRow)}
        >
          {back && (
            <Link to="/properties/new" search={back} {...stylex.props(buttonStyle())}>
              {t.back}
            </Link>
          )}
          <div {...stylex.props(styles.next)}>{next}</div>
        </div>
      </footer>
    </>
  );

  return (
    <div {...stylex.props(styles.screen)}>
      <title>{`${first ? t.first.title : t.title} · Innkeep`}</title>
      <meta name="robots" content="noindex, nofollow" />
      <header {...stylex.props(styles.header)}>
        <Logo tone="color" />
        <p {...stylex.props(styles.where)}>{t.progress(position, counted.length)}</p>
        <SoundSwitch />
        {first ? (
          <SignOut />
        ) : (
          <Link
            to="/properties"
            aria-label={m.common.actions.close}
            {...stylex.props(buttonStyle({ size: "sm" }), styles.close)}
          >
            <X aria-hidden size={16} />
          </Link>
        )}
      </header>
      <div
        role="progressbar"
        aria-label={t.progress(position, counted.length)}
        aria-valuemin={1}
        aria-valuemax={counted.length}
        aria-valuenow={position}
        {...stylex.props(styles.track)}
      >
        {counted.map((name, index) => (
          <span key={name} aria-hidden {...stylex.props(styles.segment)}>
            {index < position && (
              <span {...stylex.props(styles.fill, index + 1 > before && before > 0 && styles.filling)} />
            )}
          </span>
        ))}
      </div>
      {onSubmit ? (
        <form onSubmit={onSubmit} {...stylex.props(styles.body)}>
          {inner}
        </form>
      ) : (
        <div {...stylex.props(styles.body)}>{inner}</div>
      )}
    </div>
  );
}

function Guide() {
  const first = useFirstRun();
  const { step = first ? "calendars" : "name", id } = Route.useSearch();
  if (step === "calendars" && !id && first) return <FirstCalendars />;
  if (step === "name" || !id) return <Name />;
  if (step === "calendars") return <Calendars id={id} />;
  if (step === "stays") return <Stays id={id} />;
  if (step === "accounts") return <Accounts id={id} />;
  if (step === "read") return <Read id={id} />;
  if (step === "plan") return <Plan id={id} />;
  return <Extension id={id} />;
}

/**
 * Where the guide ends, from the extension's step and the ones after it: on
 * a hosted space's first run during its free week, the offer; on any other
 * first run, the dashboard; otherwise the property's own page.
 */
type Target = { to: string; search?: Search; params?: { id: number } };

function useFinish(id: number): Target {
  const first = useFirstRunEnded();
  const billing = useQuery(billingQuery).data;
  if (first && billing?.enabled && billing.state === "trial")
    return { to: "/properties/new", search: { step: "plan", id } };
  if (first) return { to: "/overview" };
  return { to: "/properties/$id", params: { id } };
}

const primary = buttonStyle({ variant: "primary" });

/** Turns the guide's sounds on or off, for this browser. */
function SoundSwitch() {
  const t = useI18n("setup").m.setup;
  const [on, setOn] = useSounds();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t.sounds}
      title={t.sounds}
      onClick={() => setOn(!on)}
      {...stylex.props(buttonStyle({ size: "sm" }), styles.close)}
    >
      {on ? (
        <Volume2 aria-hidden size={16} strokeWidth={1.75} />
      ) : (
        <VolumeX aria-hidden size={16} strokeWidth={1.75} />
      )}
    </button>
  );
}

/** The way out of the first run: there is nothing to close to before a calendar is in. */
function SignOut() {
  const t = useI18n("setup").m.setup;
  const leave = useSignOut();
  return (
    <button
      type="button"
      disabled={leave.isPending}
      aria-busy={leave.isPending}
      onClick={() => leave.mutate()}
      {...stylex.props(buttonStyle({ size: "sm" }), styles.leave, leave.isPending && signOutStyles.busy)}
    >
      {leave.isPending ? <Spinner /> : <LogOut aria-hidden size={14} strokeWidth={1.75} />}
      {t.signOut}
    </button>
  );
}

/** A property added after the first: its name creates it, and the guide goes on with it. */
function Name() {
  const { m } = useI18n("setup", "properties");
  const t = m.setup;
  const navigate = useNavigate();
  const create = useMutation(createProperty);
  return (
    <Screen
      step="name"
      title={t.name.title}
      intro={t.name.intro}
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name") ?? "");
        create.mutate(name, {
          onSuccess: (created) =>
            navigate({ to: "/properties/new", search: { step: "calendars", id: created.id } }),
        });
      }}
      next={
        <SubmitButton variant="primary" pending={create.isPending} pendingLabel={t.name.pending}>
          {t.continue}
        </SubmitButton>
      }
    >
      <Field label={m.properties.create.label} htmlFor="name">
        <Input
          id="name"
          name="name"
          required
          placeholder={m.properties.create.placeholder}
          autoComplete="off"
          aria-describedby={create.error ? "name-error" : undefined}
          xstyle={styles.field}
        />
      </Field>
      {create.error && (
        <Notice tone="critical" role="alert" id="name-error" xstyle={styles.below}>
          {create.error.message}
        </Notice>
      )}
    </Screen>
  );
}

type Found = {
  property: { id: number; name: string };
  listings: { channel: string; icalUrl: string; lastSyncError: string | null }[];
  summary: {
    found: Record<OtaChannel, number>;
    closed: Record<OtaChannel, number>;
    upcoming: { source: string; checkIn: ISODate; checkOut: ISODate }[];
  };
};

/** The calendar step of a first run before its place exists: nothing is found yet. */
const NOTHING: Found = {
  property: { id: 0, name: "" },
  listings: [],
  summary: { found: { airbnb: 0, booking: 0 }, closed: { airbnb: 0, booking: 0 }, upcoming: [] },
};

/** A first run's first screen: the calendar links, the place made with them under a name it can change. */
function FirstCalendars() {
  return <CalendarsForm found={NOTHING} />;
}

function Calendars({ id }: { id: number }) {
  return <CalendarsForm id={id} found={useSuspenseQuery(setupQuery(id)).data} />;
}

/**
 * The calendars: saves the links that were filled in and reads them. A link
 * that reads gets a tick and says what it brought in, and the calendar beside
 * the step fills with the stays it found; the step then goes on with
 * Continue. A first run goes on by itself to its reservations. A link that
 * cannot be read keeps the host on the step.
 */
function CalendarsForm({ id, found }: { id?: number; found: Found }) {
  const { m } = useI18n("setup", "properties");
  const t = m.setup;
  const { problem } = Route.useSearch();
  const navigate = useNavigate();
  const client = useQueryClient();
  // Read once: saving the first link ends the first run, and the step's words should not change under the host.
  const live = useFirstRun();
  const [first] = useState(live);
  const save = useMutation({
    mutationFn: async (links: Record<"airbnb" | "booking", string>) => {
      // A first run's place is made here, under a name the host can change later.
      const property = id ?? (await createProperty.mutationFn?.(t.first.place, undefined as never))?.id;
      if (!property) throw new Error(m.common.loading);
      const result = await connectCalendars.mutationFn?.({ property, links }, undefined as never);
      return { property, unreadable: Boolean(result?.unreadable) };
    },
  });
  const sample = useMutation(loadSampleData);
  const [empty, setEmpty] = useState(false);
  // A field changed since the last save: its tick goes until it is saved and read again.
  const [dirty, setDirty] = useState(false);
  const reads = (channel: OtaChannel) =>
    found.listings.some(
      (listing) => listing.channel === channel && listing.icalUrl && !listing.lastSyncError,
    );
  const linked = new Set(PLATFORMS.filter(reads));
  // On the first run the calendar is required: it can be skipped only once one link reads.
  let leaveBy: string | null = problem ? t.calendars.anyway : t.skip;
  if (first && !(problem && linked.size > 0)) leaveBy = null;
  const done = !dirty && linked.size > 0;
  return (
    <Screen
      step="calendars"
      title={first ? t.first.title : t.calendars.title(found.property.name)}
      glass={first}
      intro={first ? t.first.calendarsIntro : t.calendars.intro}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const links = {
          airbnb: String(form.get("airbnb") ?? "").trim(),
          booking: String(form.get("booking") ?? "").trim(),
        };
        const saved = found.listings.some((listing) => listing.icalUrl);
        if (!links.airbnb && !links.booking && !saved) return setEmpty(true);
        save.mutate(links, {
          onSuccess: async ({ property, unreadable }) => {
            // The first run ends with the first link: the app's pages open again.
            await Promise.all([
              client.invalidateQueries({ queryKey: ["properties"] }),
              client.invalidateQueries({ queryKey: ["stays"] }),
              first ? client.fetchQuery({ ...sessionQuery, staleTime: 0 }) : null,
              client.fetchQuery({ ...setupQuery(property), staleTime: 0 }),
            ]);
            if (unreadable) {
              await navigate({
                to: "/properties/new",
                search: { step: "calendars", id: property, problem: 1 },
              });
            } else if (!id) {
              // The links read: straight on to what they brought in.
              play("read");
              await navigate({ to: "/properties/new", search: { step: "stays", id: property } });
            } else {
              setDirty(false);
              play("read");
            }
          },
        });
      }}
      next={
        done && id ? (
          <Link to="/properties/new" search={{ step: "stays", id }} {...stylex.props(primary)}>
            {t.continue}
          </Link>
        ) : (
          <>
            {leaveBy && id && (
              <Link to="/properties/new" search={{ step: "stays", id }} {...stylex.props(buttonStyle())}>
                {leaveBy}
              </Link>
            )}
            <SubmitButton variant="primary" pending={save.isPending} pendingLabel={t.calendars.pending}>
              {t.calendars.submit}
            </SubmitButton>
          </>
        )
      }
      aside={<CalendarPreview stays={found.summary.upcoming} linked={linked} />}
    >
      <div {...stylex.props(styles.fields)}>
        {PLATFORMS.map((channel) => {
          const listing = found.listings.find((row) => row.channel === channel);
          const ok = done && reads(channel);
          return (
            <div key={channel}>
              <Field
                label={t.calendars.label(m.common.sources[channel])}
                htmlFor={channel}
                hint={t.calendars.find(m.properties.channel.calendarHelp[channel])}
              >
                <div {...stylex.props(styles.linkBox)}>
                  <Input
                    id={channel}
                    name={channel}
                    type="url"
                    defaultValue={listing?.icalUrl ?? ""}
                    placeholder="https://…"
                    onChange={() => {
                      setEmpty(false);
                      setDirty(true);
                    }}
                    aria-invalid={empty || undefined}
                    aria-describedby={empty ? "calendars-empty" : ok ? `${channel}-found` : undefined}
                    spellCheck={false}
                    autoComplete="off"
                    xstyle={[styles.field, styles.link, ok && styles.linkRead]}
                  />
                  {ok && (
                    <span {...stylex.props(styles.tick)}>
                      <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M20 6 9 17l-5-5"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          {...stylex.props(styles.tickPath)}
                        />
                      </svg>
                    </span>
                  )}
                </div>
              </Field>
              {ok && (
                <p id={`${channel}-found`} role="status" {...stylex.props(styles.found)}>
                  <Hidden>{`${t.calendars.read}. `}</Hidden>
                  {t.calendars.found[channel](found.summary.found[channel], found.summary.closed[channel])}
                </p>
              )}
              {problem && listing?.icalUrl && listing.lastSyncError && (
                <Notice tone="critical" xstyle={styles.below}>
                  {t.calendars.problem(listing.lastSyncError)}
                </Notice>
              )}
            </div>
          );
        })}
        {empty && (
          <Notice tone="critical" role="alert" id="calendars-empty">
            {t.first.needLink}
          </Notice>
        )}
        {save.error && (
          <Notice tone="critical" role="alert">
            {save.error.message}
          </Notice>
        )}
      </div>
      {first && !id && (
        <p {...stylex.props(styles.sample)}>
          <span {...stylex.props(styles.sampleText)}>{t.first.sample}</span>
          <button
            type="button"
            disabled={sample.isPending}
            onClick={() => sample.mutate(undefined, { onSuccess: () => navigate({ to: "/overview" }) })}
            {...stylex.props(styles.sampleButton)}
          >
            {sample.isPending ? m.common.loading : t.first.sampleLink}
          </button>
        </p>
      )}
      {sample.error && (
        <Notice tone="critical" role="alert" xstyle={styles.below}>
          {sample.error.message}
        </Notice>
      )}
    </Screen>
  );
}

/**
 * Every coming reservation the calendar links brought in, on the months they
 * fall in: what Innkeep already knows, before anything else is asked.
 */
function Stays({ id }: { id: number }) {
  const { m } = useI18n("setup");
  const t = m.setup;
  // Read again on arriving: the links have just been read.
  const { listings, summary } = useSuspenseQuery({ ...setupQuery(id), staleTime: 0 }).data;
  const linked = PLATFORMS.filter((channel) =>
    listings.some((listing) => listing.channel === channel && listing.icalUrl),
  );
  // The guide's one chord, on seeing the reservations in.
  useEffect(() => play("done"), []);
  return (
    <Screen
      step="stays"
      title={t.stays.title}
      intro={t.stays.intro}
      back={{ step: "calendars", id }}
      next={
        <Link to="/properties/new" search={{ step: "extension", id }} {...stylex.props(primary)}>
          {t.continue}
        </Link>
      }
    >
      <ul {...stylex.props(styles.foundList)}>
        {linked.map((channel) => (
          <li key={channel} {...stylex.props(styles.foundItem)}>
            <span
              aria-hidden
              {...stylex.props(styles.foundDot, channel === "airbnb" ? styles.dotAirbnb : styles.dotBooking)}
            />
            <span>
              <strong {...stylex.props(styles.strong)}>{m.common.sources[channel]}</strong>{" "}
              {t.calendars.found[channel](summary.found[channel], summary.closed[channel])}
            </span>
          </li>
        ))}
      </ul>
      <StaysMonths stays={summary.ahead} />
    </Screen>
  );
}

/**
 * Lets a step of the guide go on by itself: asks Innkeep every few seconds
 * whether the extension has connected, or has read the reservations of every
 * platform it waits for since this step was opened, and opens the next step
 * when it has. What it shows is announced once.
 */
function ContinueWhen({
  want,
  to,
  platforms = [],
  children,
}: {
  want: "extension" | "read";
  to: Target;
  /** The platforms whose reservations must be read; with none, any read will do. */
  platforms?: readonly OtaChannel[];
  /** What it shows, told which platforms have been read since the step opened. */
  children: ReactNode | ((read: ReadonlySet<OtaChannel>) => ReactNode);
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  // Asked only while the page is in view.
  const { data, dataUpdatedAt } = useQuery({ ...setupProgressQuery, refetchInterval: 3000 });
  // The last reads as Innkeep's own clock had them when this step opened.
  const before = useRef<{ any: number; each: Record<OtaChannel, number> } | null>(null);
  const [read, setRead] = useState<ReadonlySet<OtaChannel>>(new Set());

  // biome-ignore lint/correctness/useExhaustiveDependencies: `dataUpdatedAt` marks each answer, even an unchanged one
  useEffect(() => {
    if (!data) return;
    if (!before.current) {
      before.current = { any: data.readAt, each: data.read };
      return void (want === "extension" && data.extension && go());
    }
    const since = before.current;
    const now = new Set(PLATFORMS.filter((platform) => data.read[platform] > since.each[platform]));
    if (now.size !== read.size) setRead(now);
    const done =
      want === "extension"
        ? data.extension
        : platforms.length
          ? platforms.every((platform) => now.has(platform))
          : data.readAt > since.any;
    if (done) go();
  }, [data, dataUpdatedAt]);

  function go() {
    // What the next step shows was read before the extension called.
    void Promise.all(
      [["extension"], ["freshness"], ["setup"]].map((queryKey) => client.invalidateQueries({ queryKey })),
    ).then(() => navigate({ ...to, replace: true } as Parameters<typeof navigate>[0]));
  }

  return (
    <div role="status" {...stylex.props(styles.waiting)}>
      {typeof children === "function" ? children(read) : children}
    </div>
  );
}

/** The platforms this property is on, by its saved calendar links; both when it has none yet. */
function usePlatforms(id: number): { platforms: readonly OtaChannel[]; known: boolean } {
  const { listings } = useSuspenseQuery(setupQuery(id)).data;
  const used = PLATFORMS.filter((platform) =>
    listings.some((listing) => listing.channel === platform && listing.icalUrl),
  );
  return used.length ? { platforms: used, known: true } : { platforms: PLATFORMS, known: false };
}

/** How long "I've added the extension" waits for Innkeep's answer before saying it did not come. */
const CHECK_TIMEOUT_MS = 15_000;

/** Step 4: "I've added the extension" only goes on once the extension has really called. */
function Extension({ id }: { id: number }) {
  const { m } = useI18n("setup", "extension");
  const t = m.setup;
  const { check } = Route.useSearch();
  const finish = useFinish(id);
  const navigate = useNavigate();
  const client = useQueryClient();
  const { status } = useSuspenseQuery(extensionQuery).data;
  const ready = status.state === "ready";
  const confirm = useMutation({
    // Never "Checking…" for good: an Innkeep that does not answer in time says so.
    mutationFn: () =>
      Promise.race([
        client.fetchQuery({ ...extensionQuery, staleTime: 0 }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS)),
      ]),
    onSuccess: ({ status: now }) =>
      void navigate({
        to: "/properties/new",
        search:
          now.state === "ready"
            ? { step: "accounts", id }
            : { step: "extension", id, check: now.state === "outdated" ? "outdated" : "waiting" },
      }),
  });
  return (
    <Screen
      step="extension"
      title={t.extension.title}
      intro={t.extension.intro}
      optional
      onSubmit={
        ready
          ? undefined
          : (event) => {
              event.preventDefault();
              confirm.mutate();
            }
      }
      back={{ step: "stays", id }}
      next={
        ready ? (
          <Link to="/properties/new" search={{ step: "accounts", id }} {...stylex.props(primary)}>
            {t.continue}
          </Link>
        ) : (
          <>
            <Link {...(finish as { to: "/overview" })} {...stylex.props(buttonStyle())}>
              {t.later}
            </Link>
            <SubmitButton variant="primary" pending={confirm.isPending} pendingLabel={t.extension.pending}>
              {t.extension.done}
            </SubmitButton>
          </>
        )
      }
    >
      {ready && (
        <p {...stylex.props(styles.plain, styles.above)}>
          <Badge tone="good">{t.read.connected}</Badge>
        </p>
      )}
      {!ready && confirm.isError && (
        <Notice tone="warn" role="alert" xstyle={styles.above}>
          {t.extension.noAnswer}
        </Notice>
      )}
      {!ready && check && !confirm.isError && (
        <Notice tone="warn" role="status" xstyle={styles.above}>
          {check === "outdated" ? t.extension.outdated : t.extension.waiting}
        </Notice>
      )}
      {!ready && (
        <div {...stylex.props(styles.above)}>
          <ContinueWhen want="extension" to={{ to: "/properties/new", search: { step: "accounts", id } }}>
            {t.extension.watching}
          </ContinueWhen>
        </div>
      )}
      <div {...stylex.props(styles.rule)}>
        <Steps>
          <ChromeSteps />
        </Steps>
      </div>
      <p {...stylex.props(styles.other)}>
        {t.extension.other}{" "}
        <a href="/extension" target="_blank" rel="noopener" {...stylex.props(styles.inkLink)}>
          {t.extension.otherLink}
          <Hidden> {m.common.actions.newTab}</Hidden>
        </a>
      </p>
    </Screen>
  );
}

/** Where a host signs in to each platform, in the same browser the extension runs in. */
const SIGN_IN: Record<OtaChannel, string> = {
  airbnb: "https://www.airbnb.com/hosting",
  booking: "https://admin.booking.com/",
};

/**
 * Step 5: the extension reads the host's pages as the host sees them, so it
 * only works while the host is signed in to each platform in that browser.
 * Every platform the property is on must be ticked before the guide goes on.
 */
function Accounts({ id }: { id: number }) {
  const { m, locale } = useI18n("setup");
  const t = m.setup;
  const navigate = useNavigate();
  const { platforms, known } = usePlatforms(id);
  const [missing, setMissing] = useState<OtaChannel[] | null>(null);
  const names = (list: readonly OtaChannel[]) =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(list.map((p) => m.common.sources[p]));
  return (
    <Screen
      step="accounts"
      title={t.accounts.title}
      intro={t.accounts.intro}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const ticked = platforms.filter((platform) => form.get(platform) === "on");
        // A property with no calendar link yet may be on one platform only: one will do.
        const left = known
          ? platforms.filter((platform) => !ticked.includes(platform))
          : ticked.length
            ? []
            : [...platforms];
        if (left.length) return setMissing(left);
        void navigate({ to: "/properties/new", search: { step: "read", id } });
      }}
      back={{ step: "extension", id }}
      next={
        <button type="submit" {...stylex.props(primary)}>
          {t.continue}
        </button>
      }
    >
      <ul {...stylex.props(styles.items)}>
        {platforms.map((platform) => {
          const name = m.common.sources[platform];
          const wrong = missing?.includes(platform);
          return (
            <li key={platform} {...stylex.props(styles.item, styles.account)}>
              <div>
                <h2 {...stylex.props(styles.itemTitle)}>{name}</h2>
                <p {...stylex.props(styles.itemBody)}>{t.accounts.where[platform]}</p>
              </div>
              <a
                href={SIGN_IN[platform]}
                target="_blank"
                rel="noopener noreferrer"
                {...stylex.props(buttonStyle({ size: "sm" }), styles.open)}
              >
                {t.accounts.open(name)}
                <Hidden> {m.common.actions.newTab}</Hidden>
              </a>
              <label htmlFor={`signed-in-${platform}`} {...stylex.props(styles.check)}>
                <input
                  id={`signed-in-${platform}`}
                  name={platform}
                  type="checkbox"
                  aria-invalid={wrong || undefined}
                  aria-describedby={missing ? "accounts-error" : undefined}
                  onChange={() => setMissing(null)}
                  {...stylex.props(styles.box)}
                />
                {t.accounts.signedIn(name)}
              </label>
            </li>
          );
        })}
      </ul>
      {missing && (
        <Notice tone="critical" role="alert" id="accounts-error" xstyle={styles.below}>
          {known ? t.accounts.missing(names(missing)) : t.accounts.anyOne}
        </Notice>
      )}
      <p {...stylex.props(styles.other)}>{t.accounts.keep}</p>
    </Screen>
  );
}

/** Step 6: one run of the extension, started here and watched until every platform's reservations are in. */
function Read({ id }: { id: number }) {
  const { m } = useI18n("setup", "extension");
  const t = m.setup;
  const finish = useFinish(id);
  const { status } = useSuspenseQuery(extensionQuery).data;
  const ready = status.state === "ready";
  const { platforms, known } = usePlatforms(id);
  return (
    <Screen
      step="read"
      title={t.read.title}
      intro={ready ? t.read.intro : t.read.noExtension}
      back={{ step: ready ? "accounts" : "extension", id }}
      next={
        // Once the buttons that start a run are on the screen, they are the step's one ink pill.
        <Link {...(finish as { to: "/overview" })} {...stylex.props(ready ? buttonStyle() : primary)}>
          {t.read.next}
        </Link>
      }
    >
      {ready && (
        <>
          <p {...stylex.props(styles.plain)}>
            <Badge tone="good">{t.read.connected}</Badge>
          </p>
          <p {...stylex.props(styles.desktop)}>
            <RunButtons size="md" />
          </p>
          <p {...stylex.props(styles.phone)}>{m.extension.cta.computer}</p>
          <div {...stylex.props(styles.desktopBlock)}>
            <ContinueWhen want="read" to={finish} platforms={known ? platforms : []}>
              {(read) => (
                <>
                  <strong {...stylex.props(styles.strong)}>{t.read.keepOpen}</strong>
                  <span {...stylex.props(styles.quiet)}>{t.read.keepOpenBody}</span>
                  <span {...stylex.props(styles.quiet)}>{t.read.status}</span>
                  <ul {...stylex.props(styles.readList)}>
                    {platforms.map((platform) => (
                      <li key={platform}>
                        {read.has(platform)
                          ? t.read.readOk(m.common.sources[platform])
                          : t.read.readNot(m.common.sources[platform])}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </ContinueWhen>
          </div>
        </>
      )}
    </Screen>
  );
}

/**
 * After the first run of a hosted space: the free week that has started, what
 * it includes, and Stripe Checkout to subscribe now. "Not now" keeps the
 * trial; the pill at the top of every page offers it again.
 */
function Plan({ id }: { id: number }) {
  const { m } = useI18n("setup");
  const t = m.setup.plan;
  const billing = useQuery(billingQuery).data;
  const checkout = useMutation({ ...startCheckout, onSuccess: ({ url }) => window.location.assign(url) });
  const price = billing?.price ?? WEB_PRICE;
  const { fmt } = useI18n();
  const days = billing?.enabled && billing.state === "trial" ? billing.daysLeft : 7;
  return (
    <Screen
      step="plan"
      title={t.title}
      glass
      intro={t.intro}
      back={{ step: "extension", id }}
      next={
        <>
          <button
            type="button"
            aria-busy={checkout.isPending}
            disabled={checkout.isPending}
            onClick={() => checkout.mutate()}
            {...stylex.props(buttonStyle())}
          >
            {checkout.isPending ? t.opening : t.subscribe}
          </button>
          <Link to="/overview" {...stylex.props(primary)}>
            {t.start}
          </Link>
        </>
      }
    >
      <ul {...stylex.props(styles.items)}>
        {t.points.map((point) => (
          <li key={point} {...stylex.props(styles.item, styles.point)}>
            <span aria-hidden {...stylex.props(styles.pointTick)}>
              <Check size={14} strokeWidth={2.5} />
            </span>
            <span {...stylex.props(styles.itemTitle)}>{point}</span>
          </li>
        ))}
      </ul>
      <p {...stylex.props(styles.other)}>{t.price(days, fmt.money(price.amount, price.currency))}</p>
      {checkout.error && (
        <Notice tone="critical" role="alert" xstyle={styles.below}>
          {t.failed}
        </Notice>
      )}
    </Screen>
  );
}
