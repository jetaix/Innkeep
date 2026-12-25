/** The browser notifications the extension shows when a stay appears, moves or is cancelled. */
const en = {
  title: {
    new: (channel: string) => `New reservation on ${channel}`,
    cancelled: (channel: string) => `Reservation cancelled on ${channel}`,
    changed: (channel: string) => `Reservation changed on ${channel}`,
  },
  /** Booking.com's calendar cannot tell a booking from dates the host closed. */
  unsure: {
    new: (channel: string) => `Dates now unavailable on ${channel}`,
    cancelled: (channel: string) => `Dates available again on ${channel}`,
    changed: (channel: string) => `Unavailable dates changed on ${channel}`,
    hint: {
      new: "A booking, or dates you blocked.",
      cancelled: "A cancellation, or dates you unblocked.",
      changed: "",
    },
  },
  dates: (from: string, to: string) => `${from} to ${to}`,
  was: (dates: string) => `was ${dates}`,
  /** One notification in place of many, when a lot changed at once. */
  many: {
    title: (count: number) => `${count} more reservation changes`,
    body: "Open Innkeep to see them.",
  },
  /** Shown once, when the host switches notifications on. */
  test: {
    title: "Notifications are on",
    body: "Innkeep will tell you here about new, changed and cancelled reservations.",
  },
  /**
   * The phone's Live Activity: the day's check-outs and check-ins, ticked off as they pass, and
   * the evening before a departure, whether its cleaning is arranged. Every word of it is written here.
   */
  live: {
    heading: "Today",
    tomorrow: "Tomorrow",
    departures: (count: number) =>
      count === 0 ? "No departure" : count === 1 ? "1 departure" : `${count} departures`,
    arrivals: (count: number) =>
      count === 0 ? "No arrival" : count === 1 ? "1 arrival" : `${count} arrivals`,
    out: "Check-out",
    in: "Check-in",
    more: (count: number) => `and ${count} more`,
    /** What is left of the day's moves. */
    left: (count: number) => (count === 0 ? "All done" : `${count} to go`),
    /** The evening before: the cleanings not yet agreed with a cleaner. */
    toArrange: (count: number) =>
      count === 0
        ? "Cleaning all set"
        : count === 1
          ? "1 cleaning to arrange"
          : `${count} cleanings to arrange`,
    cleaning: {
      confirmed: (cleaner: string) => `${cleaner} confirmed the cleaning`,
      asked: (cleaner: string) => `${cleaner} asked, no reply yet`,
      refused: (cleaner: string) => `${cleaner} said no, find someone else`,
      notAsked: (cleaner: string) => `Ask ${cleaner} to clean`,
      nobody: "No cleaner yet",
    },
  },
  /** The phone's morning summary and Sunday summary of new and cancelled reservations. */
  digest: {
    title: { daily: "Since yesterday", weekly: "Your week" },
    counts: (
      counts: { booked: number; nights: number; cancelled: number; closed: number },
      kind: "daily" | "weekly",
    ) => {
      const closed =
        counts.closed === 0
          ? ""
          : ` ${counts.closed} change${counts.closed === 1 ? "" : "s"} to unavailable dates on Booking.com.`;
      if (counts.booked === 0 && counts.cancelled === 0) {
        return (
          (kind === "daily"
            ? "No new reservation or cancellation."
            : "No new reservation or cancellation this week.") + closed
        );
      }
      const booked =
        counts.booked === 0
          ? "No new reservation"
          : `${counts.booked} new reservation${counts.booked === 1 ? "" : "s"} (${counts.nights} night${counts.nights === 1 ? "" : "s"})`;
      const cancelled =
        counts.cancelled === 0
          ? "no cancellation"
          : `${counts.cancelled} cancellation${counts.cancelled === 1 ? "" : "s"}`;
      return `${kind === "weekly" ? "This week: " : ""}${kind === "weekly" ? booked.charAt(0).toLowerCase() + booked.slice(1) : booked}, ${cancelled}.${closed}`;
    },
    booked: "New",
    cancelled: "Cancelled",
    closed: "Dates unavailable",
    opened: "Dates available again",
    leaving: (time: string) => `Check-out today ${time}`,
    arriving: (time: string) => `Check-in today ${time}`,
    staying: "Staying",
    until: (date: string) => `until ${date}`,
  },
  /** The sentence posted to the host's webhook, written to be read out loud. */
  webhook: {
    nights: (count: number) => (count === 1 ? "1 night" : `${count} nights`),
    /** "New reservation on Airbnb: Inès, 10 nights at Maison Colibri, 12 March to 22 March." */
    sentence: (said: { title: string; guest: string; nights: string; place: string; dates: string }) =>
      `${said.title}: ${said.guest ? `${said.guest}, ` : ""}${said.nights} at ${said.place}, ${said.dates}.`,
    test: "This is a test from Innkeep. New reservations will be announced here.",
  },
};

