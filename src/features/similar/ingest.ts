import "server-only";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, similarListings, similarSearches } from "@/db";

/** After this long, a new reading of a search replaces the last one instead of adding to it. */
const SAME_VISIT_MS = 6 * 3_600_000;

/**
 * The rentals a platform's search showed for one stay, sent by the browser
 * extension. Only kept for a search the host opened from a property's page:
 * that is how Innkeep knows which property the results are for.
 */
export const similarSchema = z.object({
  source: z.literal("airbnb"),
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  rentals: z
    .array(
      z.object({
        listingId: z
          .string()
          .trim()
          .regex(/^\d{3,25}$/),
        title: z.string().trim().max(160).default(""),
        name: z.string().trim().max(160).default(""),
        /** Minor units (cents), for the whole stay. */
        total: z.number().int().min(1).max(1_000_000_000),
        original: z.number().int().min(1).max(1_000_000_000).nullish(),
        rating: z.number().min(0).max(5).nullish(),
        reviews: z.number().int().min(0).max(1_000_000).nullish(),
        bedrooms: z.number().int().min(0).max(50).nullish(),
        position: z.number().int().min(1).max(2000),
      }),
    )
    .min(1)
    .max(400),
});

export type SimilarResult = { ok: true; saved: number; propertyId: number } | { ok: false; error: string };

export async function ingestSimilar(input: z.input<typeof similarSchema>): Promise<SimilarResult> {
  const sent = similarSchema.parse(input);
  const db = getDb();
  // Two properties may have been compared for the same dates: the one asked for last is the one on screen.
  const search = await db
    .select()
    .from(similarSearches)
    .where(
      and(
        eq(similarSearches.source, sent.source),
        eq(similarSearches.checkIn, sent.checkIn),
        eq(similarSearches.checkOut, sent.checkOut),
      ),
    )
    .orderBy(desc(similarSearches.requestedAt))
    .then((rows) => rows[0]);
  if (!search) {
    return {
      ok: false,
      error: "Innkeep did not ask for this search. Open it from a property's page, under Similar rentals.",
    };
  }

  const seenAt = Date.now();
  await db.transaction(async (tx) => {
    await tx
      .delete(similarListings)
      .where(
        and(eq(similarListings.searchId, search.id), lt(similarListings.seenAt, seenAt - SAME_VISIT_MS)),
      );
    for (const rental of sent.rentals) {
      const values = {
        title: rental.title,
        name: rental.name,
        total: rental.total,
        original: rental.original ?? null,
        rating: rental.rating ?? null,
        reviews: rental.reviews ?? null,
        bedrooms: rental.bedrooms ?? null,
        position: rental.position,
        seenAt,
      };
      await tx
        .insert(similarListings)
        .values({ searchId: search.id, externalId: rental.listingId, ...values })
        .onConflictDoUpdate({ target: [similarListings.searchId, similarListings.externalId], set: values });
    }
    await tx.update(similarSearches).set({ readAt: seenAt }).where(eq(similarSearches.id, search.id));
  });

  const kept = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(similarListings)
    .where(eq(similarListings.searchId, search.id))
    .then((rows) => rows[0]);
  return { ok: true, saved: kept?.count ?? sent.rentals.length, propertyId: search.propertyId };
}
