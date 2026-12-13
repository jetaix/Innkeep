import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, like } from "drizzle-orm";
import { DEMO_SCHEME } from "@/channels/demo";
import { syncAll } from "@/channels/sync";
import { addDays, diffDays, today } from "@/lib/dates";
import {
  currentSpace,
  MAIN_STORE,
  aiAdvice,
  charges,
  dismissedSuggestions,
  getDb,
  listings,
  nightlyPrices,
  properties,
  reservations,
  reviews,
  similarListings,
  similarSearches,
} from "./index";
import { defaultStay } from "@/features/similar/compute";

/**
 * The secret in a property's calendar links. Outside the host's space it
 * starts with the space's number, so a link says which database to read.
 */
export function newToken(): string {
  const secret = randomBytes(18).toString("base64url");
  const space = currentSpace();
  return space && space.store !== MAIN_STORE ? `s${space.id}-${secret}` : secret;
}

const PROPERTIES = [
  {
    name: "Canal Loft",
    address: "12 Quai de Jemmapes, 75010 Paris",
    title: "Bright loft on the Canal Saint-Martin",
    description:
      "A sunny top-floor loft overlooking the canal, five minutes from République. Fully equipped kitchen, fast Wi-Fi and a quiet bedroom on the courtyard side.",
    maxGuests: 4,
    bedrooms: 1,
    bathrooms: 1,
    basePrice: 165,
    houseRules: "No smoking. No parties. Quiet after 22:00.",
  },
  {
    name: "Pine Cabin",
    address: "Chemin des Bois 4, 74400 Chamonix",
    title: "Cosy pine cabin with Mont-Blanc views",
    description:
      "Wood stove, mountain views from the terrace and ski storage. Ten minutes on foot to the Brévent lift.",
    maxGuests: 6,
    bedrooms: 3,
    bathrooms: 2,
    basePrice: 240,
    houseRules: "Pets welcome. Please take your shoes off inside.",
  },
  {
    name: "Harbour Studio",
    address: "3 Rue du Port, 13260 Cassis",
    title: "Studio two steps from the harbour",
    description: "Compact studio with a balcony above the port. Ideal for two, beach at 200 m.",
    maxGuests: 2,
    bedrooms: 1,
    bathrooms: 1,
    basePrice: 110,
    houseRules: "No smoking.",
  },
];

/** Rentals like the loft, as a search would list them: name, a night's price, rating, reviews, bedrooms. */
const SIMILAR: [string, number, number | null, number | null, number | null][] = [
  ["Studio under the roofs, Goncourt", 139, 4.71, 88, 1],
  ["Calm one-bedroom by the canal", 152, 4.83, 214, 1],
  ["Courtyard flat near République", 158, 4.64, 47, 1],
  ["Sunny flat, rue de Lancry", 171, 4.9, 132, 1],
  ["One-bedroom with a balcony", 176, 4.78, 65, null],
  ["Artist's flat, Canal Saint-Martin", 184, 4.92, 301, 1],
  ["Loft with canal view", 189, 4.88, 156, 1],
  ["Designer one-bedroom, Oberkampf", 196, 4.95, 79, null],
  ["Bright flat by the Marais", 205, 4.69, 23, 1],
  ["New flat, Jacques Bonsergent", 212, null, null, 1],
  ["Top-floor flat with terrace", 238, 4.97, 118, 1],
  ["Family flat, two bedrooms", 264, 4.8, 54, 2],
  ["Three rooms on the canal", 310, 4.86, 91, 2],
];

const GUESTS: Record<string, string[]> = {
  "1/airbnb": ["Léa Martin", "Tom Becker", "Sofia Rossi"],
  "1/booking": ["J. Novak", "Amira Haddad", "Chris Olsen"],
  "2/airbnb": ["Nina Petrova", "Marc Dubois", "Emily Clarke"],
  "2/booking": ["Hugo Lambert", "Y. Tanaka"],
  "3/airbnb": ["Paula Gómez", "Sam Wright"],
  "3/booking": ["Ines Ferreira", "Olivier Roy"],
};

/**
 * What guests wrote after their stay, as the extension reads it from each
 * platform: property (1-based), platform, first name, rating, days ago, stay,
 * title, words and, on Booking.com, what they liked less.
 */
