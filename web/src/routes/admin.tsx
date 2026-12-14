import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import type { ISODate } from "@/lib/dates";
import { ApiError } from "../api/client";
import { operatorSignIn, operatorSignOut } from "../api/mutations";
import { operatorAccountsQuery, operatorQuery } from "../api/queries";
import { Door, Doorway, doorStyles } from "../features/auth/door";
import { signOutStyles } from "../features/auth/sign-out";
import { NotFound } from "../shell/not-found";
import { loadMessages, useI18n } from "../i18n";
import { color, font, radius, shadow, text } from "../tokens.stylex";
import { Button } from "../ui/button";
import { Field, Input } from "../ui/form";
import { Badge, Loading, Notice } from "../ui/primitives";
import { Spinner } from "../ui/spinner";

/**
 * The operator's page of the hosted Innkeep (`web/server/admin.ts`): how many
 * accounts there are, and who. Its own username and password, set on the
 * server; not found where they are not set.
 */
export const Route = createFileRoute("/admin")({
  loader: () => {
    void loadMessages("billing");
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
