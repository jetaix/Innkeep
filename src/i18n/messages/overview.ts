/** The Overview page: today's line, the four figures, the two lists and the welcome shown before any property exists. */
const en = {
  title: "Overview",
  today: {
    /** "Thursday 19 November. Ana arrives; 2 stays in progress." */
    description: (date: string, events: string[]) =>
      `${date}. ${events.length > 0 ? `${events.join("; ")}.` : "No arrivals or departures today."}`,
    arrive: (names: string, count: number) => `${names} ${count > 1 ? "arrive" : "arrives"}`,
    leave: (names: string, count: number) => `${names} ${count > 1 ? "leave" : "leaves"}`,
    inProgress: (count: number) => `${count} ${count > 1 ? "stays" : "stay"} in progress`,
    /** On a day with nothing on: the next arrival, so the line always says what comes. */
    next: (who: string, date: string) => `Next arrival: ${who}, ${date}`,
    /** The same, when what comes next is a period Booking.com's calendar closes. */
    nextClosed: (source: string, date: string) => `Next on ${source}: closed from ${date}`,
  },
  /** The strip of thirty nights, from today or a later window; `row` is what a screen reader hears for one property. */
  fortnight: {
    title: "The next 30 nights",
    /** A later window's title: its first and last night. "Jan 17 – Feb 15". */
    range: (from: string, to: string) => `${from} – ${to}`,
    previous: "Previous 30 nights",
    next: "Next 30 nights",
    today: "Today",
    row: (property: string, parts: string[]) => `${property}: ${parts.join("; ")}.`,
    stay: (guest: string, source: string, from: string, to: string) =>
      `${guest}, ${source}, ${from} to ${to}`,
    guest: "A guest",
    blocked: (from: string, to: string) => `closed from ${from} to ${to}`,
    free: "free for these 30 nights",
    clash: (nights: number) => `${nights} night${nights === 1 ? "" : "s"} booked twice`,
    legendBlocked: "Closed",
    legendClash: "Booked twice",
  },
  stats: {
    netRevenue: (month: string) => `Net revenue, ${month}`,
    /** Under the net figure: what the stays bring in, minus the month's costs. "€2,400 gross − €600 costs". */
    grossMinusCosts: (gross: string, charges: string) => `${gross} gross − ${charges} costs`,
    arrivalsBooked: (count: number) => `${count} arrival${count === 1 ? "" : "s"} booked so far`,
    occupancy: "Occupancy rate",
    /** "Next 6 months · 2 properties". */
    occupancyOver: (months: number, properties: number) =>
      `${months === 1 ? "Next month" : `Next ${months} months`} · ${properties} propert${properties === 1 ? "y" : "ies"}`,
    occupancyPeriod: "Period",
    /** The picker's choices: short on screen, in full when read aloud. */
    months: (months: number) => `${months} month${months === 1 ? "" : "s"}`,
    monthsShort: (months: number) => `${months} mo`,
    needsAttention: "Needs attention",
    moreIdeas: (count: number) => `${count} more ideas to consider`,
  },
  reservations: {
    title: "Next reservations",
    all: "All reservations",
    empty: "Nothing booked yet. New bookings appear here after the next sync.",
  },
  suggestions: {
    title: "Suggestions",
    all: (count: number) => `All ${count}`,
    empty: "Nothing to fix right now.",
  },
  welcome: {
    title: "Welcome to Innkeep",
    addProperty: "Add a property",
    loadSample: "Load sample data",
    body: "Add a property and paste its Airbnb and Booking.com calendar links. Innkeep imports your bookings, keeps both platforms in step and starts estimating revenue. Or load three sample properties to look around first.",
  },
};

const fr: typeof en = {
  title: "Vue d’ensemble",
  today: {
    description: (date, events) =>
      `${date.charAt(0).toUpperCase()}${date.slice(1)}. ${
        events.length > 0 ? `${events.join(" ; ")}.` : "Aucune arrivée ni départ aujourd’hui."
      }`,
    arrive: (names, count) => `${names} ${count > 1 ? "arrivent" : "arrive"}`,
    leave: (names, count) => `${names} ${count > 1 ? "partent" : "part"}`,
    inProgress: (count) => `${count} séjour${count > 1 ? "s" : ""} en cours`,
    next: (who, date) => `Prochaine arrivée : ${who}, ${date}`,
    nextClosed: (source, date) => `Ensuite sur ${source} : fermé à partir du ${date}`,
  },
  fortnight: {
    title: "Les 30 prochaines nuits",
    range: (from, to) => `Du ${from} au ${to}`,
    previous: "30 nuits précédentes",
    next: "30 nuits suivantes",
    today: "Aujourd’hui",
    row: (property, parts) => `${property} : ${parts.join(" ; ")}.`,
    stay: (guest, source, from, to) => `${guest}, ${source}, du ${from} au ${to}`,
    guest: "Un voyageur",
    blocked: (from, to) => `bloqué du ${from} au ${to}`,
    free: "libre sur ces 30 nuits",
    clash: (nights) => `${nights} nuit${nights > 1 ? "s" : ""} réservée${nights > 1 ? "s" : ""} deux fois`,
    legendBlocked: "Bloqué",
    legendClash: "Réservé deux fois",
  },
  stats: {
    netRevenue: (month) => `Revenus nets, ${month}`,
    grossMinusCosts: (gross, charges) => `${gross} brut − ${charges} de charges`,
    arrivalsBooked: (count) =>
      `${count} arrivée${count > 1 ? "s" : ""} réservée${count > 1 ? "s" : ""} à ce jour`,
    occupancy: "Taux d’occupation",
    occupancyOver: (months, properties) =>
      `${months === 1 ? "Le mois à venir" : `Les ${months} prochains mois`} · ${properties} logement${properties > 1 ? "s" : ""}`,
    occupancyPeriod: "Période",
    months: (months) => `${months} mois`,
    monthsShort: (months) => `${months} mois`,
    needsAttention: "À traiter",
    moreIdeas: (count) => `${count} autre${count > 1 ? "s" : ""} idée${count > 1 ? "s" : ""} à étudier`,
  },
  reservations: {
    title: "Prochaines réservations",
    all: "Toutes les réservations",
    empty:
      "Aucune réservation pour l’instant. Les nouvelles apparaissent ici après la prochaine synchronisation.",
  },
  suggestions: {
    title: "Suggestions",
    all: (count) => `Tout voir (${count})`,
    empty: "Rien à corriger pour l’instant.",
  },
  welcome: {
    title: "Bienvenue dans Innkeep",
    addProperty: "Ajouter un logement",
    loadSample: "Charger des données d’exemple",
    body: "Ajoutez un logement et collez ses liens de calendrier Airbnb et Booking.com. Innkeep importe vos réservations, garde les deux plateformes à jour et commence à estimer vos revenus. Vous pouvez aussi charger trois logements d’exemple pour faire le tour.",
  },
};

export const overview = { en, fr };
