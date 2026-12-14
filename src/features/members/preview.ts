import { eq } from "drizzle-orm";
import { central, getDb, spaces, withData, withSpace } from "@/db";
import { getProperties, getStays } from "@/features/reservations/queries";
import { diffDays, type ISODate, today } from "@/lib/dates";
import { findInvitation } from "./mutations";

/** How many stays an invitation link shows before it is accepted. */
export const PREVIEW_STAYS = 2;

export type PreviewStay = {
  property: string;
  checkIn: ISODate;
  checkOut: ISODate;
  nights: number;
  now: boolean;
};

/**
 * What an invitation link shows before it is accepted, in the iPhone App Clip it opens: the
 * space's next guest stays, at most two, as the rental and its dates. No guest's name, no
 * amount, no platform, no closed dates: anyone holding the link sees this, so it says no more
 * than a host would tell a cleaner on the phone. Null when the link is no longer valid.
 */
export async function invitationStays(token: string, on: ISODate = today()): Promise<PreviewStay[] | null> {
  const invitation = await findInvitation(token);
  if (!invitation) return null;
  const space = await central(() =>
    getDb()
      .select({ id: spaces.id, store: spaces.store })
      .from(spaces)
      .where(eq(spaces.id, invitation.spaceId))
      .then((rows) => rows[0]),
  );
  if (!space) return null;
  return withData("real", () =>
    withSpace(space, async () => {
      const places = await getProperties();
      const name = (id: number) => places.find((place) => place.id === id)?.name ?? "";
      return (await getStays(on))
        .filter((stay) => stay.kind === "reservation" && stay.checkOut > on)
        .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
        .slice(0, PREVIEW_STAYS)
        .map((stay) => ({
          property: name(stay.propertyId),
          checkIn: stay.checkIn,
          checkOut: stay.checkOut,
          nights: diffDays(stay.checkIn, stay.checkOut),
          now: stay.checkIn <= on,
        }));
    }),
  );
}
