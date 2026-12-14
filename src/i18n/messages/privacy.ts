import { french } from "../typography";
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
      "What the Innkeep website keeps about you: the email address you leave for early access, and nothing else. No advertising, no tracking, no analytics service.",
    lead: "Innkeep is a channel manager for hosts with one or two places. This page says what this website does with data. The phone app and the browser extension each have their own page.",
    sections: [
      {
        heading: "In short",
        paragraphs: [
          "This website shows no advertising, sets no tracking cookie, uses no analytics service and sells nothing to anyone. The only personal data it receives is the email address you type to ask for early access.",
        ],
      },
      {
        heading: "When you ask for early access",
        paragraphs: [
          "The email address you type is sent as one message, through the messaging service Telegram, to the person who maintains Innkeep, with the language of the page you were reading. The website has no database: the address is kept in that conversation and nowhere else.",
          "It is used to write to you about the hosted version, and for nothing else. It is not shared, sold or added to a mailing list run by someone else. To have it deleted, ask at the address under Contact.",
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
          "The hosted version is not open yet, so it keeps nothing. This page will say what it stores, where, and how to delete it before the first account is created.",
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
        "Innkeep for iPhone and Android collects nothing: no account with us, no analytics, no advertising, no tracking. It talks only to the Innkeep you connect it to.",
      lead: "Innkeep for iPhone and Android is the companion to Innkeep, a channel manager that a host runs themselves. This page says what the app does with data.",
      sections: [
        {
          heading: "In short",
          paragraphs: [
            "The app collects nothing. It has no account with us, no analytics, no advertising, no tracking and no third-party SDK. It talks to one server only: the Innkeep you connect it to, at the address you type.",
          ],
        },
        {
          heading: "What the app keeps on your phone",
          items: [
            "The address of your Innkeep, so you do not type it again.",
            "A session token, when your Innkeep asks for a password. Your password is sent once to your Innkeep, which answers with the token. The app keeps the token in the system keychain (iOS) or the system's encrypted store (Android), and never keeps the password.",
          ],
          paragraphs: ["Disconnecting in Settings, or deleting the app, removes both."],
        },
        {
          heading: "What the app sends, and where",
          paragraphs: [
            "The app sends requests to your Innkeep only: to sign in, to read your figures, stays and cleanings, and to mark a cleaning done. What that server keeps is up to whoever runs it. If you run it yourself, that is you, and the data stays in the database you own.",
            "Apart from notifications, which you turn on yourself (below), the app sends nothing to the Innkeep project, to Expo, or to Apple or Google beyond what the operating system itself does for any app, or to anyone else.",
          ],
        },
        {
          heading: "Notifications",
          paragraphs: [
            "They are off until an admin turns them on, on their own phone (More, New and Cancelled Bookings). The phone then gets an address from Apple's or Google's push service; the app exchanges it with Expo's push service for a token and hands that token to your Innkeep. When a booking arrives or is cancelled on Airbnb or Booking.com, your Innkeep sends the notification (the platform, the guest's name, the dates and the property) through Expo, which passes it to Apple or Google to show on your phone. Turning notifications off, or signing out, takes the token back from your Innkeep.",
          ],
        },
        {
          heading: "What appears on screen",
          paragraphs: [
            "The stays you see may include guests' names, dates and confirmation codes. They come from your Innkeep, are shown on your phone, and are not stored by the app beyond what the screen needs while it is open.",
          ],
        },
        {
          heading: "Children",
          paragraphs: [
            "The app is a tool for people who rent out a place. It is not directed at children and collects no data from anyone.",
          ],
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
      "Ce que le site d’Innkeep garde à votre sujet : l’adresse e-mail laissée pour l’accès anticipé, et rien d’autre. Ni publicité, ni suivi, ni service de mesure d’audience.",
    lead: "Innkeep est un channel manager pour les hôtes qui louent un ou deux logements. Cette page dit ce que ce site fait des données. L’application mobile et l’extension de navigateur ont chacune leur page.",
    sections: [
      {
        heading: "En bref",
        paragraphs: [
          "Ce site n’affiche aucune publicité, ne dépose aucun cookie de suivi, n’utilise aucun service de mesure d’audience et ne vend rien à personne. La seule donnée personnelle qu’il reçoit est l’adresse e-mail que vous saisissez pour demander un accès anticipé.",
        ],
      },
      {
        heading: "Quand vous demandez un accès anticipé",
        paragraphs: [
          "L’adresse e-mail que vous saisissez est envoyée en un message, par la messagerie Telegram, à la personne qui maintient Innkeep, avec la langue de la page que vous lisiez. Le site n’a pas de base de données : l’adresse est gardée dans cette conversation et nulle part ailleurs.",
          "Elle sert à vous écrire au sujet de la version hébergée, et à rien d’autre. Elle n’est ni partagée, ni vendue, ni ajoutée à une liste de diffusion tenue par quelqu’un d’autre. Pour la faire supprimer, demandez-le à l’adresse indiquée sous Contact.",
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
          "La version hébergée n’est pas encore ouverte : elle ne garde donc rien. Cette page dira ce qu’elle conserve, où, et comment le supprimer avant la création du premier compte.",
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
        "Innkeep pour iPhone et Android ne collecte rien : ni compte chez nous, ni mesure d’audience, ni publicité, ni suivi. Il ne communique qu’avec l’Innkeep auquel vous le connectez.",
      lead: "Innkeep pour iPhone et Android est le compagnon d’Innkeep, un channel manager que l’hôte héberge lui-même. Cette page dit ce que l’application fait des données.",
      sections: [
        {
          heading: "En bref",
          paragraphs: [
            "L’application ne collecte rien. Elle n’a ni compte chez nous, ni mesure d’audience, ni publicité, ni suivi, ni SDK tiers. Elle ne communique qu’avec un seul serveur : l’Innkeep auquel vous la connectez, à l’adresse que vous saisissez.",
          ],
        },
        {
          heading: "Ce que l’application garde sur votre téléphone",
          items: [
            "L’adresse de votre Innkeep, pour ne pas la ressaisir.",
            "Un jeton de session, quand votre Innkeep demande un mot de passe. Votre mot de passe est envoyé une fois à votre Innkeep, qui répond par ce jeton. L’application garde le jeton dans le trousseau du système (iOS) ou le stockage chiffré du système (Android), et ne garde jamais le mot de passe.",
          ],
          paragraphs: ["Se déconnecter dans les Réglages, ou supprimer l’application, efface les deux."],
        },
        {
          heading: "Ce que l’application envoie, et où",
          paragraphs: [
            "L’application n’envoie de requêtes qu’à votre Innkeep : pour se connecter, pour lire vos chiffres, séjours et ménages, et pour marquer un ménage comme fait. Ce que ce serveur conserve dépend de la personne qui l’exploite. Si c’est vous, les données restent dans la base qui vous appartient.",
            "En dehors des notifications, que vous activez vous-même (ci-dessous), l’application n’envoie rien au projet Innkeep, à Expo, à Apple ou Google au-delà de ce que le système fait de lui-même pour toute application, ni à qui que ce soit d’autre.",
          ],
        },
        {
          heading: "Notifications",
          paragraphs: [
            "Elles sont désactivées jusqu’à ce qu’un administrateur les active, sur son propre téléphone (Plus, Réservations nouvelles et annulées). Le téléphone reçoit alors une adresse du service de notifications d’Apple ou de Google ; l’application l’échange contre un jeton auprès du service de notifications d’Expo et remet ce jeton à votre Innkeep. Quand une réservation arrive ou est annulée sur Airbnb ou Booking.com, votre Innkeep envoie la notification (la plateforme, le nom du voyageur, les dates et le logement) par Expo, qui la transmet à Apple ou Google pour l’afficher sur votre téléphone. Désactiver les notifications, ou se déconnecter, reprend le jeton à votre Innkeep.",
          ],
        },
        {
          heading: "Ce qui s’affiche",
          paragraphs: [
            "Les séjours affichés peuvent comporter le nom des voyageurs, des dates et des codes de confirmation. Ils viennent de votre Innkeep, s’affichent sur votre téléphone et ne sont pas conservés par l’application au-delà de ce dont l’écran a besoin tant qu’il est ouvert.",
          ],
        },
        {
          heading: "Enfants",
          paragraphs: [
            "L’application est un outil pour les personnes qui louent un logement. Elle ne s’adresse pas aux enfants et ne collecte de données de personne.",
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

export const privacy = { en, fr: french(fr) };
