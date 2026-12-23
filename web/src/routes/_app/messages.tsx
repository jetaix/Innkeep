import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, Send } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { Source } from "@/db/schema";
import type { ConversationSummary } from "@/features/messages/queries";
import { conversationQuery, messagesQuery } from "../../api/queries";
import { addGuestReply, markConversationRead } from "../../api/mutations";
import { loadMessages, useI18n } from "../../i18n";
import { color, radius, shadow, text } from "../../tokens.stylex";
import { CopyButton, SubmitButton } from "../../ui/actions";
import { buttonStyle } from "../../ui/button";
import { Textarea } from "../../ui/form";
import { Card, EmptyState, Hidden, Loading, Notice, PageHeader, SourceBadge } from "../../ui/primitives";

/** The open conversation, when there is one: on a phone it takes the whole page. */
export type MessagesSearch = { c?: number };

export const Route = createFileRoute("/_app/messages")({
  validateSearch: (search: Record<string, unknown>): MessagesSearch => {
    const c = Number(search.c);
    return { c: Number.isInteger(c) && c > 0 ? c : undefined };
  },
  loader: ({ context: { queryClient } }) => {
    void loadMessages("messages");
    return queryClient.ensureQueryData(messagesQuery);
  },
  component: MessagesPage,
});

const WIDE = "@media (min-width: 56rem)";

const styles = stylex.create({
  page: { display: "flex", flexDirection: "column", gap: "1.5rem", maxWidth: "72rem" },
  panes: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [WIDE]: "minmax(0, 20rem) minmax(0, 1fr)" },
    gap: "1rem",
    alignItems: "start",
  },
  // On a phone only one pane shows: the list, or the open conversation.
  hiddenNarrow: { display: { default: "none", [WIDE]: "block" } },
  list: { padding: 0, overflow: "hidden" },
  listItems: { listStyle: "none", margin: 0, padding: 0 },
  row: {
    display: "grid",
    gridTemplateColumns: "2.5rem minmax(0, 1fr) auto",
    gap: "0.75rem",
    alignItems: "center",
    padding: "0.75rem 1rem",
    color: "inherit",
    textDecorationLine: "none",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
    backgroundColor: { default: "transparent", ":hover": color.subtle },
  },
  rowCurrent: { backgroundColor: color.subtle },
  avatar: {
    width: "2.5rem",
    height: "2.5rem",
    borderRadius: radius.full,
    display: "grid",
    placeItems: "center",
    fontWeight: 600,
    color: color.ink,
    backgroundColor: color.sunken,
  },
  name: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    fontWeight: 600,
    fontSize: text.md,
    minWidth: 0,
  },
  nameText: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  preview: {
    margin: 0,
    color: color.muted,
    fontSize: text.base,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  previewUnread: { color: color.ink, fontWeight: 500 },
  when: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "0.375rem",
    color: color.faint,
    fontSize: text.sm,
  },
  dot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: color.airbnb },
  thread: { display: "flex", flexDirection: "column", padding: 0, overflow: "hidden" },
  head: {
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
    padding: "0.875rem 1rem",
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  headText: { flex: 1, minWidth: 0 },
  sub: { margin: 0, color: color.muted, fontSize: text.sm },
  // A phone has no room for the words: the icon alone, named for a screen reader.
  wideOnly: { display: { default: "none", [WIDE]: "inline" } },
  back: { display: { default: "inline-flex", [WIDE]: "none" }, color: color.ink },
  bubbles: { display: "flex", flexDirection: "column", gap: "0.5rem", padding: "1rem", minHeight: "16rem" },
  bubble: {
    maxWidth: "min(34rem, 85%)",
    padding: "0.625rem 0.875rem",
    borderRadius: radius.lg,
    fontSize: text.md,
    lineHeight: 1.45,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  },
  guest: {
    alignSelf: "flex-start",
    backgroundColor: color.panel,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.line,
    borderBottomLeftRadius: radius.sm,
  },
  host: {
    alignSelf: "flex-end",
    backgroundColor: color.ink,
    color: color.inverse,
    borderBottomRightRadius: radius.sm,
  },
  meta: { display: "block", marginTop: "0.25rem", fontSize: text.sm, opacity: 0.7 },
  original: { marginTop: "0.375rem", fontSize: text.sm },
  originalText: { margin: "0.25rem 0 0", color: color.muted, whiteSpace: "pre-wrap" },
  compose: {
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    padding: "0.75rem 1rem 1rem",
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  composeRow: { display: "flex", gap: "0.5rem", alignItems: "flex-end" },
  field: { flex: 1, minHeight: "2.75rem", resize: "vertical" },
  hint: { margin: 0, color: color.faint, fontSize: text.sm },
  pick: { padding: "2rem 1rem", color: color.muted, textAlign: "center" },
  setup: {
    display: "flex",
    flexDirection: "column",
    gap: "0.75rem",
    padding: "1.25rem",
    boxShadow: shadow.card,
  },
  setupTitle: { margin: 0, fontSize: text.lg, fontWeight: 600 },
  setupText: { margin: 0, color: color.muted, fontSize: text.md, lineHeight: 1.5 },
  address: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "0.5rem",
    padding: "0.5rem 0.75rem",
    borderRadius: radius.md,
    backgroundColor: color.subtle,
  },
  code: { fontFamily: "ui-monospace, monospace", fontSize: text.md, overflowWrap: "anywhere" },
  steps: {
    margin: 0,
    paddingLeft: "1.25rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.375rem",
    fontSize: text.md,
  },
  label: { fontSize: text.sm, color: color.muted, fontWeight: 600 },
});

