import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import type { Suggestion } from "@/features/insights/rules";
import { ApiError } from "../../../../api/client";
import { deleteProperty, updateProperty } from "../../../../api/mutations";
import { propertyAttentionQuery, propertyQuery, similarQuery } from "../../../../api/queries";
import { SuggestionList } from "../../../../features/insights/suggestion-list";
import { ChannelCard, CopyField } from "../../../../features/properties/channel-card";
import {
  isPropertyTab,
  PLATFORMS,
  PROPERTY_TABS,
  type PropertyAnswer,
  type PropertyTab,
} from "../../../../features/properties/shared";
import { SimilarSection } from "../../../../features/similar/similar-section";
import { currentLocale, loadMessages, useI18n } from "../../../../i18n";
import { color, font, radius, text } from "../../../../tokens.stylex";
import { ConfirmButton, SubmitButton } from "../../../../ui/actions";
import { buttonStyle } from "../../../../ui/button";
import { Field, Input, Textarea } from "../../../../ui/form";
import { Badge, Card, Hidden, Notice, SectionTitle, SourceDot } from "../../../../ui/primitives";

/** Which section is open, and which stay the comparison shows. Neither named: the overview. */
type PropertySearch = { tab?: PropertyTab; search?: number };

export const Route = createFileRoute("/_app/properties/$id/")({
  // An address that is not a number is not a property.
  params: { parse: (raw) => ({ id: Number(raw.id) }), stringify: (params) => ({ id: String(params.id) }) },
  validateSearch: (search: Record<string, unknown>): PropertySearch => ({
    tab: isPropertyTab(search.tab) ? search.tab : undefined,
    search: Number.isInteger(search.search) && Number(search.search) > 0 ? Number(search.search) : undefined,
  }),
  loader: ({ context: { queryClient }, params }) => {
    void loadMessages("properties", "preview", "similar", "insights");
    // Not waited for: the page shows, and the sections that read these fill in.
    void queryClient.prefetchQuery(propertyAttentionQuery(params.id, currentLocale()));
    void queryClient.prefetchQuery(similarQuery(params.id));
    return queryClient.ensureQueryData(propertyQuery(params.id)).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) throw notFound();
      throw error;
    });
  },
  component: PropertyPage,
});

const WIDE = "@media (min-width: 40rem)";
const DESK = "@media (min-width: 64rem)";

const styles = stylex.create({
  page: { maxWidth: "72rem" },
  crumb: { margin: "0 0 0.375rem", fontSize: text.base },
  back: {
    color: color.muted,
    textDecoration: { default: "none", ":hover": "underline" },
    textUnderlineOffset: 2,
  },
  faint: { color: color.muted },
  head: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
  },
  name: {
    margin: 0,
    fontFamily: font.display,
    fontSize: text.title,
    fontWeight: 400,
    letterSpacing: "-0.025em",
    lineHeight: 1.15,
  },
  facts: { margin: "0.375rem 0 0", color: color.muted, fontSize: text.base },
  // The sections of the page: alternatives, one of them current.
  tabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.25rem",
    margin: "1.25rem 0 1.5rem",
    paddingBottom: "0.75rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  tab: {
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
    height: "2rem",
    paddingInline: "0.875rem",
    borderRadius: radius.full,
    backgroundColor: { default: "transparent", ":hover": color.sunken },
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.base,
    fontWeight: 500,
    textDecoration: "none",
    whiteSpace: "nowrap",
  },
  tabCurrent: {
    backgroundColor: { default: color.panel, ":hover": color.panel },
    color: color.ink,
    boxShadow: `0 0 0 1px ${color.line}`,
  },
  count: {
    minWidth: "1.125rem",
    paddingInline: "0.3125rem",
    borderRadius: radius.full,
    backgroundColor: color.clashBg,
    color: color.clash,
    fontSize: text.xs,
    fontVariantNumeric: "tabular-nums",
    lineHeight: "1.125rem",
    textAlign: "center",
  },
  stack: { display: "flex", flexDirection: "column", gap: "1.5rem" },
  columns: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [DESK]: "minmax(0, 1.4fr) minmax(0, 1fr)" },
    alignItems: "start",
    gap: "1.5rem",
  },
  pair: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [DESK]: "minmax(0, 1fr) minmax(0, 1fr)" },
    alignItems: "start",
    gap: "1.5rem",
  },
  card: { padding: "1.25rem" },
  flush: { padding: 0, overflow: "hidden" },
  flushHead: { padding: "1.25rem 1.25rem 0.75rem" },
  calm: { margin: 0, padding: "0 1.25rem 1.25rem", color: color.muted, fontSize: text.base },
  cardFoot: {
    padding: "0.75rem 1.25rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  quiet: {
    color: { default: color.muted, ":hover": color.ink },
    fontSize: text.sm,
    textDecorationLine: "underline",
    textDecorationColor: color.lineStrong,
    textUnderlineOffset: 3,
  },
  intro: { margin: "0.25rem 0 1.125rem", color: color.muted, fontSize: text.base },
  body: { margin: "0.25rem 0 0.875rem", color: color.muted, fontSize: text.base },
  // One platform's state on the overview: its name, then what is true of it.
  platform: {
    display: "flex",
    flexDirection: "column",
    gap: "0.375rem",
    paddingBlock: "0.75rem",
    borderTopWidth: { default: 1, ":first-of-type": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  platformName: { display: "flex", alignItems: "center", gap: "0.5rem", margin: 0, fontWeight: 500 },
  badges: { display: "flex", flexWrap: "wrap", gap: "0.375rem" },
  manage: { marginTop: "0.5rem" },
  teaser: { margin: "0.25rem 0 0.875rem", fontSize: text.base, lineHeight: 1.6 },
  form: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
  stretch: { alignSelf: "stretch" },
  titleHint: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "1rem" },
  titleCount: {
    flexShrink: 0,
    fontVariantNumeric: "tabular-nums",
    transitionProperty: "color",
    transitionDuration: "150ms",
  },
  titleOver: { color: color.warn, fontWeight: 600 },
  two: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "1fr 1fr" },
    gap: "0.75rem",
    alignSelf: "stretch",
  },
  three: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "repeat(3, minmax(0, 1fr))" },
    gap: "0.75rem",
    alignSelf: "stretch",
  },
  four: {
    display: "grid",
    gridTemplateColumns: { default: "1fr", [WIDE]: "repeat(4, minmax(0, 1fr))" },
    gap: "0.75rem",
    alignSelf: "stretch",
  },
  remove: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
});

