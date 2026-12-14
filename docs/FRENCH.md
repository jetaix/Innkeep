# Writing Innkeep in French

Innkeep's French is written, not translated. Each French string should read
as if a French host had written it for other French hosts, without ever
having seen the English. The English and the French say the same thing; they
do not have to say it the same way.

This guide applies to every French text: the web app and site
(`src/i18n/messages/*.ts`), the iPhone app (`mobile/strings/fr.json`), its
widgets, Live Activity, App Clip and Siri phrases
(`mobile/native/lproj/fr.lproj/`), notifications, emails, the App Store page
(`mobile/store.config.json`, `mobile/docs/store/`) and the French docs.

It does not invent rules. It picks, from the references at the end, what
matters for a small app for holiday-rental hosts, and adds Innkeep's own
words.

## How to write a French string

1. **Start from the meaning, not the sentence.** Read the English, close it,
   and ask: "What would a French host say here?" Then write that. Mozilla's
   rule for every locale: _avoid literal translation at all costs; meaning is
   everything._
2. **Use Innkeep's words.** The [glossary](#innkeeps-glossary) below fixes one
   French word per idea. Use it even when another word would also be right.
3. **Check it in place.** Read the string on its screen, in French, beside the
   strings around it. A label that is fine alone can clash with its button.
4. **Read it aloud.** If you would not say it to someone at the door of a
   rental, rewrite it.

Marketing, onboarding and App Store texts are _rewritten_ in French
(transcreation): same promise, French phrasing, French rhythm, and they may be
shorter or longer than the English. Interface labels, errors and settings stay
close in meaning to the English, so both languages describe the same control.

## Voice

- **"Vous", always.** Innkeep says _vous_ to the host, never _tu_. (Decided
  December 2026.) The one exception is text the host sends to someone else in
  their own name, such as the prompt they paste into an AI assistant; it is
  written the way the host would write it.
- **Plain and calm.** Short sentences, everyday words, the important thing
  first. No jargon, no exclamation marks except in a real greeting ("Merci !").
- **Gender-neutral by rephrasing, not by "(e)" or "·e".** Write around the
  gender: "Ce téléphone reste connecté" rather than "Vous restez connecté(e)",
  "Nous vous écrirons dès que…" rather than "Vous serez prévenu(e)…".
- **Active voice, present tense.** French uses the present where English uses
  the future for something that is simply how the app works: "Innkeep relit
  vos calendriers toutes les 15 minutes", not "Innkeep relira…".
- **No "Ceci".** "This will…" becomes "Cette action…", or name the thing:
  "Ceci est une démo" → "Mode démo : rien n'est enregistré".

## Interface conventions

| Element                   | Rule                                                            | Example                                                   |
| ------------------------- | --------------------------------------------------------------- | --------------------------------------------------------- |
| Buttons, menu items       | Infinitive                                                      | "Enregistrer", "Ajouter un logement", "Tout sélectionner" |
| Instructions to the host  | Imperative with _vous_                                          | "Collez le lien de calendrier."                           |
| "Please …"                | Drop it; use the imperative. "Veuillez" only in a formal notice | "Please try again" → "Réessayez."                         |
| Titles, sections, dialogs | A noun phrase, never a question or "Comment…"                   | "How to install" → "Installation"                         |
| "-ing" progress labels    | A noun, or the infinitive + "…"                                 | "Syncing…" → "Synchronisation…"                           |
| Confirmations             | A question about the thing                                      | "Supprimer ce séjour ?"                                   |
| Empty states              | Say what is missing, then what to do                            | "Aucun logement. Ajoutez-en un pour commencer."           |
| Errors                    | What happened, then what to do; no blame, no "Oops"             | "Adresse injoignable. Vérifiez-la, puis réessayez."       |
| Done states               | Past participle agreeing with the thing                         | "Ménage fait", "Mot de passe changé"                      |

Write "Tout sélectionner", not "Sélectionner tout"; "Tout voir (12)", not
"Voir tout".

## Typography

French typography follows the Imprimerie nationale's _Lexique des règles
typographiques_, as summarised by Mozilla and the OQLF.

- **Spaces before punctuation.** A non-breaking space before `: ; ? !` and
  inside `« »`, so a question mark never wraps to a line of its own. Never
  leave the space out ("Supprimer ?", not "Supprimer?"). In
  `src/i18n/messages/`, type a normal space: `src/i18n/typography.ts` turns
  it into a narrow non-breaking space (U+202F) before `; ? !` and a
  non-breaking space (U+00A0) before `:` and inside `« »` when French is
  shown. In `mobile/strings/fr.json` and the `.strings` files, which no code
  reads first, write the non-breaking character itself.
  `src/i18n/typography.test.ts` checks both.
