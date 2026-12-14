import { ClerkProvider, SignIn, SignUp, useAuth, useClerk } from "@clerk/react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { use, useEffect, useMemo, useRef } from "react";
import { ApiError } from "../../api/client";
import { signInWithClerk } from "../../api/mutations";
import { useI18n, useLocale } from "../../i18n";
import { VISITOR_HOME } from "../../roles";
import { SigningOut } from "./sign-out";
import { doorAddress } from "@/features/members/door-address";
import { Button } from "../../ui/button";
import { Notice } from "../../ui/primitives";
import { color, font, radius, text } from "../../tokens.stylex";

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

/**
 * Clerk's form, dressed as the Innkeep's own (`login.tsx` without Clerk): the
 * door already has the title and the panel, so Clerk's card, header and grey
 * footer panel go, fields are 44 px tall with the door's rounded corners,
 * buttons are pills, and focus is the app's one ring (`app.css`), not Clerk's.
 * Colours are the tokens themselves, so a host's theme and dark mode follow.
 */
const field = { height: "2.75rem", borderRadius: radius.xl, fontSize: text.field };
// The app's focus ring, drawn by `:focus-visible` in `app.css`: Clerk's own goes.
const ring = { "&:focus, &:focus-visible": { boxShadow: "none" } };
const fieldFocus = {
  "&:focus, &:focus-visible": {
    boxShadow: `0 0 0 1px ${color.lineStrong} !important`,
    outline: `2px solid ${color.focus}`,
    outlineOffset: "2px",
  },
};
const pill = { borderRadius: radius.full, minHeight: "2.75rem", fontSize: text.md, fontWeight: 500, ...ring };

const appearance = {
  variables: {
    colorPrimary: color.ink,
    colorPrimaryForeground: color.inverse,
    colorForeground: color.ink,
    colorMutedForeground: color.muted,
    colorNeutral: color.ink,
    colorBackground: color.panel,
    colorInput: color.panel,
    colorInputForeground: color.ink,
    colorBorder: color.lineStrong,
    colorRing: color.focus,
    colorDanger: color.critical,
    colorSuccess: color.good,
    colorWarning: color.warn,
    colorShadow: "transparent",
    fontFamily: font.sans,
    fontFamilyButtons: font.sans,
    fontSize: text.md,
    borderRadius: radius.field,
  },
  elements: {
    rootBox: {
      width: "100%",
      "& .cl-signIn-start .cl-header, & .cl-signUp-start .cl-header": { display: "none" },
    },
    // Nothing of Clerk's own frame: no box, no clipping (it cut the focus ring and the buttons).
    cardBox: {
      width: "100%",
      maxWidth: "100%",
      overflow: "visible",
      boxShadow: "none",
      border: "none",
      borderRadius: 0,
      background: "none",
    },
    card: {
      width: "100%",
      margin: 0,
      padding: 0,
      gap: "1.25rem",
      boxShadow: "none",
      border: "none",
      borderRadius: 0,
      background: "none",
    },
    // The door's title stands for the first step; a later step (check your email, enter your
    // password, reset it) keeps Clerk's heading, smaller, since it says what to do and to which address.
    header: { alignItems: "flex-start", textAlign: "start", gap: "0.25rem" },
    headerTitle: { fontSize: text.lg, fontWeight: 500, color: color.ink },
    headerSubtitle: { fontSize: text.md, color: color.muted },
    main: { gap: "1.25rem" },
    socialButtons: { gap: "0.625rem" },
    socialButtonsBlockButton: {
      ...pill,
      color: color.ink,
      backgroundColor: color.panel,
      border: "none",
      // `!important` where Clerk's own rule is more specific than the appearance's.
      boxShadow: `0 0 0 1px ${color.line}, 0 8px 18px -14px rgb(0 0 0 / 0.45) !important`,
      "&:hover": {
        backgroundColor: color.panel,
        boxShadow: `0 0 0 1px ${color.lineStrong}, 0 10px 20px -14px rgb(0 0 0 / 0.55) !important`,
      },
    },
    socialButtonsBlockButtonText: { fontSize: text.md, fontWeight: 500, overflow: "visible" },
    dividerLine: { backgroundColor: color.line },
    dividerText: { color: color.muted, fontSize: text.sm },
    formFieldLabel: { color: color.muted, fontSize: text.sm, fontWeight: 500 },
    formFieldInput: {
      ...field,
      ...fieldFocus,
      backgroundColor: color.panel,
      boxShadow: `0 0 0 1px ${color.lineStrong} !important`,
    },
    formFieldInputShowPasswordButton: { borderRadius: radius.full, marginInlineEnd: "0.375rem", ...ring },
    formFieldAction: { color: color.ink, fontWeight: 500, ...ring },
    otpCodeFieldInput: {
      ...fieldFocus,
      height: "2.75rem",
      borderRadius: radius.field,
      fontSize: text.lg,
      color: color.ink,
      boxShadow: `0 0 0 1px ${color.lineStrong} !important`,
    },
    formResendCodeLink: { color: color.ink, fontWeight: 500, ...ring },
    formButtonPrimary: {
      ...pill,
      backgroundColor: color.ink,
      color: color.inverse,
      boxShadow: "none",
      border: "none",
      "&:hover, &:focus, &:active": { backgroundColor: color.ink, boxShadow: "none" },
    },
    buttonArrowIcon: { display: "none" },
    // One of these is the solid "Reset your password": Clerk keeps the colours, the shape is the app's.
    alternativeMethodsBlockButton: { ...pill, height: "auto", paddingBlock: "0.625rem" },
    alternativeMethodsBlockButtonText: { whiteSpace: "normal", overflow: "visible", textOverflow: "clip" },
    backLink: { color: color.ink, ...ring },
    identityPreview: { justifyContent: "flex-start", paddingInline: 0, border: "none", boxShadow: "none" },
    identityPreviewText: { color: color.ink, fontSize: text.md },
    identityPreviewEditButton: { color: color.ink, ...ring },
    // The links under the form, as in the Innkeep's own door: muted text, the link in ink, no panel of their own.
    footer: {
      margin: 0,
      padding: 0,
      background: "none",
      border: "none",
      borderRadius: 0,
      "& > *": { borderTop: "none" },
    },
    footerAction: {
      justifyContent: "center !important",
      flexWrap: "wrap",
      gap: "0.25rem",
      margin: 0,
      padding: "1.25rem 0 0 !important",
      background: "none",
      border: "none",
    },
    footerActionText: { color: color.muted, fontSize: text.md },
    footerActionLink: {
      color: color.ink,
      fontSize: text.md,
      fontWeight: 500,
      textDecorationLine: "underline",
      textUnderlineOffset: "0.2em",
      ...ring,
    },
    footerItem: { padding: "1rem 0 0 !important", background: "none", border: "none" },
  },
};

