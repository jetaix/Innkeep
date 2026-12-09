import * as stylex from "@stylexjs/stylex";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { Charge, Property } from "@/db/schema";
import { CHARGE_CATEGORIES, CHARGE_FREQUENCIES } from "../../lists";
import { today } from "@/lib/dates";
import { addCharge, deleteCharge, updateCharge } from "../../api/mutations";
import { useI18n } from "../../i18n";
import { color, text } from "../../tokens.stylex";
import { ConfirmButton, SubmitButton } from "../../ui/actions";
import { Button } from "../../ui/button";
import { Field, Input, Select } from "../../ui/form";
import { Modal } from "../../ui/modal";
import { Notice } from "../../ui/primitives";

const styles = stylex.create({
  item: {
    paddingBlock: "0.6875rem",
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  row: { display: "flex", alignItems: "center", gap: "0.75rem" },
  what: { flexBasis: 0, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  name: {
    margin: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontWeight: 500,
  },
  scope: {
    margin: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: color.muted,
    fontSize: text.sm,
  },
  amount: { fontWeight: 500, fontVariantNumeric: "tabular-nums" },
  problem: { marginTop: "0.5rem" },
  form: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "0.75rem",
  },
  // The button that opens the form, under the list.
  open: { alignSelf: "flex-start" },
  fields: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    columnGap: "0.75rem",
    rowGap: "0.875rem",
    alignSelf: "stretch",
  },
  both: { gridColumnStart: "span 2" },
  // A charge being changed: its form takes the row's place, under a title.
  editing: { marginTop: "0.25rem" },
  formTitle: { margin: 0, fontSize: text.md, fontWeight: 600, letterSpacing: "-0.01em" },
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" },
  stretch: { alignSelf: "stretch" },
});

