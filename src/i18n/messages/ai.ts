import { french } from "../typography";
/**
 * The public AI page: what an assistant can do with Innkeep through its MCP
 * server, how to connect one, and where it stops. Every tool named here
 * exists in `features/mcp/server.ts`; keep the two in step.
 */
const en = {
  nav: "AI",
  title: "Innkeep for your AI assistant",
  description:
    "Innkeep has a built-in MCP server: Claude or another assistant can read your calendar, cleanings, revenue, reviews and prices, and make the everyday changes you ask for. Here is how.",
  heading: "Ask your assistant about your rentals.",
  lead: "Innkeep has a built-in MCP server. Connect Claude, or any assistant that speaks the Model Context Protocol, and it can read your calendar, your cleanings, your revenue, your reviews and your prices, and add a stay, block dates or tick off a cleaning when you tell it to.",
  wink: "Every product has an AI page now. This is ours.",
  talk: {
    label: "An example conversation",
    you: "You",
    assistant: "Assistant",
    turns: [
      {
        ask: "Who arrives this week?",
        answer:
          "Two arrivals. Léa Martin at Canal Loft on Tuesday for three nights, and Sam Wright at Harbour Studio on Wednesday for four.",
        tool: "list_reservations",
      },
      {
        ask: "Anything I should worry about?",
        answer:
          "One urgent item: Harbour Studio is double booked from 13 to 14 November. Sam Wright came through Airbnb, Ines Ferreira through Booking.com.",
        tool: "list_suggestions",
      },
      {
        ask: "Block the loft from 3 to 5 December for the plumber.",
        answer: "Blocked. Both platforms close those nights the next time they read your calendar link.",
        tool: "block_dates",
      },
    ],
    example: "Names and dates are examples.",
  },
  tools: {
    title: "What it can read, and what it can change.",
    intro:
      "Twelve of them only read. Eleven change something, and only inside Innkeep, the same everyday changes you make in the dashboard: none of them touches your Airbnb or Booking.com account.",
    reads: "Reads",
    writes: "Changes",
    items: [
      {
        name: "list_properties",
        kind: "read",
        body: "Your places: capacity, nightly rate, the listing's title, description and house rules, and how each platform's calendar link is doing.",
      },
      {
        name: "list_reservations",
        kind: "read",
        body: "Stays and blocked dates in a period, across Airbnb, Booking.com and direct bookings, with guest names, payouts, confirmation codes and a flag on double bookings.",
      },
      {
        name: "list_cancelled_reservations",
        kind: "read",
        body: "The stays that were cancelled, which the calendar and the figures leave out.",
      },
      {
        name: "get_cleaning_schedule",
        kind: "read",
        body: "A cleaning for each departure: the day, when the place is free, who cleans, whether a guest arrives the same day, and whether it is done.",
      },
      {
        name: "get_revenue",
        kind: "read",
        body: "Revenue, costs, net and occupancy month by month, and what each platform brought in and cost.",
      },
      {
        name: "list_costs",
        kind: "read",
        body: "What is counted against revenue: each cost with how often it falls, and each loan with what it costs a month.",
      },
      {
        name: "list_reviews",
        kind: "read",
        body: "What guests wrote on Airbnb and Booking.com, with ratings and your replies.",
      },
      {
        name: "get_pricing",
        kind: "read",
        body: "The nightly price each platform shows for the nights ahead, what you keep after its cut, and where the two disagree.",
      },
      {
        name: "get_similar_rentals",
        kind: "read",
        body: "How your price for a stay compares with similar rentals nearby, for the stays you asked to compare.",
      },
      {
        name: "list_suggestions",
        kind: "read",
        body: "What Innkeep thinks needs attention: double bookings, calendars that stopped syncing, listings that read poorly, pricing signals.",
      },
      {
        name: "get_advice",
        kind: "read",
        body: "The advice Claude last wrote for you in the dashboard, when you have asked for some. It never asks for more.",
      },
      {
        name: "get_data_freshness",
        kind: "read",
        body: "When each thing read from the platforms was last read, and what has gone stale.",
      },
      {
        name: "block_dates",
        kind: "write",
        body: "Blocks nights on a place. It refuses when the dates overlap a stay, and the platforms close the nights at their next read of your calendar link, not at once.",
      },
      {
        name: "add_reservation",
        kind: "write",
        body: "Adds a stay you took directly. It refuses dates that overlap another stay.",
      },
      {
        name: "update_reservation",
        kind: "write",
        body: "Changes a stay's guest name, notes and payout, and the dates of a stay you added. A platform's booking keeps its dates.",
      },
      {
        name: "delete_reservation",
        kind: "write",
        body: "Removes a stay or a block you added. A platform's booking is refused: that is cancelled on the platform.",
      },
      {
        name: "set_cleaning_status",
        kind: "write",
        body: "Marks a cleaning done, skipped, or to do again.",
      },
      {
        name: "add_cleaning",
        kind: "write",
        body: "Plans a cleaning no departure asks for.",
      },
      {
        name: "add_cost",
        kind: "write",
        body: "Adds a cost: what it is, how much, how often.",
      },
      {
        name: "delete_cost",
        kind: "write",
        body: "Removes a cost. Loans are changed in the dashboard.",
      },
      {
        name: "dismiss_suggestion",
        kind: "write",
        body: "Puts a suggestion aside once it is dealt with.",
      },
      {
        name: "restore_suggestions",
        kind: "write",
        body: "Brings back the suggestions that were put aside.",
      },
      {
        name: "sync_calendars",
        kind: "write",
        body: "Reads every calendar link again, now. It fetches the platforms' public calendars and changes nothing on them.",
      },
    ] as { name: string; kind: "read" | "write"; body: string }[],
  },
  connect: {
    title: "Connect it in three steps.",
    intro:
      "This works with a self-hosted Innkeep today. Your Settings page shows the same snippets with your own address filled in.",
    steps: [
      {
        title: "Choose a token",
        body: "A long random text only you know. Give it to Innkeep as MCP_TOKEN in your settings file, then restart.",
      },
      {
        title: "Tell your assistant where Innkeep is",
        body: "Let the assistant do it from a ready-made request, or, for Claude Code, run this in a terminal with your address and your token:",
      },
      {
        title: "Ask it something",
        body: "For example: “What are my next arrivals in Innkeep?”",
      },
    ],
    other: "Another assistant that accepts an MCP server over HTTP takes this configuration:",
    desktop: "Claude Desktop needs one more line; Settings in your Innkeep has it ready to copy.",
  },
  limits: {
    title: "Where it stops.",
    items: [
      {
        term: "It sees guest names, payouts and reviews",
        body: "Whatever the assistant reads goes to the company that runs it. Connect one you trust with that.",
      },
      {
        term: "It cannot reach the platforms",
        body: "No prices changed, no messages sent, no listing edited, no booking cancelled. What it changes stays in Innkeep: stays and blocks you added, cleanings, costs and suggestions.",
      },
      {
        term: "It cannot touch who has access",
        body: "Members, invitations, passwords, requests for access and the keys in Settings are out of its reach. So are adding and deleting a property.",
      },
      {
        term: "The token is the only lock",
        body: "Anyone holding it can read your bookings. Keep it out of screenshots, and change it if it leaks.",
      },
      {
        term: "It is off until you turn it on",
        body: "Without MCP_TOKEN the server refuses every request.",
      },
    ],
  },
  also: {
    title: "The other two places AI shows up.",
    advice: {
      term: "Advice from Claude",
      body: "Optional. With your own Anthropic key, Innkeep sends a summary of your account and Claude writes suggestions for your listings. Guest names are never sent.",
    },
    install: {
      term: "An assistant that installs Innkeep",
      body: "The home page has a ready-made request to paste into Claude, ChatGPT or another assistant. It installs Innkeep for you, or guides you step by step.",
      link: "See the request",
    },
  },
  cta: {
    title: "Try it on your own bookings.",
    access: "Request early access",
    self: "Self-host from GitHub",
  },
};