- **Quotes** are « guillemets » with spaces inside. Quotes inside quotes are
  “ ”. Never `"…"`.
- **Apostrophe** is the curly `’`, never `'`.
- **Ellipsis** is the single character `…`, never three dots.
- **Capitals** on the first word only, in titles, buttons and tabs:
  "Prochaines arrivées", not "Prochaines Arrivées". Accents stay on capitals:
  "État", "À venir", "Écran verrouillé". No sentences in capitals, except the
  App Store description's section headings, which Apple shows as plain text.
- **Numbers**: comma for decimals, a non-breaking space for thousands:
  "1 250,50". Percentages take a space: "75 %".
- **Money**: the amount, a space, then the symbol: "10 €", "9,99 €", "10 $".
  Use `fmt.money` in the web app; it already does this.
- **Dates**: "le 14 décembre 2026", "lun. 14 déc." in tight places; no
  capitals on days and months; "du 3 au 7 mars". Use `fmt.date`.
- **Times**: 24-hour clock, written "10 h", "10 h 30", "à partir de 16 h" in
  sentences. "10:30" only inside a time field.
- **Units**: "3 nuits", "2 h", "15 min", "30 jours". Write "7 jours", not
  "7j".
- **"etc."**, never "…" after a list that could go on.

## Apple and web terms

On the iPhone, use Apple's own French words, so Innkeep reads like the rest
of iOS. Apple publishes its translated iOS strings as glossaries (see the
references); the table below covers what Innkeep uses.

| English                                                 | French on iOS                                 | Not                                |
| ------------------------------------------------------- | --------------------------------------------- | ---------------------------------- |
| Settings (the iOS app)                                  | Réglages                                      | Paramètres                         |
| Tap / Touch and hold / Swipe                            | Touchez / Maintenez le doigt sur / Balayez    | Tapez, Cliquez, Appuyez longuement |
| Lock Screen / Home Screen                               | écran verrouillé / écran d'accueil            | écran de verrouillage              |
| Live Activity                                           | Activité en direct (pl. Activités en direct)  | Activité live                      |
| Dynamic Island                                          | la Dynamic Island                             |                                    |
| Control Center / Notification Center                    | centre de contrôle / centre de notifications  |                                    |
| Focus                                                   | Concentration                                 | Focus                              |
| Widget                                                  | widget                                        |                                    |
| Share / Done / Edit / Cancel                            | Partager / OK or Terminé / Modifier / Annuler |                                    |
| Sign in with Apple                                      | Se connecter avec Apple                       |                                    |
| Passkey                                                 | clé d'identification                          | passkey                            |
| Face ID, Touch ID, Siri, Spotlight, App Store, App Clip | unchanged                                     |                                    |
| Subscription / Restore Purchases                        | Abonnement / Restaurer les achats             |                                    |

On the web, a click is "cliquez" where only a computer can do it, and
"appuyez" for a button that also works on a phone. A field is "champ", a link
is "lien". Say "le Web" for the noun and "page web" for the adjective.
Innkeep's own settings are "Réglages" on the web and on the iPhone, so the two
read the same; Gmail's or Chrome's are named as those apps name them
("Paramètres" in Gmail).

Common words: "e-mail" for an address or a message ("adresse e-mail",
"Vous recevrez un e-mail"), "se connecter" / "se déconnecter", "mot de
passe", "compte", "identifiant", "télécharger", "mise à jour".

## Anglicisms and calques

Some English words are what French hosts actually say; keep those. The rest
have a French word that sounds more natural.

**Keep** (the French short-term-rental world uses them): channel manager,
open source, widget, extension, e-mail, Wi-Fi, check-list, Airbnb's own
"Superhôte".

**Replace**

| Avoid                        | Write                                                            |
| ---------------------------- | ---------------------------------------------------------------- |
| check-in / check-out         | arrivée / départ                                                 |
| booking (a reservation)      | réservation                                                      |
| listing                      | annonce (on a platform), logement (the place)                    |
| payout                       | versement                                                        |
| guest                        | voyageur (voyageurs, when counting people)                       |
| cleaner                      | agent de ménage; in a sentence, "la personne qui fait le ménage" |
| turnover                     | changement de voyageurs, "départ et arrivée le même jour"        |
| sync (noun, in labels)       | synchronisation                                                  |
| feedback                     | avis, retours                                                    |
| dashboard (on the site)      | tableau de bord                                                  |
| booster, impacter, finaliser | augmenter, toucher / avoir un effet sur, terminer                |
| supporter (a feature)        | prendre en charge, fonctionner avec                              |
| éligible à                   | avoir droit à                                                    |
| être en charge de            | s'occuper de, gérer                                              |
| faire sens                   | avoir du sens, être logique                                      |
| adresser un problème         | régler, traiter un problème                                      |
| digital                      | numérique                                                        |
| initier                      | lancer, commencer                                                |
| opportunité (chance)         | occasion                                                         |
| consistant (coherent)        | cohérent                                                         |
| délivrer (a service)         | fournir, offrir                                                  |

