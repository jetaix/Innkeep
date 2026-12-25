import type { PolicySlug } from "@/features/marketing/privacy";

/**
 * The privacy policies. Each says only what the code does today: when the
 * website, the app or the extension starts to keep or send something new,
 * change the text and `PRIVACY_UPDATED_ON` in the same commit. Nothing here
 * may describe the hosted version before it exists. Keep both languages
 * saying the same thing.
 */
type Section = { heading: string; paragraphs?: string[]; items?: string[] };

export type Policy = {
  /** The page title and H1. */
  title: string;
  /** The meta description. */
  description: string;
  lead: string;
  sections: Section[];
};

type Shape = {
  all: string;
  updated: (date: string) => string;
  others: string;
  site: Policy;
  policies: Record<PolicySlug, Policy>;
};

const en: Shape = {
  all: "Privacy",
  updated: (date) => `Last updated on ${date}`,
  others: "Other policies",
  site: {
    title: "Privacy policy",
    description:
      "What the Innkeep website keeps about you, and what the hosted version stores when you create an account. No advertising, no tracking, no analytics service.",
    lead: "Innkeep is a channel manager for hosts with one or two places. This page says what this website does with data. The phone app and the browser extension each have their own page.",
    sections: [
      {
        heading: "In short",
        paragraphs: [
          "This website shows no advertising, sets no tracking cookie, uses no analytics service and sells nothing to anyone. The only personal data it receives is what you give when you create an account on the hosted version.",
        ],
      },
      {
        heading: "What your browser keeps",
        items: [
          "Your language, in a cookie named innkeep-locale, for one year, once you choose one with the language switch.",
          "Light or dark, in your browser's own storage, once you choose one.",
        ],
        paragraphs: ["Neither identifies you, and neither is read by anyone but this website."],
      },
      {
        heading: "What the server sees",
        paragraphs: [
          "The website is served by Vercel. Like any web host, it sees the IP address and the browser of each request, and keeps logs of them for a short time.",
          "The site may also record how fast a page loaded. Such a measure names the page and never the visitor: it carries no cookie, no identifier and no text from the page.",
        ],
      },
      {
        heading: "The demo",
        paragraphs: [
          "Where the website offers a dashboard to try, it is filled with invented bookings. Nothing you do there is saved.",
        ],
      },
      {
        heading: "An Innkeep you run yourself",
        paragraphs: [
          "Innkeep is free software that a host installs on their own computer or server. Its data stays in the database of whoever runs it. The Innkeep project receives none of it: no bookings, no usage figures, no error reports.",
        ],
      },
      {
        heading: "The hosted version",
        paragraphs: [
          "When you create an account, your name and email address are kept by Clerk, the sign-in service. What you put in your Innkeep (places, bookings, costs, cleanings) is kept in a database in the European Union (Supabase, in Ireland), apart from every other account's.",
          "Payment goes through Stripe on the website, or through Apple in the iPhone app. Innkeep never sees your card number. RevenueCat, the service that keeps track of subscriptions, receives their state under an identifier for your space, not your name or email address.",
          "You can delete your account at any time in Settings, Account: your Innkeep's data, your sign-in and any subscription go with it.",
        ],
      },
      {
        heading: "Children",
        paragraphs: ["Innkeep is a tool for people who rent out a place. It is not directed at children."],
      },
      {
        heading: "Changes",
        paragraphs: [
          "A change to this policy is a change to this page, with the date at the top. Its history is public in the project's repository.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          "Open an issue at https://github.com/jetaix/Innkeep/issues. Issues are public: say what you need without writing anything private, and you will be answered there.",
        ],
      },
    ],
  },
  policies: {
    app: {
      title: "Privacy policy of Innkeep for iPhone and Android",
      description:
        "What Innkeep for iPhone and Android keeps and sends: to your Innkeep, and on innkeep.club to the sign-in, subscription and notification services it relies on. No analytics, no advertising, no tracking.",
      lead: "Innkeep for iPhone and Android is the phone app of Innkeep, a channel manager you can run yourself or use hosted at innkeep.club. This page says what the app does with data, and which outside services see what.",
      sections: [
        {
          heading: "In short",
          paragraphs: [
            "The app has no analytics, no advertising, no tracking and no crash reporting. Your data goes to one server: the Innkeep you sign in to, which is innkeep.club unless you type the address of your own.",
            "A few outside services help that server do its job, each for one thing: Clerk to sign in to innkeep.club, Apple and RevenueCat for an App Store subscription, and Apple, Google and Expo for notifications once you turn them on. Each is described below, with what it receives.",
          ],
        },
        {
          heading: "What the app keeps on your phone",
          items: [
            "The address of the Innkeep you signed in to and your role there, so you do not sign in at every launch.",
            "A session token, kept in the system keychain (iOS) or the system's encrypted store (Android). The app never keeps your password.",
            "How you last looked at your stays (list or calendar), and whether you asked for the Face ID lock.",
          ],
          paragraphs: ["Signing out under More, or deleting the app, removes them."],
        },
        {
          heading: "What the app sends to your Innkeep",
          items: [
            "What you sign in with: your email address and password on an Innkeep you run yourself, or the session Clerk gives on innkeep.club (below).",
            "What you add or change: a stay, blocked dates, a cleaning, a cost, a dismissed suggestion, an invitation, a member's role.",
            "Apple's signed receipt, when you subscribe from the iPhone (below).",
          ],
          paragraphs: [
            "Everything else is read: figures, stays, cleanings, places, reviews, prices and members.",
            "On innkeep.club, the Innkeep project runs that server: it is served by Vercel, and your data is kept in a database in the European Union (Supabase, in Ireland), apart from every other account's. If you run your own Innkeep, the data stays in the database you own.",
          ],
        },
        {
          heading: "Signing in to innkeep.club",
          paragraphs: [
            "Signing in to innkeep.club goes through Clerk, the sign-in service, which keeps your name and email address. With Sign in with Apple, Apple's own sheet checks that it is you and gives Clerk your email address (or a private relay address, if you choose to hide yours) and, the first time only, your name. With Google, Google's page opens in a browser sheet and Google gives Clerk your name and email address. With an email code, Clerk sends a six-digit code to your address. The app never sees your Apple or Google password.",
          ],
        },
        {
          heading: "The subscription",
          paragraphs: [
            "Innkeep hosted can be bought in the iPhone app through Apple: payment is charged to your Apple Account, and neither the app nor Innkeep ever sees your card. The app sends Apple's signed receipt to innkeep.club, which passes it to RevenueCat, the service that keeps track of subscriptions. RevenueCat knows your space by an identifier (innkeep-space- and a number), not by your name or email address, and receives your purchase history for Innkeep only.",
            "Under More, Manage Subscription opens RevenueCat's subscription screen, which asks RevenueCat about that same identifier.",
          ],
        },
        {
          heading: "Notifications",
          paragraphs: [
            "They are off until you allow them on your phone. The phone then gets an address from Apple's or Google's push service; the app exchanges it with Expo's push service for a token and hands that token to your Innkeep. When a booking arrives or is cancelled on Airbnb or Booking.com, your Innkeep sends the notification (the platform, the guest's name, the dates and the place) through Expo, which passes it to Apple or Google to show on your phone. The evening cleaning reminder goes the same way.",
            "Today's Live Activity on the Lock Screen is kept up to date by your Innkeep through Apple's push service, with a token iOS gives the app for it. It shows the day's departures and arrivals, never a guest's name.",
            "Turning notifications off, or signing out, takes the tokens back from your Innkeep.",
          ],
        },
        {
          heading: "The Safari extension",
          paragraphs: [
            "The iPhone app comes with Innkeep's extension for Safari. It does nothing until you turn it on in Settings and allow it on a site. It then reads the pages of your own Airbnb and Booking.com host accounts that you open in Safari, and sends what they show (reservations, prices, your listing) to your Innkeep, and to no one else. It reads no password, cookie, guest phone number or message. Its own policy lists everything it reads.",
          ],
        },
        {
          heading: "The invitation App Clip",
          paragraphs: [
            "An invitation link to a team can open a small part of the app, an App Clip, without installing it. It sends the invitation to the Innkeep that made it, shows the next two stays and lets you join. It keeps nothing once closed.",
          ],
        },
        {
          heading: "The lock, and the rating",
          paragraphs: [
            "You can ask the app to open only to you (More, Require Face ID). The phone itself recognises you: the app learns that it did, never your face, your fingerprint or your passcode.",
            "After a good month, the app may ask iOS to show Apple's rating prompt. Apple shows it and receives your rating; the app learns nothing about it.",
          ],
        },
        {
          heading: "What appears on screen",
          paragraphs: [
            "The stays you see may include guests' names, dates and confirmation codes. They come from your Innkeep, are shown on your phone, and are not stored by the app beyond what the screen needs while it is open. Notifications can show a guest's name on the Lock Screen; widgets and the Live Activity do not.",
          ],
        },
        {
          heading: "Deleting your account",
          paragraphs: [
            "On innkeep.club you can delete your account at any time in Settings, Account, on the website: your Innkeep's data and your sign-in go with it. An App Store subscription is cancelled in your Apple Account settings.",
          ],
        },
        {
          heading: "Children",
          paragraphs: ["The app is a tool for people who rent out a place. It is not directed at children."],
        },
        {
          heading: "Changes",
          paragraphs: [
            "A change to this policy is a change to this page, with the date at the top. Its history is public in the project's repository.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["Open an issue at https://github.com/jetaix/Innkeep/issues."],
        },
      ],
    },
    extension: {
      title: "Privacy policy of the Innkeep browser extension",
      description:
        "The Innkeep extension reads pages of your own Airbnb and Booking.com host accounts and sends what they show to your own Innkeep. Its authors receive nothing.",
      lead: "The Innkeep extension is for hosts who use Innkeep, a dashboard they run on their own computer or server. This page says what the extension reads, where it sends it, and what it never does.",
      sections: [
        {
          heading: "In one sentence",
          paragraphs: [
            "The extension reads pages of your own Airbnb and Booking.com host accounts in your browser and sends what they show to your own Innkeep, at the address you typed in its settings. It sends nothing to the extension's authors, and nothing to anyone else.",
          ],
        },
        {
          heading: "What it reads",
          paragraphs: ["Only from pages you open, or that it opens during a run you start yourself:"],
          items: [
            "Reservations: guest name, number of guests, dates, confirmation code, status, date booked and payout. On Booking.com also the price and commission.",
            "Nightly prices shown in your calendars, and the total a guest is shown on your public listing for given dates.",
            "Your listing: title, description, address, check-in and check-out times, house rules, amenities, the addresses of its photos, and its rating.",
            "Reviews of your listing as shown on its public page: the reviewer's public name, rating, date, text, and your reply.",
            "Property pages of your host admin, such as photos, facilities and policies, kept as text.",
          ],
        },
        {
          heading: "What it never reads",
          items: [
            "Passwords, cookies, session tokens or payment card details.",
            "Guest phone numbers and messages.",
            "Door codes, directions, wifi details and check-in instructions.",
            "Pages about payouts to your bank, invoices, bank details, taxes or your account's users.",
            "Any website other than Airbnb and Booking.com.",
          ],
        },
        {
          heading: "Where the data goes",
          paragraphs: [
            "To one address: the Innkeep address you saved in the extension's settings, over the connection you chose. Your browser asks your permission for that address when you save it.",
            "The extension has no server of its own. Its authors receive no data: no reservations, no usage statistics, no error reports. It does not sell data, show advertising, or share data with third parties.",
            "Your Innkeep stores what it receives in its own database. What happens to it there is under the control of whoever runs that Innkeep, and outside this extension.",
          ],
        },
        {
          heading: "What it keeps in your browser",
          paragraphs: [
            "Its settings, in the browser's local extension storage on your device: your Innkeep address, the access token of your Innkeep, whether to send automatically, whether to notify you, and the number of the last event it notified you about. Removing the extension deletes them.",
          ],
        },
        {
          heading: "Notifications",
          paragraphs: [
            "Off unless you tick the notifications box in the settings; your browser then asks your permission. While it is on, the extension asks your own Innkeep every five minutes what happened to your reservations, and shows a notification for each new stay, change of dates or cancellation. It contacts no other address for this, and it does not open or read Airbnb or Booking.com to do it.",
          ],
        },
        {
          heading: "What it does to pages",
          paragraphs: [
            'It adds a small "Send to Innkeep" control on supported pages. It does not change the content of Airbnb or Booking.com, does not click, type or submit anything there, and does not call their APIs. During a run you start from its popup, it moves one visible tab through a fixed list of your own pages and shows a Stop button on each.',
          ],
        },
        {
          heading: "Your choices",
          items: [
            "Turn off automatic sending in the settings, so nothing is sent without a click.",
            "Stop a run at any time with its Stop button.",
            "Untick the notifications box in the settings to stop the regular check.",
            "Remove the extension at any time. Data already in your Innkeep stays there until you delete it in Innkeep.",
          ],
        },
        {
          heading: "Other people's data",
          paragraphs: [
            "Reservations and reviews contain personal data of your guests. You are responsible for holding it lawfully, as you already are when you read it on the platforms. Airbnb's and Booking.com's terms restrict automated collection of data; using this extension on your account is your decision.",
          ],
        },
        {
          heading: "Changes and contact",
          paragraphs: [
            "A change to this policy is a change to this page, with the date at the top. Questions: open an issue at https://github.com/jetaix/Innkeep/issues. The extension's full source code is in the extension folder of the project's repository.",
          ],
        },
      ],
    },
  },
};

const fr: Shape = {
  all: "Confidentialité",
  updated: (date) => `Dernière mise à jour le ${date}`,
  others: "Autres politiques",
  site: {
    title: "Politique de confidentialité",
    description:
      "Ce que le site d’Innkeep garde à votre sujet, et ce que la version hébergée conserve quand vous créez un compte. Ni publicité, ni suivi, ni service de mesure d’audience.",
    lead: "Innkeep est un channel manager pour les hôtes qui louent un ou deux logements. Cette page dit ce que ce site fait des données. L’application mobile et l’extension de navigateur ont chacune leur page.",
    sections: [
      {
        heading: "En bref",
        paragraphs: [
          "Ce site n’affiche aucune publicité, ne dépose aucun cookie de suivi, n’utilise aucun service de mesure d’audience et ne vend rien à personne. Les seules données personnelles qu’il reçoit sont celles que vous donnez en créant un compte sur la version hébergée.",
        ],
      },
      {
        heading: "Ce que garde votre navigateur",
        items: [
          "Votre langue, dans un cookie nommé innkeep-locale, pendant un an, une fois que vous en avez choisi une avec le sélecteur de langue.",
          "Clair ou sombre, dans le stockage de votre navigateur, une fois que vous en avez choisi un.",
        ],
        paragraphs: ["Aucun des deux ne vous identifie, et aucun n’est lu par un autre site que celui-ci."],
      },
      {
        heading: "Ce que voit le serveur",
        paragraphs: [
          "Le site est servi par Vercel. Comme tout hébergeur, il voit l’adresse IP et le navigateur de chaque requête, et en garde des journaux pendant une courte durée.",
          "Le site peut aussi noter la vitesse à laquelle une page s’est chargée. Une telle mesure nomme la page et jamais le visiteur : elle ne porte ni cookie, ni identifiant, ni texte de la page.",
        ],
      },
      {
        heading: "La démo",
        paragraphs: [
          "Là où le site propose un tableau de bord à essayer, il est rempli de réservations inventées. Rien de ce que vous y faites n’est enregistré.",
        ],
      },
      {
        heading: "Un Innkeep que vous hébergez vous-même",
        paragraphs: [
          "Innkeep est un logiciel libre qu’un hôte installe sur son propre ordinateur ou serveur. Ses données restent dans la base de la personne qui l’exploite. Le projet Innkeep n’en reçoit aucune : ni réservations, ni chiffres d’usage, ni rapports d’erreur.",
        ],
      },
      {
        heading: "La version hébergée",
        paragraphs: [
          "Quand vous créez un compte, votre nom et votre adresse e-mail sont conservés par Clerk, le service de connexion. Ce que vous mettez dans votre Innkeep (logements, réservations, charges, ménages) est conservé dans une base de données située dans l’Union européenne (Supabase, en Irlande), à part de celles des autres comptes.",
          "Le paiement passe par Stripe sur le site, ou par Apple dans l’app iPhone. Innkeep ne voit jamais votre numéro de carte. RevenueCat, le service qui tient le registre des abonnements, en reçoit l’état sous un identifiant propre à votre espace, pas votre nom ni votre adresse e-mail.",
          "Vous pouvez supprimer votre compte à tout moment dans Réglages, Compte : les données de votre Innkeep, votre connexion et votre éventuel abonnement disparaissent avec lui.",
        ],
      },
      {
        heading: "Enfants",
        paragraphs: [
          "Innkeep est un outil pour les personnes qui louent un logement. Il ne s’adresse pas aux enfants.",
        ],
      },
      {
        heading: "Modifications",
        paragraphs: [
          "Toute modification de cette politique apparaît sur cette page, avec sa date en haut. Son historique est public dans le dépôt du projet.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          "Ouvrez un ticket sur https://github.com/jetaix/Innkeep/issues. Les tickets sont publics : dites ce dont vous avez besoin sans rien écrire de privé, et l’on vous y répondra.",
        ],
      },
    ],
  },
  policies: {
    app: {
      title: "Politique de confidentialité d’Innkeep pour iPhone et Android",
      description:
        "Ce qu’Innkeep pour iPhone et Android garde et envoie : à votre Innkeep et, sur innkeep.club, aux services de connexion, d’abonnement et de notifications sur lesquels il s’appuie. Ni mesure d’audience, ni publicité, ni suivi.",
      lead: "Innkeep pour iPhone et Android est l’application mobile d’Innkeep, un channel manager que vous pouvez héberger vous-même ou utiliser hébergé sur innkeep.club. Cette page dit ce que l’application fait des données, et quel service extérieur voit quoi.",
      sections: [
        {
          heading: "En bref",
          paragraphs: [
            "L’application n’a ni mesure d’audience, ni publicité, ni suivi, ni rapport de plantage. Vos données vont à un seul serveur : l’Innkeep auquel vous vous connectez, c’est-à-dire innkeep.club, sauf si vous saisissez l’adresse du vôtre.",
            "Quelques services extérieurs aident ce serveur, chacun pour une seule chose : Clerk pour la connexion à innkeep.club, Apple et RevenueCat pour l’abonnement App Store, et Apple, Google et Expo pour les notifications, une fois que vous les avez activées. Chacun est décrit plus bas, avec ce qu’il reçoit.",
          ],
        },
        {
          heading: "Ce que l’application garde sur votre téléphone",
          items: [
            "L’adresse de l’Innkeep auquel vous êtes connecté et votre rôle, pour ne pas vous reconnecter à chaque lancement.",
            "Un jeton de session, gardé dans le trousseau du système (iOS) ou le stockage chiffré du système (Android). L’application ne garde jamais votre mot de passe.",
            "Votre dernière façon de voir les séjours (liste ou calendrier), et si vous avez demandé le verrouillage par Face ID.",
          ],
          paragraphs: ["Se déconnecter depuis Plus, ou supprimer l’application, les efface."],
        },
        {
          heading: "Ce que l’application envoie à votre Innkeep",
          items: [
            "De quoi vous connecter : votre adresse e-mail et votre mot de passe sur un Innkeep que vous hébergez vous-même, ou la session que Clerk délivre sur innkeep.club (voir plus bas).",
            "Ce que vous ajoutez ou modifiez : un séjour, des dates bloquées, un ménage, une charge, une suggestion écartée, une invitation, le rôle d’un membre.",
            "Le reçu signé d’Apple, quand vous vous abonnez depuis l’iPhone (voir plus bas).",
          ],
          paragraphs: [
            "Tout le reste est lu : chiffres, séjours, ménages, logements, avis, tarifs et membres.",
            "Sur innkeep.club, c’est le projet Innkeep qui exploite ce serveur : il est servi par Vercel, et vos données sont conservées dans une base de données située dans l’Union européenne (Supabase, en Irlande), séparée de celles des autres comptes. Si vous hébergez votre propre Innkeep, les données restent dans la base qui vous appartient.",
          ],
        },
        {
          heading: "Se connecter à innkeep.club",
          paragraphs: [
            "La connexion à innkeep.club passe par Clerk, le service de connexion, qui conserve votre nom et votre adresse e-mail. Avec « Se connecter avec Apple », la fenêtre d’Apple vérifie que c’est bien vous et transmet à Clerk votre adresse e-mail (ou une adresse relais privée, si vous choisissez de masquer la vôtre) et, la première fois seulement, votre nom. Avec Google, la page de Google s’ouvre dans une fenêtre de navigateur et Google transmet à Clerk votre nom et votre adresse e-mail. Avec un code par e-mail, Clerk envoie un code à six chiffres à votre adresse. L’application ne voit jamais votre mot de passe Apple ou Google.",
          ],
        },
        {
          heading: "L’abonnement",
          paragraphs: [
            "Innkeep hébergé peut s’acheter dans l’application iPhone, par Apple : le paiement est débité sur votre compte Apple, et ni l’application ni Innkeep ne voient jamais votre carte. L’application envoie le reçu signé d’Apple à innkeep.club, qui le transmet à RevenueCat, le service qui tient le registre des abonnements. RevenueCat connaît votre espace par un identifiant (innkeep-space- suivi d’un numéro), pas par votre nom ni votre adresse e-mail, et ne reçoit que votre historique d’achats pour Innkeep.",
            "Dans Plus, « Gérer l’abonnement » ouvre l’écran d’abonnement de RevenueCat, qui interroge RevenueCat avec ce même identifiant.",
          ],
        },
        {
          heading: "Notifications",
          paragraphs: [
            "Elles restent désactivées tant que vous ne les avez pas autorisées sur votre téléphone. Le téléphone reçoit alors une adresse du service de notifications d’Apple ou de Google ; l’application l’échange contre un jeton auprès du service de notifications d’Expo et remet ce jeton à votre Innkeep. Quand une réservation arrive ou est annulée sur Airbnb ou Booking.com, votre Innkeep envoie la notification (la plateforme, le nom du voyageur, les dates et le logement) par Expo, qui la transmet à Apple ou Google pour l’afficher sur votre téléphone. Le rappel de ménage du soir suit le même chemin.",
            "L’activité en direct du jour, sur l’écran verrouillé, est tenue à jour par votre Innkeep via le service de notifications d’Apple, avec un jeton qu’iOS donne à l’application pour cela. Elle affiche les départs et les arrivées du jour, jamais le nom d’un voyageur.",
            "Désactiver les notifications, ou se déconnecter, reprend les jetons à votre Innkeep.",
          ],
        },
        {
          heading: "L’extension Safari",
          paragraphs: [
            "L’application iPhone est fournie avec l’extension Innkeep pour Safari. Elle ne fait rien tant que vous ne l’avez pas activée dans Réglages et autorisée sur un site. Elle lit alors les pages de vos propres comptes d’hôte Airbnb et Booking.com que vous ouvrez dans Safari, et envoie ce qu’elles affichent (réservations, prix, votre annonce) à votre Innkeep, et à personne d’autre. Elle ne lit ni mot de passe, ni cookie, ni numéro de téléphone ou message de voyageur. Sa propre politique détaille tout ce qu’elle lit.",
          ],
        },
        {
          heading: "L’App Clip d’invitation",
          paragraphs: [
            "Un lien d’invitation à une équipe peut ouvrir une petite partie de l’application, un App Clip, sans l’installer. Il envoie l’invitation à l’Innkeep qui l’a créée, affiche les deux prochains séjours et vous permet de rejoindre l’équipe. Il ne garde rien une fois fermé.",
          ],
        },
        {
          heading: "Le verrouillage, et la note",
          paragraphs: [
            "Vous pouvez demander que l’application ne s’ouvre qu’à vous (Plus, Exiger Face ID). C’est le téléphone qui vous reconnaît : l’application apprend qu’il l’a fait, jamais votre visage, votre empreinte ni votre code.",
            "Après un bon mois, l’application peut demander à iOS d’afficher la fenêtre de notation d’Apple. C’est Apple qui l’affiche et reçoit votre note ; l’application n’en apprend rien.",
          ],
        },
        {
          heading: "Ce qui s’affiche",
          paragraphs: [
            "Les séjours affichés peuvent comporter le nom des voyageurs, des dates et des codes de confirmation. Ils viennent de votre Innkeep, s’affichent sur votre téléphone et ne sont pas conservés par l’application au-delà de ce dont l’écran a besoin tant qu’il est ouvert. Les notifications peuvent afficher le nom d’un voyageur sur l’écran verrouillé ; les widgets et l’activité en direct, non.",
          ],
        },
        {
          heading: "Supprimer votre compte",
          paragraphs: [
            "Sur innkeep.club, vous pouvez supprimer votre compte à tout moment depuis le site, dans Réglages, Compte : les données de votre Innkeep et votre connexion disparaissent avec lui. Un abonnement App Store se résilie dans les réglages de votre compte Apple.",
          ],
        },
        {
          heading: "Enfants",
          paragraphs: [
            "L’application est un outil pour les personnes qui louent un logement. Elle ne s’adresse pas aux enfants.",
          ],
        },
        {
          heading: "Modifications",
          paragraphs: [
            "Toute modification de cette politique apparaît sur cette page, avec sa date en haut. Son historique est public dans le dépôt du projet.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["Ouvrez un ticket sur https://github.com/jetaix/Innkeep/issues."],
        },
      ],
    },
    extension: {
      title: "Politique de confidentialité de l’extension de navigateur Innkeep",
      description:
        "L’extension Innkeep lit les pages de vos propres comptes hôte Airbnb et Booking.com et envoie ce qu’elles montrent à votre propre Innkeep. Ses auteurs ne reçoivent rien.",
      lead: "L’extension Innkeep s’adresse aux hôtes qui utilisent Innkeep, un tableau de bord qu’ils font tourner sur leur propre ordinateur ou serveur. Cette page dit ce que l’extension lit, où elle l’envoie, et ce qu’elle ne fait jamais.",
      sections: [
        {
          heading: "En une phrase",
          paragraphs: [
            "L’extension lit, dans votre navigateur, les pages de vos propres comptes hôte Airbnb et Booking.com et envoie ce qu’elles montrent à votre propre Innkeep, à l’adresse saisie dans ses réglages. Elle n’envoie rien à ses auteurs, ni à qui que ce soit d’autre.",
          ],
        },
        {
          heading: "Ce qu’elle lit",
          paragraphs: [
            "Uniquement sur les pages que vous ouvrez, ou qu’elle ouvre pendant un parcours que vous lancez vous-même :",
          ],
          items: [
            "Les réservations : nom du voyageur, nombre de voyageurs, dates, code de confirmation, statut, date de réservation et versement. Sur Booking.com, aussi le prix et la commission.",
            "Les prix par nuit affichés dans vos calendriers, et le total montré à un voyageur sur votre annonce publique pour des dates données.",
            "Votre annonce : titre, description, adresse, heures d’arrivée et de départ, règlement intérieur, équipements, adresses de ses photos et note.",
            "Les avis sur votre annonce tels qu’ils figurent sur sa page publique : nom public de l’auteur, note, date, texte et votre réponse.",
            "Les pages de votre espace hôte consacrées au logement, comme les photos, les équipements et les conditions, gardées sous forme de texte.",
          ],
        },
        {
          heading: "Ce qu’elle ne lit jamais",
          items: [
            "Les mots de passe, cookies, jetons de session et données de carte bancaire.",
            "Les numéros de téléphone et les messages des voyageurs.",
            "Les codes de porte, itinéraires, identifiants wifi et consignes d’arrivée.",
            "Les pages sur les versements vers votre banque, les factures, les coordonnées bancaires, les impôts ou les utilisateurs de votre compte.",
            "Tout site autre qu’Airbnb et Booking.com.",
          ],
        },
        {
          heading: "Où vont les données",
          paragraphs: [
            "Vers une seule adresse : celle de l’Innkeep enregistrée dans les réglages de l’extension, par la connexion que vous avez choisie. Votre navigateur vous demande l’autorisation pour cette adresse au moment où vous l’enregistrez.",
            "L’extension n’a pas de serveur à elle. Ses auteurs ne reçoivent aucune donnée : ni réservations, ni statistiques d’usage, ni rapports d’erreur. Elle ne vend pas de données, n’affiche pas de publicité et ne partage rien avec des tiers.",
            "Votre Innkeep range ce qu’il reçoit dans sa propre base de données. Ce qu’il en advient dépend de la personne qui exploite cet Innkeep, et non de cette extension.",
          ],
        },
        {
          heading: "Ce qu’elle garde dans votre navigateur",
          paragraphs: [
            "Ses réglages, dans le stockage local des extensions du navigateur, sur votre appareil : l’adresse de votre Innkeep, le jeton d’accès de votre Innkeep, l’envoi automatique ou non, les notifications ou non, et le numéro du dernier événement dont elle vous a averti. Supprimer l’extension les efface.",
          ],
        },
        {
          heading: "Notifications",
          paragraphs: [
            "Désactivées tant que vous ne cochez pas la case des notifications dans les réglages ; votre navigateur vous demande alors l’autorisation. Tant qu’elles sont activées, l’extension demande toutes les cinq minutes à votre propre Innkeep ce qui est arrivé à vos réservations, et affiche une notification pour chaque nouveau séjour, changement de dates ou annulation. Elle ne contacte aucune autre adresse pour cela, et n’ouvre ni ne lit Airbnb ou Booking.com pour le faire.",
          ],
        },
        {
          heading: "Ce qu’elle fait aux pages",
          paragraphs: [
            "Elle ajoute un petit bouton « Envoyer à Innkeep » sur les pages prises en charge. Elle ne modifie pas le contenu d’Airbnb ou de Booking.com, n’y clique pas, n’y saisit et n’y envoie rien, et n’appelle pas leurs API. Pendant un parcours lancé depuis sa fenêtre, elle fait passer un seul onglet visible par une liste fixe de vos propres pages et affiche un bouton Arrêter sur chacune.",
          ],
        },
        {
          heading: "Vos choix",
          items: [
            "Désactivez l’envoi automatique dans les réglages : rien n’est alors envoyé sans un clic.",
            "Arrêtez un parcours à tout moment avec son bouton Arrêter.",
            "Décochez la case des notifications dans les réglages pour arrêter la vérification régulière.",
            "Supprimez l’extension à tout moment. Les données déjà dans votre Innkeep y restent jusqu’à ce que vous les supprimiez dans Innkeep.",
          ],
        },
        {
          heading: "Les données d’autres personnes",
          paragraphs: [
            "Les réservations et les avis contiennent des données personnelles de vos voyageurs. Vous êtes responsable de les détenir légalement, comme vous l’êtes déjà quand vous les lisez sur les plateformes. Les conditions d’Airbnb et de Booking.com restreignent la collecte automatisée de données ; utiliser cette extension sur votre compte est votre décision.",
          ],
        },
        {
          heading: "Modifications et contact",
          paragraphs: [
            "Toute modification de cette politique apparaît sur cette page, avec sa date en haut. Des questions : ouvrez un ticket sur https://github.com/jetaix/Innkeep/issues. Le code source complet de l’extension se trouve dans le dossier extension du dépôt du projet.",
          ],
        },
      ],
    },
  },
};

export const privacy = { en, fr };