const fr: typeof en = {
  nav: "IA",
  title: "Innkeep pour votre assistant IA",
  description:
    "Innkeep intègre un serveur MCP : Claude ou un autre assistant peut lire votre calendrier, vos ménages, vos revenus, vos avis et vos tarifs, et faire les modifications courantes que vous lui demandez.",
  heading: "Interrogez votre assistant sur vos locations.",
  lead: "Innkeep intègre un serveur MCP. Reliez Claude, ou tout assistant compatible avec le Model Context Protocol : il peut lire votre calendrier, vos ménages, vos revenus, vos avis et vos tarifs, et ajouter un séjour, bloquer des dates ou cocher un ménage quand vous le lui demandez.",
  wink: "Tous les produits ont une page IA désormais. Voici la nôtre.",
  talk: {
    label: "Un exemple de conversation",
    you: "Vous",
    assistant: "Assistant",
    turns: [
      {
        ask: "Qui arrive cette semaine ?",
        answer:
          "Deux arrivées. Léa Martin au Canal Loft mardi pour trois nuits, et Sam Wright au Harbour Studio mercredi pour quatre.",
        tool: "list_reservations",
      },
      {
        ask: "Y a-t-il quelque chose d’inquiétant ?",
        answer:
          "Un point urgent : Harbour Studio est réservé deux fois du 13 au 14 novembre. Sam Wright est passé par Airbnb, Ines Ferreira par Booking.com.",
        tool: "list_suggestions",
      },
      {
        ask: "Bloque le loft du 3 au 5 décembre pour le plombier.",
        answer:
          "C’est bloqué. Les deux plateformes fermeront ces nuits à leur prochaine lecture de votre lien de calendrier.",
        tool: "block_dates",
      },
    ],
    example: "Les noms et les dates sont des exemples.",
  },
  tools: {
    title: "Ce qu’il peut lire, et ce qu’il peut modifier.",
    intro:
      "Douze ne font que lire. Onze modifient quelque chose, et uniquement dans Innkeep, les mêmes gestes courants que dans le tableau de bord : aucun ne touche à votre compte Airbnb ou Booking.com.",
    reads: "Lit",
    writes: "Modifie",
    items: [
      {
        name: "list_properties",
        kind: "read",
        body: "Vos logements : capacité, prix par nuit, titre, description et règlement de l’annonce, et l’état du lien de calendrier de chaque plateforme.",
      },
      {
        name: "list_reservations",
        kind: "read",
        body: "Les séjours et dates bloquées d’une période, sur Airbnb, Booking.com et en direct, avec le nom des voyageurs, les versements, les codes de confirmation et un signal sur les doubles réservations.",
      },
      {
        name: "list_cancelled_reservations",
        kind: "read",
        body: "Les séjours annulés, que le calendrier et les chiffres laissent de côté.",
      },
      {
        name: "get_cleaning_schedule",
        kind: "read",
        body: "Un ménage à chaque départ : le jour, l’heure à partir de laquelle le logement est libre, qui s’en charge, si un voyageur arrive le même jour, et s’il est fait.",
      },
      {
        name: "get_revenue",
        kind: "read",
        body: "Revenus, charges, net et taux d’occupation mois par mois, et ce que chaque plateforme a rapporté et coûté.",
      },
      {
        name: "list_costs",
        kind: "read",
        body: "Ce qui est déduit des revenus : chaque charge avec sa fréquence, et chaque prêt avec ce qu’il coûte par mois.",
      },
      {
        name: "list_reviews",
        kind: "read",
        body: "Ce que les voyageurs ont écrit sur Airbnb et Booking.com, avec les notes et vos réponses.",
      },
      {
        name: "get_pricing",
        kind: "read",
        body: "Le prix par nuit que chaque plateforme affiche pour les nuits à venir, ce qu’il vous reste après sa commission, et là où les deux diffèrent.",
      },
      {
        name: "get_similar_rentals",
        kind: "read",
        body: "Votre prix pour un séjour face aux locations similaires alentour, pour les séjours que vous avez demandé à comparer.",
      },
      {
        name: "list_suggestions",
        kind: "read",
        body: "Ce qu’Innkeep juge à surveiller : doubles réservations, calendriers qui ne se synchronisent plus, annonces qui se lisent mal, signaux de prix.",
      },
      {
        name: "get_advice",
        kind: "read",
        body: "Les derniers conseils que Claude a rédigés pour vous dans le tableau de bord, si vous en avez demandé. Il n’en demande jamais d’autres.",
      },
      {
        name: "get_data_freshness",
        kind: "read",
        body: "La date de dernière lecture de chaque donnée des plateformes, et ce qui doit être relu.",
      },
      {
        name: "block_dates",
        kind: "write",
        body: "Bloque des nuits sur un logement. Il refuse si les dates chevauchent un séjour, et les plateformes ferment ces nuits à leur prochaine lecture de votre lien de calendrier, pas immédiatement.",
      },
      {
        name: "add_reservation",
        kind: "write",
        body: "Ajoute un séjour pris en direct. Il refuse des dates qui chevauchent un autre séjour.",
      },
      {
        name: "update_reservation",
        kind: "write",
        body: "Modifie le nom du voyageur, les notes et le versement d’un séjour, et les dates d’un séjour que vous avez ajouté. Une réservation de plateforme garde ses dates.",
      },
      {
        name: "delete_reservation",
        kind: "write",
        body: "Supprime un séjour ou un blocage que vous avez ajouté. Une réservation de plateforme est refusée : elle s’annule sur la plateforme.",
      },
      {
        name: "set_cleaning_status",
        kind: "write",
        body: "Marque un ménage comme fait, comme inutile, ou à refaire.",
      },
      {
        name: "add_cleaning",
        kind: "write",
        body: "Prévoit un ménage qu’aucun départ ne demande.",
      },
      {
        name: "add_cost",
        kind: "write",
        body: "Ajoute une charge : ce que c’est, combien, à quelle fréquence.",
      },
      {
        name: "delete_cost",
        kind: "write",
        body: "Supprime une charge. Les prêts se modifient dans le tableau de bord.",
      },
      {
        name: "dismiss_suggestion",
        kind: "write",
        body: "Écarte une suggestion une fois traitée.",
      },
      {
        name: "restore_suggestions",
        kind: "write",
        body: "Rétablit les suggestions écartées.",
      },
      {
        name: "sync_calendars",
        kind: "write",
        body: "Relit tous les liens de calendrier, tout de suite. Il récupère les calendriers publics des plateformes et n’y modifie rien.",
      },
    ],
  },
  connect: {
    title: "Le relier en trois étapes.",
    intro:
      "Cela fonctionne dès aujourd’hui avec un Innkeep auto-hébergé. Votre page Réglages affiche les mêmes extraits, avec votre adresse déjà remplie.",
    steps: [
      {
        title: "Choisissez un jeton",
        body: "Un long texte aléatoire connu de vous seul. Donnez-le à Innkeep sous le nom MCP_TOKEN dans votre fichier de réglages, puis redémarrez.",
      },
      {
        title: "Indiquez à votre assistant où se trouve Innkeep",
        body: "Laissez l’assistant le faire à partir d’une demande toute prête ou, pour Claude Code, lancez ceci dans un terminal avec votre adresse et votre jeton :",
      },
      {
        title: "Posez-lui une question",
        body: "Par exemple : « Quelles sont mes prochaines arrivées dans Innkeep ? »",
      },
    ],
    other: "Un autre assistant qui accepte un serveur MCP en HTTP utilise cette configuration :",
    desktop:
      "Claude Desktop demande une ligne de plus ; les Réglages de votre Innkeep la proposent prête à copier.",
  },
  limits: {
    title: "Là où il s’arrête.",
    items: [
      {
        term: "Il voit les noms des voyageurs, les versements et les avis",
        body: "Ce que lit l’assistant part chez l’entreprise qui le fait fonctionner. Reliez-en un à qui vous confiez ces informations.",
      },
      {
        term: "Il ne peut pas atteindre les plateformes",
        body: "Aucun prix modifié, aucun message envoyé, aucune annonce changée, aucune réservation annulée. Ce qu’il modifie reste dans Innkeep : les séjours et blocages que vous avez ajoutés, les ménages, les charges et les suggestions.",
      },
      {
        term: "Il ne peut pas toucher à qui a accès",
        body: "Les membres, les invitations, les mots de passe, les demandes d’accès et les clés des Réglages sont hors de sa portée. Ajouter ou supprimer un logement aussi.",
      },
      {
        term: "Le jeton est le seul verrou",
        body: "Quiconque le détient peut lire vos réservations. Ne le laissez pas apparaître dans une capture d’écran, et changez-le s’il fuit.",
      },
      {
        term: "Désactivé tant que vous ne l’activez pas",
        body: "Sans MCP_TOKEN, le serveur refuse toute demande.",
      },
    ],
  },
  also: {
    title: "Les deux autres endroits où l’IA intervient.",
    advice: {
      term: "Les conseils de Claude",
      body: "Facultatif. Avec votre propre clé Anthropic, Innkeep envoie un résumé de votre compte et Claude rédige des suggestions pour vos annonces. Les noms des voyageurs ne sont jamais envoyés.",
    },
    install: {
      term: "Un assistant qui installe Innkeep",
      body: "La page d’accueil propose une demande toute prête à coller dans Claude, ChatGPT ou un autre assistant. Il installe Innkeep pour vous, ou vous guide pas à pas.",
      link: "Voir la demande",
    },
  },
  cta: {
    title: "Essayez-le sur vos propres réservations.",
    access: "Demander un accès anticipé",
    self: "Auto-héberger depuis GitHub",
  },
};

export const ai = { en, fr: french(fr) };
