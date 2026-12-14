import * as stylex from "@stylexjs/stylex";
import { useMutation, useQuery } from "@tanstack/react-query";
import { WEB_PRICE } from "@/features/billing/rules";
import { startCheckout } from "../api/mutations";
import { billingQuery } from "../api/queries";
import { useI18n } from "../i18n";
import { color, text } from "../tokens.stylex";
import { buttonStyle } from "../ui/button";

const NARROW = "@media (max-width: 30rem)";

const styles = stylex.create({
  // A secondary pill that carries the primary one inside it: the count, then the way to pay.
  pill: { gap: "0.5rem", paddingInlineEnd: "0.1875rem", paddingInlineStart: "0.875rem" },
  // On a phone the count alone says it: “Free trial” goes.
  prefix: { display: { default: "inline", [NARROW]: "none" }, color: color.muted, fontWeight: 400 },
  count: { fontWeight: 600, fontVariantNumeric: "tabular-nums" },
  action: {
    display: "inline-flex",
    alignItems: "center",
    height: "1.625rem",
    paddingInline: "0.75rem",
    borderRadius: 999,
    backgroundColor: color.ink,
    color: color.inverse,
    fontSize: text.sm,
    fontWeight: 500,
  },
});

/**
 * At the top of every page, while a hosted space is on its free trial: the
 * days left, and Stripe Checkout to subscribe. Only an admin may subscribe,
 * so only an admin sees it. Nothing shows where billing is off (a
 * self-hosted Innkeep), on the host's own space (always free), or once paid.
 */
export function TrialButton() {
  const { m, fmt } = useI18n("billing");
  const t = m.billing.trialButton;
  const billing = useQuery(billingQuery).data;
  const checkout = useMutation({
    ...startCheckout,
    onSuccess: ({ url }) => window.location.assign(url),
  });
  if (!billing?.enabled || billing.state !== "trial") return null;
  const days = billing.daysLeft;
  // What Checkout will charge, from Stripe; the usual price until the server has answered.
  const price = billing.price ?? WEB_PRICE;
  return (
    <button
      type="button"
      aria-busy={checkout.isPending}
      disabled={checkout.isPending}
      // A failed attempt is said in Settings; here the button simply offers it again.
      onClick={() => checkout.mutate()}
      title={t.hint(fmt.money(price.amount, price.currency))}
      {...stylex.props(buttonStyle({ variant: "secondary" }), styles.pill)}
    >
      <span>
        <span {...stylex.props(styles.prefix)}>{t.prefix} · </span>
        <span {...stylex.props(styles.count)}>{t.left(days)}</span>
      </span>
      <span {...stylex.props(styles.action)}>{checkout.isPending ? t.opening : t.subscribe}</span>
    </button>
  );
}
