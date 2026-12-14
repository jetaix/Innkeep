/** The hosted version's price: the pricing page, the subscription in Settings, the page after the trial, the operator's page. */
const en = {
  plans: {
    title: "Pricing",
    description: (price: string): string =>
      `Innkeep is free to run yourself. The hosted version is ${price} a month, with a 7-day free trial.`,
    heading: (price: string): string => `Free on your own server. ${price} a month when we host it.`,
    intro:
      "Innkeep is open source. Run it yourself for nothing, forever, or let us run it for you: same app, nothing to install, updates and backups included.",
    perMonth: "/ month",
    free: "Free",
    selfHosted: {
      name: "Self-hosted",
      tagline: "On your computer, a small server or your own Vercel.",
      points: [
        "Every feature, no limits",
        "Your data stays on your machine",
        "The iPhone app and the browser extension",
        "You install and update it",
      ],
      cta: "Install it",
    },
    hosted: {
      name: "Hosted",
      tagline: "We run it for you. Sign up and add your calendars.",
      points: [
        "Every feature, no limits",
        "Nothing to install, always up to date",
        "Calendars synced for you through the day",
        "The iPhone app and the browser extension",
        "Cancel anytime",
      ],
      trial: (days: number, price: string): string =>
        `${days} days free, then ${price} a month. No card needed to start.`,
      cta: "Start the free trial",
    },
    questions: "Questions",
    faq: [
      {
        q: "What happens when the trial ends?",
        a: "Innkeep asks you to subscribe. Your data stays where it is: subscribe and you carry on where you left off.",
      },
      {
        q: "Can I pay in the iPhone app?",
        a: "Yes. Subscribe on the web with a card, or in the iPhone app through the App Store. Either opens Innkeep everywhere.",
      },
      {
        q: "Can I move from hosted to self-hosted?",
        a: "Yes. Export your data from Settings and import it into your own Innkeep.",
      },
    ],
  },
  subscription: {
    title: "Subscription",
    note: (price: string): string => `The hosted Innkeep is ${price} a month.`,
    trial: (days: number): string =>
      days === 1 ? "1 day of free trial left." : `${days} days of free trial left.`,
    trialEnds: (date: string): string => `The free trial ends on ${date}.`,
    paid: (date: string): string => `Subscribed. Renews on ${date}.`,
    ending: (date: string): string => `Cancelled. Innkeep stays open until ${date}.`,
    expired: "The free trial is over.",
    throughApple:
      "Paid through the App Store: manage it in your iPhone's Settings, under your name, then Subscriptions.",
    subscribe: (price: string): string => `Subscribe for ${price} a month`,
    manage: "Manage the subscription",
    opening: "Opening…",
    thanks: "Thank you! Your subscription is active.",
    failed: "Stripe could not be reached. Try again in a moment.",
  },
  trialButton: {
    prefix: "Free trial",
    left: (days: number): string => (days <= 1 ? "Last day" : `${days} days left`),
    subscribe: "Subscribe",
    opening: "Opening…",
    hint: (price: string): string => `Subscribe for ${price} a month. Your data stays as it is.`,
  },
  paywall: {
    title: "Your free trial is over",
    intro: "Subscribe to keep using Innkeep. Your bookings, costs and settings are all still here.",
    price: (price: string): string => `${price} a month, cancel anytime.`,
    adminOnly: "Ask an admin of this Innkeep to subscribe.",
    signOut: "Sign out",
    pricing: "See pricing",
  },
  admin: {
    title: "Operator",
    intro: "The early access waitlist and every account on this Innkeep.",
    username: "Username",
    password: "Password",
    submit: "Sign in",
    wrong: "That username and password do not match.",
    signOut: "Sign out",
    users: "Users",
    spaces: "Innkeeps",
    name: "Name",
    email: "Email",
    role: "Role",
    space: "Innkeep",
    plan: "Plan",
    joined: "Joined",
    plans: { free: "Free", trial: "Trial", paid: "Paid", expired: "Expired" },
    empty: "No accounts yet.",
    waitlist: {
      title: "Early access waitlist",
      /** "2 waiting" */
      count: (n: number): string => `${n} waiting`,
      emailOn: "Approving lets the address sign up and emails the person, in the language they asked in.",
      emailOff:
        "Approving lets the address sign up. No email is sent: set EMAIL_FROM and a Resend key allowed to send, or write to the person yourself.",
      emailed: (email: string): string => `Approved. ${email} has been emailed.`,
      writeYourself: (email: string): string => `Approved. Tell ${email} they can sign up now.`,
      writeTo: "Write to them",
      emailFailed: (email: string, error: string): string =>
        `Approved, but the email to ${email} failed: ${error}`,
      telegramTest: "Test the Telegram alert",
      telegramSending: "Sending…",
      telegramSent: "Sent. Check the Telegram chat.",
      telegramFailed: (error: string): string => `Telegram refused it: ${error}`,
      telegramOff: "No Telegram alert: TELEGRAM_BOT_TOKEN is not set.",
    },
  },
};

