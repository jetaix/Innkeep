/** The Properties list and a property's page: listing details, channel connections and calendar links. */
const en = {
  title: "Properties",
  description: "Listing details and channel connections.",
  list: {
    noAddress: "No address",
    bedrooms: (n: number): string => `${n} bedroom${n === 1 ? "" : "s"}`,
    bathrooms: (n: number): string => `${n} bathroom${n === 1 ? "" : "s"}`,
    /** "€120 a night" */
    perNight: (price: string): string => `${price} a night`,
    /** "4.9 out of 5, 23 reviews" */
    rating: (channel: string, value: string, scale: number, reviews: number | null): string =>
      `${channel}: ${value} out of ${scale}${reviews == null ? "" : `, ${reviews} review${reviews === 1 ? "" : "s"}`}`,
    nextArrival: (date: string): string => `Next arrival ${date}`,
    stayingNow: "Guests staying now",
    noArrival: "No arrival booked",
    /** "35% booked this month" */
    occupancy: (percent: string): string => `${percent} booked this month`,
    /** One part of the month's bar: "Airbnb: 4 nights" */
    nightsFrom: (source: string, nights: string): string => `${source}: ${nights}`,
    photoAlt: (name: string): string => `Photo of ${name}`,
    noPhoto: "No photo yet. Read the public page with the extension to show one.",
    view: "View the listing",
    manage: "Manage",
    empty: {
      title: "No property yet",
      body: "Add your first place, then connect its Airbnb and Booking.com calendars.",
    },
    /** "Airbnb: connected" */
    badge: (channel: string, status: string) => `${channel}: ${status}`,
    status: {
      notConnected: "not connected",
      notSyncing: "not syncing",
      detailsChanged: "details changed",
      connected: "connected",
    },
  },
  create: {
    open: "Add a property",
    label: "Name",
    placeholder: "A name only you see, e.g. Canal Loft",
  },
  /** "3 guests" */
  guests: (n: number): string => `${n} guest${n === 1 ? "" : "s"}`,
  tabs: {
    label: "Sections of this property",
    overview: "Overview",
    similar: "Similar rentals",
    platforms: "Platforms",
    details: "Details",
  },
  attention: {
    heading: "Needs your eye",
    none: "Nothing needs you here right now.",
    severity: { urgent: "Urgent", recommended: "Recommended", idea: "Idea" },
    all: "All suggestions",
  },
  platforms: {
    heading: "Platforms",
    intro: "Calendar links, what each platform shows, and what was read from it.",
    manage: "Manage platforms",
    calendar: {
      notConnected: "Calendar not connected",
      failing: (error: string): string => `Calendar not syncing: ${error}`,
      synced: (ago: string): string => `Calendar synced ${ago}`,
      never: "Calendar not synced yet",
    },
    details: {
      current: "Details up to date",
      outdated: "Details changed since last publish",
      never: "Details not published yet",
    },
  },
  price: { heading: "Price" },
  remove: {
    heading: "Delete this property",
    body: "Removes the property with its reservations, prices and reviews from Innkeep. Nothing changes on the platforms.",
  },
  property: {
    title: "Property",
    saving: "Saving…",
    delete: "Delete property",
    confirmDelete: (name: string) => `Delete ${name} with its reservations? This cannot be undone.`,
  },
  details: {
    heading: "Listing details",
    intro: "The master copy. Each channel uses it unless you override a field for that channel.",
    name: "Internal name",
    address: "Address",
    listingTitle: "Listing title",
    listingTitleHint: "Airbnb recommends 32 characters or fewer so the title shows in full.",
    listingTitleCount: (count: number, max: number) => `${count} of ${max} recommended characters`,
    description: "Description",
    guests: "Guests",
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    nightlyRate: "Nightly rate",
    currency: "Currency",
    checkInFrom: "Check-in from",
    checkOutBy: "Check-out by",
    houseRules: "House rules",
    save: "Save details",
  },
  fullCalendar: {
    heading: "Full calendar link",
    body: "Every stay from every channel, for Google Calendar or your cleaner. Anyone with the link sees booked dates, never guest names.",
  },
  channel: {
    openListing: "Open listing",
    importLabel: (channel: string) => `Import: the calendar link ${channel} gives you`,
    /** Where calendar sync lives on each platform, in the platform's own menu words. */
    calendarHelp: {
      airbnb: "Airbnb → Calendar → Availability → Connect calendars",
      booking: "Booking.com extranet → Rates & Availability → Sync calendars",
    },
    exportHint: (where: string) => `Export: add this link in ${where}`,
    exportLabel: (channel: string) => `Export link for ${channel}`,
    /** Shown instead of the export link when Innkeep runs where the platforms cannot reach it. */
    local: {
      title: (platform: string) => `${platform} cannot use a link from this Innkeep`,
      why: (platform: string) =>
        `Innkeep is running on your own computer. ${platform} reads calendar links from its own servers, which cannot reach your computer, so it rejects the link.`,
      instead: (other: string, where: string) =>
        `To stop double bookings, give it your ${other} calendar link instead. Add it in ${where}:`,
      copyLabel: (other: string) => `${other} calendar link`,
      missing: (other: string) =>
        `To stop double bookings, save your ${other} calendar link on this page first; it will appear here, ready to paste.`,
    },
    shownOn: (channel: string) => `Details shown on ${channel}`,
    listingUrl: "Listing page URL",
    titleOverride: "Title override",
    titleOverridePlaceholder: "Same as the master title",
    descriptionOverride: "Description override",
    descriptionOverridePlaceholder: "Same as the master description",
    save: (channel: string) => `Save ${channel} settings`,
    syncNow: "Sync calendar now",
    syncing: "Syncing…",
    published: (ago: string) => `Details published ${ago}`,
    outdated: "Details changed since last publish",
    neverPublished: "Details not published yet",
    copyTitle: "Copy title",
    copyDescription: "Copy description",
    publishTo: (channel: string) => `Publish to ${channel}`,
    markPublished: "Mark as published",
    manualNote: (channel: string) =>
      `${channel} only lets approved partners edit listings through its API. Copy the fields into the listing editor, then mark them as published so Innkeep can tell you when they drift.`,
  },
  sync: {
    paste: "Paste the link and save; the first import runs straight away.",
    failed: (error: string) => `Last sync failed: ${error}`,
    lastSuccess: (ago: string) => ` (last success ${ago})`,
    lastSynced: (ago: string) => `Last synced ${ago}`,
    never: "Not synced yet",
  },
  facts: {
    heading: (channel: string) => `Set on ${channel}`,
    readAgain: "Read again",
    readWithExtension: "Read with the extension",
    opensEditor: (channel: string) => `(opens the ${channel} listing editor in a new tab)`,
    empty:
      "Prices, minimum stay, amenities and policies appear here once the extension has read your listing editor.",
    readAt: (ago: string) => `Read ${ago}.`,
  },
  adminPages: {
    title: (platform: string) => `Read from the ${platform} admin`,
    hint: "Kept as the platform shows them. Use “Read everything” in the extension to refresh.",
    photos: (n: number) => `${n} photo${n === 1 ? "" : "s"}`,
    read: (ago: string) => `read ${ago}`,
  },
};

