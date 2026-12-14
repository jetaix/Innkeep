/** The Settings page: appearance, the integrations switched on by environment variables, and keyboard shortcuts. */
const en = {
  title: "Settings",
  description:
    "Your account and who shares it, how Innkeep looks, the apps that go with it, and what the server is connected to.",
  tabs: {
    label: "Settings sections",
    account: "Account",
    members: "Members",
    appearance: "Appearance",
    apps: "Apps",
    connections: "Connections",
    data: "Data",
  },
  /** The Apps part: what goes with Innkeep, on a phone, in a browser, in an assistant. */
  apps: {
    assistant: "AI assistant (MCP)",
    /** Names the row of marks under a part: what it runs on or with. */
    worksWith: "Works with",
  },
  appearance: {
    title: "Appearance",
    themeHelp: "Remembered in this browser.",
    languageHelp: "Remembered for this browser. Also changes how dates and amounts are written.",
  },
  integrations: {
    title: "Integrations",
    on: "On",
    off: "Off",
    sync: {
      name: "Calendar sync",
      every: (minutes: number) => `Every ${minutes} minute${minutes === 1 ? "" : "s"}`,
      manual: "Manual only",
      scheduled: "When the scheduler calls",
      body: "Imports every connected Airbnb and Booking.com calendar, so new bookings and blocked dates show up without you asking.",
      onOpen:
        "Opening Innkeep, or coming back to its tab, also imports them when the last import is more than 10 minutes old.",
      /** For the host on Vercel: why a scheduler, what CRON_SECRET is, and who calls. */
      howHosted:
        "On Vercel nothing keeps running between visits, so something has to call Innkeep: a scheduler asks for /api/cron with CRON_SECRET as its password. Each call imports the calendars and sends the Telegram messages, phone notifications and webhooks that are due.",
      whoHosted:
        "Vercel calls once a day, as vercel.json asks: the most its free plan allows. For every 15 minutes, add to the GitHub repository, under Settings, Secrets and variables, Actions, the variable INNKEEP_URL (your address) and the secret CRON_SECRET (the same value as on Vercel): its Sync workflow then calls Innkeep.",
      offHosted:
        "CRON_SECRET is not set, so no scheduler can call Innkeep: calendars are imported only when you open it. Add it in Vercel (your project, Settings, Environment Variables) with a long random value, then redeploy.",
      /** For the host on their own server: the built-in timer. */
      howSelf: (minutes: number) =>
        `While the server runs, Innkeep imports them every ${minutes} minute${minutes === 1 ? "" : "s"} by itself. SYNC_INTERVAL_MINUTES sets how often; 0 turns it off.`,
      offSelf:
        "SYNC_INTERVAL_MINUTES is 0, so nothing imports them in the background. Remove it, or give it a number of minutes, then restart the server.",
    },
    ai: {
      name: "AI advice",
      body: "Lets the Suggestions page ask Claude for advice written for your listings. Listing text and totals are sent; guest names and messages are not.",
    },
    extension: {
      name: "Browser extension",
      body: "Lets the Innkeep extension add guest names, payouts, past stays and listing details from your own Airbnb and Booking.com pages.",
      link: "How to install it",
    },
    telegram: {
      name: "Telegram notifications",
      body: "Sends you a Telegram message each time a cleaning has to be arranged: a new check-out, or a cleaning added by hand. Needs a bot token and a chat.",
    },
    webhook: {
      name: "Webhook for new reservations",
      body: "Posts a sentence to an address of yours each time a reservation arrives, such as “New reservation on Airbnb: Inès, 10 nights at Maison Colibri”. A home automation can say it on a speaker, or pass it on anywhere else.",
      address: "Address to post to",
      hint: "For Home Assistant: the address of a webhook trigger. The sentence arrives as “text”, in the language this page is in when you save.",
      save: "Save",
      saving: "Saving…",
      saved: "Saved. Reservations that arrive from now on are posted there.",
      remove: "Remove",
      test: "Send a test",
      testing: "Sending…",
      tested: "Sent. The address took it.",
      failed: {
        address:
          "That is not an address Innkeep can post to. It starts with https:// or http://, with no name and password in it.",
        private:
          "That address is on a private network, which this Innkeep does not post to. Give it an address reachable from the internet.",
        unreachable: "Nothing answered at that address. Check it, and that the machine behind it is on.",
        status: (status: number) => `The address answered with an error (${status}).`,
      },
    },
    mcp: {
      name: "MCP server",
      body: "Lets an AI assistant read what this dashboard shows (calendar, cleanings, revenue and costs, reviews, prices, suggestions) and make the everyday changes you ask for, over the Model Context Protocol. It cannot reach members, passwords or these settings.",
      /** Under the button that hands these steps to the assistant itself. */
      steps: "Or connect it yourself",
      /** Step 1, when the token is not set yet. */
      token: "Create a secret token: a long random text only you know. This command makes one:",
      /** Step 1, when MCP_TOKEN is set on the server: what the token is, where it is, and what to do without it. */
      tokenSet:
        "Your token is the value of MCP_TOKEN on your server. Innkeep never shows it: whoever has it can read your calendar and revenue.",
      findHosted: "Find it in Vercel: your project, Settings, Environment Variables, MCP_TOKEN.",
      findSelf: "Find it in the .env file of your Innkeep, on the MCP_TOKEN line.",
      lostHosted:
        "Lost it, or Vercel no longer shows it? Make a new one with this command, put it in MCP_TOKEN in place of the old one, then redeploy. Assistants connected with the old token must be connected again.",
      lostSelf:
        "Lost it? Make a new one with this command, put it in MCP_TOKEN in place of the old one, then restart the server. Assistants connected with the old token must be connected again.",
      /** Step 1, in a space that has a token of its own. */
      tokenOwn:
        "Your token is already in the commands below. Whoever has it can read your calendar and revenue: keep it to yourself.",
      whereHosted:
        "Add it in Vercel: your project, Settings, Environment Variables, name MCP_TOKEN. Then redeploy.",
      whereSelf: "Add it to your .env file as MCP_TOKEN, then restart the server.",
      /** `own`: the token is already written in the command, so there is nothing to replace. */
      claudeCode: (own: boolean): string =>
        `Claude Code: run this in a terminal${own ? "" : ", with your token in place of YOUR_MCP_TOKEN"}.`,
      desktop: (own: boolean): string =>
        `Claude Desktop: open Settings, Developer, Edit Config, and add this to the file${own ? "" : ", with your token in place of YOUR_MCP_TOKEN"}. Change nothing else. Node.js must be installed on that computer. Restart Claude Desktop.`,
      other: "Another assistant that accepts an MCP server over HTTP: give it this configuration.",
      tryIt: "Then ask it: “What are my next arrivals in Innkeep?”",
    },
    /** "Change a variable in your environment or `.env` file and restart the server. The README lists them all." */
    footer: {
      beforeFile: "Change a variable in your environment or",
      afterFile: "file and restart the server. The",
      link: "README",
      after: "lists them all.",
    },
  },
  account: {
    title: "Your account",
    note: "The account signed in on this browser.",
    change: "Change your password",
    current: "Current password",
    next: "New password",
    hint: (min: number): string => `At least ${min} characters.`,
    save: "Change password",
    saving: "Saving…",
    saved: "Your password is changed. Other browsers you were signed in on are signed out.",
    wrongCurrent: "That is not your current password.",
    tooShort: (min: number): string => `The new password needs at least ${min} characters.`,
  },
  security: {
    title: "Sign-in and security",
    note: "How you get into Innkeep, and how your account and your data are protected.",
    ways: "Ways to sign in",
    method: {
      email: "Code sent by email",
      google: "Google",
      apple: "Apple",
      password: "Password",
    },
    verified: "Verified",
    unverified: "Not verified",
    lastSignIn: "Last sign-in",
    protection: "How it is protected",
    facts: {
      clerk:
        "Signing in is handled by Clerk, a company whose whole job is sign-in, certified SOC 2 Type 2. Innkeep never sees your Google or Apple password.",
      code: "Each sign-in sends a one-time code to your email. If you add a password, Clerk refuses any that has appeared in a known data leak.",
      session:
        "The proof that you are signed in lasts 60 seconds and is renewed in the background. Innkeep’s server checks it before opening your session.",
      clerkData:
        "Clerk keeps your sign-in details (your email, your linked Google or Apple account) in the United States, under the EU–U.S. Data Privacy Framework.",
      hash: "Your password is never stored: only a salted scrypt hash of it, slow on purpose, so a stolen copy of the database would not give it away.",
      changed: "Changing your password signs you out of every other browser.",
      https: "Every connection to Innkeep is encrypted (HTTPS).",
      open: "Innkeep is open source: anyone can read how it handles your data.",
    },
    /** `where`: a place name ("Ireland (EU)"), or null when the server does not say. */
    data: (where: string | null): string =>
      `Your rentals’ data is kept by Supabase${where ? ` in ${where}` : ""}, in a space of its own: a separate schema and database login that can see no other account, with row-level security on every table.`,
    dataOwn: "Your rentals’ data is kept on your own PostgreSQL server.",
    dataLocal:
      "Your rentals’ data stays on this server, in its data folder. Nothing is sent elsewhere unless you turn on a connection.",
    regions: {
      "eu-west-1": "Ireland (EU)",
      "eu-west-2": "London (UK)",
      "eu-west-3": "Paris (EU)",
      "eu-central-1": "Frankfurt (EU)",
      "eu-central-2": "Zurich (Switzerland)",
      "eu-north-1": "Stockholm (EU)",
      "us-east-1": "North Virginia (US)",
      "us-west-1": "North California (US)",
    } as Record<string, string>,
    links: { clerk: "Clerk’s security", supabase: "Supabase’s security", code: "Innkeep’s code" },
  },
  deletion: {
    title: "Delete your account",
    /** The note beside the part, by what deleting would do. */
    note: {
      space: "Removes your account and everything in your Innkeep, for good.",
      member: "Removes your account. This Innkeep and its data stay with the others who share it.",
      main: "This account runs the main Innkeep of this server, which holds every account: it cannot be deleted from here.",
      lastAdmin:
        "You are the only admin. Make someone else admin in Members, or remove the others, before you delete your account.",
    },
    action: "Delete my account…",
    dialog: "Delete your account?",
    gone: "What is deleted, for good",
    items: {
      data: "Your properties, reservations, calendars, revenue, costs, loans, cleanings, messages and reviews",
      members: "The invitations you made and the other members’ access, if any",
      login: "Your sign-in: your account, and your Clerk sign-in on the hosted version",
      stripe: "Your subscription, cancelled at once: nothing more is charged",
      self: "Your account and your sign-in. The data of this Innkeep stays with the others",
    },
    apple:
      "You subscribed on the iPhone: Apple charges it, so cancel it yourself in your iPhone’s Settings, then your name, Subscriptions.",
    confirm: (email: string): string => `Type ${email} to confirm`,
    submit: "Delete my account",
    deleting: "Deleting…",
    refused: {
      confirm: "That is not the address of this account.",
      billing:
        "Your subscription could not be cancelled, so nothing was deleted. Cancel it in Subscription, then try again.",
      main: "This account cannot be deleted.",
      lastAdmin: "Make someone else admin first.",
    } as Record<string, string>,
  },
  access: {
    title: "Beta access",
    note: "Sign-up is in beta: only the addresses you approve can create an account. Each gets an empty Innkeep of their own, never yours.",
    noEmail:
      "Innkeep sends no email: once you approve someone, tell them yourself that they can create their account.",
    waiting: "Waiting",
    approved: "Approved",
    none: "Nobody has asked yet.",
    approve: "Approve",
    remove: "Remove",
    /** "asked on 5 Dec" */
    asked: (date: string): string => `asked on ${date}`,
    add: "Give access to an address",
    submit: "Give access",
    saving: "Saving…",
    invalid: "That does not look like an email address.",
  },
  members: {
    title: "Members",
    note: "Who can open this Innkeep, and what each of them may do.",
    you: "you",
    lastAdmin: "An Innkeep keeps at least one admin.",
    reset: {
      action: "Reset password",
      /** Above the link, once made. */
      ready: (name: string): string =>
        `Send this link to ${name}. They choose a new password with it. It works once, for two days, and cannot be shown again.`,
    },
    role: "Role",
    /** Under the role, in the list of choices. */
    can: {
      admin: "Sees and changes everything",
      visitor: "Sees the properties and the cleaning only, and marks cleanings as done",
    },
    remove: "Remove",
    confirmRemove: (name: string): string => `Remove ${name}? They are signed out at once.`,
    invite: {
      title: "Invite someone",
      note: "Who is it for? (optional)",
      notePlaceholder: "Sandrine, cleaning",
      submit: "Create the invitation link",
      creating: "Creating…",
      ready: "Send this link to the person. It works once, for seven days, and cannot be shown again.",
      waiting: "Invitations waiting",
      /** "Visitor, for Sandrine, until 5 Dec" */
      pending: (role: string, note: string, until: string): string =>
        `${role}${note ? `, for ${note}` : ""}, until ${until}`,
      revoke: "Cancel",
    },
  },
  shortcuts: {
    title: "Keyboard shortcuts",
    commandMenu: "Open the command menu",
    goTo: (label: string) => `Go to ${label}`,
    add: "Add a booking (Reservations)",
    move: "Move the calendar by four weeks",
    today: "Back to today in the calendar",
    close: "Close the open panel",
  },
};

