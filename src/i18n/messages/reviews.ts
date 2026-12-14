/** The Reviews page: what guests wrote on each platform, their ratings and the host's replies. */
const en = {
  title: "Reviews",
  description: "What guests wrote about your place on each platform, with your replies.",
  read: {
    label: "Read reviews from the platforms",
    from: "Read reviews from",
    hint: "Opens your public listing on its reviews. The extension reads them; on Booking.com, go through the pages of the list.",
    readAt: (platform: string, ago: string) => `${platform}: read ${ago}.`,
    never: (platform: string) => `${platform}: not read yet.`,
  },
  empty: {
    title: "No reviews yet",
    body: "Press a button below: your public listing opens on its reviews, the extension reads them and they appear here.",
    noProperty: "Add a property first.",
    noLinks:
      "Innkeep does not know your public pages yet. Update your reservations, and paste your Booking.com page address on the property.",
    noExtension: "Connect the browser extension first.",
  },
  stats: {
    average: (value: string, scale: number) => `${value} out of ${scale}`,
    reviews: (n: number) => `${n} review${n === 1 ? "" : "s"}`,
    unanswered: (n: number) => `${n} without a reply`,
    low: (n: number) => `${n} lower rating${n === 1 ? "" : "s"}`,
    none: "None read yet",
    /** Beside the large figure: every rating brought to a scale of five. */
    outOf: (scale: number) => `out of ${scale}`,
    overall: (count: number) =>
      `Average of ${count} rated review${count === 1 ? "" : "s"}, both platforms brought to a scale of 5`,
    overallNone: "No rating read yet",
  },
  filters: {
    label: "Show",
    all: "All",
    unanswered: "Without a reply",
    low: "Lower ratings",
    platform: "Platform",
    both: "Both",
    rating: "Rating",
    anyRating: "Any",
    /** The same four bands on both scales: Airbnb out of 5 stars, Booking.com out of 10. */
    bands: { excellent: "Excellent", good: "Good", mixed: "Mixed", poor: "Poor" },
    /** What a band means on each platform, shown on hover and read aloud. */
    bandHint: {
      excellent: "Airbnb 5 ★, Booking.com 9 to 10",
      good: "Airbnb 4 ★, Booking.com 8 to 8.9",
      mixed: "Airbnb 3 ★, Booking.com 6 to 7.9",
      poor: "Airbnb 1 or 2 ★, Booking.com under 6",
    },
    chosenBand: (band: string, hint: string) => `${band}: ${hint}.`,
  },
  count: (shown: number, total: number) =>
    shown === total ? `${total} review${total === 1 ? "" : "s"}` : `${shown} of ${total} reviews`,
  nothing: "No review matches these filters.",
  card: {
    rating: (value: string, scale: number) => `${value} out of ${scale}`,
    noRating: "No rating",
    liked: "Liked",
    disliked: "Disliked",
    reply: "Your reply",
    noReply: "No reply yet",
    replyOn: (platform: string) => `See it on ${platform}`,
    /** The stay as the platform described it, said again in the host's language. */
    stay: {
      nights: (n: number, month: string | null) =>
        `${n} night${n === 1 ? "" : "s"}${month ? ` in ${month}` : ""}`,
      month: (month: string) => `Stayed in ${month}`,
      trips: {
        oneNight: "Stayed one night",
        fewNights: "Stayed a few nights",
        aboutWeek: "Stayed about a week",
        overWeek: "Stayed over a week",
        couple: "Couple",
        family: "Family",
        kids: "With children",
        friends: "Friends",
        group: "Group",
        solo: "Solo",
        business: "Business trip",
        pet: "With a pet",
      },
    },
  },
  note: "Reviews are read from your public listing pages. Replies are written on each platform; Innkeep cannot post them. Reviewer names are the ones shown publicly and are never sent to Claude.",
};

const fr: typeof en = {
  title: "Avis",
  description: "Ce que les voyageurs ont écrit sur votre logement sur chaque plateforme, avec vos réponses.",
  read: {
    label: "Lire les avis sur les plateformes",
    from: "Lire les avis depuis",
    hint: "Ouvre votre annonce publique sur ses avis. L’extension les lit ; sur Booking.com, parcourez les pages de la liste.",
    readAt: (platform, ago) => `${platform} : lu ${ago}.`,
    never: (platform) => `${platform} : pas encore lu.`,
  },
  empty: {
    title: "Aucun avis pour l’instant",
    body: "Choisissez une plateforme ci-dessous : votre annonce publique s’ouvre sur ses avis, l’extension les lit et ils apparaissent ici.",
    noProperty: "Ajoutez d’abord un logement.",
    noLinks:
      "Innkeep ne connaît pas encore vos pages publiques. Mettez à jour vos réservations et collez l’adresse de votre page Booking.com sur le logement.",
    noExtension: "Connectez d’abord l’extension de navigateur.",
  },
  stats: {
    average: (value, scale) => `${value} sur ${scale}`,
    reviews: (n) => `${n} avis`,
    unanswered: (n) => `${n} sans réponse`,
    low: (n) => `${n} note${n > 1 ? "s" : ""} basse${n > 1 ? "s" : ""}`,
    none: "Aucun avis lu",
    outOf: (scale) => `sur ${scale}`,
    overall: (count) =>
      `Moyenne de ${count} avis noté${count > 1 ? "s" : ""}, les deux plateformes ramenées sur 5`,
    overallNone: "Aucune note lue pour l’instant",
  },
  filters: {
    label: "Afficher",
    all: "Tous",
    unanswered: "Sans réponse",
    low: "Notes basses",
    platform: "Plateforme",
    both: "Les deux",
    rating: "Note",
    anyRating: "Toutes",
    bands: { excellent: "Excellente", good: "Bonne", mixed: "Moyenne", poor: "Faible" },
    bandHint: {
      excellent: "Airbnb 5 ★, Booking.com de 9 à 10",
      good: "Airbnb 4 ★, Booking.com de 8 à 8,9",
      mixed: "Airbnb 3 ★, Booking.com de 6 à 7,9",
      poor: "Airbnb 1 ou 2 ★, Booking.com sous 6",
    },
    chosenBand: (band, hint) => `${band} : ${hint}.`,
  },
  count: (shown, total) => (shown === total ? `${total} avis` : `${shown} avis sur ${total}`),
  nothing: "Aucun avis ne correspond à ces filtres.",
  card: {
    rating: (value, scale) => `${value} sur ${scale}`,
    noRating: "Sans note",
    liked: "A aimé",
    disliked: "N’a pas aimé",
    reply: "Votre réponse",
    noReply: "Pas encore de réponse",
    replyOn: (platform) => `Voir sur ${platform}`,
    stay: {
      nights: (n, month) => `${n} nuit${n > 1 ? "s" : ""}${month ? ` en ${month}` : ""}`,
      month: (month) => `Séjour en ${month}`,
      trips: {
        oneNight: "Une nuit",
        fewNights: "Quelques nuits",
        aboutWeek: "Environ une semaine",
        overWeek: "Plus d’une semaine",
        couple: "En couple",
        family: "En famille",
        kids: "Avec des enfants",
        friends: "Entre amis",
        group: "En groupe",
        solo: "En solo",
        business: "Voyage d’affaires",
        pet: "Avec un animal",
      },
    },
  },
  note: "Les avis sont lus sur vos pages d’annonce publiques. Les réponses s’écrivent sur chaque plateforme ; Innkeep ne peut pas les publier. Les noms sont ceux affichés publiquement et ne sont jamais envoyés à Claude.",
};

export const reviews = { en, fr };
