import { french } from "../typography";
/**
 * Innkeep for iPhone, wherever the website and the dashboard speak of it: the
 * landing page's section, the page at `/app`, and the Apps part of Settings.
 * Say only what the app does today, in the words of its App Store listing.
 */
const en = {
  /** The name of the page in a menu. */
  nav: "iPhone app",
  /** The tag beside something that was not there before. */
  fresh: "New",
  store: "Download on the App Store",
  storeNote: "Free. For iPhone, in English and French.",
  /** The screens shown: the app's three tabs, then three screens under More. */
  screens: {
    today: {
      alt: "The Today screen of Innkeep on an iPhone: 53% of the next 30 nights booked, one arrival today, and the next arrivals.",
      title: "Today",
      body: "Who arrives today and who comes next, how many of the next 30 nights are booked, and what the month pays after costs.",
    },
    stays: {
      alt: "The Stays screen of Innkeep on an iPhone: guests staying now and coming up, with their dates.",
      title: "Stays",
      body: "Guests staying now and coming up, across all your places: dates, nights, payout and confirmation code. Two bookings that overlap stand out.",
    },
    cleaning: {
      alt: "The Cleaning screen of Innkeep on an iPhone: one cleaning per departure, each with a button to mark it done.",
      title: "Cleanings",
      body: "One cleaning per departure, with the time the place is free. Same-day turnovers and late cleanings stand out. Mark one done from the doorstep.",
    },
    reviews: {
      alt: "The Reviews screen of Innkeep on an iPhone: what guests wrote on Airbnb and Booking.com, newest first, with their rating.",
      title: "Reviews",
      body: "What guests wrote on Airbnb and Booking.com, newest first, with their rating and what they liked less.",
    },
    revenue: {
      alt: "The Revenue screen of Innkeep on an iPhone: this month's revenue and costs, and what each month leaves after costs.",
      title: "Revenue",
      body: "What each month brings in and what is left after costs, with the months ahead already booked. Add a cost in a tap.",
    },
    pricing: {
      alt: "The Prices screen of Innkeep on an iPhone: the price of each free night on Airbnb and on Booking.com, with the gap between them.",
      title: "Prices",
      body: "The price of each free night on Airbnb and on Booking.com, side by side. A night where one platform pays you less stands out.",
    },
  },
  landing: {
    title: "Now on your iPhone.",
    body: "The dashboard is for the desk. The app is for the doorstep: today's arrivals, the next cleaning and what the month pays, one tap away.",
    points: [
      "Today's arrivals and the month's net at a glance",
      "Every stay, with its dates, payout and code",
      "Cleanings to tick off as they are done",
      "Revenue after costs, prices per night and guest reviews",
    ],
    more: "See the iPhone app",
  },
  page: {
    /** The page title and the meta description. */
    title: "Innkeep for iPhone",
    description:
      "Innkeep for iPhone: who arrives today, which cleaning comes next and what the month pays, from your own Innkeep. Free, with no tracking, on the App Store.",
    heading: "Your rentals, in your pocket.",
    lead: "Innkeep for iPhone shows who arrives today, which cleaning comes next and what the month pays. It reads the Innkeep you already use, and nothing else.",
    screens: "Six screens, for what a host checks on the go",
    connect: {
      title: "Connected in a minute.",
      intro: "The app has no account of its own. It opens your Innkeep, wherever it runs.",
      steps: [
        { term: "Download it", body: "Innkeep is free on the App Store. It works on any recent iPhone." },
        {
          term: "Type your Innkeep's address",
          body: "The same address you open in your browser. It is written in Settings, under Apps, ready to copy.",
        },
        {
          term: "Sign in",
          body: "With your password, if your Innkeep asks for one. The app keeps a session, never the password.",
        },
      ],
    },
    extension: {
      title: "The Safari extension, built in.",
      intro:
        "Calendar links only carry dates. The app carries Innkeep's extension for Safari on the iPhone: it reads your own Airbnb and Booking.com pages and sends them to your Innkeep, without a computer.",
      steps: [
        {
          term: "Turn it on",
          body: "On the iPhone, open Settings, Apps, Safari, Extensions, tap Innkeep and switch on “Allow Extension”.",
        },
        {
          term: "Allow it on Airbnb and Booking.com",
          body: "In Safari, open airbnb.com and sign in. Tap the icon at the left end of the address bar, then Innkeep, and choose “Always Allow on This Website”. Do the same on admin.booking.com.",
        },
        {
          term: "Connect it to your Innkeep",
          body: "From the same icon, open the extension's settings and paste your Innkeep's address and its token. Both are on the “Browser extension” page of your Innkeep.",
        },
        {
          term: "Open your reservations",
          body: "On your reservations page, a small Innkeep box sends what the page shows: guests, payouts and prices. Nothing is read until you open the page.",
        },
      ],
    },
    privacy: {
      title: "Private by design.",
      items: [
        {
          term: "One server only",
          body: "The app talks to your Innkeep, at the address you type, and to no one else.",
        },
        { term: "Nothing collected", body: "No tracking, no analytics, no advertising, no account with us." },
        {
          term: "No password on the phone",
          body: "Your password is sent once to your Innkeep and never kept. Disconnecting removes everything.",
        },
      ],
      link: "Read the app's privacy policy",
    },
    needs: {
      title: "No Innkeep yet?",
      body: "The app needs an Innkeep to connect to. Ask for early access to the hosted version, or run the free, open-source one yourself.",
      access: "Request early access",
      self: "Get Innkeep on GitHub",
      dashboard: "Open the dashboard",
    },
  },
  settings: {
    title: "iPhone app",
    note: "Arrivals, stays and cleanings on your phone. Free on the App Store.",
    address: "The address to type in the app",
    addressHelp: "Then sign in with your password, if the app asks for one.",
    more: "What the app shows",
  },
};

