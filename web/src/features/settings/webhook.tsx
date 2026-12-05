import * as stylex from "@stylexjs/stylex";
import { useMutation } from "@tanstack/react-query";
import { removeWebhook, saveWebhook, sendWebhookTest } from "../../api/mutations";
import { useI18n } from "../../i18n";
import { color } from "../../tokens.stylex";
import { SubmitButton } from "../../ui/actions";
import { Button } from "../../ui/button";
import { Field, Input } from "../../ui/form";
import { Notice } from "../../ui/primitives";

const styles = stylex.create({
  form: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "0.75rem",
    marginTop: "0.875rem",
  },
  whole: { alignSelf: "stretch" },
  field: { alignSelf: "stretch", color: color.ink },
  actions: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem" },
  said: { margin: 0 },
});

type Failure =
  | { kind: "address" }
  | { kind: "private" }
  | { kind: "unreachable" }
  | { kind: "status"; status: number };

/**
 * The address Innkeep posts a sentence to when a reservation arrives: typed
 * here, tried with a test, or taken away.
 */
export function Webhook({ address }: { address: string | null }) {
  const { m, locale } = useI18n("settings");
  const t = m.settings.integrations.webhook;
  const save = useMutation(saveWebhook);
  const remove = useMutation(removeWebhook);
  const test = useMutation(sendWebhookTest);
  const busy = save.isPending || remove.isPending || test.isPending;
  const worded = (failure: Failure) =>
    failure.kind === "status" ? t.failed.status(failure.status) : t.failed[failure.kind];
  // The newest thing asked is the one answered: a test after a save speaks of the test.
  const refused =
    (test.data?.failure && !test.isPending ? worded(test.data.failure) : null) ??
    (save.data?.failure && !save.isPending && !test.data ? worded(save.data.failure) : null);
  const broken = save.error ?? remove.error ?? test.error;

  return (
    <form
      {...stylex.props(styles.form)}
      onSubmit={(event) => {
        event.preventDefault();
        const url = String(new FormData(event.currentTarget).get("url") ?? "");
        test.reset();
        save.mutate({ url, locale });
      }}
    >
      <Field label={t.address} htmlFor="webhook-address" hint={t.hint} xstyle={styles.field}>
        <Input
          // A saved or removed address shows as the server now has it.
          key={address ?? ""}
          id="webhook-address"
          name="url"
          type="url"
          inputMode="url"
          required
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          defaultValue={address ?? ""}
          placeholder="https://"
        />
      </Field>
      <div {...stylex.props(styles.actions)}>
        <SubmitButton pending={save.isPending} pendingLabel={t.saving}>
          {t.save}
        </SubmitButton>
        {address && (
          <>
            <Button
              size="sm"
              disabled={busy}
              aria-busy={test.isPending}
              onClick={() => {
                save.reset();
                test.mutate();
              }}
            >
              {test.isPending ? t.testing : t.test}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                save.reset();
                test.reset();
                remove.mutate();
              }}
            >
              {t.remove}
            </Button>
          </>
        )}
      </div>
      <p role="status" {...stylex.props(styles.said)}>
        {!test.isPending && test.data?.sent
          ? t.tested
          : !save.isPending && save.data?.kept && !test.data
            ? t.saved
            : ""}
      </p>
      {(refused || broken) && (
        <Notice tone="critical" role="alert" xstyle={styles.whole}>
          {refused ?? broken?.message}
        </Notice>
      )}
    </form>
  );
}