/**
 * Clerk's French, loaded only for a French reader: it would put the first
 * view over its budget (`web/scripts/budget.ts`). Asked for once; `use` waits
 * for it under the door's Suspense.
 */
let french: Promise<typeof import("@clerk/localizations/fr-FR")> | undefined;
const loadFrench = () => {
  french ??= import("@clerk/localizations/fr-FR");
  return french;
};

/** Clerk's French, with the strings it still has only in English written by us. */
function useLocalization() {
  const locale = useLocale();
  const gaps = useI18n("auth").m.auth.clerk.gaps;
  const frFR = locale === "fr" ? use(loadFrench()).frFR : undefined;
  return useMemo(
    () =>
      !frFR
        ? undefined
        : {
            ...frFR,
            formFieldInputPlaceholder__signUpPassword: gaps.newPassword,
            formFieldInput__emailAddress_format: gaps.emailFormat,
            signIn: {
              ...frFR.signIn,
              passwordCompromised: { ...frFR.signIn?.passwordCompromised, title: gaps.passwordCompromised },
              passwordUntrusted: { ...frFR.signIn?.passwordUntrusted, title: gaps.passwordUntrusted },
            },
            unstable__errors: {
              ...frFR.unstable__errors,
              form_password_matches_identifier: gaps.passwordMatchesEmail,
              form_password_untrusted__sign_in: gaps.passwordUntrustedSignIn,
              external_account_not_found: gaps.accountNotFound,
              oauth_access_denied: gaps.accessDenied,
              too_many_requests: gaps.tooMany,
              signup_rate_limit_exceeded: gaps.tooMany,
              something_went_wrong: gaps.failed,
              ticket_expired_code: gaps.linkExpired,
              ticket_invalid_code: gaps.linkInvalid,
            },
          },
    [frFR, gaps],
  );
}

export default function ClerkDoor(props: ClerkDoorProps) {
  const localization = useLocalization();
  // Back to this door once Clerk has signed the person in (src/features/members/door-address.ts).
  const back = doorAddress(window.location.href);
  return (
    <ClerkProvider
      publishableKey={props.publishableKey}
      localization={localization}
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
