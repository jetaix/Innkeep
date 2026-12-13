import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, properties, similarSearches } from "@/db";
import { today } from "@/lib/dates";
import { InvalidInput, isoDate, parse } from "@/lib/form";
import { stayProblem } from "./compute";

/** Changes to the searches a property is compared with. Called by the API; no framework in here. */
const stay = z.object({ checkIn: isoDate, checkOut: isoDate });

/**
 * Notes that the host is about to open a search for this stay, so the results
 * the extension sends next are known to be for this property. Asking again
 * for the same stay keeps what was read until a new reading replaces it.
 */
export async function requestSearch(propertyId: number, input: unknown) {
  const { checkIn, checkOut } = parse(stay, input);
  if (stayProblem(checkIn, checkOut, today()))
    throw new InvalidInput(checkIn < today() ? "checkIn" : "checkOut");
  const db = getDb();
  const property = await db
    .select()
    .from(properties)
    .where(eq(properties.id, propertyId))
    .then((rows) => rows[0]);
  // The search is made around the address: without one there is nowhere to look.
  if (!property?.address.trim()) throw new InvalidInput("address");

  const terms = {
    guests: property.maxGuests,
    bedrooms: property.bedrooms,
    place: property.address.trim(),
    requestedAt: Date.now(),
  };
  await db
    .insert(similarSearches)
    .values({ propertyId, source: "airbnb", checkIn, checkOut, ...terms })
    .onConflictDoUpdate({
      target: [
        similarSearches.propertyId,
        similarSearches.source,
        similarSearches.checkIn,
        similarSearches.checkOut,
      ],
      set: terms,
    });
}

/** Forgets one stay's comparison, with the rentals read for it. */
export async function removeSearch(propertyId: number, searchId: number) {
  await getDb()
    .delete(similarSearches)
    .where(and(eq(similarSearches.id, searchId), eq(similarSearches.propertyId, propertyId)));
}
