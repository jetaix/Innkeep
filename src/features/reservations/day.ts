import type { CleaningStatus, Property, Reservation } from "@/db/schema";
import type { ISODate } from "@/lib/dates";

/**
 * One day at each place: who leaves, who arrives, who stays through, and
 * whether the cleaning between two guests is done. Pure, so each case is
 * unit tested. The phone draws it as a bar from morning to night.
 */
type Stay = Pick<Reservation, "id" | "propertyId" | "kind" | "source" | "checkIn" | "checkOut" | "guestName">;
type Place = Pick<Property, "id" | "name" | "checkInTime" | "checkOutTime">;
type Planned = {
  propertyId: number;
  date: ISODate;
  status: CleaningStatus;
  cleaner: { name: string } | null;
};

export type DayGuest = Pick<Stay, "id" | "source" | "checkIn" | "checkOut"> & { guest: string | null };

export type DayPlan = {
  propertyId: number;
  name: string;
  /** "HH:MM", the place's own times. */
  checkInTime: string;
  checkOutTime: string;
  /** The guest whose stay ends today. */
  leaving: DayGuest | null;
  /** The guest whose stay begins today. */
  arriving: DayGuest | null;
  /** The guest who arrived before today and leaves after it. */
  staying: DayGuest | null;
  /** The host closed tonight, and no guest is booked on it. */
  closed: boolean;
  /** More than one stay or block holds tonight. */
  clash: boolean;
  /** Today's cleaning, when one is planned. */
  cleaning: { status: CleaningStatus; cleaner: string | null } | null;
};

const guestOf = (stay: Stay | undefined): DayGuest | null =>
  stay
    ? {
        id: stay.id,
        source: stay.source,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        guest: stay.guestName || null,
      }
    : null;

export function dayPlans(input: {
  today: ISODate;
  properties: Place[];
  /** Confirmed stays and blocks that have not ended before today. */
  stays: Stay[];
  schedule: Planned[];
}): DayPlan[] {
  const { today, properties, stays, schedule } = input;
  return properties.map((place) => {
    const here = stays.filter((stay) => stay.propertyId === place.id);
    const guests = here.filter((stay) => stay.kind === "reservation");
    const tonight = here.filter((stay) => stay.checkIn <= today && stay.checkOut > today);
    const cleaning = schedule.find((entry) => entry.propertyId === place.id && entry.date === today);
    return {
      propertyId: place.id,
      name: place.name,
      checkInTime: place.checkInTime,
      checkOutTime: place.checkOutTime,
      leaving: guestOf(guests.find((stay) => stay.checkOut === today)),
      arriving: guestOf(guests.find((stay) => stay.checkIn === today)),
      staying: guestOf(guests.find((stay) => stay.checkIn < today && stay.checkOut > today)),
      closed: tonight.length > 0 && tonight.every((stay) => stay.kind === "block"),
      clash: tonight.length > 1,
      cleaning: cleaning ? { status: cleaning.status, cleaner: cleaning.cleaner?.name ?? null } : null,
    };
  });
}