const initial = (name: string) => (name.trim()[0] ?? "?").toUpperCase();

function MessagesPage() {
  const { m } = useI18n("messages");
  const t = m.messages;
  const { c: open } = Route.useSearch();
  const { data } = useSuspenseQuery(messagesQuery);
  const { conversations, setup } = data;

  return (
    <div {...stylex.props(styles.page)}>
      <PageHeader title={t.title} description={t.description} />
      {!setup.enabled || conversations.length === 0 ? <Setup setup={setup} /> : null}
      {conversations.length === 0 ? (
        setup.enabled ? (
          <EmptyState title={t.empty.title}>{t.empty.body}</EmptyState>
        ) : null
      ) : (
        <div {...stylex.props(styles.panes)}>
          <Card xstyle={[styles.list, open != null && styles.hiddenNarrow]}>
            <ul aria-label={t.list} {...stylex.props(styles.listItems)}>
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <ConversationRow conversation={conversation} current={conversation.id === open} />
                </li>
              ))}
            </ul>
          </Card>
          {open != null ? (
            <Thread key={open} id={open} />
          ) : (
            <Card xstyle={[styles.pick, styles.hiddenNarrow]}>{t.pick}</Card>
          )}
        </div>
      )}
      {setup.enabled && conversations.length > 0 ? (
        <details>
          <summary {...stylex.props(styles.sub)}>{t.setup.show}</summary>
          <Setup setup={setup} />
        </details>
      ) : null}
    </div>
  );
}

type Summary = ConversationSummary;

function useStay() {
  const { fmt } = useI18n();
  return (checkIn: string | null, checkOut: string | null) =>
    checkIn && checkOut
      ? `${fmt.date(checkIn, { day: "numeric", month: "short" })} – ${fmt.date(checkOut, { day: "numeric", month: "short" })}`
      : "";
}

