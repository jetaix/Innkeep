import * as stylex from "@stylexjs/stylex";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import type { Cleaner, CleanerAssignment, Property } from "@/db/schema";
import { unassigned } from "@/features/cleaning/compute";
import { cleaningLines } from "@/features/cleaning/text";
import type { Messages } from "@/i18n/messages";
import { addDays } from "@/lib/dates";
import {
  addCleaner,
  addManualCleaning,
  assignCleaner,
  deleteCleaner,
  setCleaningEnabled,
} from "../../api/mutations";
import { cleaningQuery, sessionQuery } from "../../api/queries";
import { Row } from "../../features/cleaning/row";
import { loadMessages, useI18n } from "../../i18n";
import { color, font, radius, shadow, text } from "../../tokens.stylex";
import { ConfirmButton, CopyButton, SubmitButton } from "../../ui/actions";
import { Button } from "../../ui/button";
import { Field, Input, Select } from "../../ui/form";
import { Modal } from "../../ui/modal";
import { Badge, Card, EmptyState, Hidden, Notice, PageHeader, SectionTitle } from "../../ui/primitives";

const TABS = ["planning", "agents"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_app/cleaning")({
  // The schedule is the page's own address; the cleaners are ?tab=agents.
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => ({
    tab: TABS.find((value) => value !== "planning" && value === search.tab),
  }),
  // Started while this route's code downloads; the components read the same query.
  loader: ({ context: { queryClient } }) => {
    void loadMessages("cleaning");
    return queryClient.ensureQueryData(cleaningQuery);
  },
  component: CleaningPage,
});

const COARSE = "@media (pointer: coarse)";
const PRINT = "@media print";

const styles = stylex.create({
  page: { display: "flex", flexDirection: "column", gap: "1.5rem", maxWidth: "52rem" },
  column: { display: "flex", flexDirection: "column", gap: "1.5rem", minWidth: 0 },
  // The two tabs, as on Settings: a pill with the open one raised.
  tabs: {
    display: { default: "flex", [PRINT]: "none" },
    alignSelf: "flex-start",
    gap: "0.125rem",
    padding: "0.1875rem",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
  },
  tab: {
    display: "flex",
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
    backgroundColor: color.warnBg,
    color: color.warn,
    fontSize: text.xs,
    fontWeight: 600,
    lineHeight: "1rem",
  },
  summary: {
    display: { default: "flex", [PRINT]: "none" },
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
  },
  line: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem", margin: 0 },
  form: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
  whole: { alignSelf: "stretch" },
  // A period of the schedule, in the display face.
  title: {
    marginBottom: "0.625rem",
    paddingInline: "0.25rem",
    fontFamily: font.display,
    fontSize: "1.375rem",
    fontWeight: 400,
    letterSpacing: "-0.02em",
    lineHeight: 1.2,
  },
  list: { margin: 0, padding: 0, listStyle: "none" },
  item: {
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  head: {
    padding: "0.875rem 1.25rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  between: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "0.75rem",
  },
  headText: { minWidth: 0 },
  hint: { margin: "0.125rem 0 0", color: color.muted, fontSize: text.sm },
  none: { margin: 0, padding: "1rem 1.25rem", color: color.muted, fontSize: text.base },
  cleaner: { display: "flex", flexDirection: "column", gap: "0.625rem", padding: "0.875rem 1.25rem" },
  cleanerHead: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
  },
  // The places on a cleaner's line: each one a chip, pressed when it is theirs.
  places: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.375rem" },
  placesLabel: { minWidth: "5.5rem", color: color.muted, fontSize: text.sm, fontWeight: 500 },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.3125rem",
    minHeight: { default: "1.75rem", [COARSE]: "2.5rem" },
    paddingInline: "0.75rem",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: { default: color.line, ":hover": color.lineStrong },
    borderRadius: radius.full,
    backgroundColor: "transparent",
    color: { default: color.muted, ":hover": color.ink },
    fontFamily: "inherit",
    fontSize: text.sm,
    fontWeight: 500,
    cursor: "pointer",
    transitionProperty: "background-color, border-color, color",
    transitionDuration: "150ms",
    outline: { default: "none", ":focus-visible": `2px solid ${color.focus}` },
    outlineOffset: 2,
  },
  chipOn: { borderColor: "transparent", backgroundColor: color.ink, color: color.inverse },
  chipCheck: {
    transitionProperty: "transform, opacity",
    transitionDuration: { default: "180ms", "@media (prefers-reduced-motion: reduce)": "0s" },
  },
  strong: { fontWeight: 500 },
  phone: {
    marginInlineStart: "0.5rem",
    color: color.muted,
    fontSize: text.sm,
    fontVariantNumeric: "tabular-nums",
  },
  place: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
    padding: "0.75rem 1.25rem",
  },
  warn: { margin: 0, padding: "0 1.25rem 1rem", color: color.warn, fontSize: text.sm },
  problem: { marginInline: "1.25rem", marginBottom: "1rem" },
});