function PropertyPage() {
  const { m, fmt, locale } = useI18n("properties", "preview", "similar");
  const t = m.properties;
  const { id } = Route.useParams();
  const { tab, search } = Route.useSearch();
  const { data } = useSuspenseQuery(propertyQuery(id));
  const { property, listings } = data;
  // The count beside "Overview": how many things wait there, wherever the host is on the page.
  const attention = useQuery(propertyAttentionQuery(id, locale)).data?.items ?? [];

  const facts = [
    property.address || t.list.noAddress,
    t.guests(property.maxGuests),
    t.list.bedrooms(property.bedrooms),
    t.list.perNight(fmt.money(property.basePrice * 100, property.currency, { cents: false })),
  ];

  return (
    <div {...stylex.props(styles.page)}>
      <p {...stylex.props(styles.crumb)}>
        <Link to="/properties" {...stylex.props(styles.back)}>
          {t.title}
        </Link>
        <span {...stylex.props(styles.faint)}> / </span>
      </p>
      <div {...stylex.props(styles.head)}>
        <h1 {...stylex.props(styles.name)}>{property.name}</h1>
        <Link to="/properties/$id/preview" params={{ id: property.id }} {...stylex.props(buttonStyle())}>
          {m.preview.link}
        </Link>
      </div>
      <p {...stylex.props(styles.facts)}>{facts.join(" · ")}</p>

      <nav aria-label={t.tabs.label} {...stylex.props(styles.tabs)}>
        {([undefined, ...PROPERTY_TABS] as const).map((name) => (
          <Link
            key={name ?? "overview"}
            to="/properties/$id"
            params={{ id: property.id }}
            search={{ tab: name }}
            aria-current={tab === name ? "page" : undefined}
            {...stylex.props(styles.tab, tab === name && styles.tabCurrent)}
          >
            {t.tabs[name ?? "overview"]}
            {!name && attention.length > 0 && <span {...stylex.props(styles.count)}>{attention.length}</span>}
          </Link>
        ))}
      </nav>

      {!tab && <Overview data={data} attention={attention} />}
      {tab === "similar" && (
        <SimilarSection propertyId={property.id} search={search} extensionOn={data.extensionOn} />
      )}
      {tab === "platforms" && (
        <div {...stylex.props(styles.stack)}>
          <div {...stylex.props(styles.pair)}>
            {PLATFORMS.map((channel) => (
              <ChannelCard
                key={`${property.id}-${channel}`}
                channel={channel}
                property={property}
                listing={listings.find((l) => l.channel === channel)}
                exportUrl={`${data.origin}/api/ical/${property.icalToken}/${channel}.ics`}
                unreachable={data.unreachable}
                otherListing={listings.find((l) => l.channel !== channel)}
                pushesContent={data.pushesContent[channel] ?? false}
                extensionOn={data.extensionOn}
              />
            ))}
          </div>
          <Card xstyle={styles.card}>
            <SectionTitle>{t.fullCalendar.heading}</SectionTitle>
            <p {...stylex.props(styles.body)}>{t.fullCalendar.body}</p>
            <CopyField
              value={`${data.origin}/api/ical/${property.icalToken}/all.ics`}
              label={t.fullCalendar.heading}
            />
          </Card>
        </div>
      )}
      {tab === "details" && (
        <div {...stylex.props(styles.columns)}>
          <Card xstyle={styles.card}>
            <section aria-labelledby="details-heading">
              <SectionTitle id="details-heading">{t.details.heading}</SectionTitle>
              <p {...stylex.props(styles.intro)}>{t.details.intro}</p>
              <DetailsForm key={property.id} property={property} />
            </section>
          </Card>
          <RemoveProperty property={property} />
        </div>
      )}
    </div>
  );
}

