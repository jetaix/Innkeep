/** The "Add a property" guide: one screen per step, from the calendar links to the extension. */
const en = {
  title: "Add a property",
  progress: (step: number, total: number) => `Step ${step} of ${total}`,
  back: "Back",
  continue: "Continue",
  skip: "Skip for now",
  later: "Later",
  optional: "Optional",
  signOut: "Sign out",
  sounds: "Sounds",
  /** The last screen of a hosted space's first run: the free week, and subscribing with Stripe. */
  plan: {
    title: "Your first week is on us",
    intro: "Everything Innkeep does, free for 7 days. No card needed until you decide.",
    points: [
      "Every arrival and departure, Airbnb and Booking.com together",
      "Cleanings and double bookings flagged for you",
      "The month’s revenue and nights at a glance",
    ],
    price: (days: number, price: string) =>
      days === 1
        ? `Last day free, then ${price} a month. Cancel anytime.`
        : `${days} days free, then ${price} a month. Cancel anytime.`,
    subscribe: "Subscribe now",
    opening: "Opening…",
    start: "Start my free week",
    failed: "Stripe could not be reached. Try again in a moment.",
  },
  /** Beside the calendar step: the property's next four weeks, filled as soon as a link reads. */
  preview: {
    title: "Your calendar",
    waiting: "Fills as soon as a link reads.",
    nights: (count: number): string =>
      count === 1 ? "night taken in the next 4 weeks" : "nights taken in the next 4 weeks",
    // Read after the platform's name, for a screen reader: the bars are not.
    lane: (count: number) =>
      count === 1 ? ": 1 period in the next 4 weeks." : `: ${count} periods in the next 4 weeks.`,
    notLinked: "not linked",
  },
  /** The same guide as a new host's first run: the calendar is the one step that cannot be skipped. */
  first: {
    title: "Welcome to Innkeep",
    sample: "Just looking around?",
    sampleLink: "Load sample data",
    calendarsIntro:
      "Paste your Airbnb calendar link, your Booking.com one, or both. Your reservations come in straight away.",
    needLink: "Paste at least one calendar link, from Airbnb or Booking.com, to continue.",
    /** The name a first run's place gets; the host can change it in Properties. */
    place: "My rental",
  },
  /** After the links: every coming reservation they brought in, month by month. */
  stays: {
    title: "Your reservations are in",
    intro: "Everything your calendars brought in. Innkeep keeps it up to date by itself.",
    // Read for each month, for a screen reader: the days are not.
    month: (count: number) =>
      count === 0
        ? "Nothing booked."
        : count === 1
          ? "1 stay or closed period."
          : `${count} stays or closed periods.`,
  },
  name: {
    title: "Name your place",
    intro: "Use the name you call it yourself. Guests never see it, and you can change it later.",
    pending: "Adding…",
  },
  calendars: {
    title: (name: string) => `Connect the calendars of ${name}`,
    intro:
      "Paste the link each platform gives you. If you only use one of them, leave the other field empty.",
    label: (channel: string) => `${channel} calendar link`,
    find: (where: string) => `Where to find it: ${where}. Copy the export link shown there.`,
    problem: (error: string) =>
      `Innkeep could not read this link (${error}). Check that you copied the whole link, then save again.`,
    submit: "Save and continue",
    pending: "Reading your calendars…",
    anyway: "Continue anyway",
    read: "Calendar read",
    found: {
      airbnb: (count: number, _closed = 0) =>
        count === 0
          ? "Linked. No coming reservation yet."
          : count === 1
            ? "1 coming reservation found."
            : `${count} coming reservations found.`,
      /*
       * Booking.com's link says "closed" for a booking and for dates the host
       * blocked alike, until the extension names the booking: those nights are
       * unavailable, never called closed when they may be booked.
       */
      booking: (count: number, closed = 0) => {
        const stays = count === 1 ? "1 coming reservation" : `${count} coming reservations`;
        const why = closed === 1 ? "a booking or dates you blocked" : "bookings or dates you blocked";
        const periods = closed === 1 ? "1 unavailable period" : `${closed} unavailable periods`;
        if (closed === 0)
          return count === 0 ? "Linked. Nothing booked or blocked ahead yet." : `${stays} found.`;
        if (count === 0) return `${periods} found: ${why}.`;
        return `${stays} and ${periods} found (${why}).`;
      },
    },
  },
  extension: {
    title: "Add the browser extension",
    intro:
      "Calendar links only carry dates: the extension adds guest names, payouts and prices. In Chrome, Edge, Brave or Arc, on a computer, about five minutes, once. It can wait: the button in the corner of every page brings you back here.",
    other: "Using Safari, an iPhone or an iPad?",
    otherLink: "Open the full guide",
    done: "I've added the extension",
    pending: "Checking…",
    noAnswer: "Innkeep did not answer in time. Check your connection, then press the button again.",
    waiting:
      "Innkeep has not heard from the extension yet. Do the step “Connect it to this Innkeep” and press “Save and test”: it should answer “Connected”. Then press the button again.",
    outdated:
      "The extension answered, but it is an older version. Download it again, reload it, then press the button again.",
    watching: "Innkeep is watching for the extension. This page continues by itself as soon as it connects.",
  },
  accounts: {
    title: "Sign in to Airbnb and Booking.com",
    intro:
      "The extension reads your pages as you see them: if you are signed out, it finds a sign-in page and reads nothing. Open each platform in this browser, sign in to your host account, then tick it.",
    open: (platform: string) => `Open ${platform}`,
    where: { airbnb: "airbnb.com, your hosting dashboard", booking: "admin.booking.com, the extranet" },
    signedIn: (platform: string) => `I’m signed in to ${platform} in this browser`,
    missing: (platforms: string) => `Sign in to ${platforms} first, then tick it.`,
    anyOne: "Sign in to at least one platform first, then tick it.",
    keep: "Stay signed in: when a platform signs you out, the extension stops reading it until you sign in again.",
  },
  read: {
    title: "Read your pages",
    connected: "The extension is connected.",
    intro:
      "Press the button. One tab goes through your own pages by itself, shows a Stop button on each, and comes back to Innkeep.",
    noExtension:
      "Without the extension Innkeep only knows your booked dates. You can add it later with the button in the corner of every page.",
    finish: "Open my property",
    keepOpen: "Keep this page open",
    keepOpenBody:
      "Sign in to Airbnb or Booking.com if they ask. This page continues by itself once your reservations are read.",
    next: "Continue",
    status: "What the extension has read",
    readOk: (platform: string) => `${platform}: reservations read.`,
    readNot: (platform: string) =>
      `${platform}: nothing read yet. If the run is over, you are not signed in there: sign in, then press the button again.`,
  },
};

