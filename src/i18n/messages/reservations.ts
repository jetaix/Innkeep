/** The Reservations page, the stay rows it shares with the Overview, and the "update from" buttons. */
const en = {
  title: "Reservations",
  description:
    "Every stay across your channels, with where they come from: upcoming, the past year and the cancelled ones.",
  addBooking: "Add a booking",
  empty: {
    title: "No upcoming reservations",
    body: "Bookings appear here once a calendar is connected and synced. You can also add a direct booking yourself.",
  },
  overview: {
    title: "At a glance",
    past: "Last 12 months",
    upcoming: "Booked ahead",
    stays: "Reservations",
    revenue: "Revenue",
    potential: "Potential revenue",
    /** Under a revenue figure: "of which €1,200 estimated". */
    estimated: (amount: string) => `of which ${amount} estimated from the nightly rate`,
    fees: "Platform fees",
    feesNote: "already taken out of the revenue",
    feesUnknown: "Not known yet",
    costs: "Your costs",
    noCosts: "None entered.",
    addCosts: "Add them on Revenue",
    net: "Net",
    profitable: "Profitable",
    loss: "At a loss",
  },
  tabs: {
    label: "Reservations to show",
    upcoming: "Upcoming",
    past: "Past",
    cancelled: "Cancelled",
    noneUpcoming: "No upcoming reservation yet.",
    nonePast: "No reservation in the last 12 months.",
  },
  platforms: {
    title: "By platform",
    hint: "The last 12 months and everything booked ahead.",
    share: "Share of reservations",
    /** Read aloud for one platform: "Airbnb: 62% of reservations, 18 stays". */
    shareLabel: (name: string, percent: string, stays: number): string =>
      `${name}: ${percent} of reservations, ${stays} stay${stays === 1 ? "" : "s"}`,
    nights: "Average nights per reservation",
    /** "3.4 nights": the number already written the reader's way. */
    averageNights: (formatted: string, value: number): string =>
      `${formatted} night${value === 1 ? "" : "s"}`,
    /** Read aloud: "Airbnb: 3.4 nights per reservation on average". */
    nightsLabel: (name: string, nights: string): string => `${name}: ${nights} per reservation on average`,
    all: "All platforms",
  },
  view: {
    label: "View",
    list: "List",
    months: "By month",
  },
  months: {
    upcoming: "This month and ahead",
    past: "Earlier months",
    /** "67% booked" */
    booked: (percent: string): string => `${percent} booked`,
    full: "Fully booked",
    /** "20 of 30 nights" */
    nights: (booked: number, available: number): string => `${booked} of ${available} nights`,
    occupancy: "Share of nights booked",
    none: "No reservation this month.",
  },
  chart: {
    title: "Reservations and nights per month",
    hint: "A reservation counts in the month the guest arrives; its nights in the months they fall in.",
    reservations: "Reservations",
    nights: "Nights booked",
    /** Read aloud for one point: "November 2026: 5 reservations". */
    point: (month: string, count: number): string =>
      `${month}: ${count} reservation${count === 1 ? "" : "s"}`,
    /** Read aloud for one point: "November 2026: 12 nights booked". */
    nightsPoint: (month: string, nights: number): string =>
      `${month}: ${nights} night${nights === 1 ? "" : "s"} booked`,
    /** Legend of the dashed part of the line. */
    upcoming: "This month and ahead: bookings still coming in",
  },
  details: {
    /** The panel a row opens, and what closes it when clicked beside it. */
    close: "Close the reservation",
    calendar: "See it in the calendar",
  },
  groups: {
    now: "Staying now",
    week: "Arriving in the next 7 days",
    later: "Later",
    past: "Past 12 months",
    cancelled: "Cancelled",
  },
  cancelledNote: "Kept for the record. They free their dates and count in no total.",
  estimateNote:
    "Amounts marked ≈ are estimated from the nightly rate because calendar feeds carry no prices. Open a reservation to enter the real payout.",
  row: {
    ended: "Ended",
    cancelled: "Cancelled",
    arrivesToday: "Arrives today",
    stayingNow: "Staying now",
    arrivesTomorrow: "Arrives tomorrow",
    inDays: (days: number) => `In ${days} days`,
    guestMissing: "Guest name missing",
    /** A period Booking.com's calendar link closes: a booking, or dates the host closed. */
    closed: (source: string) => `Closed on ${source}`,
    doubleBooking: "Double booking",
    /** "2 Nov to 23 Jan" */
    range: (from: string, to: string) => `${from} to ${to}`,
    estimated: "Estimated from the nightly rate",
    entered: "Payout you entered",
  },
  refresh: {
    label: "Update reservations from the platforms",
    from: "Update reservations from",
    hint: "Opens your reservations page. The Innkeep extension reads it and closes the tab.",
  },
};

