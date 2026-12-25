/** A property's price set against rentals like it, read from a platform's search. */
const en = {
  heading: "Similar rentals",
  intro:
    "Pick a stay. Innkeep opens an Airbnb search for places like yours around your address, and the extension reads what each one costs for those dates.",
  form: {
    checkIn: "Arrival",
    checkOut: "Departure",
    open: "Find on Airbnb",
    /** "around 12 rue Mercière, Lyon, for 3 guests, 1 bedroom or more" */
    terms: (place: string, guests: number, bedrooms: number): string =>
      `Whole homes around ${place}, for ${guests} guest${guests === 1 ? "" : "s"}${
        bedrooms > 0 ? `, ${bedrooms} bedroom${bedrooms === 1 ? "" : "s"} or more` : ""
      }.`,
    noAddress: "Add this property's address first: the search is made around it.",
    toDetails: "Open the details",
    noExtension: "The Innkeep extension reads the results. It is not set up yet.",
    toExtension: "Set up the extension",
    problems: {
      past: "Pick an arrival from today on.",
      order: "The departure comes after the arrival.",
      long: "Pick a stay of 30 nights or fewer.",
    },
  },
  stays: "Stays compared",
  /** "18 – 20 Dec" */
  stay: (from: string, to: string): string => `${from} – ${to}`,
  nights: (n: number): string => `${n} night${n === 1 ? "" : "s"}`,
  none: {
    title: "No stay compared yet",
    body: "Start with the weekend suggested above, or a date you are unsure how to price.",
  },
  waiting: {
    title: "Waiting for the search to be read",
    body: "Open the search and leave its tab a moment: the extension sends what it shows. Come back here once it says the rentals are in Innkeep.",
    again: "Open the search again",
  },
  yours: "Your price",
  median: "Median of similar rentals",
  perNight: "a night",
  /** "of 23 rentals" */
  ofRentals: (n: number): string => `over ${n} rental${n === 1 ? "" : "s"}`,
  basis: {
    search: (position: number | null): string =>
      position == null
        ? "As the search showed your own listing."
        : `As the search showed your own listing, in position ${position}.`,
    quote: "From what a guest was shown on your Airbnb page for this stay.",
    calendar: "From your Airbnb calendar for these nights, before any guest fee.",
    base: "From the nightly rate typed on this property. Read your Airbnb calendar for the price really on sale.",
  },
  standing: {
    below: (cheaper: number, counted: number, room: string): string =>
      `You are under most of them: only ${cheaper} of ${counted} cost less. A night could go up by about ${room} and still sit at the median.`,
    within: (cheaper: number, counted: number): string =>
      `You are priced among them: ${cheaper} of ${counted} cost less. There is no clear room to raise, and no need to lower.`,
    above: (cheaper: number, counted: number): string =>
      `You are over most of them: ${cheaper} of ${counted} cost less. Raising further is a risk unless your place offers more.`,
    few: (counted: number, needed: number): string =>
      `Only ${counted} similar rental${counted === 1 ? "" : "s"} read: at least ${needed} are needed to place your price. Open the next page of results.`,
    unpriced: "Innkeep has no price of yours for this stay.",
  },
  label: {
    below: "Room to raise",
    within: "In line",
    above: "Above most",
    few: "Too few to say",
    unpriced: "No price of yours",
  },
  chart: {
    title: "Where a night stands",
    /** For a screen reader, in place of the drawing. */
    summary: (low: string, q1: string, median: string, q3: string, high: string): string =>
      `Similar rentals cost from ${low} to ${high} a night. Half of them are between ${q1} and ${q3}; the median is ${median}.`,
    half: "Half of them",
    medianShort: "Median",
    you: "You",
    rental: (name: string, price: string): string => `${name}: ${price} a night`,
  },
  table: {
    caption: {
      nightly: { asc: "The rentals read, cheapest first", desc: "The rentals read, dearest first" },
      total: { asc: "The rentals read, cheapest stay first", desc: "The rentals read, dearest stay first" },
      rating: { asc: "The rentals read, lowest rated first", desc: "The rentals read, best rated first" },
      name: { asc: "The rentals read, A to Z", desc: "The rentals read, Z to A" },
    },
    rental: "Rental",
    rating: "Rating",
    perNight: "A night",
    stay: "The stay",
    yours: "Yours",
    otherSize: (bedrooms: number): string =>
      bedrooms === 0 ? "Studio: not counted" : `${bedrooms} bedroom${bedrooms === 1 ? "" : "s"}: not counted`,
    noRating: "New",
    reviews: (rating: string, reviews: number | null): string =>
      reviews == null ? rating : `${rating} (${reviews})`,
    was: (price: string): string => `was ${price}`,
    unnamed: "Rental on Airbnb",
  },
  /** The window a rental's name opens: what was read about it, without leaving Innkeep. */
  details: {
    forStay: (dates: string, guests: number): string => `${dates}, ${guests} guest${guests === 1 ? "" : "s"}`,
    night: "A night",
    stay: "The stay",
    rating: "Rating",
    reviews: (n: number): string => `${n} review${n === 1 ? "" : "s"}`,
    noReviews: "No reviews yet",
    more: (gap: string): string => `${gap} a night more than yours`,
    less: (gap: string): string => `${gap} a night less than yours`,
    same: "The same price a night as yours",
    ownListing: "This is your own listing, as guests see it in the search.",
    open: "View on Airbnb",
    note: "Airbnb doesn’t let other sites show its pages inside them, so the listing opens in a new tab.",
  },
  setAside: (n: number): string =>
    `${n} larger or smaller rental${n === 1 ? " is" : "s are"} listed but left out of the figures.`,
  readAt: (ago: string): string => `Read ${ago}.`,
  caveat:
    "Prices are what Airbnb showed a guest for these dates. Only places still free are listed, so busy dates show fewer and dearer ones.",
  forget: "Forget this stay",
  forgetConfirm: "Forget this comparison and the rentals read for it?",
  /** On the overview: "18 – 20 Dec: €95 a night, room to raise" */
  teaser: (stay: string, price: string, label: string): string => `${stay}: ${price} a night. ${label}.`,
  teaserNone: "Not compared with similar rentals yet.",
  teaserLink: "Compare prices",
};

