// The web build sells nothing: the hosted plan is bought on innkeep.club with Stripe.
export async function purchasesStatus() {
  return { available: false, canMakePayments: false, storefront: null };
}
export async function unfinishedPurchases() {
  return [];
}
export async function getDetails() {
  return [];
}
export async function purchase() {
  throw new DOMException("The App Store is the phone's", "NotSupportedError");
}
export async function restorePurchases() {
  return [];
}
export async function acknowledge() {
  return false;
}
