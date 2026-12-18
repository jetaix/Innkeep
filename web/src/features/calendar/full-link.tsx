import * as stylex from "@stylexjs/stylex";
import { useI18n } from "../../i18n";
import { color, font, text } from "../../tokens.stylex";
import { CopyButton } from "../../ui/actions";
import { Input } from "../../ui/form";
import { Card, SectionTitle } from "../../ui/primitives";

const DESK = "@media (min-width: 48rem)";

const styles = stylex.create({
  card: { marginTop: "1.5rem", padding: "1.25rem" },
  body: { margin: "0.25rem 0 0.875rem", color: color.muted, fontSize: text.base },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "0.75rem",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  name: { display: "block", marginBottom: "0.375rem", fontSize: text.sm, fontWeight: 500 },
  copy: { display: "flex", alignItems: "center", gap: "0.5rem" },
  mono: { fontFamily: font.mono, fontSize: { default: text.field, [DESK]: text.sm } },
});

/**
 * Each property's link to every stay on every platform, to add to Google Calendar or hand to
 * the cleaner. The property's name is shown only when there is more than one.
 */
export function FullCalendarLink({
  origin,
  properties,
}: {
  origin: string;
  properties: { id: number; name: string; icalToken: string }[];
}) {
  const { m } = useI18n("calendar");
  const t = m.calendar.fullCalendar;
  const named = properties.length > 1;

  return (
    <Card xstyle={styles.card}>
      <section aria-labelledby="full-calendar-heading">
        <SectionTitle id="full-calendar-heading">{t.heading}</SectionTitle>
        <p {...stylex.props(styles.body)}>{t.body}</p>
        <ul {...stylex.props(styles.list)}>
          {properties.map((property) => {
            const url = `${origin}/api/ical/${property.icalToken}/all.ics`;
            return (
              <li key={property.id}>
                {named && <span {...stylex.props(styles.name)}>{property.name}</span>}
                <div {...stylex.props(styles.copy)}>
                  <Input
                    readOnly
                    value={url}
                    aria-label={named ? `${t.heading}, ${property.name}` : t.heading}
                    xstyle={styles.mono}
                  />
                  <CopyButton value={url} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </Card>
  );
}
