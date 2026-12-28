// A browser has no App Store rating prompt.
export async function storeReviewStatus() {
  return { available: false };
}
export async function requestReview() {
  return false;
}