function ConversationRow({ conversation, current }: { conversation: Summary; current: boolean }) {
  const { m, fmt } = useI18n("messages");
  const t = m.messages;
  const name = conversation.guestName || t.noGuestName;
  const unread = conversation.unread > 0;
  const last = conversation.last;
  return (
    <Link
      to="/messages"
      search={{ c: conversation.id }}
      aria-current={current ? "page" : undefined}
      {...stylex.props(styles.row, current && styles.rowCurrent)}
    >
      <span aria-hidden {...stylex.props(styles.avatar)}>
        {initial(name)}
      </span>
      <span style={{ minWidth: 0 }}>
        <span {...stylex.props(styles.name)}>
          <span {...stylex.props(styles.nameText)}>{name}</span>
          <SourceBadge source={conversation.source as Source} />
        </span>
        <p {...stylex.props(styles.preview, unread && styles.previewUnread)}>
          {last ? (last.direction === "out" ? t.youSaid(last.body) : last.body) : ""}
        </p>
      </span>
      <span {...stylex.props(styles.when)}>
        {fmt.timeAgo(conversation.lastMessageAt)}
        {unread ? (
          <span {...stylex.props(styles.dot)}>
            <Hidden>{t.unread(conversation.unread)}</Hidden>
          </span>
        ) : null}
      </span>
    </Link>
  );
}

function Thread({ id }: { id: number }) {
  const { m, fmt } = useI18n("messages");
  const t = m.messages;
  const stay = useStay();
  const { data: conversation, isPending } = useQuery(conversationQuery(id));
  const read = useMutation(markConversationRead);
  const unread = conversation?.unread ?? 0;
  // Opening a conversation reads it.
  useEffect(() => {
    if (unread > 0) read.mutate(id);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- once per opened conversation with news
  }, [id, unread]);

  if (isPending || !conversation) return <Loading />;
  const name = conversation.guestName || t.noGuestName;
  const dates = stay(conversation.checkIn, conversation.checkOut);
  return (
    <Card xstyle={styles.thread}>
      <div {...stylex.props(styles.head)}>
        <Link to="/messages" search={{}} aria-label={t.back} {...stylex.props(styles.back)}>
          <ArrowLeft size={18} aria-hidden />
        </Link>
        <span aria-hidden {...stylex.props(styles.avatar)}>
          {initial(name)}
        </span>
        <div {...stylex.props(styles.headText)}>
          <h2 {...stylex.props(styles.name)}>
            <span {...stylex.props(styles.nameText)}>{name}</span>
          </h2>
          <p {...stylex.props(styles.sub)}>
            {dates ? t.stay(conversation.propertyName, dates) : conversation.propertyName}
          </p>
        </div>
        {conversation.externalThreadId ? (
          <a
            href={`https://www.airbnb.com/hosting/thread/${conversation.externalThreadId}`}
            target="_blank"
            rel="noreferrer"
            aria-label={t.openOnPlatform}
            title={t.openOnPlatform}
            {...stylex.props(buttonStyle({ variant: "ghost", size: "sm" }))}
          >
            <ExternalLink size={14} aria-hidden />
            <span {...stylex.props(styles.wideOnly)}>{t.openOnPlatform}</span>
          </a>
        ) : null}
      </div>
      <ol aria-label={t.list} {...stylex.props(styles.bubbles)} style={{ listStyle: "none", margin: 0 }}>
        {conversation.messages.map((message) => {
          const mine = message.direction === "out";
          return (
            <li key={message.id} {...stylex.props(styles.bubble, mine ? styles.host : styles.guest)}>
              {message.body}
              {message.original ? (
                <details {...stylex.props(styles.original)}>
                  <summary>{t.translated}</summary>
                  <p lang="" {...stylex.props(styles.originalText)}>
                    {message.original}
                  </p>
                </details>
              ) : null}
              <span {...stylex.props(styles.meta)}>
                {[
                  mine && message.author && message.author !== name ? message.author : null,
                  message.delivery === "email" ? t.sentByEmail : null,
                  message.delivery === "sent" ? t.sentByInnkeep : null,
                  fmt.dateTime(message.sentAt),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          );
        })}
      </ol>
      <Reply id={id} name={name} replyTo={conversation.replyTo} sends={conversation.sendsReplies} />
    </Card>
  );
}

function Reply({
  id,
  name,
  replyTo,
  sends,
}: {
  id: number;
  name: string;
  replyTo: string | null;
  /** Innkeep sends the reply itself; otherwise the host's mail app does. */
  sends: boolean;
}) {
  const { m } = useI18n("messages");
  const t = m.messages;
  const field = useId();
  const hint = useId();
  const [body, setBody] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const send = useMutation(addGuestReply);
  if (!replyTo) return <p {...stylex.props(styles.compose, styles.hint)}>{t.reply.noAddress}</p>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = body.trim();
    if (!text) return;
    send.mutate(
      { conversation: id, body: text },
      {
        onSuccess: (result) => {
          setBody("");
          // Without a mail service, the host's own mail app sends it: Airbnb passes it on.
          if (!result.sent)
            window.location.href = `mailto:${result.replyTo}?body=${encodeURIComponent(text)}`;
        },
      },
    );
  };
  return (
    <form ref={form} onSubmit={submit} {...stylex.props(styles.compose)}>
      <label htmlFor={field}>
        <Hidden>{t.reply.label(name)}</Hidden>
      </label>
      <div {...stylex.props(styles.composeRow)}>
        <Textarea
          id={field}
          rows={2}
          value={body}
          placeholder={t.reply.placeholder(name)}
          aria-describedby={hint}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) form.current?.requestSubmit();
          }}
          xstyle={styles.field}
        />
        <SubmitButton variant="primary" pending={send.isPending}>
          <Send size={14} aria-hidden />
          <span>{sends ? t.reply.sendNow : t.reply.send}</span>
        </SubmitButton>
      </div>
      {send.error ? (
        <Notice tone="critical" role="alert">
          {t.reply.failed}
        </Notice>
      ) : null}
      <p id={hint} {...stylex.props(styles.hint)}>
        {sends ? t.reply.sendsHint(name) : t.reply.hint(name)}
      </p>
    </form>
  );
}