const REVIEWS: [number, "airbnb" | "booking", string, number, number, string, string, string, string][] = [
  [
    1,
    "airbnb",
    "Léa",
    5,
    4,
    "2 nuits · voyage en couple",
    "",
    "Loft lumineux, vue superbe sur le canal et lit très confortable. Tout était impeccable, on reviendra !",
    "",
  ],
  [
    2,
    "booking",
    "Hugo",
    9.6,
    9,
    "4 nights · Family",
    "Fantastic cabin",
    "The wood stove, the view of Mont Blanc from the terrace and a ski room right by the door.",
    "The road up is steep after snowfall.",
  ],
  [
    3,
    "airbnb",
    "Paula",
    5,
    13,
    "3 nights · Couple",
    "",
    "Tiny but perfectly planned studio, two steps from the harbour. The balcony at sunset is magic.",
    "",
  ],
  [
    1,
    "booking",
    "Amira",
    9.2,
    21,
    "3 nuits · En solo",
    "Très bon séjour",
    "Emplacement idéal près de République, cuisine bien équipée, hôte très réactif.",
    "Un peu de bruit le samedi soir côté quai.",
  ],
  [
    2,
    "airbnb",
    "Emily",
    4.8,
    30,
    "5 nights · Friends",
    "",
    "Cosy, warm and spotless. Ten minutes on foot to the lift, as promised.",
    "",
  ],
  [
    1,
    "airbnb",
    "Tom",
    5,
    38,
    "2 nights · Business",
    "",
    "Fast Wi-Fi, quiet bedroom on the courtyard. Exactly what I needed for a work trip.",
    "",
  ],
];

/** True while any property still reads from a built-in sample calendar. */
export async function hasSampleData(): Promise<boolean> {
  return Boolean(
    await (await getDb())
      .select({ id: listings.id })
      .from(listings)
      .where(like(listings.icalUrl, `${DEMO_SCHEME}%`))
      .limit(1)
      .get(),
  );
}

/**
 * Deletes the sample properties with everything attached to them. If nothing
 * else is left, the sample charges and stored advice go too.
 */
export async function removeSampleData(): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const sampleIds = (
      await tx
        .select({ id: listings.propertyId })
        .from(listings)
        .where(like(listings.icalUrl, `${DEMO_SCHEME}%`))
        .all()
    ).map((row) => row.id);
    if (sampleIds.length === 0) return;
    await tx.delete(properties).where(inArray(properties.id, sampleIds)).run();
    if (!(await tx.select({ id: properties.id }).from(properties).limit(1).get())) {
      await tx.delete(charges).run();
      await tx.delete(dismissedSuggestions).run();
      await tx.delete(aiAdvice).run();
    }
  });
}

