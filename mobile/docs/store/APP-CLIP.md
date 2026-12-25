# The App Clip

A member invitation (`https://www.innkeep.club/join?token=…`, made in Settings ›
Members on the web or Invite in the app) opens an App Clip on an iPhone without
Innkeep: a countdown to the next arrival (or departure) over a two-week strip with
the space's next two stays (rental and dates, no guest names), a short
form to join, and **Get the Full App** (the App Store's own overlay). With the
app installed, the same link opens the app on the same page.

## How it is built

- `mobile/app.json`: `host.ios.appClip: {}` makes Exact embed
  `AppClips/Innkeep.app` (bundle id `club.innkeep.main.Clip`, the same app
  under another name) and `host.ios.associatedDomains`
  `applinks:www.innkeep.club` (the clip gets `appclips:www.innkeep.club`).
- The page is the `join` route and `JoinPage` in `app.contract`; the clip knows
  it is the clip through `modules/apple/AppClip.swift`.
- Server: `GET /api/app/invitations/:token/stays` (the two stays) and
  `POST /api/app/invitations/:token/native` (joining, answers a session token).
- `www.innkeep.club/.well-known/apple-app-site-association` is answered by the
  server (`web/server/apple-links.ts`) from `APPLE_TEAM_ID`, else
  `APNS_TEAM_ID`. Self-hosted Innkeeps set neither and serve nothing.
- Signing: `app.config.js` names the `InnkeepClip` target so that Expo makes
  its App ID and App Store profile; `.ci/eas-credentials.mjs` and
  `.ci/sign-ios.sh` hand that profile to Exact.

## Apple's rules (summary in project memory, apple-docs-app-clips.md)

- Size: up to 100 MB uncompressed from iOS 17 when invoked only digitally
  (links, Messages, Safari): Innkeep's minimum is iOS 17 and it offers no QR
  code, NFC tag or App Clip Code. Check the size App Store Connect reports
  after the first upload.
- The full app must handle every link the clip handles: it does (same code).
- The clip sells nothing (no trial offer, no subscription), runs nothing in the
  background, and recommends the full app once, after joining.

## Setting it up in App Store Connect

Screenshots taken on 18 Dec 2026 for version 0.1.15 (build 61), in App Store
Connect's French menus. The experience is attached to the app, not to one
version: once it is set up, a new version only needs steps 1 and 2 checked.

### What to type

| Field                           | Français                                            | English                                |
| ------------------------------- | --------------------------------------------------- | -------------------------------------- |
| Titre affiché (30 max)          | `Invitation Innkeep`                                | `Innkeep invitation`                   |
| Sous-titre (56 max)             | `Voyez les prochains séjours et rejoignez l'équipe` | `See the next stays and join the team` |
| Action                          | **Ouvrir**                                          | **Open**                               |
| Image d'en-tête                 | [app-clip-header.png](app-clip-header.png)          | same image                             |
| URL de l'expérience             | `https://www.innkeep.club/join`                     |                                        |
| Associée à un lieu ?            | **Non**                                             |                                        |
| Identifiant de lot de l'extrait | `club.innkeep.main.Clip`                            |                                        |

The header image is 1800 × 1200 px, PNG or JPEG, no transparency, no text
(design C "light month", chosen 15 Dec 2026). The clip opens from an invitation
link, never from a place, a QR code or an NFC tag, which is why the answer to
"lieu" is **Non**.

### 1. Check the build carries the clip

**Apps › Innkeep Club › Distribution › App iOS (the version) › Build**: the
build row must say **Extrait d'app : OUI** and **1 domaine valide**. If the
domain is not valid, `https://www.innkeep.club/.well-known/apple-app-site-association`
is not answering (see "How it is built"); **Afficher l'état** says why.

![Build row with Extrait d'app OUI and 1 domaine valide](app-clip-setup/01-build.png)

### 2. Fill in the default experience

Same page, higher up: **Informations de la page produit › Extrait d'app**. Pick
the language at the top right (**Français**, then **English**) and fill in, for
each one, the header image, the **Sous-titre** and the **Action**. The default
card takes its title from the app name, so there is no title field here. Press
**Enregistrer** at the top.

![Default App Clip experience: header image, subtitle and action](app-clip-setup/02-default-experience.png)

Under it, App Store Connect shows the **Lien d'extrait d'app par défaut** and
the **URL de démonstration**. Both only work once the version is live in the
App Store. The link that matters for Innkeep is the advanced experience below.

![Default link, demo URL and the link to the advanced experiences](app-clip-setup/03-links-and-advanced.png)

### 3. Add the advanced experience for invitation links

Click **Modifier des expériences avancées**, then **+ Ajouter**.

![The list of advanced experiences, with Ajouter](app-clip-setup/05-advanced-list.png)

1. **Démarrer**: read and press **Suivant**.

   ![Démarrer, step one of the new experience](app-clip-setup/06-new-start.png)

2. **Indiquer l'URL de votre expérience d'extrait d'app**: type
   `https://www.innkeep.club/join` (a prefix: it covers every `?token=`), keep
   `club.innkeep.main.Clip`, **Suivant**.

   ![The URL step](app-clip-setup/07-new-url.png)

3. **De quoi faites-vous la promotion…**: **Innkeep Club** (the app itself).
4. **Carte d'extrait d'app**: upload the header image, then in **Français**
   type the **Titre affiché par défaut** and the **Sous-titre par défaut** from
   the table. Then **Ajouter des titres supplémentaires…** › **English** and type
   the English title and subtitle. Answer **Non** to "L'expérience d'extrait
   d'app est-elle associée à un lieu ?", choose the **Action** **Ouvrir**, and
   go on. The phone on the right shows the card as people will see it.

   ![The card form: header image, title, subtitle, place, action](app-clip-setup/08-card-form.png)

5. Check the summary and send it. The experience then shows in the list as
   **Reçu**.

   ![The sent experience: Invitation Innkeep, Non, Ouvrir, URL and bundle id](app-clip-setup/09-review.png)

To change it later: open it from the list and use **Modifier** next to each
part.

### 4. Give App Review a link to try

At the bottom of the version page, **Informations utiles à la vérification de
l'app › URL des extraits d'app**: paste one real invitation link made in a
demo space (Settings › Members › Invite), so the reviewer sees the clip with
stays. Without a link, App Review can only open the default experience.

![URL des extraits d'app for App Review](app-clip-setup/04-review-urls.png)

## Trying the clip on an iPhone

The App Store links only work once the version is live. Before that, two ways:

- **TestFlight**: **TestFlight › Builds iOS › (the build) › Invocations
  d'extrait d'app › Ajouter une invocation d'extrait d'app**: title
  `Invitation Innkeep`, URL a real invitation link. Testers then see
  **Essayer l'extrait d'app** for this build in the TestFlight app.

  ![Invocations d'extrait d'app on a TestFlight build](app-clip-setup/10-testflight-invocations.png)

  Without an invocation, TestFlight (like the App Store and the App Clip card)
  opens the clip at Apple's own address,
  `https://appclip.apple.com/id?p=club.innkeep.main.Clip`. The clip then shows
  "Open Your Invitation Link" and Get the Full App instead of the invitation:
  add the invocation to see the stays and the join form.

- **Without TestFlight** (iPhone with developer mode, a build installed from
  Xcode or `bun run ios:local`): **Réglages › Développeur › Expériences d'extraits
  d'app locales › Inscrire une expérience locale**: URL prefix
  `https://www.innkeep.club/join`, bundle id `club.innkeep.main.Clip`, the same
  title, subtitle and action. Opening an invitation link in Safari or Messages
  then shows the card.

To test the clip again on the same iPhone, delete it first: **Réglages › Extraits
d'app**.
