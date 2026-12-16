/**
 * Words shared by the whole interface: navigation, the command menu, buttons
 * and the names of things that appear on several pages.
 */
const en = {
  nav: {
    main: "Main",
    overview: "Overview",
    calendar: "Calendar",
    reservations: "Reservations",
    cleaning: "Cleaning",
    reviews: "Reviews",
    messages: "Messages",
    revenue: "Revenue",
    pricing: "Pricing",
    suggestions: "Suggestions",
    properties: "Properties",
    settings: "Settings",
    /** The way to the iPhone app, under the pages of the menu. */
    mobileApp: "iPhone app",
    fresh: "New",
    shortcut: (label: string, key: string) => `${label} (G then ${key})`,
    needAttention: "need attention",
    skipToContent: "Skip to content",
  },
  command: {
    open: "Search or jump to…",
    label: "Command menu",
    placeholder: "Type a command or search…",
    empty: "Nothing matches.",
    goTo: "Go to",
    actions: "Actions",
    addBooking: "Add a booking or block dates",
    syncAll: "Sync all calendars now",
    shortcuts: "Show keyboard shortcuts",
    toMove: "to move",
    toOpen: "to open",
    toClose: "to close",
  },
  sources: { airbnb: "Airbnb", booking: "Booking.com", direct: "Direct" },
  actions: {
    copy: "Copy",
    copied: "Copied",
    close: "Close",
    later: "Later",
    newTab: "(opens a new tab)",
  },
  loading: "Loading…",
  /** The round button at the foot of the menu that opens the keyboard shortcuts. */
  shortcutsButton: "Keyboard shortcuts",
  /** Handing a written request to an AI assistant: the dialog and its buttons. */
  handOff: {
    title: "Hand it to your AI assistant",
    request: "Request for your assistant",
    open: (assistant: string) => `Open in ${assistant}`,
    copy: "Copy the request",
    note: "Opening an assistant also copies the request: paste it if its box is empty. Nothing is sent until you press Enter.",
    secret:
      "This request holds your token. Give it only to an assistant you trust, and do not share the conversation.",
  },
  /** What a member may do. Keyed by the stored value. */
  roles: { admin: "Admin", visitor: "Visitor" },
  account: {
    signOut: "Sign out",
    /** On the sign-out button from the press until the sign-in page opens. */
    signingOut: "Signing out…",
    /** The menu the avatar at the foot of the sidebar opens. */
    menu: "Account",
    /** Said when someone with the visitor role tries to change something. */
    readOnly: "Your access does not allow this change: ask an admin.",
  },
  notFound: {
    title: "This page does not exist",
    body: "The address may be mistyped, or the page may have been moved.",
    home: "Go to the home page",
  },
  /** Which version of Innkeep this is, linked to what changed in it (its GitHub Release). */
  version: {
    name: (version: string) => `Version ${version}`,
    whatsNew: "What’s new",
    /** The link's full name, for screen readers and its tooltip. */
    label: (version: string) => `What’s new in Innkeep ${version}, on GitHub`,
  },
  preferences: {
    theme: "Theme",
    system: "System",
    light: "Light",
    dark: "Dark",
    language: "Language",
  },
  sample: {
    title: "Sample data.",
    body: "These properties, guests and amounts are invented. Nothing here comes from Airbnb or Booking.com.",
    remove: "Remove sample data",
    confirm: "Remove the sample properties, bookings, messages and charges?",
  },
  /** "3 nights", "1 stay": counted nouns used across pages. */
  count: {
    nights: (n: number) => `${n} night${n === 1 ? "" : "s"}`,
    stays: (n: number) => `${n} stay${n === 1 ? "" : "s"}`,
    guests: (n: number) => `${n} guest${n === 1 ? "" : "s"}`,
  },
};

const fr: typeof en = {
  nav: {
    main: "Principal",
    overview: "Vue d’ensemble",
    calendar: "Calendrier",
    reservations: "Réservations",
    cleaning: "Ménage",
    reviews: "Avis",
    messages: "Messages",
    revenue: "Revenus",
    pricing: "Tarifs",
    suggestions: "Suggestions",
    properties: "Logements",
    settings: "Réglages",
    mobileApp: "App iPhone",
    fresh: "Nouveau",
    shortcut: (label, key) => `${label} (G puis ${key})`,
    needAttention: "à traiter",
    skipToContent: "Aller au contenu",
  },
  command: {
    open: "Rechercher…",
    label: "Menu de commandes",
    placeholder: "Tapez une commande ou une recherche…",
    empty: "Aucun résultat.",
    goTo: "Aller à",
    actions: "Actions",
    addBooking: "Ajouter une réservation ou bloquer des dates",
    syncAll: "Synchroniser tous les calendriers",
    shortcuts: "Afficher les raccourcis clavier",
    toMove: "pour naviguer",
    toOpen: "pour ouvrir",
    toClose: "pour fermer",
  },
  sources: { airbnb: "Airbnb", booking: "Booking.com", direct: "En direct" },
  actions: {
    copy: "Copier",
    copied: "Copié",
    close: "Fermer",
    later: "Plus tard",
    newTab: "(ouvre un nouvel onglet)",
  },
  loading: "Chargement…",
  shortcutsButton: "Raccourcis clavier",
  handOff: {
    title: "Confiez-le à votre assistant IA",
    request: "Demande pour votre assistant",
    open: (assistant) => `Ouvrir dans ${assistant}`,
    copy: "Copier la demande",
    note: "Ouvrir un assistant copie aussi la demande : collez-la si sa zone de saisie est vide. Rien n’est envoyé tant que vous n’appuyez pas sur Entrée.",
    secret:
      "Cette demande contient votre jeton. Ne la donnez qu’à un assistant de confiance, et ne partagez pas la conversation.",
  },
  roles: { admin: "Administrateur", visitor: "Visiteur" },
  account: {
    signOut: "Se déconnecter",
    signingOut: "Déconnexion…",
    menu: "Compte",
    readOnly: "Votre accès ne permet pas ce changement : demandez à un administrateur.",
  },
  notFound: {
    title: "Cette page n’existe pas",
    body: "L’adresse contient peut-être une faute de frappe, ou la page a été déplacée.",
    home: "Aller à l’accueil",
  },
  version: {
    name: (version: string) => `Version ${version}`,
    whatsNew: "Nouveautés",
    label: (version: string) => `Nouveautés d’Innkeep ${version}, sur GitHub`,
  },
  preferences: {
    theme: "Thème",
    system: "Système",
    light: "Clair",
    dark: "Sombre",
    language: "Langue",
  },
  sample: {
    title: "Données d’exemple.",
    body: "Ces logements, voyageurs et montants sont inventés. Rien ici ne vient d’Airbnb ou de Booking.com.",
    remove: "Supprimer les données d’exemple",
    confirm: "Supprimer les logements, réservations, messages et charges d’exemple ?",
  },
  count: {
    nights: (n) => `${n} nuit${n > 1 ? "s" : ""}`,
    stays: (n) => `${n} séjour${n > 1 ? "s" : ""}`,
    guests: (n) => `${n} voyageur${n > 1 ? "s" : ""}`,
  },
};

export const common = { en, fr };
