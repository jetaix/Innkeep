import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import type { ISODate } from "@/lib/dates";
import { ApiError } from "../api/client";
import {
  operatorApprove,
  operatorApproveEmail,
  operatorRemoveAccess,
  operatorSignIn,
  operatorSignOut,
  operatorTelegramTest,
} from "../api/mutations";
import { operatorAccessQuery, operatorAccountsQuery, operatorQuery } from "../api/queries";
import { Door, Doorway, doorStyles } from "../features/auth/door";
import { signOutStyles } from "../features/auth/sign-out";
import { AccessList } from "../features/settings/access";
import { NotFound } from "../shell/not-found";
import { loadMessages, useI18n } from "../i18n";
import { color, font, radius, shadow, text } from "../tokens.stylex";
import { Button } from "../ui/button";
import { Field, Input } from "../ui/form";
import { Badge, Loading, Notice } from "../ui/primitives";
import { Spinner } from "../ui/spinner";

/**
 * The operator's page of the hosted Innkeep (`web/server/admin.ts`): the
 * early access waitlist to approve, then how many accounts there are, and who. Its own username and password, set on the
 * server; not found where they are not set.
 */
export const Route = createFileRoute("/admin")({
  loader: () => {
    void loadMessages("billing");
    void loadMessages("settings");
  },
  component: () => (
    <Suspense fallback={<Loading />}>
      <AdminPage />
    </Suspense>
  ),
});

const styles = stylex.create({
  page: {
    maxWidth: "64rem",
    margin: "0 auto",
    padding: { default: "1.5rem 1rem", "@media (min-width: 40rem)": "3rem 2rem" },
  },
  head: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "1rem",
  },
  title: { margin: 0, fontFamily: font.display, fontSize: "2rem", fontWeight: 400, letterSpacing: "-0.03em" },
  intro: { margin: "0.25rem 0 0", color: color.muted, fontSize: text.md },
  counts: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      "@media (min-width: 30rem)": "repeat(2, minmax(0, 1fr))",
    },
    gap: "0.75rem",
    margin: "1.5rem 0",
  },
  count: {
    padding: "1rem 1.25rem",
    borderRadius: radius.xl,
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  number: { margin: 0, fontFamily: font.display, fontSize: "2.5rem", lineHeight: 1.1 },
  label: { margin: 0, color: color.muted, fontSize: text.sm },
  scroll: {
    position: "relative",
    overflowX: "auto",
    borderRadius: radius.xl,
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: text.base },
  th: {
    padding: "0.75rem 1rem",
    textAlign: "left",
    fontWeight: 500,
    color: color.muted,
    whiteSpace: "nowrap",
    borderBottom: `1px solid ${color.line}`,
  },
  td: { padding: "0.625rem 1rem", whiteSpace: "nowrap", borderBottom: `1px solid ${color.line}` },
  empty: { padding: "1.5rem", margin: 0, color: color.muted },
  panel: {
    margin: "1.5rem 0",
    padding: { default: "1rem", "@media (min-width: 40rem)": "1.25rem 1.5rem" },
    borderRadius: radius.xl,
    backgroundColor: color.panel,
    boxShadow: shadow.panel,
  },
  panelHead: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "0.5rem 1rem",
    marginBottom: "1rem",
  },
  panelTitle: { margin: 0, fontSize: text.lg, fontWeight: 600 },
  muted: { margin: 0, color: color.muted, fontSize: text.sm },
  result: { margin: 0, fontSize: text.sm, overflowWrap: "anywhere" },
  link: { color: "inherit", textDecoration: "underline", marginInlineStart: "0.5rem" },
  tools: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "0.5rem 0.75rem",
    marginTop: "1rem",
  },
});

function AdminPage() {
  const t = useI18n("billing").m.billing.admin;
  const operator = useQuery(operatorQuery);
  if (operator.isPending) return <Loading />;
  if (operator.error instanceof ApiError && operator.error.status === 404) return <NotFound />;
  return (
    <>
      <title>{`${t.title} · Innkeep`}</title>
      {operator.data?.signedIn ? <Accounts /> : <SignIn />}
    </>
  );
}

function SignIn() {
  const t = useI18n("billing").m.billing.admin;
  const signIn = useMutation(operatorSignIn);
  const error = !signIn.isError
    ? null
    : signIn.error instanceof ApiError && signIn.error.status === 401
      ? t.wrong
      : signIn.error.message;
  return (
    <Doorway>
      <Door title={t.title} intro={t.intro}>
        <form
          {...stylex.props(doorStyles.form)}
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            signIn.mutate({
              username: String(fields.get("username") ?? ""),
              password: String(fields.get("password") ?? ""),
            });
          }}
        >
          <Field label={t.username} htmlFor="username" xstyle={doorStyles.wide}>
            <Input
              id="username"
              name="username"
              required
              autoFocus
              autoComplete="username"
              xstyle={doorStyles.field}
            />
          </Field>
          <Field label={t.password} htmlFor="password" xstyle={doorStyles.wide}>
            <Input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              xstyle={doorStyles.field}
            />
          </Field>
          {error && (
            <Notice tone="critical" role="alert" xstyle={doorStyles.wide}>
              {error}
            </Notice>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={signIn.isPending}
            aria-busy={signIn.isPending}
          >
            {t.submit}
          </Button>
        </form>
      </Door>
    </Doorway>
  );
}

