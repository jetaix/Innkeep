/** The Messages page: guests' messages, forwarded from the host's mailbox, and the replies sent back by email. */
const en = {
  title: "Messages",
  description: "Your guests' Airbnb messages, forwarded from your mailbox.",
  list: "Conversations",
  you: "You",
  youSaid: (body: string) => `You: ${body}`,
  unread: (n: number) => `${n} unread`,
  noGuestName: "Guest",
  stay: (property: string, dates: string) => `${property} · ${dates}`,
  empty: {
    title: "No messages yet",
    body: "When a guest writes to you on Airbnb, the email Airbnb sends you is forwarded here and the conversation appears.",
  },
  pick: "Choose a conversation.",
  back: "All conversations",
  openOnPlatform: "Open on Airbnb",
  translated: "Translated by Airbnb",
  original: "Original",
  showOriginal: "Show the original",
  sentByEmail: "Sent from your mail app",
  sentByInnkeep: "Sent by Innkeep",
  reply: {
    label: (name: string) => `Reply to ${name}`,
    placeholder: (name: string) => `Reply to ${name}…`,
    send: "Send by email",
    sendNow: "Send",
    hint: (name: string) =>
      `Your mail app opens with this reply. Send it from there: Airbnb passes it on to ${name}.`,
    sendsHint: (name: string) => `Innkeep emails your reply to Airbnb, which passes it on to ${name}.`,
    failed: "Your reply was not sent. Try again, or reply on Airbnb.",
    noAddress: "Airbnb gave no reply address for this conversation. Reply on Airbnb.",
  },
  setup: {
    title: "Forward your Airbnb emails",
    intro:
      "Airbnb emails you each guest message. Forward those emails to your Innkeep address and the conversations show up here.",
    address: "Your Innkeep address",
    gmail: "In Gmail",
    step1:
      "Settings › See all settings › Forwarding and POP/IMAP › Add a forwarding address, and paste your Innkeep address.",
    step2:
      "Gmail sends a confirmation to that address. It appears just below: type the code into Gmail, or open the approval link.",
    step3: "Create a filter with From: express@airbnb.com, and choose Forward to your Innkeep address.",
    step4:
      "In Forwarding and POP/IMAP, leave Disable forwarding selected. The other choice sends your whole inbox to Innkeep, not only Airbnb's emails.",
    other:
      "Outlook, iCloud and other mailboxes have the same kind of rule: forward emails from express@airbnb.com.",
    code: "Gmail's confirmation",
    approve: "Approve forwarding",
    codeFor: (mailbox: string) => `For ${mailbox}`,
    noCode: "Nothing received from Gmail yet.",
    off: "This Innkeep does not receive emails. Set INBOUND_EMAIL_DOMAIN and a way to receive mail (see docs/DEPLOY.md, “Guest messages”).",
    show: "How to forward",
  },
};

const fr: typeof en = {
  title: "Messages",
  description: "Les messages de vos voyageurs Airbnb, transférés depuis votre boîte mail.",
  list: "Conversations",
  you: "Vous",
  youSaid: (body) => `Vous : ${body}`,
  unread: (n) => `${n} non lu${n === 1 ? "" : "s"}`,
  noGuestName: "Voyageur",
  stay: (property, dates) => `${property} · ${dates}`,
  empty: {
    title: "Aucun message pour l’instant",
    body: "Quand un voyageur vous écrit sur Airbnb, l’e-mail qu’Airbnb vous envoie est transféré ici et la conversation apparaît.",
  },
  pick: "Choisissez une conversation.",
  back: "Toutes les conversations",
  openOnPlatform: "Ouvrir sur Airbnb",
  translated: "Traduit par Airbnb",
  original: "Original",
  showOriginal: "Voir l’original",
  sentByEmail: "Envoyé depuis votre messagerie",
  sentByInnkeep: "Envoyé par Innkeep",
  reply: {
    label: (name) => `Répondre à ${name}`,
    placeholder: (name) => `Répondre à ${name}…`,
    send: "Envoyer par e-mail",
    sendNow: "Envoyer",
    hint: (name) =>
      `Votre messagerie s’ouvre avec cette réponse. Envoyez-la de là : Airbnb la transmet à ${name}.`,
    sendsHint: (name) => `Innkeep envoie votre réponse par e-mail à Airbnb, qui la transmet à ${name}.`,
    failed: "Votre réponse n’est pas partie. Réessayez, ou répondez sur Airbnb.",
    noAddress: "Airbnb n’a pas donné d’adresse de réponse pour cette conversation. Répondez sur Airbnb.",
  },
  setup: {
    title: "Transférez vos e-mails Airbnb",
    intro:
      "Airbnb vous envoie un e-mail pour chaque message de voyageur. Transférez ces e-mails à votre adresse Innkeep et les conversations apparaissent ici.",
    address: "Votre adresse Innkeep",
    gmail: "Dans Gmail",
    step1:
      "Paramètres › Voir tous les paramètres › Transfert et POP/IMAP › Ajouter une adresse de transfert, puis collez votre adresse Innkeep.",
    step2:
      "Gmail envoie une confirmation à cette adresse. Elle s’affiche juste en dessous : saisissez le code dans Gmail, ou ouvrez le lien d’approbation.",
    step3: "Créez un filtre avec De : express@airbnb.com, et choisissez Transférer à votre adresse Innkeep.",
    step4:
      "Dans Transfert et POP/IMAP, laissez Désactiver le transfert coché. L’autre choix envoie toute votre boîte de réception à Innkeep, pas seulement les e-mails d’Airbnb.",
    other:
      "Outlook, iCloud et les autres messageries ont le même genre de règle : transférer les e-mails de express@airbnb.com.",
    code: "Confirmation de Gmail",
    approve: "Approuver le transfert",
    codeFor: (mailbox) => `Pour ${mailbox}`,
    noCode: "Rien reçu de Gmail pour l’instant.",
    off: "Cet Innkeep ne reçoit pas d’e-mails. Renseignez INBOUND_EMAIL_DOMAIN et un moyen de recevoir le courrier (voir docs/DEPLOY.md, « Messages des voyageurs »).",
    show: "Comment transférer",
  },
};

export const messages = { en, fr };