const fr: typeof en = {
  heading: "Locations similaires",
  intro:
    "Choisissez un séjour. Innkeep ouvre une recherche Airbnb de logements comme le vôtre autour de votre adresse, et l’extension lit ce que coûte chacun à ces dates.",
  form: {
    checkIn: "Arrivée",
    checkOut: "Départ",
    open: "Chercher sur Airbnb",
    terms: (place, guests, bedrooms) =>
      `Logements entiers autour de ${place}, pour ${guests} voyageur${guests > 1 ? "s" : ""}${
        bedrooms > 0 ? `, ${bedrooms} chambre${bedrooms > 1 ? "s" : ""} ou plus` : ""
      }.`,
    noAddress: "Ajoutez d’abord l’adresse de ce logement : la recherche se fait autour d’elle.",
    toDetails: "Ouvrir les détails",
    noExtension: "L’extension Innkeep lit les résultats. Elle n’est pas encore installée.",
    toExtension: "Installer l’extension",
    problems: {
      past: "Choisissez une arrivée à partir d’aujourd’hui.",
      order: "La date de départ doit suivre l’arrivée.",
      long: "Choisissez un séjour de 30 nuits au plus.",
    },
  },
  stays: "Séjours comparés",
  stay: (from, to) => `${from} – ${to}`,
  nights: (n) => `${n} nuit${n > 1 ? "s" : ""}`,
  none: {
    title: "Aucun séjour comparé",
    body: "Commencez par le week-end proposé ci-dessus, ou par une date dont le prix vous fait hésiter.",
  },
  waiting: {
    title: "En attente de la lecture de la recherche",
    body: "Ouvrez la recherche et laissez son onglet un instant : l’extension envoie ce qu’elle affiche. Revenez ici quand elle indique que les locations sont dans Innkeep.",
    again: "Rouvrir la recherche",
  },
  yours: "Votre prix",
  median: "Médiane des locations similaires",
  perNight: "par nuit",
  ofRentals: (n) => `sur ${n} location${n > 1 ? "s" : ""}`,
  basis: {
    search: (position) =>
      position == null
        ? "Tel que la recherche a affiché votre annonce."
        : `Tel que la recherche a affiché votre annonce, en position ${position}.`,
    quote: "D’après ce qu’un voyageur a vu sur votre page Airbnb pour ce séjour.",
    calendar: "D’après votre calendrier Airbnb pour ces nuits, avant d’éventuels frais voyageur.",
    base: "D’après le prix par nuit saisi sur ce logement. Lisez votre calendrier Airbnb pour connaître le prix réellement proposé.",
  },
  standing: {
    below: (cheaper, counted, room) =>
      `Votre prix est plus bas que la plupart : seules ${cheaper} sur ${counted} coûtent moins. Vous pourriez augmenter la nuit d’environ ${room} tout en restant à la médiane.`,
    within: (cheaper, counted) =>
      `Votre prix est dans la moyenne : ${cheaper} sur ${counted} coûtent moins. Pas de marge nette pour augmenter, ni de raison de baisser.`,
    above: (cheaper, counted) =>
      `Votre prix est au-dessus de la plupart : ${cheaper} sur ${counted} coûtent moins. Augmenter encore est risqué, sauf si votre logement offre davantage.`,
    few: (counted, needed) =>
      `Seulement ${counted} location${counted > 1 ? "s" : ""} similaire${counted > 1 ? "s" : ""} lue${counted > 1 ? "s" : ""} : il en faut au moins ${needed} pour situer votre prix. Ouvrez la page de résultats suivante.`,
    unpriced: "Innkeep ne connaît pas votre prix pour ce séjour.",
  },
  label: {
    below: "Marge pour augmenter",
    within: "Dans la moyenne",
    above: "Au-dessus de la plupart",
    few: "Trop peu pour conclure",
    unpriced: "Votre prix est inconnu",
  },
  chart: {
    title: "Où se situe une nuit",
    summary: (low, q1, median, q3, high) =>
      `Les locations similaires coûtent de ${low} à ${high} par nuit. La moitié se situe entre ${q1} et ${q3} ; la médiane est de ${median}.`,
    half: "La moitié",
    medianShort: "Médiane",
    you: "Vous",
    rental: (name, price) => `${name} : ${price} par nuit`,
  },
  table: {
    caption: {
      nightly: {
        asc: "Les locations lues, de la moins chère à la plus chère",
        desc: "Les locations lues, de la plus chère à la moins chère",
      },
      total: {
        asc: "Les locations lues, du séjour le moins cher au plus cher",
        desc: "Les locations lues, du séjour le plus cher au moins cher",
      },
      rating: {
        asc: "Les locations lues, de la moins bien notée à la mieux notée",
        desc: "Les locations lues, de la mieux notée à la moins bien notée",
      },
      name: { asc: "Les locations lues, de A à Z", desc: "Les locations lues, de Z à A" },
    },
    rental: "Location",
    rating: "Note",
    perNight: "Par nuit",
    stay: "Le séjour",
    yours: "La vôtre",
    otherSize: (bedrooms) =>
      bedrooms === 0 ? "Studio : non comptée" : `${bedrooms} chambre${bedrooms > 1 ? "s" : ""} : non comptée`,
    noRating: "Nouveau",
    reviews: (rating, reviews) => (reviews == null ? rating : `${rating} (${reviews})`),
    was: (price) => `au lieu de ${price}`,
    unnamed: "Location sur Airbnb",
  },
  details: {
    forStay: (dates, guests) => `${dates}, ${guests} voyageur${guests > 1 ? "s" : ""}`,
    night: "La nuit",
    stay: "Le séjour",
    rating: "Note",
    reviews: (n) => `${n} avis`,
    noReviews: "Pas encore d’avis",
    more: (gap) => `${gap} de plus par nuit que la vôtre`,
    less: (gap) => `${gap} de moins par nuit que la vôtre`,
    same: "Le même prix par nuit que la vôtre",
    ownListing: "C’est votre annonce, telle que les voyageurs la voient dans la recherche.",
    open: "Voir sur Airbnb",
    note: "Airbnb n’autorise pas l’affichage de ses pages dans un autre site : l’annonce s’ouvre dans un nouvel onglet.",
  },
  setAside: (n) =>
    n > 1
      ? `${n} locations plus grandes ou plus petites sont listées mais écartées des chiffres.`
      : "1 location plus grande ou plus petite est listée mais écartée des chiffres.",
  readAt: (ago) => `Lu ${ago}.`,
  caveat:
    "Les prix sont ceux qu’Airbnb a affichés à un voyageur pour ces dates. Seuls les logements encore libres sont listés : aux dates très demandées, il en reste moins, et de plus chers.",
  forget: "Oublier ce séjour",
  forgetConfirm: "Oublier cette comparaison et les locations lues pour elle ?",
  teaser: (stay, price, label) => `${stay} : ${price} par nuit. ${label}.`,
  teaserNone: "Pas encore comparé aux locations similaires.",
  teaserLink: "Comparer les prix",
};

export const similar = { en, fr };