const fr: typeof en = {
  title: "Réservations",
  description:
    "Tous les séjours de vos plateformes et leur provenance : à venir, sur l’année écoulée et annulés.",
  addBooking: "Ajouter une réservation",
  empty: {
    title: "Aucune réservation à venir",
    body: "Les réservations apparaissent ici dès qu’un calendrier est connecté et synchronisé. Vous pouvez aussi ajouter vous-même une réservation en direct.",
  },
  overview: {
    title: "En un coup d’œil",
    past: "12 derniers mois",
    upcoming: "À venir",
    stays: "Réservations",
    revenue: "Revenus",
    potential: "Revenu potentiel",
    estimated: (amount) => `dont ${amount} estimés d’après le prix par nuit`,
    fees: "Frais des plateformes",
    feesNote: "déjà déduits des revenus",
    feesUnknown: "Pas encore connus",
    costs: "Vos charges",
    noCosts: "Aucune saisie.",
    addCosts: "Ajoutez-les dans Revenus",
    net: "Net",
    profitable: "Rentable",
    loss: "À perte",
  },
  tabs: {
    label: "Réservations à afficher",
    upcoming: "À venir",
    past: "Passées",
    cancelled: "Annulées",
    noneUpcoming: "Aucune réservation à venir pour l’instant.",
    nonePast: "Aucune réservation sur les 12 derniers mois.",
  },
  platforms: {
    title: "Par plateforme",
    hint: "Les 12 derniers mois et tout ce qui est déjà réservé.",
    share: "Part des réservations",
    shareLabel: (name, percent, stays) =>
      `${name} : ${percent} des réservations, ${stays} séjour${stays > 1 ? "s" : ""}`,
    nights: "Durée moyenne d’un séjour",
    // En français, le pluriel commence à 2 : « 1,5 nuit ».
    averageNights: (formatted, value) => `${formatted} nuit${value >= 2 ? "s" : ""}`,
    nightsLabel: (name, nights) => `${name} : ${nights} en moyenne par réservation`,
    all: "Toutes plateformes",
  },
  view: {
    label: "Vue",
    list: "Liste",
    months: "Par mois",
  },
  months: {
    upcoming: "Ce mois-ci et les suivants",
    past: "Mois précédents",
    booked: (percent) => `Rempli à ${percent}`,
    full: "Complet",
    nights: (booked, available) => `${booked} nuits sur ${available}`,
    occupancy: "Part des nuits réservées",
    none: "Aucune réservation ce mois-ci.",
  },
  chart: {
    title: "Réservations et nuits par mois",
    hint: "Une réservation compte dans le mois d’arrivée du voyageur ; ses nuits dans les mois où elles tombent.",
    reservations: "Réservations",
    nights: "Nuits réservées",
    point: (month, count) => `${month} : ${count} réservation${count > 1 ? "s" : ""}`,
    nightsPoint: (month, nights) =>
      `${month} : ${nights} nuit${nights > 1 ? "s" : ""} réservée${nights > 1 ? "s" : ""}`,
    upcoming: "Ce mois-ci et après : d’autres réservations peuvent encore arriver",
  },
  details: {
    close: "Fermer",
    calendar: "Voir dans le calendrier",
  },
  groups: {
    now: "En cours",
    week: "Arrivées dans les 7 prochains jours",
    later: "Plus tard",
    past: "12 derniers mois",
    cancelled: "Annulées",
  },
  cancelledNote: "Conservées pour mémoire. Leurs dates sont libres et elles ne comptent dans aucun total.",
  estimateNote:
    "Les montants marqués ≈ sont estimés à partir du tarif par nuit, car les calendriers ne contiennent aucun prix. Ouvrez une réservation pour saisir le versement réel.",
  row: {
    ended: "Terminée",
    cancelled: "Annulée",
    arrivesToday: "Arrive aujourd’hui",
    stayingNow: "En cours",
    arrivesTomorrow: "Arrive demain",
    inDays: (days) => `Dans ${days} jours`,
    guestMissing: "Nom du voyageur manquant",
    closed: (source) => `Fermé sur ${source}`,
    doubleBooking: "Double réservation",
    range: (from, to) => `${from} au ${to}`,
    estimated: "Estimé à partir du tarif par nuit",
    entered: "Versement que vous avez saisi",
  },
  refresh: {
    label: "Mettre à jour les réservations depuis les plateformes",
    from: "Mettre à jour les réservations depuis",
    hint: "Ouvre votre page de réservations. L’extension Innkeep la lit puis ferme l’onglet.",
  },
};

export const reservations = { en, fr };