const fr: typeof en = {
  title: {
    new: (channel) => `Nouvelle réservation sur ${channel}`,
    cancelled: (channel) => `Réservation annulée sur ${channel}`,
    changed: (channel) => `Réservation modifiée sur ${channel}`,
  },
  unsure: {
    new: (channel) => `Dates désormais indisponibles sur ${channel}`,
    cancelled: (channel) => `Dates de nouveau disponibles sur ${channel}`,
    changed: (channel) => `Dates indisponibles modifiées sur ${channel}`,
    hint: {
      new: "Une réservation, ou des dates que vous avez bloquées.",
      cancelled: "Une annulation, ou des dates que vous avez débloquées.",
      changed: "",
    },
  },
  dates: (from, to) => `du ${from} au ${to}`,
  was: (dates) => `auparavant ${dates}`,
  many: {
    title: (count) => `${count} autres changements de réservation`,
    body: "Ouvrez Innkeep pour les voir.",
  },
  test: {
    title: "Les notifications sont activées",
    body: "Innkeep vous préviendra ici à chaque réservation nouvelle, modifiée ou annulée.",
  },
  live: {
    heading: "Aujourd’hui",
    tomorrow: "Demain",
    departures: (count) => (count === 0 ? "Aucun départ" : count === 1 ? "1 départ" : `${count} départs`),
    arrivals: (count) => (count === 0 ? "Aucune arrivée" : count === 1 ? "1 arrivée" : `${count} arrivées`),
    out: "Départ",
    in: "Arrivée",
    more: (count) => `et ${count} autres`,
    left: (count) => (count === 0 ? "Tout est passé" : `encore ${count}`),
    toArrange: (count) =>
      count === 0 ? "Ménage organisé" : count === 1 ? "1 ménage à organiser" : `${count} ménages à organiser`,
    cleaning: {
      confirmed: (cleaner) => `${cleaner} a confirmé le ménage`,
      asked: (cleaner) => `Demandé à ${cleaner}, sans réponse`,
      refused: (cleaner) => `${cleaner} a refusé, trouvez quelqu’un d’autre`,
      notAsked: (cleaner) => `Demander le ménage à ${cleaner}`,
      nobody: "Personne pour le ménage",
    },
  },
  digest: {
    title: { daily: "Depuis hier", weekly: "Votre semaine" },
    counts: (counts, kind) => {
      const closed =
        counts.closed === 0
          ? ""
          : ` ${counts.closed} changement${counts.closed > 1 ? "s" : ""} de dates indisponibles sur Booking.com.`;
      if (counts.booked === 0 && counts.cancelled === 0) {
        return (
          (kind === "daily"
            ? "Aucune nouvelle réservation ni annulation."
            : "Aucune nouvelle réservation ni annulation cette semaine.") + closed
        );
      }
      const booked =
        counts.booked === 0
          ? "Aucune nouvelle réservation"
          : `${counts.booked} nouvelle${counts.booked > 1 ? "s" : ""} réservation${counts.booked > 1 ? "s" : ""} (${counts.nights} nuit${counts.nights > 1 ? "s" : ""})`;
      const cancelled =
        counts.cancelled === 0
          ? "aucune annulation"
          : `${counts.cancelled} annulation${counts.cancelled > 1 ? "s" : ""}`;
      return `${kind === "weekly" ? "Cette semaine : " : ""}${kind === "weekly" ? booked.charAt(0).toLowerCase() + booked.slice(1) : booked}, ${cancelled}.${closed}`;
    },
    booked: "Nouvelle",
    cancelled: "Annulée",
    closed: "Dates indisponibles",
    opened: "Dates de nouveau disponibles",
    leaving: (time) => `Départ aujourd’hui ${time}`,
    arriving: (time) => `Arrivée aujourd’hui ${time}`,
    staying: "En cours",
    until: (date) => `jusqu’au ${date}`,
  },
  webhook: {
    nights: (count) => (count === 1 ? "1 nuit" : `${count} nuits`),
    sentence: (said) =>
      `${said.title} : ${said.guest ? `${said.guest}, ` : ""}${said.nights} à ${said.place}, ${said.dates}.`,
    test: "Test d’Innkeep : les nouvelles réservations s’afficheront ici.",
  },
};

export const notifications = { en, fr };