type Setup = {
  enabled: boolean;
  address: string | null;
  confirmation: { code: string | null; link: string | null; mailbox: string | null } | null;
};

function Setup({ setup }: { setup: Setup }) {
  const { m } = useI18n("messages");
  const t = m.messages.setup;
  return (
    <Card xstyle={styles.setup}>
      <h2 {...stylex.props(styles.setupTitle)}>{t.title}</h2>
      <p {...stylex.props(styles.setupText)}>{setup.enabled ? t.intro : t.off}</p>
      {setup.enabled && setup.address ? (
        <>
          <span {...stylex.props(styles.label)}>{t.address}</span>
          <div {...stylex.props(styles.address)}>
            <span {...stylex.props(styles.code)}>{setup.address}</span>
            <CopyButton value={setup.address} />
          </div>
          <span {...stylex.props(styles.label)}>{t.gmail}</span>
          <ol {...stylex.props(styles.steps)}>
            <li>{t.step1}</li>
            <li>{t.step2}</li>
            <li>{t.step3}</li>
            <li>{t.step4}</li>
          </ol>
          <span {...stylex.props(styles.label)}>{t.code}</span>
          {setup.confirmation?.code ? (
            <div {...stylex.props(styles.address)}>
              <span {...stylex.props(styles.code)}>{setup.confirmation.code}</span>
              <CopyButton value={setup.confirmation.code} />
              {setup.confirmation.mailbox ? (
                <span {...stylex.props(styles.sub)}>{t.codeFor(setup.confirmation.mailbox)}</span>
              ) : null}
            </div>
          ) : setup.confirmation?.link ? (
            <div {...stylex.props(styles.address)}>
              <a
                href={setup.confirmation.link}
                target="_blank"
                rel="noreferrer noopener"
                {...stylex.props(buttonStyle({ variant: "secondary", size: "sm" }))}
              >
                <ExternalLink size={16} aria-hidden="true" />
                {t.approve}
              </a>
              {setup.confirmation.mailbox ? (
                <span {...stylex.props(styles.sub)}>{t.codeFor(setup.confirmation.mailbox)}</span>
              ) : null}
            </div>
          ) : (
            <p {...stylex.props(styles.hint)}>{t.noCode}</p>
          )}
          <p {...stylex.props(styles.hint)}>{t.other}</p>
        </>
      ) : null}
    </Card>
  );
}
