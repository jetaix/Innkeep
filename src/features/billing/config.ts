/**
 * Billing is on only where Stripe is set up: the hosted Innkeep. A
 * self-hosted one sets none of these and never sees a price or a paywall.
 *
 * - `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` (the monthly price, 10 € VAT included; pages show its amount and currency), `STRIPE_WEBHOOK_SECRET`
 * - `REVENUECAT_API_KEY` (the iOS app's public key, `appl_…`), `REVENUECAT_WEBHOOK_AUTH`,
 *   `REVENUECAT_ENTITLEMENT` (default `hosted`)
 * - `REVENUECAT_STRIPE_API_KEY` (optional, the public key of RevenueCat's Stripe app, `strp_…`):
 *   every web subscription is also sent to RevenueCat, so both stores show in one dashboard
 */
export const billingEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);

export const stripeKey = () => process.env.STRIPE_SECRET_KEY ?? "";
export const stripePrice = () => process.env.STRIPE_PRICE_ID ?? "";
export const stripeWebhookSecret = () => process.env.STRIPE_WEBHOOK_SECRET ?? "";

export const revenueCatKey = () => process.env.REVENUECAT_API_KEY ?? "";
export const revenueCatWebhookAuth = () => process.env.REVENUECAT_WEBHOOK_AUTH ?? "";
export const revenueCatStripeKey = () => process.env.REVENUECAT_STRIPE_API_KEY?.trim() ?? "";
export const revenueCatEntitlement = () => process.env.REVENUECAT_ENTITLEMENT?.trim() || "hosted";

/** The id the iPhone app and RevenueCat know a space by. */
export const appUserId = (spaceId: number) => `innkeep-space-${spaceId}`;
export const spaceOfAppUser = (id: unknown): number | null => {
  const match = typeof id === "string" ? id.match(/^innkeep-space-(\d{1,10})$/) : null;
  return match ? Number(match[1]) : null;
};