function CleaningPage() {
  const t = useI18n("cleaning").m.cleaning;
  return (
    <>
      <PageHeader title={t.title} description={t.description} />
      <CleaningView />
    </>
  );
}

function CleaningView() {
  const { m, fmt } = useI18n("cleaning");
  const t = m.cleaning;
  const { today, properties, cleaners, assignments, schedule } = useSuspenseQuery(cleaningQuery).data;
  const manual = useMutation(addManualCleaning);
  // A visitor says what was cleaned; planning, the team and the messages are an admin's.
  const visitor = useSuspenseQuery(sessionQuery).data.role === "visitor";
  const asked = Route.useSearch().tab ?? "planning";
  // Someone who may only tick cleanings off has the schedule alone.
  const tab: Tab = visitor ? "planning" : asked;
  if (properties.length === 0) return <EmptyState title={t.noProperty.title}>{t.noProperty.body}</EmptyState>;

  const names = new Map(properties.map((property) => [property.id, property]));
  const weekEnd = addDays(today, 7);
  const open = schedule.filter((entry) => entry.status === "pending");
  const groups = [
    { title: t.groups.now, near: true, rows: open.filter((entry) => entry.date <= today) },
    {
      title: t.groups.week,
      near: true,
      rows: open.filter((entry) => entry.date > today && entry.date < weekEnd),
    },
    { title: t.groups.later, rows: open.filter((entry) => entry.date >= weekEnd) },
    { title: t.groups.closed, rows: schedule.filter((entry) => entry.status !== "pending").reverse() },
  ].filter((group) => group.rows.length > 0);

  const thisWeek = open.filter((entry) => entry.date < weekEnd).length;
  const nobody = unassigned(schedule).length;
  const clashes = open.filter((entry) => entry.clash).length;

  // What the host sends to the cleaner: dates, places and times. No guest names, no prices.
  const toShare = open.filter((entry) => entry.date >= today);
  const shareText = [
    t.share.heading(fmt.date(today, { day: "numeric", month: "long" })),
    "",
    ...(toShare.length === 0
      ? [t.share.nothing]
      : toShare.flatMap((entry) => {
          const place = names.get(entry.propertyId);
          // The text helpers take every area's words and read only the cleaning and the common ones.
          return place ? [...cleaningLines(entry, place, m as Messages, fmt), ""] : [];
        })),
  ]
    .join("\n")
    .trim();

  // Places whose cleanings nobody is down for: said on the Agents tab, counted on its name.
  const uncovered = properties.filter(
    (property) =>
      property.cleaningEnabled && !assignments.some((a) => a.propertyId === property.id && a.priority === 0),
  );

  return (
    <div {...stylex.props(styles.page)}>
      {!visitor && (
        <nav aria-label={t.tabs.label} {...stylex.props(styles.tabs)}>
          {TABS.map((value) => (
            <Link
              key={value}
              to="/cleaning"
              search={{ tab: value === "planning" ? undefined : value }}
              aria-current={value === tab ? "page" : undefined}
              {...stylex.props(styles.tab, value === tab && styles.current)}
            >
              {t.tabs[value]}
              {value === "agents" && uncovered.length > 0 && (
                <span {...stylex.props(styles.count)}>
                  {uncovered.length}
                  <Hidden> {t.tabs.uncovered}</Hidden>
                </span>
              )}
            </Link>
          ))}
        </nav>
      )}

      {tab === "agents" ? (
        <div {...stylex.props(styles.column)}>
          <Team cleaners={cleaners} properties={properties} assignments={assignments} uncovered={uncovered} />
          <Places properties={properties} />
        </div>
      ) : (
        <div {...stylex.props(styles.column)}>
          {/* The page's own bar stands on the ground: the panels below are the schedule. */}
          <div {...stylex.props(styles.summary)}>
            <p {...stylex.props(styles.line)}>
              <Badge tone={thisWeek ? "neutral" : "good"}>
                {thisWeek ? t.summary.week(thisWeek) : t.summary.none}
              </Badge>
              {nobody > 0 && <Badge tone="warn">{t.summary.unassigned(nobody)}</Badge>}
              {clashes > 0 && <Badge tone="clash">{t.summary.clashes(clashes)}</Badge>}
            </p>
            <div {...stylex.props(styles.line)}>
              {!visitor && (
                <Modal
                  label={t.manual.open}
                  title={t.manual.title}
                  description={t.manual.hint}
                  variant="primary"
                  size="sm"
                >
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = event.currentTarget;
                      const sent = new FormData(form);
                      manual.mutate(
                        {
                          propertyId: Number(sent.get("propertyId")),
                          date: String(sent.get("date")),
                          notes: String(sent.get("notes") ?? ""),
                        },
                        { onSuccess: () => form.reset() },
                      );
                    }}
                    {...stylex.props(styles.form)}
                  >
                    {properties.length > 1 ? (
                      <Field label={t.manual.property} htmlFor="manual-property" xstyle={styles.whole}>
                        <Select id="manual-property" name="propertyId" defaultValue={properties[0].id}>
                          {properties.map((property) => (
                            <option key={property.id} value={property.id}>
                              {property.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    ) : (
                      <input type="hidden" name="propertyId" value={properties[0].id} />
                    )}
                    <Field label={t.manual.date} htmlFor="manual-date" xstyle={styles.whole}>
                      <Input
                        id="manual-date"
                        name="date"
                        type="date"
                        required
                        defaultValue={today}
                        min={today}
                      />
                    </Field>
                    <Field label={t.manual.notes} htmlFor="manual-notes" xstyle={styles.whole}>
                      <Input id="manual-notes" name="notes" maxLength={500} />
                    </Field>
                    <SubmitButton pending={manual.isPending}>{t.manual.submit}</SubmitButton>
                  </form>
                </Modal>
              )}
              <CopyButton value={shareText} label={t.share.copy} />
              <Button size="sm" onClick={() => window.print()}>
                {t.share.print}
              </Button>
            </div>
            {manual.error && (
              <Notice tone="critical" role="alert" xstyle={styles.whole}>
                {manual.error.message}
              </Notice>
            )}
          </div>

          {groups.length === 0 ? (
            <EmptyState title={t.empty.title}>
              {properties.some((property) => property.cleaningEnabled) ? t.empty.body : t.empty.off}
            </EmptyState>
          ) : (
            groups.map((group) => (
              <section key={group.title} aria-labelledby={`group-${group.title}`}>
                <SectionTitle id={`group-${group.title}`} xstyle={styles.title}>
                  {group.title}
                </SectionTitle>
                <Card>
                  <ul {...stylex.props(styles.list)}>
                    {group.rows.map((entry) => {
                      const place = names.get(entry.propertyId);
                      return (
                        place && (
                          <li key={`${entry.propertyId}-${entry.date}`} {...stylex.props(styles.item)}>
                            <Row
                              entry={entry}
                              place={place}
                              named={properties.length > 1}
                              cleaners={cleaners}
                              overdue={entry.status === "pending" && entry.date < today}
                              open={Boolean(group.near)}
                              statusOnly={visitor}
                            />
                          </li>
                        )
                      );
                    })}
                  </ul>
                </Card>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** The people who clean, each with the places that are theirs, picked right on their line. */
function Team({
  cleaners,
  properties,
  assignments,
  uncovered,
}: {
  cleaners: Cleaner[];
  properties: Property[];
  assignments: CleanerAssignment[];
  uncovered: Property[];
}) {
  const { m } = useI18n("cleaning");
  const t = m.cleaning.team;
  const p = m.cleaning.places;
  const add = useMutation(addCleaner);
  const remove = useMutation(deleteCleaner);
  const assign = useMutation(assignCleaner);
  const failed = add.error ?? remove.error ?? assign.error;
  const planned = properties.filter((property) => property.cleaningEnabled);
  const holder = (propertyId: number, priority: number) =>
    assignments.find((a) => a.propertyId === propertyId && a.priority === priority)?.cleanerId;
  // A stand-in only means something once there are two people.
  const priorities = cleaners.length > 1 ? ([0, 1] as const) : ([0] as const);

  return (
    <Card>
      <div {...stylex.props(styles.head, styles.between)}>
        <div {...stylex.props(styles.headText)}>
          <SectionTitle>{t.title}</SectionTitle>
          <p {...stylex.props(styles.hint)}>{t.hint}</p>
        </div>
        <Modal label={t.add} title={t.add} size="sm">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const sent = new FormData(form);
              add.mutate(
                { name: String(sent.get("name") ?? ""), phone: String(sent.get("phone") ?? "") },
                { onSuccess: () => form.reset() },
              );
            }}
            {...stylex.props(styles.form)}
          >
            <Field label={t.name} htmlFor="cleaner-name" xstyle={styles.whole}>
              <Input id="cleaner-name" name="name" required maxLength={80} autoComplete="off" />
            </Field>
            <Field label={t.phone} htmlFor="cleaner-phone" xstyle={styles.whole}>
              <Input id="cleaner-phone" name="phone" type="tel" maxLength={40} autoComplete="off" />
            </Field>
            <SubmitButton variant="primary" pending={add.isPending}>
              {t.add}
            </SubmitButton>
          </form>
        </Modal>
      </div>
      {cleaners.length === 0 ? (
        <p {...stylex.props(styles.none)}>{t.none}</p>
      ) : (
        <ul {...stylex.props(styles.list)}>
          {cleaners.map((cleaner) => (
            <li key={cleaner.id} {...stylex.props(styles.item, styles.cleaner)}>
              <div {...stylex.props(styles.cleanerHead)}>
                <span {...stylex.props(styles.headText)}>
                  <span {...stylex.props(styles.strong)}>{cleaner.name}</span>
                  {cleaner.phone && (
                    <a href={`tel:${cleaner.phone}`} {...stylex.props(styles.phone)}>
                      {cleaner.phone}
                    </a>
                  )}
                </span>
                <ConfirmButton
                  size="sm"
                  message={t.removeConfirm(cleaner.name)}
                  pending={remove.isPending && remove.variables === cleaner.id}
                  onConfirm={() => remove.mutate(cleaner.id)}
                >
                  {t.remove}
                </ConfirmButton>
              </div>
              {planned.length > 0 &&
                priorities.map((priority) => (
                  <div
                    key={priority}
                    role="group"
                    aria-label={priority === 0 ? p.cleansHint(cleaner.name) : p.coversHint(cleaner.name)}
                    {...stylex.props(styles.places)}
                  >
                    <span aria-hidden {...stylex.props(styles.placesLabel)}>
                      {priority === 0 ? p.cleans : p.covers}
                    </span>
                    {planned.map((property) => {
                      const on = holder(property.id, priority) === cleaner.id;
                      const busy =
                        assign.isPending &&
                        assign.variables.property === property.id &&
                        assign.variables.priority === priority;
                      return (
                        <button
                          key={property.id}
                          type="button"
                          aria-pressed={on}
                          aria-busy={busy}
                          disabled={assign.isPending}
                          // One cleaner per place and role: picking it here takes it from whoever had it.
                          onClick={() =>
                            assign.mutate({
                              property: property.id,
                              priority,
                              cleanerId: on ? "" : cleaner.id,
                            })
                          }
                          {...stylex.props(styles.chip, on && styles.chipOn)}
                        >
                          {on && (
                            <Check
                              aria-hidden
                              size={13}
                              strokeWidth={2.5}
                              {...stylex.props(styles.chipCheck)}
                            />
                          )}
                          {property.name}
                        </button>
                      );
                    })}
                  </div>
                ))}
            </li>
          ))}
        </ul>
      )}
      {cleaners.length > 0 && uncovered.length > 0 && (
        <p {...stylex.props(styles.warn)}>{p.nobodyAt(uncovered.map((place) => place.name).join(", "))}</p>
      )}
      {failed && (
        <Notice tone="critical" role="alert" xstyle={styles.problem}>
          {failed.message}
        </Notice>
      )}
    </Card>
  );
}

/** Which places have their cleanings planned at all. */
function Places({ properties }: { properties: Property[] }) {
  const t = useI18n("cleaning").m.cleaning.places;
  const plan = useMutation(setCleaningEnabled);

  return (
    <Card>
      <div {...stylex.props(styles.head)}>
        <SectionTitle>{t.title}</SectionTitle>
        <p {...stylex.props(styles.hint)}>{t.hint}</p>
      </div>
      <ul {...stylex.props(styles.list)}>
        {properties.map((property) => (
          <li key={property.id} {...stylex.props(styles.item, styles.place)}>
            <span>
              <span {...stylex.props(styles.strong)}>{property.name}</span>
              <span {...stylex.props(styles.phone)}>{property.cleaningEnabled ? t.on : t.off}</span>
            </span>
            <Button
              size="sm"
              disabled={plan.isPending}
              aria-busy={plan.isPending && plan.variables.property === property.id}
              onClick={() => plan.mutate({ property: property.id, enabled: !property.cleaningEnabled })}
            >
              {property.cleaningEnabled ? t.switchOff : t.switchOn}
            </Button>
          </li>
        ))}
      </ul>
      {plan.error && (
        <Notice tone="critical" role="alert" xstyle={styles.problem}>
          {plan.error.message}
        </Notice>
      )}
    </Card>
  );
}
