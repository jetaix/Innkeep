/** The "Add a property" guide: one screen per step, from the name to the first read of the host's pages. */
const en = {
  title: "Add a property",
  progress: (step: number, total: number) => `Step ${step} of ${total}`,
  back: "Back",
  continue: "Continue",
  skip: "Skip for now",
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
    later: "Not now, open my calendar",
    failed: "Stripe could not be reached. Try again in a moment.",
  },
  /** Beside the calendar step: the property's next four weeks, filled as soon as a link reads. */
  preview: {
    title: "Your calendar",
    waiting: "Fills as soon as a link reads.",
    nights: (count: number): string =>
      count === 1 ? "night taken in the next 4 weeks" : "nights taken in the next 4 weeks",
    weeks: "Next 4 weeks",
    lane: (platform: string, count: number) =>
      count === 1
        ? `${platform}: 1 period in the next 4 weeks.`
        : `${platform}: ${count} periods in the next 4 weeks.`,
    notLinked: (platform: string) => `${platform}: not linked.`,
  },
  /** The same guide as a new host's first run: the calendar is the one step that cannot be skipped. */
  first: {
    title: "Welcome to Innkeep",
    intro:
      "First, connect the calendar of one place, from Airbnb, Booking.com or both: it brings your reservations in. Guest names, payouts and prices can follow if you like.",
    sample: "Just looking around?",
    sampleLink: "Load sample data",
    calendarsIntro:
      "Paste at least one link: Innkeep needs a calendar to bring your reservations in. If you only use one platform, leave the other field empty.",
    needLink: "Paste at least one calendar link, from Airbnb or Booking.com, to continue.",
    finish: "Open my calendar",
  },
  how: {
    title: "How adding a property works",
    intro:
      "It takes a few steps and about ten minutes. Your Airbnb and Booking.com passwords stay with them: Innkeep never sees them.",
    expect: "What to expect",
    items: [
      { optional: false, title: "Name your place", body: "A name only you see." },
      {
        optional: false,
        title: "Paste your calendar links",
        body: "Airbnb and Booking.com each give you a link. It brings your booked dates into Innkeep.",
      },
      {
        optional: true,
        title: "Add the browser extension",
        body: "Calendar links only carry dates. The extension reads guest names, payouts and prices from your own pages, in your own browser.",
      },
      {
        optional: true,
        title: "Sign in to Airbnb and Booking.com",
        body: "The extension only reads what you see. In that browser, you must be signed in to your host account on each platform you use.",
      },
      {
        optional: true,
        title: "Read your pages",
        body: "One button takes a tab through your own Airbnb and Booking.com pages and fills Innkeep.",
      },
    ],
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
      airbnb: (count: number) =>
        count === 0
          ? "Linked. No coming reservation yet."
          : count === 1
            ? "1 coming reservation found."
            : `${count} coming reservations found.`,
      // Booking.com's link only says "closed", whether for a booking or by the host.
      booking: (count: number) =>
        count === 0
          ? "Linked. No closed dates ahead yet."
          : count === 1
            ? "1 closed period found: a booking or dates you closed."
            : `${count} closed periods found: bookings or dates you closed.`,
    },
  },
  extension: {
    title: "Add the browser extension",
    intro: "Do these steps in Chrome, Edge, Brave or Arc, on a computer. About five minutes, once.",
    other: "Using Safari, an iPhone or an iPad?",
    otherLink: "Open the full guide",
    done: "I've added the extension",
    pending: "Checking…",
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
    next: "See the result",
    status: "What the extension has read",
    readOk: (platform: string) => `${platform}: reservations read.`,
    readNot: (platform: string) =>
      `${platform}: nothing read yet. If the run is over, you are not signed in there: sign in, then press the button again.`,
  },
  done: {
    title: (name: string) => `${name} is ready`,
    intro:
      "This is what Innkeep knows so far. It keeps your dates up to date by itself from your calendar links.",
    stays: (count: number) =>
      count === 0 ? "No coming stay yet." : count === 1 ? "1 coming stay." : `${count} coming stays.`,
    named: (count: number) => (count === 1 ? "1 with the guest's name." : `${count} with the guest's name.`),
    unnamed:
      "Guest names and payouts come from the extension: press “Refresh everything” in Innkeep after signing in to Airbnb and Booking.com.",
  },
};