/** What needs the host's eye first, then the state of each platform and where the price stands. */
function Overview({ data, attention }: { data: PropertyAnswer; attention: Suggestion[] }) {
  const { m, fmt } = useI18n("properties", "similar");
  const t = m.properties;
  const { property, listings } = data;

  return (
    <div {...stylex.props(styles.columns)}>
      <Card xstyle={styles.flush}>
        <section aria-labelledby="attention-heading">
          <div {...stylex.props(styles.flushHead)}>
            <SectionTitle id="attention-heading">{t.attention.heading}</SectionTitle>
          </div>
          {attention.length === 0 ? (
            <p {...stylex.props(styles.calm)}>{t.attention.none}</p>
          ) : (
            <SuggestionList suggestions={attention} />
          )}
          <div {...stylex.props(styles.cardFoot)}>
            <Link to="/suggestions" {...stylex.props(styles.quiet)}>
              {t.attention.all}
            </Link>
          </div>
        </section>
      </Card>

      <div {...stylex.props(styles.stack)}>
        <Card xstyle={styles.card}>
          <section aria-labelledby="price-heading">
            <SectionTitle id="price-heading">{t.price.heading}</SectionTitle>
            <PriceTeaser propertyId={property.id} currency={property.currency} />
          </section>
        </Card>

        <Card xstyle={styles.card}>
          <section aria-labelledby="platforms-heading">
            <SectionTitle id="platforms-heading">{t.platforms.heading}</SectionTitle>
            {PLATFORMS.map((channel) => {
              const listing = listings.find((candidate) => candidate.channel === channel);
              const state = listing?.state ?? "never";
              return (
                <div key={channel} {...stylex.props(styles.platform)}>
                  <p {...stylex.props(styles.platformName)}>
                    <SourceDot source={channel} />
                    {m.common.sources[channel]}
                  </p>
                  <div {...stylex.props(styles.badges)}>
                    {!listing?.icalUrl ? (
                      <Badge>{t.platforms.calendar.notConnected}</Badge>
                    ) : listing.lastSyncError ? (
                      <Badge tone="critical">{t.platforms.calendar.failing(listing.lastSyncError)}</Badge>
                    ) : (
                      <Badge tone="good">
                        {listing.lastSyncedAt
                          ? t.platforms.calendar.synced(fmt.timeAgo(listing.lastSyncedAt))
                          : t.platforms.calendar.never}
                      </Badge>
                    )}
                    {listing && (
                      <Badge tone={state === "outdated" ? "warn" : state === "current" ? "good" : "neutral"}>
                        {t.platforms.details[state]}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
            <Link
              to="/properties/$id"
              params={{ id: property.id }}
              search={{ tab: "platforms" }}
              {...stylex.props(buttonStyle({ size: "sm" }), styles.manage)}
            >
              {t.platforms.manage}
            </Link>
          </section>
        </Card>
      </div>
    </div>
  );
}

/** Where the price stood the last time it was compared, in one line, with the way to the comparison. */
function PriceTeaser({ propertyId, currency }: { propertyId: number; currency: string }) {
  const { m, fmt } = useI18n("similar");
  const t = m.similar;
  const current = useQuery(similarQuery(propertyId)).data?.current;
  const own = current?.readAt ? current.comparison.own : null;
  const day = (date: string) => fmt.date(date, { day: "numeric", month: "short" });

  return (
    <>
      <p {...stylex.props(styles.teaser)}>
        {current && own
          ? t.teaser(
              t.stay(day(current.checkIn), day(current.checkOut)),
              fmt.money(own.nightly, currency, { cents: false }),
              t.label[current.comparison.standing],
            )
          : t.teaserNone}
      </p>
      <Link
        to="/properties/$id"
        params={{ id: propertyId }}
        search={{ tab: "similar" }}
        {...stylex.props(buttonStyle({ size: "sm" }))}
      >
        {t.teaserLink}
      </Link>
    </>
  );
}

function RemoveProperty({ property }: { property: PropertyAnswer["property"] }) {
  const { m } = useI18n("properties");
  const t = m.properties;
  const navigate = useNavigate();
  const remove = useMutation(deleteProperty);
  return (
    <Card xstyle={styles.card}>
      <section aria-labelledby="remove-heading" {...stylex.props(styles.remove)}>
        <SectionTitle id="remove-heading">{t.remove.heading}</SectionTitle>
        <p {...stylex.props(styles.body)}>{t.remove.body}</p>
        {remove.error && (
          <Notice tone="critical" role="alert">
            {remove.error.message}
          </Notice>
        )}
        <ConfirmButton
          message={t.property.confirmDelete(property.name)}
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(property.id, { onSuccess: () => void navigate({ to: "/properties" }) })
          }
        >
          {t.property.delete}
        </ConfirmButton>
      </section>
    </Card>
  );
}

/** Airbnb cuts longer titles on phones; the content suggestion uses the same limit. */
const TITLE_MAX = 32;

function ListingTitleField({ defaultValue }: { defaultValue: string }) {
  const { m } = useI18n("properties");
  const t = m.properties.details;
  const [count, setCount] = useState(defaultValue.length);
  const over = count > TITLE_MAX;
  return (
    <Field
      label={t.listingTitle}
      htmlFor="title"
      xstyle={styles.stretch}
      hint={
        <span {...stylex.props(styles.titleHint)}>
          <span id="title-hint">{t.listingTitleHint}</span>
          <span id="title-count" {...stylex.props(styles.titleCount, over && styles.titleOver)}>
            <span aria-hidden>
              {count}/{TITLE_MAX}
            </span>
            <Hidden>{t.listingTitleCount(count, TITLE_MAX)}</Hidden>
          </span>
        </span>
      }
    >
      <Input
        id="title"
        name="title"
        defaultValue={defaultValue}
        maxLength={255}
        aria-describedby="title-hint title-count"
        aria-invalid={over || undefined}
        onChange={(event) => setCount(event.currentTarget.value.length)}
      />
    </Field>
  );
}

function DetailsForm({ property }: { property: PropertyAnswer["property"] }) {
  const { m } = useI18n("properties");
  const t = m.properties.details;
  const save = useMutation(updateProperty);
  return (
    <form
      {...stylex.props(styles.form)}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ id: property.id, fields: Object.fromEntries(new FormData(event.currentTarget)) });
      }}
    >
      <div {...stylex.props(styles.two)}>
        <Field label={t.name} htmlFor="name">
          <Input id="name" name="name" defaultValue={property.name} required />
        </Field>
        <Field label={t.address} htmlFor="address">
          <Input id="address" name="address" defaultValue={property.address} autoComplete="off" />
        </Field>
      </div>
      <ListingTitleField defaultValue={property.title} />
      <Field label={t.description} htmlFor="description" xstyle={styles.stretch}>
        <Textarea id="description" name="description" rows={6} defaultValue={property.description} />
      </Field>
      <div {...stylex.props(styles.three)}>
        <Field label={t.guests} htmlFor="maxGuests">
          <Input id="maxGuests" name="maxGuests" type="number" min={1} defaultValue={property.maxGuests} />
        </Field>
        <Field label={t.bedrooms} htmlFor="bedrooms">
          <Input id="bedrooms" name="bedrooms" type="number" min={0} defaultValue={property.bedrooms} />
        </Field>
        <Field label={t.bathrooms} htmlFor="bathrooms">
          <Input id="bathrooms" name="bathrooms" type="number" min={0} defaultValue={property.bathrooms} />
        </Field>
      </div>
      <div {...stylex.props(styles.four)}>
        <Field label={t.nightlyRate} htmlFor="basePrice">
          <Input id="basePrice" name="basePrice" type="number" min={0} defaultValue={property.basePrice} />
        </Field>
        <Field label={t.currency} htmlFor="currency">
          <Input id="currency" name="currency" defaultValue={property.currency} minLength={3} maxLength={3} />
        </Field>
        <Field label={t.checkInFrom} htmlFor="checkInTime">
          <Input id="checkInTime" name="checkInTime" type="time" defaultValue={property.checkInTime} />
        </Field>
        <Field label={t.checkOutBy} htmlFor="checkOutTime">
          <Input id="checkOutTime" name="checkOutTime" type="time" defaultValue={property.checkOutTime} />
        </Field>
      </div>
      <Field label={t.houseRules} htmlFor="houseRules" xstyle={styles.stretch}>
        <Textarea id="houseRules" name="houseRules" rows={3} defaultValue={property.houseRules} />
      </Field>
      {save.error && (
        <Notice tone="critical" role="alert" xstyle={styles.stretch}>
          {save.error.message}
        </Notice>
      )}
      <SubmitButton variant="primary" pending={save.isPending} pendingLabel={m.properties.property.saving}>
        {t.save}
      </SubmitButton>
    </form>
  );
}
