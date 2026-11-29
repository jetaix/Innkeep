# Publishing Innkeep for Safari on the App Store

Safari takes an extension only inside an app, so the extension reaches iPhone,
iPad and Mac users as an app of its own: **Innkeep for Safari**, built from
the Xcode project in [`safari/`](../safari/). It is a separate app from the
Innkeep iPhone app in [`mobile/`](../mobile/), which Exact builds and which
cannot carry a Safari extension.

Everything to paste is below. What only you can supply is marked **You**.

|                  | Innkeep (iPhone app)                  | Innkeep for Safari                           |
| ---------------- | ------------------------------------- | -------------------------------------------- |
| Bundle ID        | `club.innkeep.main`                   | `club.innkeep.safari`                        |
| Extension        | none                                  | `club.innkeep.safari.Extension`              |
| Home screen name | Innkeep                               | Innkeep Safari                               |
| Built by         | Expo (`bun run release` in `mobile/`) | Xcode on your Mac (`bun run release:safari`) |
| Version          | `EXACT_VERSION` in `mobile/eas.json`  | `version` in `extension/manifest.json`       |

## Before anything: three things that block a submission

1. **Something Apple's reviewer can connect to.** The extension does nothing
   without an Innkeep, and reading data needs an Airbnb or Booking.com host
   account, which a reviewer does not have. Give them both (see
   [Notes for the reviewer](#notes-for-the-reviewer)): the address and
   extension token of an Innkeep reachable from the internet, and a short
   screen recording of the extension reading a reservations page on an iPhone.
   Without them, expect a rejection under guideline 2.1.
2. **Screenshots** (**You**). See [Screenshots](#screenshots).
3. **A Mac with Xcode**, signed in to the Apple account of your developer team
   (Xcode → Settings → Accounts).

## 1. Apple Developer and the app record (**You**)

- The same Apple Developer Program membership as the iPhone app.
- The two App IDs, `club.innkeep.safari` and `club.innkeep.safari.Extension`,
  with no capabilities. You need not register them by hand: the release
  script lets Xcode register them and make their App Store profiles
  (`-allowProvisioningUpdates`).
- In App Store Connect: **Apps → +**, New App, platform iOS (tick macOS too
  if you want the Mac version under the same record), name **Innkeep for
  Safari**, primary language English (U.S.), bundle ID `club.innkeep.safari`,
  SKU `innkeep-safari`. The name "Innkeep" alone is already the iPhone app's.

## 2. The build

From the repository's root, on the Mac:

```bash
APPLE_TEAM_ID=ABCDE12345 bun run release:safari          # iPhone and iPad
APPLE_TEAM_ID=ABCDE12345 bun run release:safari macos    # the Mac, if you list it
```

Your team ID is under Membership at <https://developer.apple.com/account>.
The script archives the app with its extension, signs both for the App Store
and uploads them. The build appears under TestFlight once Apple has processed
it, usually within half an hour. Add `--no-upload` to sign it into
`safari/build/export/` and send nothing.

The version is the extension's own, so the Chrome and Safari versions match.
The build number is the minutes since 1970: every upload is higher than the
last without anything to keep.

## 3. The listing

| Field              | English                                                                   | French                        |
| ------------------ | ------------------------------------------------------------------------- | ----------------------------- |
| Name               | Innkeep for Safari                                                        | Innkeep pour Safari           |
| Subtitle           | Host pages to your Innkeep                                                | Vos pages d’hôte vers Innkeep |
| Category           | Business, then Productivity                                               | same                          |
| Age rating         | 4+ (every answer "None" or "No")                                          | same                          |
| Support URL        | `https://github.com/jetaix/Innkeep/issues`                                | same                          |
| Privacy policy URL | the public address of [`docs/EXTENSION-PRIVACY.md`](EXTENSION-PRIVACY.md) | same                          |
| Copyright          | 2026 Innkeep contributors                                                 | same                          |

**Keywords** (100 bytes at most; they name no other company's product, which
Apple refuses under guideline 2.3.7):

```text
host,rental,vacation rental,bookings,reservations,calendar,short-term,self-hosted,extension,sync
```

```text
hôte,location,location saisonnière,réservations,calendrier,gîte,auto-hébergé,extension
```

**Promotional text:**

```text
Your reservations, prices and reviews, read from your own host pages and sent to the Innkeep you run yourself.
```

```text
Vos réservations, prix et avis, lus sur vos propres pages d’hôte et envoyés à l’Innkeep que vous hébergez.
```

**Description, English:**

```text
Innkeep for Safari is the Safari side of Innkeep, a free, open-source dashboard for hosts with one or two places. You run Innkeep yourself, on your own computer or server. This app is of no use without it.

Calendar links between platforms only carry dates. This extension reads the rest from pages of your own Airbnb and Booking.com host accounts and sends it to your own Innkeep:

• Reservations: guest name, dates, confirmation code, status and payout
• Finished and cancelled stays, for revenue history
• Nightly prices from your calendars
• Your listing's details, and how guests see it
• Reviews of your listing, with your replies

HOW IT WORKS
• It reads a page when you open it in Safari, or during a run you start from its menu.
• It sends data to one address only: the Innkeep address you enter in its settings.
• It has no server of its own. Its authors receive nothing: no data, no statistics.

WHAT IT DOES NOT DO
• It does not read passwords, cookies, payment details, guest phone numbers, messages, door codes or wifi details.
• It does not click, type or submit anything on those sites, and does not call their APIs.

SETUP
1. Install and start Innkeep: github.com/jetaix/Innkeep
2. In the Settings app, open Apps → Safari → Extensions and switch on Innkeep.
3. In Safari, allow it on your host pages, open its Settings, and paste the address and token from Innkeep's "Browser extension" page.

Reservations and reviews contain your guests' personal data, and the platforms' terms restrict automated data collection. Using this extension on your account is your decision.

Innkeep is not affiliated with Airbnb or Booking.com. Source code: github.com/jetaix/Innkeep (MIT licence).
```

**Description, French:**

```text
Innkeep pour Safari est le côté Safari d’Innkeep, un tableau de bord libre et gratuit pour les hôtes d’un ou deux logements. Vous hébergez Innkeep vous-même, sur votre ordinateur ou votre serveur. Cette app ne sert à rien sans lui.

Les liens de calendrier entre plateformes ne transportent que des dates. Cette extension lit le reste sur les pages de vos propres comptes d’hôte Airbnb et Booking.com et l’envoie à votre Innkeep :

• Réservations : nom du voyageur, dates, code de confirmation, statut et versement
• Séjours terminés et annulés, pour l’historique des revenus
• Prix par nuit de vos calendriers
• Le détail de votre annonce, et ce qu’en voient les voyageurs
• Les avis sur votre annonce, avec vos réponses

COMMENT ELLE FONCTIONNE
• Elle lit une page quand vous l’ouvrez dans Safari, ou pendant un passage que vous lancez depuis son menu.
• Elle n’envoie qu’à une seule adresse : celle de l’Innkeep saisie dans ses réglages.
• Elle n’a pas de serveur. Ses auteurs ne reçoivent rien : ni données, ni statistiques.

CE QU’ELLE NE FAIT PAS
• Elle ne lit ni mots de passe, ni cookies, ni moyens de paiement, ni numéros de téléphone ou messages des voyageurs, ni codes de porte ou wifi.
• Elle ne clique, ne saisit et n’envoie rien sur ces sites, et n’appelle pas leurs API.

MISE EN ROUTE
1. Installez et lancez Innkeep : github.com/jetaix/Innkeep
2. Dans l’app Réglages, ouvrez Apps → Safari → Extensions et activez Innkeep.
3. Dans Safari, autorisez-la sur vos pages d’hôte, ouvrez ses réglages et collez l’adresse et le jeton de la page « Extension de navigateur » d’Innkeep.

Les réservations et les avis contiennent des données personnelles de vos voyageurs, et les conditions des plateformes encadrent la collecte automatisée. Utiliser cette extension sur votre compte est votre décision.

Innkeep n’est affilié ni à Airbnb ni à Booking.com. Code source : github.com/jetaix/Innkeep (licence MIT).
```

The extension's own pages (its popup and settings) are in English only; the
app's screen follows the phone's language, English or French.

## 4. App Privacy

Answer **Data Not Collected**. Apple counts data as collected when it leaves
the device in a way that you, the developer, or a third party you work with
can reach. The extension sends what it reads only to the Innkeep address the
user typed, a server the user runs; nothing reaches you. The privacy policy
says the same.

**Export compliance:** the app declares `ITSAppUsesNonExemptEncryption` as
`NO` (it uses only the system's HTTPS), so App Store Connect asks nothing.

## Screenshots

**You.** From the iOS Simulator (File → Save Screen, or ⌘S), at least:

- **iPhone 6.9"** (1320 × 2868): the app's screen; Safari on a reservations
  page with the "Send to Innkeep" box; the extension's settings showing
  "Connected".
- **iPad 13"** (2064 × 2752): the same, because the app runs on iPad. To skip
  the iPad, set `TARGETED_DEVICE_FAMILY` to `1` in the two iOS targets.
- **Mac** (2880 × 1800 or 1440 × 900), only if you list the Mac version.

Blur guest names and confirmation codes, or use the demo data.

## Notes for the reviewer

Under App Review Information, untick **Sign-in required** (there is no
account) and paste under **Notes**, with your own address and token:

```text
Innkeep for Safari is a Safari web extension. Its app only explains how to turn the extension on. The extension works together with Innkeep, an open-source dashboard the user hosts themselves (github.com/jetaix/Innkeep). It has no account system and no server operated by us.

To connect it:
1. Settings app → Apps → Safari → Extensions → turn on Innkeep, and allow it on all websites (or on the address below).
2. In Safari, open any page, tap the page menu in the address bar → Innkeep → Settings.
3. Address: <YOUR PUBLIC INNKEEP ADDRESS>
   Token: <ITS EXTENSION TOKEN>
   Tap "Save and test". The page shows "Connected".

Reading data needs an Airbnb or Booking.com host account, which we cannot share. The attached recording shows the extension on a host reservations page: it adds a "Send to Innkeep" box and posts the visible rows to the address above. It makes no other network request.
```

Attach the screen recording under **Attachment**. Use an Innkeep with
`PUBLIC_DEMO=1` or one holding no real guest data, and change its
`EXTENSION_TOKEN` once the review is over.

## After approval

- Release it by hand from App Store Connect.
- To publish an update: raise `version` in `extension/manifest.json`, run
  `bun run release:safari` again, then add the build to a new version in App
  Store Connect. Installed copies update through the App Store.

## What can still go wrong

- **Guideline 4.2 (minimum functionality).** An app that only hosts a Safari
  extension is accepted when the extension does real work and the app says
  how to turn it on, as this one does. A reviewer who could not connect may
  still judge otherwise: the recording is the answer.
- **Guideline 5.2.2 (third-party sites).** The description names Airbnb and
  Booking.com only to say what the extension reads, and says it is not
  affiliated. A platform can still complain to Apple; nothing removes that
  risk.
- **"localhost" on a phone is the phone.** Hosts who run Innkeep on their
  computer need its address on the local network, or a public address,
  before the iPhone can send anything.
