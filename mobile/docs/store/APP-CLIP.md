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

## App Store Connect (French menus)

After the first build that carries the clip is uploaded:

1. **Apps › Innkeep › Distribution › (the iOS version) › App Clip**:
   choose the build (the clip comes with it).
2. **Expérience App Clip par défaut**:
   - Image d'en-tête: 1800 × 1200 px PNG or JPEG, no transparency, no text: [app-clip-header.png](app-clip-header.png) (design C "light month", chosen 15 Dec 2026).
   - Sous-titre (56 characters max), in English and French:
     - EN: `See the next stays and join the team`
     - FR: `Voyez les prochains séjours et rejoignez l'équipe`
   - Action: **Ouvrir**.
3. **Expériences App Clip avancées › Modifier les expériences avancées › +**:
   - URL: `https://www.innkeep.club/join` (prefix matching covers every token).
   - Same title, subtitle, image and action; language EN then FR.
   - Catégorie: Productivité (or Voyage).
4. App Store Connect checks the domain against the association file: it must
   answer at `https://www.innkeep.club/.well-known/apple-app-site-association`
   (status shown next to the experience).

Default and demo App Clip links only work once the version is live in the App
Store. To try a link before that: **Réglages › Développeur › Expériences App
Clip locales** on an iPhone with developer mode, URL prefix
`https://www.innkeep.club/join`, bundle id `club.innkeep.main.Clip`.
