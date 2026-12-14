import type { OtaChannel, Review } from "@/db/schema";

/** Review maths. Pure, so it is unit tested. */

export type ReviewStats = {
  count: number;
  /** Mean rating on the platform's own scale; null without any rated review. */
  average: number | null;
  scale: number;
  /** Reviews the host has not replied to. */
  unanswered: number;
  /** Reviews scoring under 80% of the scale: the ones worth reading first. */
  low: number;
};

const LOW_BELOW = 0.8;

export const isLow = (review: Pick<Review, "rating" | "scale">) =>
  review.rating != null && review.rating / review.scale < LOW_BELOW;

/**
 * A rating sorted into one of four bands that mean the same on both scales,
 * each platform keeping its own: Airbnb rates out of 5 stars, Booking.com
 * out of 10. Excellent is 5 stars or 9 to 10, good 4 stars or 8 to 8.9,
 * mixed 3 stars or 6 to 7.9, poor 1 to 2 stars or under 6. Mixed and poor
 * together are the lower ratings of `isLow`. Null without a rating.
 */
export const BANDS = ["excellent", "good", "mixed", "poor"] as const;
export type Band = (typeof BANDS)[number];

/** Where each band starts, as a share of the platform's scale. */
const BAND_FROM: Record<Band, number> = { excellent: 0.9, good: LOW_BELOW, mixed: 0.6, poor: 0 };

export function band(review: Pick<Review, "rating" | "scale">): Band | null {
  if (review.rating == null || review.scale <= 0) return null;
  const share = review.rating / review.scale;
  return BANDS.find((name) => share >= BAND_FROM[name] - 1e-9) ?? "poor";
}

export function reviewStats(reviews: Review[], source: OtaChannel): ReviewStats {
  const own = reviews.filter((review) => review.source === source);
  const rated = own.flatMap((review) => (review.rating == null ? [] : [review.rating]));
  return {
    count: own.length,
    average: rated.length ? rated.reduce((sum, rating) => sum + rating, 0) / rated.length : null,
    scale: own[0]?.scale ?? (source === "airbnb" ? 5 : 10),
    unanswered: own.filter((review) => !review.reply).length,
    low: own.filter(isLow).length,
  };
}

/** Newest first; a month-only date ("2026-10") sorts as the end of its month. */
export function newestFirst(reviews: Review[]): Review[] {
  const sortKey = (review: Review) => (review.reviewedOn ? review.reviewedOn.padEnd(10, "~") : "");
  return [...reviews].sort((a, b) => sortKey(b).localeCompare(sortKey(a)) || b.id - a.id);
}