/** Fills an empty database with sample properties and bookings. */
export async function seedDemo(): Promise<void> {
  const db = getDb();
  if (await db.select({ id: properties.id }).from(properties).limit(1).get()) return;

  const ids: number[] = [];
  for (const [index, property] of PROPERTIES.entries()) {
    const row = await db
      .insert(properties)
      .values({ ...property, icalToken: newToken(), createdAt: Date.now() + index })
      .returning({ id: properties.id })
      .get();
    for (const channel of ["airbnb", "booking"] as const) {
      await db
        .insert(listings)
        .values({
          propertyId: row.id,
          channel,
          icalUrl: `demo://${channel}/${index + 1}`,
          titleOverride:
            channel === "booking" && index === 0 ? "Canal Saint-Martin Loft – Top floor, canal view" : "",
        })
        .run();
    }
    ids.push(row.id);
  }

  await syncAll();

  // iCal feeds never carry guest names, so hosts add them by hand. Do the same here.
  for (const [index, propertyId] of ids.entries()) {
    for (const channel of ["airbnb", "booking"] as const) {
      const names = GUESTS[`${index + 1}/${channel}`] ?? [];
      const rows = await db
        .select({ id: reservations.id, checkIn: reservations.checkIn, checkOut: reservations.checkOut })
        .from(reservations)
        .where(
          and(
            eq(reservations.propertyId, propertyId),
            eq(reservations.source, channel),
            // Booking.com stays arrive as closed dates until the extension confirms them.
            channel === "booking" ? undefined : eq(reservations.kind, "reservation"),
          ),
        )
        .orderBy(asc(reservations.checkIn))
        .all();
      for (const [i, row] of rows.entries()) {
        // Leave the last stay of each feed untouched, as a freshly imported booking looks.
        if (!names[i] || i === rows.length - 1) continue;
        const nights = diffDays(row.checkIn, row.checkOut);
        await db
          .update(reservations)
          .set({
            // What the browser extension would add from the reservations page.
            kind: "reservation",
            externalCode: channel === "booking" ? `50000${propertyId}${i}0000` : null,
            guestName: names[i],
            // Hosts copy the payout from the platform; vary it a little around the nightly rate.
            amount:
              i % 2 === 0 ? Math.round(PROPERTIES[index].basePrice * nights * (0.92 + i * 0.07)) * 100 : null,
          })
          .where(eq(reservations.id, row.id))
          .run();
      }
    }
  }

  const now = today();
  await db
    .insert(reservations)
    .values([
      {
        propertyId: ids[1],
        source: "direct",
        kind: "block",
        checkIn: addDays(now, 14),
        checkOut: addDays(now, 17),
        notes: "Chimney sweep and deep clean",
        createdAt: Date.now(),
      },
      {
        propertyId: ids[2],
        source: "direct",
        kind: "reservation",
        guestName: "Claire Fontaine",
        checkIn: addDays(now, 15),
        checkOut: addDays(now, 19),
        notes: "Returning guest, paid by bank transfer",
        amount: 40_000,
        createdAt: Date.now(),
      },
    ])
    .run();

  // What the extension would have read from an Airbnb search around the loft, for a weekend ahead.
  const weekend = defaultStay(now);
  const search = await db
    .insert(similarSearches)
    .values({
      propertyId: ids[0],
      source: "airbnb",
      ...weekend,
      guests: PROPERTIES[0].maxGuests,
      bedrooms: PROPERTIES[0].bedrooms,
      place: PROPERTIES[0].address,
      requestedAt: Date.now(),
      readAt: Date.now(),
    })
    .returning({ id: similarSearches.id })
    .get();
  await db
    .insert(similarListings)
    .values(
      SIMILAR.map(([name, nightly, rating, reviews, bedrooms], index) => ({
        searchId: search.id,
        externalId: String(48_210_000 + index * 7919),
        title: "Apartment in Paris",
        name,
        total: nightly * 2 * 100,
        original: index === 3 ? Math.round(nightly * 2 * 1.15) * 100 : null,
        rating,
        reviews,
        bedrooms,
        position: ((index * 5) % SIMILAR.length) + 1,
        seenAt: Date.now(),
      })),
    )
    .run();

  // What the extension reads from each platform's calendar: a price for each free night of the next three months.
  const seen = Date.now();
  const prices: (typeof nightlyPrices.$inferInsert)[] = [];
  for (const [index, propertyId] of ids.entries()) {
    const taken = await db
      .select({ checkIn: reservations.checkIn, checkOut: reservations.checkOut })
      .from(reservations)
      .where(eq(reservations.propertyId, propertyId))
      .all();
    for (let offset = 0; offset < 90; offset++) {
      const date = addDays(now, offset);
      if (taken.some((stay) => stay.checkIn <= date && date < stay.checkOut)) continue;
      const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
      const weekend = weekday === 5 || weekday === 6;
      // Airbnb's Smart Pricing moves a little from night to night; Booking.com's rate plan only on weekends.
      const base = PROPERTIES[index].basePrice;
      const airbnb = Math.round(base * (weekend ? 1.18 : 1) + ((offset * 7) % 11) - 5);
      const booking = Math.round((base * (weekend ? 1.25 : 1.1)) / 5) * 5;
      prices.push(
        { propertyId, source: "airbnb", plan: "", date, amount: airbnb * 100, seenAt: seen },
        { propertyId, source: "booking", plan: "Standard Rate", date, amount: booking * 100, seenAt: seen },
      );
    }
  }
  if (prices.length) await db.insert(nightlyPrices).values(prices).run();

  await db
    .insert(reviews)
    .values(
      REVIEWS.map(([place, source, author, rating, daysAgo, stay, title, body, negative], index) => ({
        propertyId: ids[place - 1],
        source,
        externalKey: `demo-${index + 1}`,
        author,
        rating,
        scale: source === "booking" ? 10 : 5,
        reviewedOn: addDays(now, -daysAgo),
        stay,
        title,
        body,
        negative,
        seenAt: seen,
      })),
    )
    .run();

  const yearStart = `${now.slice(0, 4)}-01-01`;
  const charge = { propertyId: null, appliesTo: "all" as const, startsOn: yearStart, createdAt: Date.now() };
  await db
    .insert(charges)
    .values([
      { ...charge, label: "Cleaning", category: "cleaning", frequency: "per_stay", amount: 5_500 },
      {
        ...charge,
        label: "Booking.com commission",
        category: "commission",
        frequency: "percent",
        amount: 1_500,
        appliesTo: "booking",
      },
      {
        ...charge,
        label: "Airbnb host fee",
        category: "commission",
        frequency: "percent",
        amount: 300,
        appliesTo: "airbnb",
      },
      { ...charge, label: "Internet", category: "utilities", frequency: "monthly", amount: 3_500 },
      { ...charge, label: "Home insurance", category: "subscription", frequency: "yearly", amount: 42_000 },
      {
        ...charge,
        label: "Boiler service",
        category: "maintenance",
        frequency: "once",
        amount: 18_000,
        propertyId: ids[1],
        startsOn: addDays(now, -2),
      },
    ])
    .run();
}
