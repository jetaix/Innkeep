import * as stylex from "@stylexjs/stylex";
import { ArrowUpRight, Check, Clipboard } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ASSISTANTS, type Assistant, handOffLink } from "@/features/handoff/links";
import { pillStyle } from "../brand/pill";
import { useI18n } from "../i18n";
import { color, font, radius, text } from "../tokens.stylex";
import { type ButtonStyle, buttonStyle } from "./button";
import { Modal } from "./modal";

const WIDE = "@media (min-width: 40rem)";

const styles = stylex.create({
  // One column on a phone, each button the full width; a row once there is room.
  actions: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [WIDE]: "repeat(auto-fit, minmax(9rem, 1fr))" },
    gap: "0.5rem",
  },
  inline: { display: "flex", flexWrap: "wrap", gap: "0.5rem" },
  icon: { flexShrink: 0, marginInlineEnd: "0.375rem" },
  intro: { margin: 0, color: color.muted, fontSize: text.md, lineHeight: 1.55, textWrap: "pretty" },
  request: {
    maxHeight: "16rem",
    margin: "1rem 0",
    padding: "0.875rem 1rem",
    overflowY: "auto",
    borderRadius: radius.lg,
    backgroundColor: color.subtle,
    color: color.ink,
    fontFamily: font.mono,
    fontSize: text.sm,
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
  note: { margin: "0.75rem 0 0", color: color.muted, fontSize: text.sm, lineHeight: 1.5 },
  secret: { color: color.warn },
});

type Look = "button" | "pill";

/**
 * The ways to give a request to an AI assistant: open one with the request
 * already written, or copy it. Opening copies it too, so a paste works when
 * the assistant's box comes up empty. `secret`: the request holds a token, so
 * no link carries it to a website.
 */
export function HandOffActions({
  request,
  assistants,
  secret,
  look = "button",
  inline,
}: {
  request: string;
  assistants: readonly Assistant[];
  secret?: boolean;
  /** `pill` on the public pages. */
  look?: Look;
  /** Side by side at their own width, for a row beside a title. */
  inline?: boolean;
}) {
  const { m } = useI18n();
  const t = m.common.handOff;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(request);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const style = (variant: NonNullable<ButtonStyle["variant"] & ("primary" | "secondary")>) =>
    look === "pill" ? pillStyle(variant, "lg") : buttonStyle({ variant, size: "lg" });
  const links = assistants.flatMap((assistant) => {
    const href = handOffLink(assistant, request, secret);
    return href ? [{ assistant, href, ...ASSISTANTS[assistant] }] : [];
  });

  return (
    <div {...stylex.props(inline ? styles.inline : styles.actions)}>
      {links.map(({ assistant, href, name, web }) => (
        <a
          key={assistant}
          href={href}
          // A website opens beside this page; an app on the computer takes the link itself.
          {...(web ? { target: "_blank", rel: "noreferrer" } : {})}
          {...stylex.props(style("secondary"))}
          onClick={() => void copy()}
        >
          <ArrowUpRight aria-hidden size={15} {...stylex.props(styles.icon)} />
          {t.open(name)}
        </a>
      ))}
      <button type="button" {...stylex.props(style("primary"))} onClick={() => void copy()}>
        {copied ? (
          <Check aria-hidden size={15} {...stylex.props(styles.icon)} />
        ) : (
          <Clipboard aria-hidden size={15} {...stylex.props(styles.icon)} />
        )}
        <span aria-live="polite">{copied ? m.common.actions.copied : t.copy}</span>
      </button>
    </div>
  );
}

/**
 * A button that hands a task to the host's AI assistant: it opens the request
 * to read, with the ways to give it. For a task an assistant can carry out or
 * guide, never for a text meant for a person.
 */
export function HandOff({
  label,
  intro,
  request,
  assistants,
  secret,
  look = "button",
  xstyle,
  ...style
}: {
  /** The button's text. */
  label: ReactNode;
  /** What the request asks the assistant to do, in a sentence. */
  intro: ReactNode;
  request: string;
  assistants: readonly Assistant[];
  secret?: boolean;
  look?: Look;
  xstyle?: stylex.StyleXStyles;
} & ButtonStyle) {
  const { m } = useI18n();
  const t = m.common.handOff;
  return (
    <Modal
      wide
      label={label}
      title={t.title}
      trigger={look === "pill" ? pillStyle("secondary", "md") : undefined}
      xstyle={xstyle}
      {...style}
    >
      <p {...stylex.props(styles.intro)}>{intro}</p>
      <pre tabIndex={0} aria-label={t.request} {...stylex.props(styles.request)}>
        {request}
      </pre>
      <HandOffActions request={request} assistants={assistants} secret={secret} look={look} />
      <p {...stylex.props(styles.note)}>{t.note}</p>
      {secret && <p {...stylex.props(styles.note, styles.secret)}>{t.secret}</p>}
    </Modal>
  );
}