const fr: typeof en = {
  title: "Réglages",
  description:
    "Votre compte et ceux qui le partagent, l’apparence d’Innkeep, les applications qui l’accompagnent et ce à quoi le serveur est connecté.",
  tabs: {
    label: "Sections des réglages",
    account: "Compte",
    members: "Membres",
    appearance: "Apparence",
    apps: "Applications",
    connections: "Connexions",
    data: "Données",
  },
  apps: {
    assistant: "Assistant IA (MCP)",
    worksWith: "Fonctionne avec",
  },
  appearance: {
    title: "Apparence",
    themeHelp: "Mémorisé dans ce navigateur.",
    languageHelp: "Mémorisée pour ce navigateur. Change aussi le format des dates et des montants.",
  },
  integrations: {
    title: "Intégrations",
    on: "Activé",
    off: "Désactivé",
    sync: {
      name: "Synchronisation des calendriers",
      every: (minutes) => (minutes > 1 ? `Toutes les ${minutes} minutes` : "Toutes les minutes"),
      manual: "Manuelle uniquement",
      scheduled: "À chaque appel du planificateur",
      body: "Importe tous les calendriers Airbnb et Booking.com connectés, pour que les nouvelles réservations et les dates bloquées apparaissent sans que vous le demandiez.",
      onOpen:
        "Ouvrir Innkeep, ou revenir sur son onglet, les importe aussi quand le dernier import date de plus de 10 minutes.",
      howHosted:
        "Sur Vercel, rien ne tourne entre deux visites : quelque chose doit appeler Innkeep. Un planificateur demande /api/cron avec CRON_SECRET comme mot de passe. Chaque appel importe les calendriers et envoie les messages Telegram, les notifications du téléphone et les webhooks prévus.",
      whoHosted:
        "Vercel appelle une fois par jour, comme le demande vercel.json : le maximum de son offre gratuite. Pour toutes les 15 minutes, ajoutez au dépôt GitHub, dans Settings, Secrets and variables, Actions, la variable INNKEEP_URL (votre adresse) et le secret CRON_SECRET (la même valeur que sur Vercel) : son workflow Sync appelle alors Innkeep.",
      offHosted:
        "CRON_SECRET n’est pas défini : aucun planificateur ne peut appeler Innkeep, et les calendriers ne sont importés que quand vous l’ouvrez. Ajoutez-le dans Vercel (votre projet, Settings, Environment Variables) avec une longue valeur aléatoire, puis redéployez.",
      howSelf: (minutes) =>
        `Tant que le serveur tourne, Innkeep les importe de lui-même ${minutes > 1 ? `toutes les ${minutes} minutes` : "toutes les minutes"}. SYNC_INTERVAL_MINUTES règle la fréquence ; 0 la coupe.`,
      offSelf:
        "SYNC_INTERVAL_MINUTES vaut 0 : rien ne les importe en arrière-plan. Retirez-le, ou donnez-lui un nombre de minutes, puis redémarrez le serveur.",
    },
    ai: {
      name: "Conseils par IA",
      body: "Permet à la page Suggestions de demander à Claude des conseils rédigés pour vos annonces. Le texte des annonces et les totaux sont envoyés ; les noms des voyageurs et les messages ne le sont pas.",
    },
    extension: {
      name: "Extension de navigateur",
      body: "Permet à l’extension Innkeep d’ajouter les noms des voyageurs, les versements, les séjours passés et les détails des annonces à partir de vos propres pages Airbnb et Booking.com.",
      link: "Comment l’installer",
    },
    telegram: {
      name: "Notifications Telegram",
      body: "Vous envoie un message Telegram chaque fois qu’un ménage est à demander : un nouveau départ, ou un ménage ajouté à la main. Nécessite le jeton d’un bot et une conversation.",
    },
    webhook: {
      name: "Webhook des nouvelles réservations",
      body: "Envoie une phrase à une adresse de votre choix à chaque réservation qui arrive, par exemple « Nouvelle réservation sur Airbnb : Inès, 10 nuits à Maison Colibri ». Votre domotique peut l’annoncer sur une enceinte, ou la transmettre où vous voulez.",
      address: "Adresse à appeler",
      hint: "Pour Home Assistant : l’adresse d’un déclencheur webhook. La phrase arrive sous « text », dans la langue de cette page au moment de l’enregistrement.",
      save: "Enregistrer",
      saving: "Enregistrement…",
      saved: "Enregistré. Les réservations qui arrivent désormais y sont envoyées.",
      remove: "Retirer",
      test: "Envoyer un test",
      testing: "Envoi…",
      tested: "Envoyé. L’adresse l’a accepté.",
      failed: {
        address:
          "Ce n’est pas une adresse qu’Innkeep peut appeler. Elle commence par https:// ou http://, sans identifiant ni mot de passe.",
        private:
          "Cette adresse est sur un réseau privé, qu’Innkeep n’appelle pas ici. Donnez-lui une adresse joignable depuis Internet.",
        unreachable: "Rien n’a répondu à cette adresse. Vérifiez-la, ainsi que l’appareil censé répondre.",
        status: (status) => `L’adresse a répondu par une erreur (${status}).`,
      },
    },
    mcp: {
      name: "Serveur MCP",
      body: "Permet à un assistant IA de lire ce que montre ce tableau de bord (calendrier, ménages, revenus et charges, avis, tarifs, suggestions) et de faire les modifications courantes que vous lui demandez, via le Model Context Protocol. Il n’atteint ni les membres, ni les mots de passe, ni ces réglages.",
      steps: "Ou connectez-le vous-même",
      token:
        "Créez un jeton secret : un long texte aléatoire que vous seul connaissez. Cette commande en fabrique un :",
      tokenSet:
        "Votre jeton est la valeur de MCP_TOKEN sur votre serveur. Innkeep ne l’affiche jamais : quiconque le possède peut lire votre calendrier et vos revenus.",
      findHosted: "Retrouvez-le dans Vercel : votre projet, Settings, Environment Variables, MCP_TOKEN.",
      findSelf: "Retrouvez-le dans le fichier .env de votre Innkeep, à la ligne MCP_TOKEN.",
      lostHosted:
        "Perdu, ou Vercel ne l’affiche plus ? Créez-en un nouveau avec cette commande, mettez-le dans MCP_TOKEN à la place de l’ancien, puis redéployez. Les assistants connectés avec l’ancien jeton doivent être reconnectés.",
      lostSelf:
        "Perdu ? Créez-en un nouveau avec cette commande, mettez-le dans MCP_TOKEN à la place de l’ancien, puis redémarrez le serveur. Les assistants connectés avec l’ancien jeton doivent être reconnectés.",
      tokenOwn:
        "Votre jeton est déjà dans les commandes ci-dessous. Quiconque le possède peut lire votre calendrier et vos revenus : gardez-le pour vous.",
      whereHosted:
        "Ajoutez-le dans Vercel : votre projet, Settings, Environment Variables, nom MCP_TOKEN. Puis redéployez.",
      whereSelf: "Ajoutez-le à votre fichier .env sous le nom MCP_TOKEN, puis redémarrez le serveur.",
      claudeCode: (own) =>
        `Claude Code : lancez ceci dans un terminal${own ? "" : ", avec votre jeton à la place de YOUR_MCP_TOKEN"}.`,
      desktop: (own) =>
        `Claude Desktop : ouvrez Settings, Developer, Edit Config, et ajoutez ceci au fichier${own ? "" : ", avec votre jeton à la place de YOUR_MCP_TOKEN"}. Ne changez rien d’autre. Node.js doit être installé sur cet ordinateur. Redémarrez Claude Desktop.`,
      other: "Un autre assistant qui accepte un serveur MCP en HTTP : donnez-lui cette configuration.",
      tryIt: "Demandez-lui ensuite : « Quelles sont mes prochaines arrivées dans Innkeep ? »",
    },
    footer: {
      beforeFile: "Modifiez une variable dans votre environnement ou dans votre fichier",
      afterFile: "puis redémarrez le serveur. Le",
      link: "README",
      after: "les recense toutes.",
    },
  },
  account: {
    title: "Votre compte",
    note: "Le compte ouvert dans ce navigateur.",
    change: "Changer votre mot de passe",
    current: "Mot de passe actuel",
    next: "Nouveau mot de passe",
    hint: (min) => `Au moins ${min} caractères.`,
    save: "Changer le mot de passe",
    saving: "Enregistrement…",
    saved: "Mot de passe changé. Les autres navigateurs où vous étiez connecté sont déconnectés.",
    wrongCurrent: "Ce n’est pas votre mot de passe actuel.",
    tooShort: (min) => `Le nouveau mot de passe doit compter au moins ${min} caractères.`,
  },
  security: {
    title: "Connexion et sécurité",
    note: "Comment vous entrez dans Innkeep, et comment votre compte et vos données sont protégés.",
    ways: "Moyens de connexion",
    method: {
      email: "Code reçu par e-mail",
      google: "Google",
      apple: "Apple",
      password: "Mot de passe",
    },
    verified: "Vérifiée",
    unverified: "Non vérifiée",
    lastSignIn: "Dernière connexion",
    protection: "Ce qui vous protège",
    facts: {
      clerk:
        "La connexion est confiée à Clerk, dont c’est le métier, certifié SOC 2 Type 2. Innkeep ne voit jamais votre mot de passe Google ou Apple.",
      code: "À chaque connexion, un code à usage unique part sur votre e-mail. Si vous ajoutez un mot de passe, Clerk refuse ceux déjà apparus dans une fuite de données connue.",
      session:
        "La preuve de votre connexion vaut 60 secondes et se renouvelle en arrière-plan. Le serveur d’Innkeep la vérifie avant d’ouvrir votre session.",
      clerkData:
        "Clerk conserve vos informations de connexion (votre e-mail, votre compte Google ou Apple associé) aux États-Unis, dans le cadre du Data Privacy Framework UE–États-Unis.",
      hash: "Votre mot de passe n’est jamais conservé : seule une empreinte scrypt salée l’est, lente à calculer exprès, pour qu’une copie volée de la base ne le livre pas.",
      changed: "Changer de mot de passe vous déconnecte de tous les autres navigateurs.",
      https: "Toute connexion à Innkeep est chiffrée (HTTPS).",
      open: "Innkeep est open source : chacun peut lire comment il traite vos données.",
    },
    data: (where: string | null): string =>
      `Les données de vos locations sont hébergées par Supabase${where ? ` en ${where}` : ""}, dans un espace à part : un schéma et un identifiant de base de données qui ne voient aucun autre compte, avec la sécurité au niveau des lignes sur chaque table.`,
    dataOwn: "Les données de vos locations restent sur votre propre serveur PostgreSQL.",
    dataLocal:
      "Les données de vos locations restent sur ce serveur, dans son dossier de données. Rien ne part ailleurs, sauf si vous activez une connexion.",
    regions: {
      "eu-west-1": "Irlande (UE)",
      "eu-west-2": "Angleterre (Londres)",
      "eu-west-3": "France (Paris)",
      "eu-central-1": "Allemagne (Francfort)",
      "eu-central-2": "Suisse (Zurich)",
      "eu-north-1": "Suède (Stockholm)",
      "us-east-1": "Virginie (États-Unis)",
      "us-west-1": "Californie (États-Unis)",
    } as Record<string, string>,
    links: { clerk: "Sécurité de Clerk", supabase: "Sécurité de Supabase", code: "Code d’Innkeep" },
  },
  deletion: {
    title: "Supprimer votre compte",
    note: {
      space: "Supprime votre compte et tout ce que contient votre Innkeep, définitivement.",
      member:
        "Supprime votre compte. Cet Innkeep et ses données restent aux autres personnes qui le partagent.",
      main: "Ce compte fait tourner l’Innkeep principal de ce serveur, qui contient tous les comptes : il ne peut pas être supprimé d’ici.",
      lastAdmin:
        "Il n’y a pas d’autre administrateur. Nommez quelqu’un d’autre administrateur dans Membres, ou retirez les autres, avant de supprimer votre compte.",
    },
    action: "Supprimer mon compte…",
    dialog: "Supprimer votre compte ?",
    gone: "Ce qui est supprimé, définitivement",
    items: {
      data: "Vos logements, réservations, calendriers, revenus, charges, crédits, ménages, messages et avis",
      members: "Les invitations que vous avez faites et l’accès des autres membres, s’il y en a",
      login: "Votre connexion : votre compte, et votre identifiant Clerk sur la version hébergée",
      stripe: "Votre abonnement, résilié aussitôt : plus rien n’est prélevé",
      self: "Votre compte et votre connexion. Les données de cet Innkeep restent aux autres",
    },
    apple:
      "L’abonnement a été pris sur l’iPhone : c’est Apple qui le prélève. Résiliez-le vous-même dans Réglages, votre nom, Abonnements.",
    confirm: (email: string): string => `Saisissez ${email} pour confirmer`,
    submit: "Supprimer mon compte",
    deleting: "Suppression…",
    refused: {
      confirm: "Ce n’est pas l’adresse de ce compte.",
      billing:
        "Votre abonnement n’a pas pu être résilié, donc rien n’a été supprimé. Résiliez-le dans Abonnement, puis réessayez.",
      main: "Ce compte ne peut pas être supprimé.",
      lastAdmin: "Nommez d’abord quelqu’un d’autre administrateur.",
    } as Record<string, string>,
  },
  access: {
    title: "Accès bêta",
    note: "L’inscription est en bêta : seules les adresses que vous approuvez peuvent créer un compte. Chaque adresse reçoit son propre Innkeep vide, jamais le vôtre.",
    noEmail:
      "Innkeep n’envoie aucun e-mail : après avoir approuvé une adresse, prévenez vous-même la personne qu’elle peut créer son compte.",
    waiting: "En attente",
    approved: "Approuvées",
    none: "Personne n’a encore demandé.",
    approve: "Approuver",
    remove: "Retirer",
    asked: (date) => `demandé le ${date}`,
    add: "Donner l’accès à une adresse",
    submit: "Donner l’accès",
    saving: "Enregistrement…",
    invalid: "Cela ne ressemble pas à une adresse e-mail.",
  },
  members: {
    title: "Membres",
    note: "Qui peut ouvrir cet Innkeep, et ce que chacun peut y faire.",
    you: "vous",
    lastAdmin: "Un Innkeep doit garder au moins un administrateur.",
    reset: {
      action: "Réinitialiser le mot de passe",
      ready: (name) =>
        `Envoyez ce lien à ${name}, qui choisira un nouveau mot de passe. Valable une seule fois, pendant deux jours ; il ne sera plus affiché ensuite.`,
    },
    role: "Rôle",
    can: {
      admin: "Voit et modifie tout",
      visitor: "Voit seulement les logements et le ménage, et marque les ménages faits",
    },
    remove: "Retirer",
    confirmRemove: (name) => `Retirer ${name} ? Cette personne est déconnectée aussitôt.`,
    invite: {
      title: "Inviter quelqu’un",
      note: "Pour qui ? (facultatif)",
      notePlaceholder: "Sandrine, ménage",
      submit: "Créer le lien d’invitation",
      creating: "Création…",
      ready:
        "Envoyez ce lien à la personne. Valable une seule fois, pendant sept jours ; il ne sera plus affiché ensuite.",
      waiting: "Invitations en attente",
      pending: (role, note, until) => `${role}${note ? `, pour ${note}` : ""}, jusqu’au ${until}`,
      revoke: "Annuler",
    },
  },
  shortcuts: {
    title: "Raccourcis clavier",
    commandMenu: "Ouvrir le menu de commandes",
    goTo: (label) => `Aller à ${label}`,
    add: "Ajouter une réservation (Réservations)",
    move: "Déplacer le calendrier de quatre semaines",
    today: "Revenir à aujourd’hui dans le calendrier",
    close: "Fermer le panneau ouvert",
  },
};

export const settings = { en, fr };