const fr: typeof en = {
  nav: "App iPhone",
  fresh: "Nouveau",
  store: "Télécharger dans l’App Store",
  storeNote: "Gratuite. Pour iPhone, en français et en anglais.",
  screens: {
    today: {
      alt: "L’écran Aujourd’hui d’Innkeep sur un iPhone : la part des 30 prochaines nuits réservée, les arrivées du jour et les prochaines arrivées.",
      title: "Aujourd’hui",
      body: "Qui arrive aujourd’hui et ensuite, la part des 30 prochaines nuits déjà réservée, et ce que rapporte le mois après charges.",
    },
    stays: {
      alt: "L’écran Séjours d’Innkeep sur un iPhone : les voyageurs présents et ceux à venir, avec leurs dates.",
      title: "Séjours",
      body: "Les voyageurs présents et ceux à venir, pour tous vos logements : dates, nuits, versement et code de confirmation. Deux réservations qui se chevauchent sont signalées.",
    },
    cleaning: {
      alt: "L’écran Ménage d’Innkeep sur un iPhone : un ménage à chaque départ, avec un bouton pour le marquer comme fait.",
      title: "Ménages",
      body: "Un ménage à chaque départ, avec l’heure à laquelle le logement se libère. Les départs et arrivées le même jour et les retards sont mis en avant. Marquez un ménage comme fait depuis le pas de la porte.",
    },
    reviews: {
      alt: "L’écran Avis d’Innkeep sur un iPhone : ce que les voyageurs ont écrit sur Airbnb et Booking.com, les plus récents d’abord, avec leur note.",
      title: "Avis",
      body: "Ce que les voyageurs ont écrit sur Airbnb et Booking.com, les plus récents d’abord, avec leur note et ce qu’ils ont moins aimé.",
    },
    revenue: {
      alt: "L’écran Revenus d’Innkeep sur un iPhone : les revenus et les charges du mois, et ce que chaque mois laisse après charges.",
      title: "Revenus",
      body: "Ce que rapporte chaque mois et ce qu’il reste après charges, avec les mois à venir déjà réservés. Ajoutez une charge en un geste.",
    },
    pricing: {
      alt: "L’écran Tarifs d’Innkeep sur un iPhone : le prix de chaque nuit libre sur Airbnb et sur Booking.com, avec l’écart entre les deux.",
      title: "Tarifs",
      body: "Le prix de chaque nuit libre sur Airbnb et sur Booking.com, côte à côte. Les nuits où une plateforme vous rapporte moins sont signalées.",
    },
  },
  landing: {
    title: "Maintenant sur votre iPhone.",
    body: "Le tableau de bord est fait pour le bureau, l’app pour le pas de la porte : les arrivées du jour, le prochain ménage et ce que rapporte le mois, à portée de main.",
    points: [
      "Les arrivées du jour et le net du mois d’un coup d’œil",
      "Chaque séjour, avec ses dates, son versement et son code",
      "Les ménages à cocher au fur et à mesure",
      "Les revenus après charges, les tarifs par nuit et les avis des voyageurs",
    ],
    more: "Découvrir l’app iPhone",
  },
  page: {
    title: "Innkeep pour iPhone",
    description:
      "Innkeep pour iPhone : qui arrive aujourd’hui, quel ménage vient ensuite et ce que rapporte le mois, depuis votre propre Innkeep. Gratuite, sans suivi, dans l’App Store.",
    heading: "Vos locations, dans votre poche.",
    lead: "Innkeep pour iPhone montre qui arrive aujourd’hui, quel ménage vient ensuite et ce que rapporte le mois. L’app lit l’Innkeep que vous utilisez déjà, et rien d’autre.",
    screens: "Six écrans pour tout vérifier en déplacement",
    connect: {
      title: "Connectée en une minute.",
      intro: "L’app n’a pas de compte à part. Elle ouvre votre Innkeep, où qu’il soit installé.",
      steps: [
        {
          term: "Téléchargez-la",
          body: "Innkeep est gratuite dans l’App Store. Elle fonctionne sur tous les iPhone récents.",
        },
        {
          term: "Saisissez l’adresse de votre Innkeep",
          body: "La même adresse que dans votre navigateur. Vous la trouverez dans les Réglages, sous Applications, prête à copier.",
        },
        {
          term: "Connectez-vous",
          body: "Avec votre mot de passe, si votre Innkeep en demande un. L’app garde une session, jamais le mot de passe.",
        },
      ],
    },
    extension: {
      title: "L’extension Safari, incluse.",
      intro:
        "Les liens de calendrier ne contiennent que des dates. L’app inclut l’extension Innkeep pour Safari sur iPhone : elle lit vos propres pages Airbnb et Booking.com et les envoie à votre Innkeep, sans ordinateur.",
      steps: [
        {
          term: "Activez-la",
          body: "Sur l’iPhone, ouvrez Réglages, Apps, Safari, Extensions, touchez Innkeep et activez « Autoriser l’extension ».",
        },
        {
          term: "Autorisez-la sur Airbnb et Booking.com",
          body: "Dans Safari, ouvrez airbnb.com et connectez-vous. Touchez l’icône à gauche de la barre d’adresse, puis Innkeep, et choisissez « Toujours autoriser sur ce site web ». Faites de même sur admin.booking.com.",
        },
        {
          term: "Reliez-la à votre Innkeep",
          body: "Depuis la même icône, ouvrez les réglages de l’extension et collez l’adresse de votre Innkeep et son jeton. Les deux se trouvent sur la page « Extension de navigateur » de votre Innkeep.",
        },
        {
          term: "Ouvrez vos réservations",
          body: "Sur votre page de réservations, un petit encadré Innkeep envoie ce qu’elle affiche : voyageurs, versements et prix. Rien n’est lu tant que vous n’ouvrez pas la page.",
        },
      ],
    },
    privacy: {
      title: "Privée par conception.",
      items: [
        {
          term: "Un seul serveur",
          body: "L’app ne communique qu’avec votre Innkeep, à l’adresse que vous saisissez.",
        },
        {
          term: "Rien n’est collecté",
          body: "Aucun suivi, aucune mesure d’audience, aucune publicité, aucun compte chez nous.",
        },
        {
          term: "Pas de mot de passe sur le téléphone",
          body: "Votre mot de passe est envoyé une fois à votre Innkeep et n’est jamais gardé. Se déconnecter efface tout.",
        },
      ],
      link: "Lire la politique de confidentialité de l’app",
    },
    needs: {
      title: "Pas encore d’Innkeep ?",
      body: "L’app a besoin d’un Innkeep auquel se connecter. Demandez un accès anticipé à la version hébergée, ou installez vous-même la version libre et gratuite.",
      access: "Demander un accès anticipé",
      self: "Obtenir Innkeep sur GitHub",
      dashboard: "Ouvrir le tableau de bord",
    },
  },
  settings: {
    title: "App iPhone",
    note: "Les arrivées, les séjours et les ménages sur votre téléphone. Gratuite dans l’App Store.",
    address: "L’adresse à saisir dans l’app",
    addressHelp: "Connectez-vous ensuite avec votre mot de passe, si l’app en demande un.",
    more: "Ce que montre l’app",
  },
};

export const mobile = { en, fr: french(fr) };