const fr: typeof en = {
  title: "Ajouter un logement",
  progress: (step, total) => `Étape ${step} sur ${total}`,
  back: "Retour",
  continue: "Continuer",
  skip: "Passer pour l’instant",
  later: "Plus tard",
  optional: "Facultatif",
  signOut: "Se déconnecter",
  sounds: "Sons",
  plan: {
    title: "Votre première semaine est offerte",
    intro: "Tout ce que fait Innkeep, gratuit pendant 7 jours. Aucune carte avant que vous ne décidiez.",
    points: [
      "Chaque arrivée et chaque départ, Airbnb et Booking.com réunis",
      "Les ménages et les doubles réservations signalés pour vous",
      "Les revenus et les nuits du mois d’un coup d’œil",
    ],
    price: (days, price) =>
      days === 1
        ? `Dernier jour gratuit, puis ${price} par mois. Résiliable à tout moment.`
        : `${days} jours gratuits, puis ${price} par mois. Résiliable à tout moment.`,
    subscribe: "M’abonner maintenant",
    opening: "Ouverture…",
    start: "Commencer ma semaine gratuite",
    failed: "Impossible de joindre Stripe. Réessayez dans un instant.",
  },
  preview: {
    title: "Votre calendrier",
    waiting: "Se remplit dès qu’un lien est lu.",
    nights: (count) =>
      count > 1
        ? "nuits déjà prises sur les 4 prochaines semaines"
        : "nuit déjà prise sur les 4 prochaines semaines",
    lane: (count) =>
      count > 1
        ? ` : ${count} périodes sur les 4 prochaines semaines.`
        : ` : ${count} période sur les 4 prochaines semaines.`,
    notLinked: "pas relié",
  },
  first: {
    title: "Bienvenue sur Innkeep",
    sample: "Vous voulez d’abord faire le tour ?",
    sampleLink: "Charger des données d’exemple",
    calendarsIntro:
      "Collez le lien de votre calendrier Airbnb, celui de Booking.com, ou les deux. Vos réservations arrivent aussitôt.",
    needLink: "Collez au moins un lien de calendrier, Airbnb ou Booking.com, pour continuer.",
    place: "Mon logement",
  },
  stays: {
    title: "Vos réservations sont là",
    intro: "Tout ce que vos calendriers ont apporté. Innkeep le tient à jour tout seul.",
    month: (count) =>
      count === 0
        ? "Rien de réservé."
        : count === 1
          ? "1 séjour ou période fermée."
          : `${count} séjours ou périodes fermées.`,
  },
  name: {
    title: "Nommez votre logement",
    intro:
      "Utilisez le nom que vous lui donnez vous-même. Les voyageurs ne le voient jamais, et vous pourrez le changer.",
    pending: "Ajout…",
  },
  calendars: {
    title: (name) => `Connectez les calendriers de ${name}`,
    intro:
      "Collez le lien que chaque plateforme vous donne. Si vous n’en utilisez qu’une, laissez l’autre champ vide.",
    label: (channel) => `Lien de calendrier ${channel}`,
    find: (where) => `Où le trouver : ${where}. Copiez le lien d’export qui s’y affiche.`,
    problem: (error) =>
      `Innkeep n’a pas pu lire ce lien (${error}). Vérifiez que vous avez copié le lien en entier, puis enregistrez de nouveau.`,
    submit: "Enregistrer et continuer",
    pending: "Lecture de vos calendriers…",
    anyway: "Continuer quand même",
    read: "Calendrier lu",
    found: {
      airbnb: (count) =>
        count === 0
          ? "Relié. Aucune réservation à venir pour l’instant."
          : count === 1
            ? "1 réservation à venir trouvée."
            : `${count} réservations à venir trouvées.`,
      booking: (count, closed = 0) => {
        const stays = count === 1 ? "1 réservation à venir" : `${count} réservations à venir`;
        const why =
          closed === 1
            ? "une réservation ou des dates que vous avez bloquées"
            : "des réservations ou des dates que vous avez bloquées";
        const periods = closed === 1 ? "1 période indisponible" : `${closed} périodes indisponibles`;
        if (closed === 0)
          return count === 0
            ? "Relié. Rien de réservé ni de bloqué à venir pour l’instant."
            : `${stays} ${count === 1 ? "trouvée" : "trouvées"}.`;
        if (count === 0) return `${periods} ${closed === 1 ? "trouvée" : "trouvées"} : ${why}.`;
        return `${stays} et ${periods} trouvées (${why}).`;
      },
    },
  },
  extension: {
    title: "Ajoutez l’extension de navigateur",
    intro:
      "Les liens de calendrier ne contiennent que des dates : l’extension ajoute les noms des voyageurs, les versements et les prix. Dans Chrome, Edge, Brave ou Arc, sur un ordinateur, environ cinq minutes, une seule fois. Rien ne presse : le bouton en coin de chaque page vous ramène ici.",
    other: "Vous utilisez Safari, un iPhone ou un iPad ?",
    otherLink: "Ouvrir le guide complet",
    done: "J’ai ajouté l’extension",
    pending: "Vérification…",
    noAnswer:
      "Innkeep n’a pas répondu à temps. Vérifiez votre connexion, puis appuyez de nouveau sur le bouton.",
    waiting:
      "L’extension n’a pas encore répondu. Suivez l’étape « Reliez-la à cet Innkeep » et appuyez sur « Save and test » : elle doit répondre « Connected ». Appuyez ensuite de nouveau sur le bouton.",
    outdated:
      "L’extension a répondu, mais c’est une ancienne version. Téléchargez-la de nouveau, rechargez-la, puis appuyez de nouveau sur le bouton.",
    watching: "Innkeep attend l’extension. Cette page passe à la suite dès qu’elle se connecte.",
  },
  accounts: {
    title: "Connectez-vous à Airbnb et à Booking.com",
    intro:
      "L’extension lit vos pages telles que vous les voyez : sans connexion, elle tombe sur une page de connexion et ne lit rien. Ouvrez chaque plateforme dans ce navigateur, connectez-vous à votre compte d’hôte, puis cochez-la.",
    open: (platform) => `Ouvrir ${platform}`,
    where: { airbnb: "airbnb.com, votre tableau de bord d’hôte", booking: "admin.booking.com, l’extranet" },
    signedIn: (platform) => `Connexion à ${platform} faite dans ce navigateur`,
    missing: (platforms) => `Connectez-vous d’abord à ${platforms}, puis cochez la case.`,
    anyOne: "Connectez-vous d’abord à au moins une plateforme, puis cochez la case.",
    keep: "Gardez votre session ouverte : quand une plateforme vous déconnecte, l’extension cesse de la lire jusqu’à ce que vous vous reconnectiez.",
  },
  read: {
    title: "Lisez vos pages",
    connected: "L’extension est connectée.",
    intro:
      "Appuyez sur le bouton. Un onglet parcourt vos propres pages tout seul, affiche un bouton Stop sur chacune, puis revient dans Innkeep.",
    noExtension:
      "Sans l’extension, Innkeep ne connaît que vos dates réservées. Vous pourrez l’ajouter plus tard avec le bouton en coin de chaque page.",
    finish: "Ouvrir mon logement",
    keepOpen: "Gardez cette page ouverte",
    keepOpenBody:
      "Connectez-vous à Airbnb ou à Booking.com s’ils le demandent. Cette page passe à la suite une fois vos réservations lues.",
    next: "Continuer",
    status: "Ce que l’extension a lu",
    readOk: (platform) => `${platform} : réservations lues.`,
    readNot: (platform) =>
      `${platform} : rien de lu pour l’instant. Si le parcours est terminé, c’est que vous n’y êtes pas connecté : connectez-vous, puis appuyez de nouveau sur le bouton.`,
  },
};

export const setup = { en, fr };