const fr: typeof en = {
  title: "Ajouter un logement",
  progress: (step, total) => `Étape ${step} sur ${total}`,
  back: "Retour",
  continue: "Continuer",
  skip: "Passer pour l’instant",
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
    later: "Plus tard, ouvrir mon calendrier",
    failed: "Impossible de joindre Stripe. Réessayez dans un instant.",
  },
  preview: {
    title: "Votre calendrier",
    waiting: "Se remplit dès qu’un lien est lu.",
    nights: (count) =>
      count > 1
        ? "nuits déjà prises sur les 4 prochaines semaines"
        : "nuit déjà prise sur les 4 prochaines semaines",
    weeks: "4 prochaines semaines",
    lane: (platform, count) =>
      count > 1
        ? `${platform} : ${count} périodes sur les 4 prochaines semaines.`
        : `${platform} : ${count} période sur les 4 prochaines semaines.`,
    notLinked: (platform) => `${platform} : pas relié.`,
  },
  first: {
    title: "Bienvenue sur Innkeep",
    intro:
      "Commencez par relier le calendrier d’un logement, sur Airbnb, sur Booking.com ou les deux : c’est lui qui fait entrer vos réservations. Les noms des voyageurs, les versements et les prix peuvent suivre, si vous le souhaitez.",
    sample: "Vous voulez d’abord faire le tour ?",
    sampleLink: "Charger des données d’exemple",
    calendarsIntro:
      "Collez au moins un lien : sans calendrier, Innkeep ne peut pas récupérer vos réservations. Si vous n’utilisez qu’une plateforme, laissez l’autre champ vide.",
    needLink: "Collez au moins un lien de calendrier, Airbnb ou Booking.com, pour continuer.",
    finish: "Ouvrir mon calendrier",
  },
  how: {
    title: "Comment se passe l’ajout d’un logement",
    intro:
      "Quelques étapes et une dizaine de minutes. Vos mots de passe Airbnb et Booking.com restent chez eux : Innkeep ne les voit jamais.",
    expect: "Ce qui vous attend",
    items: [
      { optional: false, title: "Nommez votre logement", body: "Un nom que vous êtes seul à voir." },
      {
        optional: false,
        title: "Collez vos liens de calendrier",
        body: "Airbnb et Booking.com vous donnent chacun un lien. Il fait entrer vos dates réservées dans Innkeep.",
      },
      {
        optional: true,
        title: "Ajoutez l’extension de navigateur",
        body: "Les liens de calendrier ne contiennent que des dates. L’extension lit les noms des voyageurs, les versements et les prix sur vos propres pages, dans votre navigateur.",
      },
      {
        optional: true,
        title: "Connectez-vous à Airbnb et à Booking.com",
        body: "L’extension ne lit que ce que vous voyez. Dans ce navigateur, connectez-vous à votre compte d’hôte sur chaque plateforme que vous utilisez.",
      },
      {
        optional: true,
        title: "Lisez vos pages",
        body: "D’un seul bouton, un onglet parcourt vos pages Airbnb et Booking.com et remplit Innkeep.",
      },
    ],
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
      booking: (count) =>
        count === 0
          ? "Relié. Aucune date fermée à venir pour l’instant."
          : count === 1
            ? "1 période fermée trouvée : une réservation ou des dates que vous avez fermées."
            : `${count} périodes fermées trouvées : des réservations ou des dates que vous avez fermées.`,
    },
  },
  extension: {
    title: "Ajoutez l’extension de navigateur",
    intro:
      "Suivez ces étapes dans Chrome, Edge, Brave ou Arc, sur un ordinateur. Environ cinq minutes, une seule fois.",
    other: "Vous utilisez Safari, un iPhone ou un iPad ?",
    otherLink: "Ouvrir le guide complet",
    done: "J’ai ajouté l’extension",
    pending: "Vérification…",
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
    next: "Voir le résultat",
    status: "Ce que l’extension a lu",
    readOk: (platform) => `${platform} : réservations lues.`,
    readNot: (platform) =>
      `${platform} : rien de lu pour l’instant. Si le parcours est terminé, c’est que vous n’y êtes pas connecté : connectez-vous, puis appuyez de nouveau sur le bouton.`,
  },
  done: {
    title: (name) => `${name} est prêt`,
    intro:
      "Voici ce qu’Innkeep sait pour l’instant. Il garde vos dates à jour tout seul grâce à vos liens de calendrier.",
    stays: (count) =>
      count === 0
        ? "Aucun séjour à venir pour l’instant."
        : count === 1
          ? "1 séjour à venir."
          : `${count} séjours à venir.`,
    named: (count) => (count === 1 ? "1 avec le nom du voyageur." : `${count} avec le nom du voyageur.`),
    unnamed:
      "Les noms des voyageurs et les versements viennent de l’extension : appuyez sur « Tout mettre à jour » dans Innkeep une fois connecté à Airbnb et à Booking.com.",
  },
};

export const setup = { en, fr };