const fr: typeof en = {
  plans: {
    title: "Tarifs",
    description: (price) =>
      `Innkeep est gratuit si vous l’hébergez vous-même. La version hébergée coûte ${price} par mois, avec 7 jours d’essai gratuit.`,
    heading: (price) => `Gratuit sur votre serveur. ${price} par mois quand on l’héberge pour vous.`,
    intro:
      "Innkeep est open source. Hébergez-le vous-même gratuitement, pour toujours, ou laissez-nous le faire : la même application, rien à installer, mises à jour et sauvegardes comprises.",
    perMonth: "/ mois",
    free: "Gratuit",
    selfHosted: {
      name: "Auto-hébergé",
      tagline: "Sur votre ordinateur, un petit serveur ou votre propre Vercel.",
      points: [
        "Toutes les fonctionnalités, sans limite",
        "Vos données restent chez vous",
        "L’app iPhone et l’extension de navigateur",
        "Vous l’installez et le mettez à jour",
      ],
      cta: "L’installer",
    },
    hosted: {
      name: "Hébergé",
      tagline: "On s’en occupe. Créez un compte et ajoutez vos calendriers.",
      points: [
        "Toutes les fonctionnalités, sans limite",
        "Rien à installer, toujours à jour",
        "Calendriers synchronisés tout au long de la journée",
        "L’app iPhone et l’extension de navigateur",
        "Résiliable à tout moment",
      ],
      trial: (days, price) => `${days} jours gratuits, puis ${price} par mois. Aucune carte pour commencer.`,
      cta: "Commencer l’essai gratuit",
    },
    questions: "Questions",
    faq: [
      {
        q: "Que se passe-t-il à la fin de l’essai ?",
        a: "Innkeep vous propose de vous abonner. Vos données restent en place : abonnez-vous et reprenez là où vous en étiez.",
      },
      {
        q: "Puis-je payer dans l’app iPhone ?",
        a: "Oui. Abonnez-vous sur le web par carte, ou dans l’app iPhone via l’App Store. Les deux donnent accès à Innkeep partout.",
      },
      {
        q: "Puis-je passer de la version hébergée à l’auto-hébergement ?",
        a: "Oui. Exportez vos données depuis les Réglages et importez-les dans votre propre Innkeep.",
      },
    ],
  },
  subscription: {
    title: "Abonnement",
    note: (price) => `L’Innkeep hébergé coûte ${price} par mois.`,
    trial: (days) =>
      days === 1 ? "Il reste 1 jour d’essai gratuit." : `Il reste ${days} jours d’essai gratuit.`,
    trialEnds: (date) => `L’essai gratuit se termine le ${date}.`,
    paid: (date) => `Abonné. Renouvellement le ${date}.`,
    ending: (date) => `Résilié. Innkeep reste ouvert jusqu’au ${date}.`,
    expired: "L’essai gratuit est terminé.",
    throughApple:
      "Payé via l’App Store : gérez-le dans les Réglages de votre iPhone, sous votre nom, puis Abonnements.",
    subscribe: (price) => `S’abonner pour ${price} par mois`,
    manage: "Gérer l’abonnement",
    opening: "Ouverture…",
    thanks: "Merci ! Votre abonnement est actif.",
    failed: "Impossible de joindre Stripe. Réessayez dans un instant.",
  },
  trialButton: {
    prefix: "Essai gratuit",
    left: (days) => (days <= 1 ? "Dernier jour" : `${days} jours restants`),
    subscribe: "S’abonner",
    opening: "Ouverture…",
    hint: (price) => `Abonnez-vous pour ${price} par mois. Vos données restent telles quelles.`,
  },
  paywall: {
    title: "Votre essai gratuit est terminé",
    intro:
      "Abonnez-vous pour continuer à utiliser Innkeep. Vos réservations, charges et réglages sont toujours là.",
    price: (price) => `${price} par mois, résiliable à tout moment.`,
    adminOnly: "Demandez à un admin de cet Innkeep de s’abonner.",
    signOut: "Se déconnecter",
    pricing: "Voir les tarifs",
  },
  admin: {
    title: "Opérateur",
    intro: "La liste d’attente de l’accès anticipé et tous les comptes de cet Innkeep.",
    username: "Identifiant",
    password: "Mot de passe",
    submit: "Se connecter",
    wrong: "Cet identifiant et ce mot de passe ne correspondent pas.",
    signOut: "Se déconnecter",
    users: "Utilisateurs",
    spaces: "Innkeeps",
    name: "Nom",
    email: "E-mail",
    role: "Rôle",
    space: "Innkeep",
    plan: "Formule",
    joined: "Inscrit le",
    plans: { free: "Gratuit", trial: "Essai", paid: "Payant", expired: "Expiré" },
    empty: "Aucun compte pour l’instant.",
    waitlist: {
      title: "Liste d’attente de l’accès anticipé",
      count: (n) => `${n} en attente`,
      emailOn:
        "Approuver une adresse lui permet de s’inscrire, et la personne reçoit un e-mail dans la langue de sa demande.",
      emailOff:
        "Approuver une adresse lui permet de s’inscrire, mais aucun e-mail n’est envoyé : renseignez EMAIL_FROM et une clé Resend autorisée à envoyer, ou écrivez vous-même à la personne.",
      emailed: (email) => `Adresse approuvée. Un e-mail a été envoyé à ${email}.`,
      writeYourself: (email) => `Adresse approuvée. Prévenez ${email} que l’inscription est ouverte.`,
      writeTo: "Lui écrire",
      emailFailed: (email, error) => `Adresse approuvée, mais l’e-mail à ${email} n’est pas parti : ${error}`,
      telegramTest: "Tester l’alerte Telegram",
      telegramSending: "Envoi…",
      telegramSent: "Message envoyé. Vérifiez la conversation Telegram.",
      telegramFailed: (error) => `Telegram a refusé le message : ${error}`,
      telegramOff: "Pas d’alerte Telegram : TELEGRAM_BOT_TOKEN n’est pas renseigné.",
    },
  },
};

export const billing = { en, fr };
