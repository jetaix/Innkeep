import { ClerkProvider, SignIn, SignUp, useAuth, useClerk } from "@clerk/react";
import { frFR } from "@clerk/localizations/fr-FR";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { ApiError } from "../../api/client";
import { signInWithClerk } from "../../api/mutations";
import { useI18n, useLocale } from "../../i18n";
import { VISITOR_HOME } from "../../roles";
import { SigningOut } from "./sign-out";
import { doorAddress } from "@/features/members/door-address";
import { Button } from "../../ui/button";
import { Notice } from "../../ui/primitives";

/**
 * The hosted Innkeep's way in: Clerk's own forms (Google, Apple, passkeys,
 * email), shown inside the Innkeep's door. Once Clerk has signed the person
 * in, its session token is traded for an Innkeep session (`web/server/clerk.ts`)
 * and the app opens. Loaded only where Clerk is set up, so a self-hosted
 * Innkeep never downloads it.
 *
 * `out`: the person just signed out of the Innkeep, so Clerk signs out too
 * instead of signing them straight back in.
 * `handoff`: the iPhone app's sign-in: the page answers with a code for the
 * app instead of opening a session here.
 */
export type ClerkDoorProps = {
  publishableKey: string;
  mode: "sign-in" | "sign-up";
  out?: boolean;
  handoff?: { challenge: string; returnTo: string };
};

// Clerk's card sits inside the door, which already has the title and the panel.
const appearance = {
  elements: {
    rootBox: { width: "100%" },
    cardBox: { width: "100%", boxShadow: "none", border: "none" },
    card: { boxShadow: "none", border: "none", padding: 0, background: "transparent" },
    header: { display: "none" },
  },
};

export default function ClerkDoor(props: ClerkDoorProps) {
  const locale = useLocale();
  // Back to this door once Clerk has signed the person in (src/features/members/door-address.ts).
  const back = doorAddress(window.location.href);
  return (
    <ClerkProvider
      publishableKey={props.publishableKey}
      localization={locale === "fr" ? frFR : undefined}
      appearance={appearance}
      signInForceRedirectUrl={back}
      signUpForceRedirectUrl={back}
    >
      <Inside {...props} />
    </ClerkProvider>
  );
}

function Inside({ mode, out, handoff }: ClerkDoorProps) {
  const t = useI18n("auth").m.auth.clerk;
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const clerk = useClerk();
  const enter = useMutation(signInWithClerk);
  const started = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || started.current) return;
    started.current = true;
    if (out) {
      void clerk.signOut();
      return;
    }
    void getToken().then(async (token) => {
      if (!token) return;
      if (handoff) {
        const answer = await fetch("/api/app/session/clerk/handoff", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token, challenge: handoff.challenge }),
        });
        const body = (await answer.json().catch(() => null)) as { code?: string } | null;
        const back = new URL(handoff.returnTo);
        if (body?.code) back.searchParams.set("code", body.code);
        else back.searchParams.set("error", answer.status === 403 ? "refused" : "failed");
        window.location.assign(back.toString());
        return;
      }
      enter.mutate(token, {
        onSuccess: ({ role }) => navigate({ to: role === "visitor" ? VISITOR_HOME : "/overview" }),
      });
    });
  }, [isLoaded, isSignedIn, out, handoff, clerk, getToken, enter, navigate]);

  // Refused here (no access yet, or no verified address): Clerk's session is of no use, so it ends.
  const refused = enter.error instanceof ApiError && enter.error.status === 403 ? enter.error.message : "";
  if (enter.isError) {
    return (
      <>
        <Notice tone="critical" role="alert">
          {/verified/.test(refused) ? t.unverified : refused ? t.noAccess : t.failed}
        </Notice>
        <Button
          size="lg"
          onClick={() => {
            started.current = false;
            enter.reset();
            void clerk.signOut();
          }}
        >
          {t.another}
        </Button>
      </>
    );
  }
  // Just signed out of the Innkeep: Clerk loads, then closes its own session, before the form shows.
  if (out && (!isLoaded || isSignedIn)) return <SigningOut />;
  if (isSignedIn && !out) return <p>{t.opening}</p>;
  return mode === "sign-in" ? (
    <SignIn routing="hash" signUpUrl="/signup" />
  ) : (
    <SignUp routing="hash" signInUrl="/login" />
  );
}
