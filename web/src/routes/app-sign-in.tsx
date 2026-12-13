import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { accountQuery } from "../api/queries";
import { Door, Doorway } from "../features/auth/door";
import { loadMessages, useI18n } from "../i18n";
import { Loading, Notice } from "../ui/primitives";

const ClerkDoor = lazy(() => import("../features/auth/clerk"));

/** Where the iPhone app's sign-in comes back: its own address, nothing else (`mobile/app.ts`). */
const APP_CALLBACK = "club.innkeep.main:/clerk";

/**
 * The iPhone app's way in on the hosted Innkeep: the app opens this page in
 * the system browser, Clerk signs the person in, and the page sends the app
 * back a code that only the app's own verifier opens (`web/server/clerk.ts`).
 */
export const Route = createFileRoute("/app-sign-in")({
  validateSearch: (search: Record<string, unknown>) => ({
    challenge: typeof search.challenge === "string" ? search.challenge : "",
    state: typeof search.state === "string" ? search.state : "",
    mode: search.mode === "sign-up" ? ("sign-up" as const) : ("sign-in" as const),
  }),
  loader: () => {
    void loadMessages("auth");
  },
  component: () => (
    <Doorway>
      <Suspense fallback={<Loading />}>
        <AppSignIn />
      </Suspense>
    </Doorway>
  ),
});

function AppSignIn() {
  const t = useI18n("auth").m.auth;
  const { challenge, state, mode } = Route.useSearch();
  const account = useQuery(accountQuery);
  const back = new URL(APP_CALLBACK);
  back.searchParams.set("state", state);
  const clerk = account.data?.clerk;
  return (
    <>
      <title>{`${t.title} · Innkeep`}</title>
      <Door title={mode === "sign-up" ? t.signUp.title : t.title} intro={t.clerk.app}>
        {!account.data ? (
          <Loading />
        ) : !clerk || !challenge || !state ? (
          <Notice tone="critical" role="alert">
            {t.clerk.failed}
          </Notice>
        ) : (
          <Suspense fallback={<Loading />}>
            <ClerkDoor
              publishableKey={clerk}
              mode={mode}
              handoff={{ challenge, returnTo: back.toString() }}
            />
          </Suspense>
        )}
      </Door>
    </>
  );
}