function Accounts() {
  const { m, fmt } = useI18n("billing");
  const t = m.billing.admin;
  const list = useQuery(operatorAccountsQuery);
  const leave = useMutation(operatorSignOut);
  const day = (at: number) =>
    fmt.date(new Date(at).toISOString().slice(0, 10) as ISODate, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return (
    <main {...stylex.props(styles.page)}>
      <div {...stylex.props(styles.head)}>
        <div>
          <h1 {...stylex.props(styles.title)}>{t.title}</h1>
          <p {...stylex.props(styles.intro)}>{t.intro}</p>
        </div>
        <Button
          size="sm"
          disabled={leave.isPending}
          aria-busy={leave.isPending}
          onClick={() => leave.mutate()}
          xstyle={leave.isPending && signOutStyles.busy}
        >
          {leave.isPending && <Spinner size={14} />}
          {leave.isPending ? m.common.account.signingOut : t.signOut}
        </Button>
      </div>
      <Waitlist />
      {list.isPending ? (
        <Loading />
      ) : list.data ? (
        <>
          <div {...stylex.props(styles.counts)}>
            <div {...stylex.props(styles.count)}>
              <p {...stylex.props(styles.number)}>{list.data.count}</p>
              <p {...stylex.props(styles.label)}>{t.users}</p>
            </div>
            <div {...stylex.props(styles.count)}>
              <p {...stylex.props(styles.number)}>{list.data.spaces}</p>
              <p {...stylex.props(styles.label)}>{t.spaces}</p>
            </div>
          </div>
          <div {...stylex.props(styles.scroll)}>
            {list.data.accounts.length === 0 ? (
              <p {...stylex.props(styles.empty)}>{t.empty}</p>
            ) : (
              <table {...stylex.props(styles.table)}>
                <thead>
                  <tr>
                    <th scope="col" {...stylex.props(styles.th)}>
                      {t.name}
                    </th>
                    <th scope="col" {...stylex.props(styles.th)}>
                      {t.email}
                    </th>
                    <th scope="col" {...stylex.props(styles.th)}>
                      {t.space}
                    </th>
                    <th scope="col" {...stylex.props(styles.th)}>
                      {t.role}
                    </th>
                    <th scope="col" {...stylex.props(styles.th)}>
                      {t.plan}
                    </th>
                    <th scope="col" {...stylex.props(styles.th)}>
                      {t.joined}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.accounts.map((account) => (
                    <tr key={account.id}>
                      <td {...stylex.props(styles.td)}>{account.name}</td>
                      <td {...stylex.props(styles.td)}>{account.email}</td>
                      <td {...stylex.props(styles.td)}>{account.space}</td>
                      <td {...stylex.props(styles.td)}>{m.common.roles[account.role]}</td>
                      <td {...stylex.props(styles.td)}>
                        <Badge
                          tone={
                            account.plan === "expired" ? "warn" : account.plan === "paid" ? "good" : "neutral"
                          }
                        >
                          {t.plans[account.plan]}
                        </Badge>
                      </td>
                      <td {...stylex.props(styles.td)}>{account.createdAt ? day(account.createdAt) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : null}
    </main>
  );
}

/** The early access waitlist: approve someone, and see whether they were emailed. */
function Waitlist() {
  const t = useI18n("billing", "settings").m.billing.admin.waitlist;
  const list = useQuery(operatorAccessQuery);
  const approve = useMutation(operatorApprove);
  const remove = useMutation(operatorRemoveAccess);
  const add = useMutation(operatorApproveEmail);
  const test = useMutation(operatorTelegramTest);
  const [last, setLast] = useState<{
    email: string;
    sent: "sent" | "off" | "failed";
    error: string | null;
  } | null>(null);
  if (list.isPending) return <Loading />;
  if (!list.data) return null;
  const { requests, email, telegram } = list.data;
  const waiting = requests.filter((request) => request.status === "pending").length;

  return (
    <section aria-labelledby="waitlist-heading" {...stylex.props(styles.panel)}>
      <div {...stylex.props(styles.panelHead)}>
        <h2 id="waitlist-heading" {...stylex.props(styles.panelTitle)}>
          {t.title}
        </h2>
        <p {...stylex.props(styles.muted)}>{t.count(waiting)}</p>
      </div>
      <AccessList
        requests={requests}
        approve={{
          ...approve,
          mutate: (id) =>
            approve.mutate(id, {
              onSuccess: (answer) => {
                const asked = requests.find((request) => request.id === id);
                if (asked) setLast({ email: asked.email, sent: answer.email, error: answer.error });
              },
            }),
        }}
        remove={remove}
        add={add}
        note={email ? t.emailOn : t.emailOff}
        after={
          last && (
            <p role="status" {...stylex.props(styles.result)}>
              {last.sent === "sent"
                ? t.emailed(last.email)
                : last.sent === "failed"
                  ? t.emailFailed(last.email, last.error ?? "")
                  : t.writeYourself(last.email)}
              {last.sent !== "sent" && (
                <a href={`mailto:${last.email}`} {...stylex.props(styles.link)}>
                  {t.writeTo}
                </a>
              )}
            </p>
          )
        }
      />
      <div {...stylex.props(styles.tools)}>
        {telegram ? (
          <>
            <Button
              size="sm"
              disabled={test.isPending}
              aria-busy={test.isPending}
              onClick={() => test.mutate()}
            >
              {test.isPending && <Spinner size={14} />}
              {test.isPending ? t.telegramSending : t.telegramTest}
            </Button>
            {test.data && (
              <p role="status" {...stylex.props(styles.result)}>
                {test.data.sent ? t.telegramSent : t.telegramFailed(test.data.error ?? "")}
              </p>
            )}
          </>
        ) : (
          <p {...stylex.props(styles.muted)}>{t.telegramOff}</p>
        )}
      </div>
    </section>
  );
}