const fr: typeof en = {
  title: "Logements",
  description: "Détails des annonces et connexions aux plateformes.",
  guests: (n) => `${n} voyageur${n > 1 ? "s" : ""}`,
  tabs: {
    label: "Sections de ce logement",
    overview: "Vue d’ensemble",
    similar: "Locations similaires",
    platforms: "Plateformes",
    details: "Détails",
  },
  attention: {
    heading: "À surveiller",
    none: "Rien ne demande votre attention ici pour le moment.",
    severity: { urgent: "Urgent", recommended: "Recommandé", idea: "Idée" },
    all: "Toutes les suggestions",
  },
  platforms: {
    heading: "Plateformes",
    intro: "Les liens de calendrier, ce que chaque plateforme affiche et ce qui y a été lu.",
    manage: "Gérer les plateformes",
    calendar: {
      notConnected: "Calendrier non connecté",
      failing: (error) => `Calendrier non synchronisé : ${error}`,
      synced: (ago) => `Calendrier synchronisé ${ago}`,
      never: "Calendrier pas encore synchronisé",
    },
    details: {
      current: "Détails à jour",
      outdated: "Détails modifiés depuis la dernière publication",
      never: "Détails pas encore publiés",
    },
  },
  price: { heading: "Prix" },
  remove: {
    heading: "Supprimer ce logement",
    body: "Retire d’Innkeep le logement avec ses réservations, ses prix et ses avis. Rien ne change sur les plateformes.",
  },
  list: {
    noAddress: "Sans adresse",
    bedrooms: (n) => `${n} chambre${n > 1 ? "s" : ""}`,
    bathrooms: (n) => `${n} salle${n > 1 ? "s" : ""} de bain`,
    perNight: (price) => `${price} par nuit`,
    rating: (channel, value, scale, reviews) =>
      `${channel} : ${value} sur ${scale}${reviews == null ? "" : `, ${reviews} avis`}`,
    nextArrival: (date) => `Prochaine arrivée le ${date}`,
    stayingNow: "Des voyageurs sont sur place",
    noArrival: "Aucune arrivée réservée",
    occupancy: (percent) => `Rempli à ${percent} ce mois-ci`,
    nightsFrom: (source, nights) => `${source} : ${nights}`,
    photoAlt: (name) => `Photo de ${name}`,
    noPhoto: "Pas encore de photo. Lisez la page publique avec l’extension pour en afficher une.",
    view: "Voir l’annonce",
    manage: "Gérer",
    empty: {
      title: "Aucun logement",
      body: "Ajoutez votre premier logement, puis connectez ses calendriers Airbnb et Booking.com.",
    },
    badge: (channel, status) => `${channel} : ${status}`,
    status: {
      notConnected: "non connecté",
      notSyncing: "synchronisation en échec",
      detailsChanged: "détails modifiés",
      connected: "connecté",
    },
  },
  create: {
    open: "Ajouter un logement",
    label: "Nom",
    placeholder: "Un nom visible par vous seul, par ex. Loft du canal",
  },
  property: {
    title: "Logement",
    saving: "Enregistrement…",
    delete: "Supprimer le logement",
    confirmDelete: (name) => `Supprimer ${name} avec ses réservations ? Cette action est irréversible.`,
  },
  details: {
    heading: "Détails de l’annonce",
    intro:
      "La version de référence. Chaque plateforme l’utilise, sauf si vous remplacez un champ pour cette plateforme.",
    name: "Nom interne",
    address: "Adresse",
    listingTitle: "Titre de l’annonce",
    listingTitleHint: "Airbnb recommande 32 caractères au maximum pour que le titre s’affiche en entier.",
    listingTitleCount: (count, max) =>
      `${count} ${count > 1 ? "caractères" : "caractère"} sur les ${max} recommandés`,
    description: "Description",
    guests: "Voyageurs",
    bedrooms: "Chambres",
    bathrooms: "Salles de bain",
    nightlyRate: "Tarif par nuit",
    currency: "Devise",
    checkInFrom: "Arrivée à partir de",
    checkOutBy: "Départ avant",
    houseRules: "Règlement intérieur",
    save: "Enregistrer les détails",
  },
  fullCalendar: {
    heading: "Lien du calendrier complet",
    body: "Tous les séjours de toutes les plateformes, pour Google Agenda ou votre équipe de ménage. Toute personne disposant du lien voit les dates réservées, jamais le nom des voyageurs.",
  },
  channel: {
    openListing: "Ouvrir l’annonce",
    importLabel: (channel) => `Importer : le lien de calendrier fourni par ${channel}`,
    calendarHelp: {
      airbnb: "Airbnb → Calendrier → Disponibilités → Connecter les calendriers",
      booking: "Extranet Booking.com → Tarifs et disponibilités → Synchroniser les calendriers",
    },
    exportHint: (where) => `Exporter : ajoutez ce lien dans ${where}`,
    exportLabel: (channel) => `Lien d’export pour ${channel}`,
    local: {
      title: (platform) => `${platform} ne peut pas utiliser un lien de cet Innkeep`,
      why: (platform) =>
        `Innkeep tourne sur votre propre ordinateur. ${platform} lit les liens de calendrier depuis ses serveurs, qui ne peuvent pas joindre votre ordinateur : il refuse donc le lien.`,
      instead: (other, where) =>
        `Pour éviter les doubles réservations, donnez-lui plutôt votre lien de calendrier ${other}. Ajoutez-le dans ${where} :`,
      copyLabel: (other) => `Lien de calendrier ${other}`,
      missing: (other) =>
        `Pour éviter les doubles réservations, enregistrez d’abord votre lien de calendrier ${other} sur cette page ; il apparaîtra ici, prêt à coller.`,
    },
    shownOn: (channel) => `Détails affichés sur ${channel}`,
    listingUrl: "Adresse de la page de l’annonce",
    titleOverride: "Titre spécifique",
    titleOverridePlaceholder: "Identique au titre de référence",
    descriptionOverride: "Description spécifique",
    descriptionOverridePlaceholder: "Identique à la description de référence",
    save: (channel) => `Enregistrer les réglages ${channel}`,
    syncNow: "Synchroniser le calendrier",
    syncing: "Synchronisation…",
    published: (ago) => `Détails publiés ${ago}`,
    outdated: "Détails modifiés depuis la dernière publication",
    neverPublished: "Détails pas encore publiés",
    copyTitle: "Copier le titre",
    copyDescription: "Copier la description",
    publishTo: (channel) => `Publier sur ${channel}`,
    markPublished: "Marquer comme publié",
    manualNote: (channel) =>
      `${channel} réserve la modification des annonces par API à ses partenaires agréés. Copiez les champs dans l’éditeur d’annonce, puis marquez-les comme publiés pour qu’Innkeep vous signale tout écart.`,
  },
  sync: {
    paste: "Collez le lien et enregistrez ; le premier import démarre aussitôt.",
    failed: (error) => `Échec de la dernière synchronisation : ${error}`,
    lastSuccess: (ago) => ` (dernière réussite ${ago})`,
    lastSynced: (ago) => `Dernière synchronisation ${ago}`,
    never: "Pas encore synchronisé",
  },
  facts: {
    heading: (channel) => `Défini sur ${channel}`,
    readAgain: "Relire",
    readWithExtension: "Lire avec l’extension",
    opensEditor: (channel) => `(ouvre l’éditeur d’annonce ${channel} dans un nouvel onglet)`,
    empty:
      "Les prix, la durée minimale de séjour, les équipements et les conditions apparaissent ici une fois que l’extension a lu votre éditeur d’annonce.",
    readAt: (ago) => `Lu ${ago}.`,
  },
  adminPages: {
    title: (platform) => `Lu dans l’administration ${platform}`,
    hint: "Conservé tel que la plateforme l’affiche. Utilisez « Read everything » dans l’extension pour mettre à jour.",
    photos: (n) => `${n} photo${n > 1 ? "s" : ""}`,
    read: (ago) => `lu ${ago}`,
  },
};

export const properties = { en, fr };
