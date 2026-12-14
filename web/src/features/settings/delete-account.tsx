import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "../../api/client";
import { deleteOwnAccount } from "../../api/mutations";
import { deletionQuery, sessionQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { Button } from "../../ui/button";
import { Field, Input } from "../../ui/form";
import { Modal } from "../../ui/modal";
import { Notice } from "../../ui/primitives";
import { Spinner } from "../../ui/spinner";

const styles = stylex.create({
  form: { display: "flex", flexDirection: "column", gap: "1rem" },
  gone: { margin: 0, fontSize: text.sm, fontWeight: 600 },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    margin: 0,
    paddingInlineStart: "1.125rem",
    color: color.ink,
    lineHeight: 1.5,
    "::marker": { color: color.critical },
  },
  apple: {
    margin: 0,
    padding: "0.75rem 0.875rem",
    borderRadius: radius.slab,
    backgroundColor: color.sunken,
    fontSize: text.sm,
    lineHeight: 1.55,
  },
  actions: { display: "flex", justifyContent: "flex-end" },
});

/**
 * The account's way out, at the bottom of the Account tab. The button only
 * opens a dialog: it lists what goes, for this account (`GET
 * /account/deletion`), and asks for the address to be typed again before the
 * red button works. Where an account cannot go, the note says why and there
 * is no button.
 */
export function DeleteAccount() {
  const { m } = useI18n("settings");
  const t = m.settings.deletion;
  const { member } = useSuspenseQuery(sessionQuery).data;
  const plan = useQuery(deletionQuery).data;
  const remove = useMutation(deleteOwnAccount);
  const [typed, setTyped] = useState("");
  if (!member || !plan) return null;

  if (!plan.allowed) return <p {...stylex.props(styles.apple)}>{t.note[plan.reason]}</p>;

  const matches = typed.trim().toLowerCase() === member.email.toLowerCase();
  const reason = remove.error instanceof ApiError ? remove.error.message : null;
  const items =
    plan.scope === "space"
      ? [
          t.items.data,
          t.items.members,
          t.items.login,
          ...(plan.paidThrough === "stripe" ? [t.items.stripe] : []),
        ]
      : [t.items.self];

  return (
    <Modal label={t.action} title={t.dialog} description={t.note[plan.scope]} variant="danger" wide>
      <form
        {...stylex.props(styles.form)}
        onSubmit={(event) => {
          // The dialog closes on a sent form; this one stays open until the answer.
          event.preventDefault();
          event.stopPropagation();
          if (!matches) return;
          remove.mutate(typed, {
            // The session is gone with the account: a full load lands on the sign-in page, signed out.
            onSuccess: () => window.setTimeout(() => window.location.assign("/login?out=true"), 700),
          });
        }}
      >
        <h3 {...stylex.props(styles.gone)}>{t.gone}</h3>
        <ul {...stylex.props(styles.list)}>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {plan.scope === "space" && plan.paidThrough === "apple" && (
          <p {...stylex.props(styles.apple)}>{t.apple}</p>
        )}
        <Field label={t.confirm(member.email)} htmlFor="delete-confirm">
          <Input
            id="delete-confirm"
            name="email"
            type="email"
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            aria-invalid={reason === "confirm" || undefined}
          />
        </Field>
        {remove.isError && (
          <Notice tone="critical" role="alert">
            {(reason && t.refused[reason]) ?? remove.error.message}
          </Notice>
        )}
        <div {...stylex.props(styles.actions)}>
          <Button
            type="submit"
            variant="danger"
            disabled={!matches || remove.isPending || remove.isSuccess}
            aria-busy={remove.isPending}
          >
            {remove.isPending && <Spinner size={14} />}
            {remove.isPending || remove.isSuccess ? t.deleting : t.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
