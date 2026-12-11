import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ISODate } from "@/lib/dates";
import { ApiError } from "../../api/client";
import { addPasskey, removePasskey } from "../../api/mutations";
import { passkeysQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, text } from "../../tokens.stylex";
import { Button } from "../../ui/button";
import { Notice } from "../../ui/primitives";

const styles = stylex.create({
  parts: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
  title: { margin: 0, fontSize: text.md, fontWeight: 600 },
  small: { margin: 0, color: color.muted, fontSize: text.sm, lineHeight: 1.55 },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    alignSelf: "stretch",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  key: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.5rem",
  },
  name: { margin: 0, fontWeight: 500 },
});

const day = (at: number) => new Date(at).toISOString().slice(0, 10) as ISODate;

/** The member's passkeys: saving one with the browser's prompt, and removing one. */
export function Passkeys() {
  const { m, fmt } = useI18n("settings");
  const t = m.settings.account.passkeys;
  const list = useQuery(passkeysQuery).data?.passkeys ?? [];
  const add = useMutation(addPasskey);
  const remove = useMutation(removePasskey);
  const supported = typeof window !== "undefined" && "PublicKeyCredential" in window;
  const date = (at: number) => fmt.date(day(at), { day: "numeric", month: "long", year: "numeric" });
  // Closing the browser's prompt is not an error worth more than a line.
  const failed = add.error
    ? add.error instanceof ApiError
      ? add.error.message
      : add.error.name === "NotAllowedError" || add.error.name === "AbortError"
        ? t.cancelled
        : add.error.message
    : null;

  return (
    <div {...stylex.props(styles.parts)}>
      <h3 {...stylex.props(styles.title)}>{t.title}</h3>
      <p {...stylex.props(styles.small)}>{t.intro}</p>
      {list.length === 0 ? (
        <p {...stylex.props(styles.small)}>{t.none}</p>
      ) : (
        <ul {...stylex.props(styles.list)}>
          {list.map((key) => {
            const name = key.name || t.unnamed;
            return (
              <li key={key.id} {...stylex.props(styles.key)}>
                <div>
                  <p {...stylex.props(styles.name)}>{name}</p>
                  <p {...stylex.props(styles.small)}>
                    {t.created(date(key.createdAt))}
                    {key.lastUsedAt ? `, ${t.used(date(key.lastUsedAt))}` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  aria-label={t.removeLabel(name)}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(key.id)}
                >
                  {t.remove}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {supported ? (
        <Button disabled={add.isPending} aria-busy={add.isPending} onClick={() => add.mutate()}>
          {add.isPending ? t.adding : t.add}
        </Button>
      ) : (
        <p {...stylex.props(styles.small)}>{t.unsupported}</p>
      )}
      {add.isSuccess && (
        <p role="status" {...stylex.props(styles.small)}>
          {t.added}
        </p>
      )}
      {failed && (
        <Notice tone="warn" role="alert">
          {failed}
        </Notice>
      )}
    </div>
  );
}
