# Submitting Innkeep to the App Store

Everything Apple asks for, in the order you meet it. What is text is already
written: the listing is in [store.config.json](../store.config.json) (English
and French) and the privacy policy in [PRIVACY.md](PRIVACY.md). What only you
can supply is marked **You**.

> **Since 29 November 2026 the app signs in with an account** (email and
> password, on innkeep.club unless the host types their own address). Since
> 15 December 2026 anyone can create an account; there are no requests for
> access. Parts of this guide were written for the earlier app,
> which connected to an address with a shared password. Sections 3, 5 and 6
> below say what changed; the answers given to Apple are yours to review.

## Before anything: three things that block a submission

1. **A demo Apple's reviewer can open.** The app is useless without an
   Innkeep to sign in to, and a reviewer has none. The welcome's "Look Around
   a Demo" opens the sample data of innkeep.club when it is deployed with the
   app's API (`/api/app`, with `/api/app/session/native`) and `PUBLIC_DEMO=1`.
   A review account on it is safer still: see [The review account](#the-review-account). On 25 November 2026 the public site
   (innkeep-seven.vercel.app) did not serve that API yet. Without a working
   demo, expect a rejection under guideline 2.1.
2. **Screenshots from the real iPhone app.** See [Screenshots](#screenshots).
3. **A signed build.** See [The build](#the-build).

## 1. Apple Developer and the app record (**You**)

- An Apple Developer Program membership.
- In Certificates, Identifiers & Profiles:
  - the App Group `group.club.innkeep.main`;
  - two App IDs, `club.innkeep.main` (the app) and
    `club.innkeep.main.widgets` (its "This month" widget), each with the
    capabilities **App Groups** (that group) and **Keychain Sharing**. The
    widget reads the address and the session the app keeps, through them;
  - a third App ID, `club.innkeep.main.safari` (the Safari extension), with
    the capability **App Groups** (that group): it leaves there the moment it
    was last on, which the app's setup checklist reads;
  - an Apple Distribution certificate, and an App Store provisioning profile
    for each App ID, made after the capabilities are on. Expo makes them all
    for you at the first store build started from a computer (see the README).
- In App Store Connect: a new app, platform iOS, primary language English
  (U.S.), that bundle ID, SKU `innkeep-ios`. Check the name "Innkeep" is free;
  if not, the title in `store.config.json` needs a suffix (30 characters at
  most), for example "Innkeep: Host Companion".

## 2. The listing

Push the text, categories, version and release settings:

```bash
bun run eas metadata:push
```

It reads `store.config.json`. Its `version` must be the build's
(`EXACT_VERSION` in `eas.json`): the push renames the version App Store
Connect created ("1.0") to it. The age rating is not in that file: Apple's
questionnaire has a question (`socialMedia`) that eas-cli 28.1.1 cannot
send, so the push fails if it tries. Answer it by hand (**You**) under App
Information, Age Rating: "None" or "No" to every question gives 4+.

What the listing comes to:

| Field              | English                                    | French                       |
| ------------------ | ------------------------------------------ | ---------------------------- |
| Name               | Innkeep                                    | Innkeep                      |
| Subtitle           | Your rentals, in your pocket               | Vos locations, dans la poche |
| Categories         | Business, then Productivity                | same                         |
| Age rating         | 4+ (every answer "none"), set by hand      | same                         |
| Release            | Manual, after approval; phased for updates | same                         |
| Support URL        | github.com/jetaix/Innkeep/issues           | same                         |
| Privacy policy URL | mobile/docs/PRIVACY.md on GitHub           | same, French section         |

Keywords name no other company's product: Apple rejects trademarks there
(guideline 2.3.7). The description names Airbnb and Booking.com once, to say
what Innkeep works with, and states that it is not affiliated with them.

Price: free, all countries. No in-app purchases.

## 3. App privacy (**You**, in App Store Connect, App Privacy)

Answer "Yes, we collect data from this app": on innkeep.club, which the
project runs, the app sends data that the project receives. Keep these answers
in line with `mobile/docs/PRIVACY.md` (checked 16 December 2026). Every type
below is **linked to the user**, **not used for tracking**:

| Category     | Type               | Purpose                      | Why                                                                                                                                                               |
| ------------ | ------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contact Info | Email Address      | App Functionality            | Sign-in (Clerk)                                                                                                                                                   |
| Contact Info | Name               | App Functionality            | Sign-in (Clerk, Apple/Google give it)                                                                                                                             |
| User Content | Other User Content | App Functionality            | Stays, costs, cleanings the host enters; what the Safari extension sends                                                                                          |
| Identifiers  | User ID            | App Functionality            | Clerk user, `innkeep-space-<id>` in RevenueCat                                                                                                                    |
| Identifiers  | Device ID          | App Functionality            | Push tokens (Expo, Live Activity)                                                                                                                                 |
| Purchases    | Purchase History   | App Functionality, Analytics | Apple receipt sent to RevenueCat ([RevenueCat says both purposes](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy)) |

Not collected: location, contacts, health, financial info, browsing or
search history, usage data, diagnostics (no crash reporting), sensitive
info. The rating prompt and Face ID stay with Apple.

- Tracking: none. No App Tracking Transparency prompt.
- Privacy manifest: `mobile/PrivacyInfo.xcprivacy` declares the "required
  reason" APIs of the app's own Swift code and Swift packages, because Exact
  passes only the app's reasons to its frameworks (`ExactSwiftDependencies`
  in the app and the App Clip). Today: user defaults (`1C8F.1`, the App Group
  shared with the widgets) and system boot time (`8FFB.1`, RevenueCatUI turns
  touch timestamps into dates with `ProcessInfo.systemUptime`). A build fails
  with "must declare its … reason" when a new package uses another one: find
  the call, pick Apple's reason for it, add it there. Check the archive Exact
  produces contains a `PrivacyInfo.xcprivacy` (docs/reference.md, "Apple
  privacy manifests", in the Exact checkout).

## 4. Export compliance

The app uses only HTTPS and the system's keychain. The build sets
`ITSAppUsesNonExemptEncryption` to `false` (`EXACT_NON_EXEMPT_ENCRYPTION` in
`eas.json`), so App Store Connect does not ask at each upload.

## 5. Other declarations (**You**)

- Content rights: the app shows no third-party content. Answer "No".
- Advertising identifier: not used.
- Sign-in: on innkeep.club the app offers Sign in with Apple, Google and an
  email code (Clerk), and creates accounts. Guideline 5.1.1(v) then asks for
  a way to delete the account from the app itself.
- EU Digital Services Act: declare whether you are a trader. A free app with
  no revenue published by an individual is usually "not a trader"; that is
  your call.

## 6. Review information (**You**)

Contact name, phone and email are yours to type in App Store Connect; they
are not kept in this public repository. Sign-in required: **Yes**, with the
review account below (user name `hello.apple@innkeep.club`, and the password
the script gave). Paste these notes:

```text
Innkeep is the phone app of Innkeep, a free, open-source channel manager
for people who rent out one or two places (https://github.com/jetaix/Innkeep).
A host signs in with their Innkeep account, on innkeep.club or on a server
they run themselves. There is no purchase.

To review the app with sample data:
1. Open the app. On the welcome screen, tap "Sign In" and sign in on
   innkeep.club with the demo account given in the sign-in information
   (hello.apple@innkeep.club).
2. The Today, Stays and Cleaning tabs show three sample properties with
   their bookings; More holds the properties, reviews, revenue, pricing and
   suggestions. The account is a host's own, so everything can be changed:
   add a stay, mark a cleaning done, add a cost.
3. More > Sign Out returns to the welcome screen. "Look Around a Demo" there
   shows the same kind of sample data without an account, read-only.

"Create an Account" opens innkeep.club's sign-up page in the system browser.
The welcome screen reads no sensor.

The app includes a Safari web extension (Settings > Apps > Safari >
Extensions > Innkeep Club). It is off by default. Once the host turns it on
and allows it on a site, it reads the pages of their own Airbnb and
Booking.com host accounts when they open them in Safari, and sends what
those pages show (their reservations, prices and listing) to their own
Innkeep, at the address they enter in the extension's settings. It sends
nothing anywhere else, reads no password or cookie, and adds only its own
"Send to Innkeep" button to those pages. Reviewing it needs a host account on those sites; the app itself is
complete without it.

The animated background of the welcome screen is a GPU shader drawn by the
app; it loads no web content. The app has no analytics or advertising; its
only third-party SDK is RevenueCat, for the subscription screen.
```

## The review account

`hello.apple@innkeep.club` is an admin on innkeep.club in a space of its own,
filled with the sample properties, stays, cleanings and costs. Nothing in it
reaches anyone else's data. Make it, or refresh it before each submission,
from a shell that has the production database's settings (**You**):

```bash
export DATABASE_URL=…   # the Supabase pooler address from Vercel
REVIEW_PASSWORD='…' bun run review-account
```

Without `REVIEW_PASSWORD` it chooses a password and prints it once. Each run
sets the password, empties the space and loads the sample data again around
today, so the reviewer finds arrivals this week whatever the last one changed.
It ignores `SIGN_UP`. The password is never committed: type it in App Store
Connect under App Review Information, Sign-in information. The address does
not need to receive mail; Innkeep sends none to it.

## Screenshots

Apple needs at least one set for the 6.9-inch iPhone (1320 × 2868 px,
portrait); every other iPhone size is scaled from it. The app is iPhone-only
(`host.ios.deviceFamily` in `app.json`), so no iPad set is needed. Up to ten
per language. `bun run store:screenshots` draws eight, in
`docs/store/<language>/`, from the screens kept in `docs/store/raw/<language>/`:

1. Today (`today`)
2. Stays (`stays`)
3. A stay's detail (`stay`)
4. Cleaning (`cleaning`)
5. Private by design (`welcome`)
6. Revenue (`revenue`: More, Revenue)
7. Prices (`pricing`: More, Pricing, on Canal Loft)
8. Reviews (`reviews`: More, Reviews)

The demo data (`src/db/seed.ts`) has costs, prices for the free nights of the
next three months and a few reviews, so the last three screens are not empty.

They must come from the iPhone app itself, not the browser preview. On a Mac
with Xcode 27.1 or later, connect the simulator to the demo and capture each
screen at the device's own scale:

```bash
EXACT_SIM="iPhone 17 Pro Max" bun exact.mjs agent ios --scale 3 "screenshot docs/store/raw/en/revenue.png"
```

Repeat with the simulator's language set to French for the French set.

`store.config.json` lists the drawn screenshots, in order, for each language
(`screenshots.APP_IPHONE_61`, the 6.3-inch slot their size fits), so
`bun run eas metadata:push` sends them with the text. It makes App Store
Connect's set match the list: a screenshot not in the list is deleted, one
already there with the same name and size is kept, and the order follows the
list. To change the order, change the list.

## The build

Add the four signing secrets to the project's production environment on
expo.dev ([README](../README.md#builds-on-expo)), then build the version
`eas.json` names:

```bash
bun run release
```

For a later version, `bun run release patch` (or `minor`, `major`) names it
in `eas.json` and `store.config.json` first.

The same run then sends the iPhone archive to App Store Connect. Expo does
that without asking anything, so it needs two things set once:

- An App Store Connect API key in the project's credentials: `bunx eas
  credentials`, iOS, production, App Store Connect API key.
- The app's number in App Store Connect (App Information, Apple ID) as
  `ascAppId` under `submit.production.ios` in `eas.json`.

Until both are there, build with `bun run release --no-submit` and send the
archive yourself, answering its questions:

```bash
bun run eas submit --platform ios --profile production --latest
```

Then, in App Store Connect: wait for processing, try the build in TestFlight
on a real iPhone, select it for the version, and submit for review.

## Check before you press Submit

- [ ] `bun run review-account` was run against innkeep.club today, and the review account signs in from the build you are submitting
- [ ] The demo address in the review notes opens in the build you are submitting
- [ ] The build was tried on a real iPhone: welcome screen (tilt, haptics), sign in, all four tabs, sign out
- [ ] VoiceOver reads the welcome screen and the tabs; the largest text size does not clip
- [ ] The Safari extension appears under Settings, Apps, Safari, Extensions on that iPhone
- [ ] Screenshots uploaded for English and French
- [ ] App Privacy answered; privacy policy URL opens
- [ ] Age rating answered in App Store Connect
- [ ] Version in `eas.json` (`EXACT_VERSION`) matches `version` in `store.config.json` and the version in App Store Connect

## Not covered here

Google Play has its own listing, data-safety form and content rating. The
texts in `store.config.json` can be reused there; Expo's metadata tool only
talks to Apple.