**Calques to undo** (literal English structures):

| Calque                                          | Native                                                                   |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| "Fonctionne avec une extension, fournie"        | "Fonctionne avec l'extension Innkeep, incluse"                           |
| "pour vous" at the end of every promise         | Cut it, or say who does what: "Innkeep signale les doubles réservations" |
| "Ce qu'il faut corriger ensuite" (next)         | "Ce qu'il reste à corriger"                                              |
| "{n} sur 4 faites"                              | "{n} étapes sur 4"                                                       |
| "Un mot de passe compte au moins 10 caractères" | "10 caractères minimum"                                                  |
| "Il sert une fois, pendant sept jours"          | "Valable une seule fois, pendant sept jours"                             |
| "Personne d'assigné"                            | "Personne n'est prévu" or "Non attribué"                                 |
| "Marquer fait"                                  | "Marquer comme fait"                                                     |
| "Synchro en échec"                              | "Échec de la synchronisation"                                            |
| "Le départ vient après l'arrivée"               | "La date de départ doit suivre l'arrivée"                                |
| "Pas de rotation" (no turnover)                 | "Pas de changement de voyageurs"                                         |
| "Les doubles réservations signalées pour vous"  | "Les doubles réservations signalées aussitôt"                            |

## Innkeep's glossary

One idea, one French word. If you need a new word, add it here in the same
pull request.

| English                  | French                               | Notes                                                    |
| ------------------------ | ------------------------------------ | -------------------------------------------------------- |
| host                     | hôte                                 | the person who rents out                                 |
| property, place          | logement                             | never "propriété", "bien" only in money contexts         |
| listing                  | annonce                              | the page on Airbnb or Booking.com                        |
| stay                     | séjour                               |                                                          |
| reservation, booking     | réservation                          |                                                          |
| guest                    | voyageur, voyageurs                  | "Nombre de voyageurs"                                    |
| check-in / check-out     | arrivée / départ                     | "Arrivée à partir de 16 h", "Départ avant 11 h"          |
| night                    | nuit                                 | "3 nuits", "prix par nuit"                               |
| blocked dates            | dates bloquées                       | "Bloquer des dates"                                      |
| double booking           | double réservation                   |                                                          |
| cleaning                 | ménage                               | "Ménage fait", "Ajouter un ménage"                       |
| cleaner                  | agent de ménage                      |                                                          |
| skipped (cleaning)       | pas de ménage                        | not "annulé", which reads as cancelled                   |
| platform, channel        | plateforme                           | Airbnb, Booking.com                                      |
| direct booking           | réservation en direct                |                                                          |
| calendar link (iCal)     | lien de calendrier                   | "iCal" only in technical docs                            |
| sync                     | synchroniser, synchronisation        |                                                          |
| payout                   | versement                            |                                                          |
| revenue                  | revenus                              | "Revenus nets" after costs                               |
| gross                    | brut                                 |                                                          |
| costs                    | charges                              | Jonathan's word; not "dépenses", not "frais" in labels   |
| cleaning fee             | frais de ménage                      | Airbnb's term, for what the guest pays                   |
| commission               | commission                           |                                                          |
| loan                     | crédit                               | "Ajouter un crédit"; the monthly payment is "mensualité" |
| occupancy                | taux d'occupation, "nuits réservées" |                                                          |
| nightly price            | prix par nuit, tarif                 | the section is "Tarifs"                                  |
| reviews                  | avis                                 |                                                          |
| suggestions, tips        | suggestions                          |                                                          |
| member / admin / visitor | membre / administrateur / visiteur   | "admin" where space is tight (iPhone role picker)        |
| invite                   | inviter, invitation                  |                                                          |
| self-hosted / hosted     | auto-hébergé / hébergé               | "Innkeep hébergé"                                        |
| early access             | accès anticipé                       |                                                          |
| free trial               | essai gratuit                        | "7 jours d'essai gratuit"                                |
| subscription / subscribe | abonnement / s'abonner               |                                                          |
| demo                     | démo                                 |                                                          |
| AI advice                | conseils de l'IA                     |                                                          |
| extension                | extension                            | "l'extension Innkeep pour Chrome"                        |

## Before and after, from the app