export function ChargeRow({
  charge,
  properties,
  currency,
}: {
  charge: Charge;
  properties: Property[];
  currency: string;
}) {
  const { m, fmt } = useI18n("revenue");
  const t = m.revenue;
  const remove = useMutation(deleteCharge);
  const [editing, setEditing] = useState(false);
  const fullDate = { day: "numeric", month: "short", year: "numeric" } as const;
  const scope = [
    t.frequency[charge.frequency],
    charge.frequency === "once" && fmt.date(charge.startsOn, fullDate),
    charge.appliesTo !== "all" && t.charges.only(m.common.sources[charge.appliesTo]),
    charge.propertyId ? properties.find((p) => p.id === charge.propertyId)?.name : t.charges.allProperties,
    charge.endsOn && t.charges.until(fmt.date(charge.endsOn, fullDate)),
  ].filter(Boolean);

  if (editing) {
    return (
      <li {...stylex.props(styles.item, styles.editing)}>
        <ChargeForm properties={properties} charge={charge} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li {...stylex.props(styles.item)}>
      <div {...stylex.props(styles.row)}>
        <div {...stylex.props(styles.what)}>
          <p {...stylex.props(styles.name)}>{charge.label}</p>
          <p {...stylex.props(styles.scope)}>{scope.join(", ")}</p>
        </div>
        <span {...stylex.props(styles.amount)}>
          {charge.frequency === "percent" ? `${charge.amount / 100}%` : fmt.money(charge.amount, currency)}
        </span>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          {t.charges.edit}
        </Button>
        <ConfirmButton
          variant="ghost"
          size="sm"
          message={t.charges.confirmRemove(charge.label)}
          pending={remove.isPending}
          onConfirm={() => remove.mutate(charge.id)}
        >
          {t.charges.remove}
        </ConfirmButton>
      </div>
      {remove.error && (
        <Notice tone="critical" role="alert" xstyle={styles.problem}>
          {remove.error.message}
        </Notice>
      )}
    </li>
  );
}

/** The form that adds a charge, in a dialog opened from a button: the page keeps only the list. */
export function AddCharge({ properties }: { properties: Property[] }) {
  const form = useI18n("revenue").m.revenue.form;
  return (
    <Modal label={form.title} title={form.title} size="sm" wide xstyle={styles.open}>
      <ChargeForm properties={properties} />
    </Modal>
  );
}

/** Adds a charge, or changes the one given: then every field starts from it. */
function ChargeForm({
  properties,
  charge,
  onDone,
}: {
  properties: Property[];
  charge?: Charge;
  onDone?: () => void;
}) {
  const { m } = useI18n("revenue");
  const t = m.revenue;
  const form = t.form;
  const add = useMutation(addCharge);
  const update = useMutation(updateCharge);
  const saving = charge ? update : add;
  // Two forms can be on the page at once: each field's id names its charge.
  const id = (name: string) => (charge ? `charge-${charge.id}-${name}` : name);
  // The amount as it was typed: 5500 cents is "55", 1500 basis points is "15".
  const typed = charge && String(charge.amount / 100);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const sent = event.currentTarget;
        // The amount goes as typed ("55" = 55.00, or 15 = 15%): the server turns it into minor units.
        const json = Object.fromEntries(new FormData(sent));
        if (charge) update.mutate({ charge: charge.id, json }, { onSuccess: onDone });
        else add.mutate(json, { onSuccess: () => sent.reset() });
      }}
      {...stylex.props(styles.form)}
    >
      {charge && <h3 {...stylex.props(styles.formTitle)}>{form.editTitle(charge.label)}</h3>}
      <div {...stylex.props(styles.fields)}>
        <Field label={form.name} htmlFor={id("label")} xstyle={styles.both}>
          <Input
            id={id("label")}
            name="label"
            required
            placeholder={form.namePlaceholder}
            defaultValue={charge?.label}
          />
        </Field>
        <Field label={form.frequency} htmlFor={id("frequency")}>
          <Select id={id("frequency")} name="frequency" defaultValue={charge?.frequency ?? "per_stay"}>
            {CHARGE_FREQUENCIES.map((value) => (
              <option key={value} value={value}>
                {t.frequency[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={form.amount} htmlFor={id("amount")} hint={form.amountHint}>
          <Input
            id={id("amount")}
            name="amount"
            required
            inputMode="decimal"
            placeholder="55"
            defaultValue={typed}
          />
        </Field>
        <Field label={form.category} htmlFor={id("category")}>
          <Select id={id("category")} name="category" defaultValue={charge?.category ?? "cleaning"}>
            {CHARGE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t.category[category]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={form.appliesTo} htmlFor={id("appliesTo")}>
          <Select id={id("appliesTo")} name="appliesTo" defaultValue={charge?.appliesTo ?? "all"}>
            <option value="all">{form.everyChannel}</option>
            <option value="airbnb">{t.charges.only(m.common.sources.airbnb)}</option>
            <option value="booking">{t.charges.only(m.common.sources.booking)}</option>
            <option value="direct">{t.charges.only(m.common.sources.direct)}</option>
          </Select>
        </Field>
        <Field label={form.property} htmlFor={id("propertyId")} xstyle={styles.both}>
          <Select id={id("propertyId")} name="propertyId" defaultValue={charge?.propertyId ?? ""}>
            <option value="">{t.charges.allProperties}</option>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={form.startsOn} htmlFor={id("startsOn")}>
          <Input
            id={id("startsOn")}
            name="startsOn"
            type="date"
            required
            defaultValue={charge?.startsOn ?? `${today().slice(0, 8)}01`}
          />
        </Field>
        <Field label={form.endsOn} htmlFor={id("endsOn")}>
          <Input id={id("endsOn")} name="endsOn" type="date" defaultValue={charge?.endsOn ?? undefined} />
        </Field>
      </div>
      {saving.error && (
        <Notice tone="critical" role="alert" xstyle={styles.stretch}>
          {saving.error.message}
        </Notice>
      )}
      <div {...stylex.props(styles.actions)}>
        <SubmitButton
          variant="primary"
          pending={saving.isPending}
          pendingLabel={charge ? form.saving : form.submitting}
        >
          {charge ? form.save : form.submit}
        </SubmitButton>
        {charge && (
          <Button variant="ghost" onClick={onDone}>
            {form.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
