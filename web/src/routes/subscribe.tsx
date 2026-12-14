import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Suspense } from "react";
import { WEB_PRICE } from "@/features/billing/rules";
import { startCheckout } from "../api/mutations";
import { billingQuery, sessionQuery } from "../api/queries";
import { Door, Doorway, doorStyles } from "../features/auth/door";
import { signOutStyles, useSignOut } from "../features/auth/sign-out";
import { loadMessages, useI18n } from "../i18n";
import { Button } from "../ui/button";
import { Loading, Notice } from "../ui/primitives";
import { Spinner } from "../ui/spinner";

/**
 * The hosted version once the free trial is over and nothing is paid: every
 * page of the dashboard leads here (see `_app.tsx`), and the API refuses the
 * rest with 402 until a store says the space is paid.
 */
export const Route = createFileRoute("/subscribe")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.ensureQueryData(sessionQuery);
    if (!session.signedIn) throw redirect({ to: "/login" });
    const billing = await queryClient.fetchQuery(billingQuery).catch(() => null);
    if (billing && billing.state !== "expired") throw redirect({ to: "/overview" });
  },
  loader: () => {
    void loadMessages("billing");
  },
  component: () => (
    <Doorway>
      <Suspense fallback={<Loading />}>
        <SubscribePage />
      </Suspense>
    </Doorway>
  ),
});

function SubscribePage() {
  const { m, fmt } = useI18n("billing");
  const t = m.billing;
  const { role } = useSuspenseQuery(sessionQuery).data;
  // What Checkout will charge, from Stripe; the usual price until the server has answered.
  const price = useQuery(billingQuery).data?.price ?? WEB_PRICE;
  const amount = fmt.money(price.amount, price.currency);
  const checkout = useMutation({ ...startCheckout, onSuccess: ({ url }) => window.location.assign(url) });
  const leave = useSignOut();
  return (
    <>
      <title>{`${t.paywall.title} · Innkeep`}</title>
      <Door title={t.paywall.title} intro={t.paywall.intro}>
        <div {...stylex.props(doorStyles.form)}>
          {role === "admin" ? (
            <>
              <Button
                variant="primary"
                size="lg"
                disabled={checkout.isPending}
                aria-busy={checkout.isPending}
                onClick={() => checkout.mutate()}
              >
                {checkout.isPending ? t.subscription.opening : t.subscription.subscribe(amount)}
              </Button>
              {checkout.isError && (
                <Notice tone="critical" role="alert" xstyle={doorStyles.wide}>
                  {t.subscription.failed}
                </Notice>
              )}
            </>
          ) : (
            <Notice tone="warn" role="note" xstyle={doorStyles.wide}>
              {t.paywall.adminOnly}
            </Notice>
          )}
          <Button
            size="lg"
            disabled={leave.isPending}
            aria-busy={leave.isPending}
            onClick={() => leave.mutate()}
            xstyle={leave.isPending && signOutStyles.busy}
          >
            {leave.isPending && <Spinner />}
            {leave.isPending ? m.common.account.signingOut : t.paywall.signOut}
          </Button>
        </div>
        <p {...stylex.props(doorStyles.other)}>
          {t.paywall.price(amount)}{" "}
          <Link to="/plans" {...stylex.props(doorStyles.link)}>
            {t.paywall.pricing}
          </Link>
        </p>
      </Door>
    </>
  );
}