| Where             | Before (translated)                                           | After (native)                                                      |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------------------------------- |
| iPhone, welcome   | Emportez la lumière pour ouvrir                               | Faites glisser la lumière pour entrer                               |
| iPhone, demo      | Ceci est une démo : les changements ne sont pas enregistrés.  | Mode démo : vos modifications ne sont pas enregistrées.             |
| iPhone, access    | Laissez votre e-mail : vous serez prévenu dès que…            | Laissez votre e-mail : nous vous écrirons dès que…                  |
| iPhone, account   | Un mot de passe compte au moins 10 caractères.                | 10 caractères minimum.                                              |
| iPhone, setup     | {done} sur 4 faites                                           | {done} étapes sur 4                                                 |
| iPhone, today     | Pas de rotation                                               | Pas de changement de voyageurs                                      |
| iPhone, calendars | Synchro en échec                                              | Échec de la synchronisation                                         |
| iPhone, stay form | Le départ vient après l'arrivée.                              | La date de départ doit suivre l'arrivée.                            |
| iPhone, invite    | Il sert une fois, pendant sept jours.                         | Valable une seule fois, pendant sept jours.                         |
| iPhone, App Clip  | Ouverture de l'invitation… (straight apostrophe)              | Ouverture de l’invitation…                                          |
| Web, cleaning     | Personne d’assigné                                            | Personne n’est prévu                                                |
| Web, cleaning     | Marquer fait                                                  | Marquer comme fait                                                  |
| Web, cleaning     | Annuler (skip a cleaning)                                     | Pas de ménage                                                       |
| Site, hero        | Fonctionne avec une extension pour Chrome et Safari, fournie. | Fonctionne avec l’extension Innkeep pour Chrome et Safari, incluse. |
| App Store         | Activité en direct : les départs et arrivées…                 | Activités en direct : les départs et arrivées…                      |

## Checklist before a pull request

- [ ] Written from the meaning, read on its screen in French.
- [ ] _Vous_, no gendered agreement left, no "Ceci", no "Veuillez" in the app.
- [ ] Glossary words used; any new word added to the glossary.
- [ ] `’`, `…`, `« »`, a space before `: ; ? !`, capital on the first word
      only, accents on capitals.
- [ ] Dates, times and money through `fmt`, or written "10 h", "10 €".
- [ ] Apple's terms on the iPhone ("Réglages", "Touchez", "écran verrouillé").
- [ ] It fits: French runs about 20 to 30 % longer than English. Check the
      narrowest screen (390 px web, iPhone SE).

## References

Read on December 14, 2026.

- Mozilla, _Guide stylistique pour la traduction_ (French team):
  <https://github.com/mozfr/besogne/wiki/Guide-stylistique-pour-la-traduction>
  and the general Mozilla localization style guide,
  <https://mozilla-l10n.github.io/styleguides/>. Source of the button,
  title, "Tout sélectionner", "Ceci" and typography rules.
- Microsoft, _French (France) localization style guide_:
  <https://aka.ms/french-france-styleguide> (index:
  <https://learn.microsoft.com/fr-fr/globalization/reference/microsoft-style-guides>).
- Apple, localization resources and iOS glossaries:
  <https://developer.apple.com/localization/resources> (glossaries need an
  Apple developer sign-in). Apple's French iPhone guide shows the terms in
  use: <https://support.apple.com/fr-afri/guide/iphone/access-features-from-the-lock-screen-iphcd5c65ccf/16.0/ios>.
- OQLF, _Banque de dépannage linguistique_: typography on the Web
  <https://vitrinelinguistique.oqlf.gouv.qc.ca/25025/banque-de-depannage-linguistique/la-redaction-et-la-communication/redaction-pour-le-web/typographie-sur-le-web>,
  writing for the Web
  <https://vitrinelinguistique.oqlf.gouv.qc.ca/25035/banque-de-depannage-linguistique/la-redaction-et-la-communication/redaction-pour-le-web/principes-de-redaction-pour-le-web>,
  and borrowings from English
  <https://vitrinelinguistique.oqlf.gouv.qc.ca/les-emprunts-a-langlais/emprunts-morphologiques>.
  Québec usage differs from France on a few words (_courriel_); Innkeep
  follows France.
- Académie française, _Dire, ne pas dire_ (anglicisms and calques):
  <https://dictionnaire-academie.fr/article/DNP0797>.
- FranceTerme, the official recommended French terms:
  <https://www.culture.gouv.fr/rechercher-une-publication-du-ministere-de-la-culture/bases-de-donnees/franceterme-la-base-consacree-aux-termes-recommandes-au-journal-officiel-de-la-republique-francaise>.
- Service d'information du Gouvernement, _Charte des grands principes
  rédactionnels_:
  <https://www.info.gouv.fr/charte/charte-des-grands-principes-redactionnels/introduction>.
- Google Design, _Creating UI text that translates_:
  <https://medium.com/google-design/creating-ui-text-that-translates-5f113ffb7c43>
  (one term per concept, a glossary, transcreation for marketing).
- Lokalise, _Transcreation vs. translation_:
  <https://lokalise.com/blog/transcreation-vs-translation/> (rewrite
  persuasion, keep precision).
