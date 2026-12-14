import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ISODate } from "@/lib/dates";
import { openBillingPortal, startCheckout } from "../../api/mutations";
import { billingQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, text } from "../../tokens.stylex";
import { Button } from "../../ui/button";
import { Notice } from "../../ui/primitives";

const styles = stylex.create({
  parts: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.75rem" },
  line: { margin: 0, fontSize: text.md, lineHeight: 1.55 },
  thanks: { fontWeight: 500 },
  small: { margin: 0, color: color.muted, fontSize: text.sm, lineHeight: 1.55 },
});

const day = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10) as ISODate;
const LONG = { day: "numeric", month: "long", year: "numeric" } as const;

/** Leaves for a page Stripe answered with: Checkout or the customer portal. */
const go = ({ url }: { url: string }) => window.location.assign(url);

/**
 * The hosted version's subscription, for an admin of a space: the trial, what
 * is paid, and Stripe's pages to subscribe or manage it. Shows nothing where
 * billing is off (a self-hosted Innkeep) and for the host's own space.
 */
export function Subscription({ thanks = false }: { thanks?: boolean }) {
  const { m, fmt } = useI18n("billing");
  const t = m.billing.subscription;
  const billing = useQuery(billingQuery).data;
  const checkout = useMutation({ ...startCheckout, onSuccess: go });
  const portal = useMutation({ ...openBillingPortal, onSuccess: go });
  if (!billing?.enabled || billing.state === "free") return null;
  const busy = checkout.isPending || portal.isPending;
  const date = (timestamp: number | null) => (timestamp ? fmt.date(day(timestamp), LONG) : "");

  return (
    <div {...stylex.props(styles.parts)}>
      {thanks && billing.state === "paid" && (
        <p role="status" {...stylex.props(styles.line, styles.thanks)}>
          {t.thanks}
        </p>
      )}
      <p {...stylex.props(styles.line)}>
        {billing.state === "trial" && t.trial(billing.daysLeft)}
        {billing.state === "paid" &&
          (billing.ending ? t.ending(date(billing.paidUntil)) : t.paid(date(billing.paidUntil)))}
        {billing.state === "expired" && t.expired}
      </p>
      {billing.state === "trial" && billing.trialEndsAt && (
        <p {...stylex.props(styles.small)}>{t.trialEnds(date(billing.trialEndsAt))}</p>
      )}
      {billing.paidThrough === "apple" && billing.state === "paid" && (
        <p {...stylex.props(styles.small)}>{t.throughApple}</p>
      )}
      {billing.state !== "paid" && (
        <Button
          variant="primary"
          disabled={busy}
          aria-busy={checkout.isPending}
          onClick={() => checkout.mutate()}
        >
          {checkout.isPending
            ? t.opening
            : t.subscribe(fmt.money(billing.price.amount, billing.price.currency))}
        </Button>
      )}
      {billing.manage && (
        <Button disabled={busy} aria-busy={portal.isPending} onClick={() => portal.mutate()}>
          {portal.isPending ? t.opening : t.manage}
        </Button>
      )}
      {(checkout.isError || portal.isError) && (
        <Notice tone="critical" role="alert">
          {t.failed}
        </Notice>
      )}
    </div>
  );
}
