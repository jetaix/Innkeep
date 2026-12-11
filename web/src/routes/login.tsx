import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Suspense } from "react";
import { ApiError } from "../api/client";
import { signIn as signInOptions, signInWithPasskey } from "../api/mutations";
import { accountQuery } from "../api/queries";
import { Door, Doorway, doorStyles } from "../features/auth/door";
import { ProviderButtons } from "../features/auth/providers";
import { loadMessages, useI18n } from "../i18n";
import { VISITOR_HOME } from "../roles";
import { Button } from "../ui/button";
import { Field, Input } from "../ui/form";
import { Loading, Notice } from "../ui/primitives";

/** Why signing in with Google or Apple failed, as the server says it (`web/server/oauth.ts`). */
const PROVIDER_ERRORS = ["closed", "beta", "unverified", "busy", "failed"] as const;

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { error?: (typeof PROVIDER_ERRORS)[number] } => ({
    error: PROVIDER_ERRORS.find((value) => value === search.error),
  }),
  loader: () => {
    void loadMessages("auth");
  },
  component: () => (
    <Doorway>
      <Suspense fallback={<Loading />}>
        <LoginPage />
      </Suspense>
    </Doorway>
  ),
});

function LoginPage() {
  const t = useI18n("auth").m.auth;
  const navigate = useNavigate();
  const { error: providerError } = Route.useSearch();
  // Whether to offer an account at all: a host may have closed sign-up.
  const account = useQuery(accountQuery);
  const signIn = useMutation(signInOptions);
  const passkey = useMutation(signInWithPasskey);
  const supportsPasskeys = typeof window !== "undefined" && "PublicKeyCredential" in window;
  // Closing the browser's prompt says nothing; a passkey that opens no account here does.
  const passkeyError = passkey.error instanceof ApiError ? t.providers.passkeyFailed : null;
  // The server answers in English; the page says it in the reader's language.
  const error = !signIn.isError
    ? null
    : signIn.error instanceof ApiError && signIn.error.status === 429
      ? t.tooMany
      : signIn.error instanceof ApiError && signIn.error.status === 401
        ? t.wrong
        : signIn.error.message;
  return (
    <>
      <title>{`${t.title} · Innkeep`}</title>
      <Door title={t.title} intro={t.intro}>
        {providerError && (
          <Notice tone="critical" role="alert" xstyle={doorStyles.notice}>
            {t.providers.errors[providerError]}
          </Notice>
        )}
        <ProviderButtons providers={account.data?.providers} />
        <form
          {...stylex.props(doorStyles.form)}
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            signIn.mutate(
              { email: String(fields.get("email") ?? ""), password: String(fields.get("password") ?? "") },
              { onSuccess: ({ role }) => navigate({ to: role === "visitor" ? VISITOR_HOME : "/overview" }) },
            );
          }}
        >
          <Field label={t.email} htmlFor="email" xstyle={doorStyles.wide}>
            <Input
              id="email"
              name="email"
              type="email"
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
              aria-describedby={error ? "sign-in-error" : undefined}
              xstyle={doorStyles.field}
            />
          </Field>
          {error && (
            <Notice tone="critical" role="alert" id="sign-in-error" xstyle={doorStyles.wide}>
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
            {signIn.isPending ? t.checking : t.submit}
          </Button>
        </form>
        {supportsPasskeys && (
          <div {...stylex.props(doorStyles.form, doorStyles.after)}>
            <Button
              size="lg"
              disabled={passkey.isPending}
              aria-busy={passkey.isPending}
              onClick={() =>
                passkey.mutate(undefined, {
                  onSuccess: ({ role }) => navigate({ to: role === "visitor" ? VISITOR_HOME : "/overview" }),
                })
              }
            >
              {passkey.isPending ? t.providers.passkeyWaiting : t.providers.passkey}
            </Button>
            {passkeyError && (
              <Notice tone="critical" role="alert" xstyle={doorStyles.wide}>
                {passkeyError}
              </Notice>
            )}
          </div>
        )}
        <p {...stylex.props(doorStyles.other)}>{t.forgot}</p>
        {account.data && (account.data.mode !== "closed" || account.data.first) && (
          <p {...stylex.props(doorStyles.other)}>
            {t.noAccount}{" "}
            <Link to="/signup" {...stylex.props(doorStyles.link)}>
              {t.createAccount}
            </Link>
          </p>
        )}
      </Door>
    </>
  );
}
