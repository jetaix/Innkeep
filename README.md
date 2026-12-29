<p align="center">
  <img src="docs/brand/innkeep-mark.svg" width="72" height="72" alt="" />
</p>

<h1 align="center">Innkeep</h1>

<p align="center">
  The open-source channel manager for hosts with one or two places.<br />
  One calendar for Airbnb and Booking.com, revenue after costs, and suggestions on what to fix.
</p>

<p align="center">
  <strong>Innkeep works with a browser extension, for Chrome and Safari, included in this repository.</strong><br />
  Calendar links only carry dates. The extension reads the rest (guests, payouts, prices, reviews)<br />
  from your own Airbnb and Booking.com pages. <a href="extension/README.md">How it works and what it reads</a>.<br />
  An <a href="#iphone-app">iPhone app</a> puts the day, the stays and the cleanings in your pocket.
</p>

<p align="center">
  <a href="https://github.com/jetaix/Innkeep/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jetaix/Innkeep/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-15171c?labelColor=f3f4ef" />
  <img alt="Self-hosted" src="https://img.shields.io/badge/self--hosted-yes-10a88f?labelColor=f3f4ef" />
  <img alt="English and French" src="https://img.shields.io/badge/languages-EN%20%C2%B7%20FR-3d6df2?labelColor=f3f4ef" />
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="#iphone-app">iPhone app</a> ·
  <a href="#self-hosted-or-hosted">Self-hosted or hosted</a> ·
  <a href="#what-it-does-not-do">Limits</a> ·
  <a href="docs/ALTERNATIVES.md">Alternatives</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

> **Status: early, and built in public.** Innkeep is at version 0.2 (the
> iPhone app at 0.1.12) with one maintainer, and it still changes every week.
> Expect rough edges, read [what it does not do](#what-it-does-not-do), and say
> so when something breaks. The hosted version at [innkeep.club](https://innkeep.club)
> is open to everyone: [create an account](https://www.innkeep.club/signup), the first 7 days are free.

![The Innkeep landing page: one calendar for every place you rent](docs/screenshots/landing.png)

![Innkeep overview: revenue, next reservations and suggestions](docs/screenshots/overview.png)

## Why

Channel managers are built and priced for agencies. If you rent out one or two
places, you mostly need three things: calendars that never disagree, a clear
view of who is coming and what it pays, and a nudge when something needs
attention. Innkeep does those, runs on your own machine, and keeps your data in
a single folder you own.

## Quick start

Not technical? Follow the step-by-step guide instead:
[docs/INSTALL.md](docs/INSTALL.md) ([en français](docs/INSTALLATION.fr.md)).
It needs no terminal: you download a folder and double-click a file.

Requires [Bun](https://bun.sh) and Node.js 22 or 24 (24 is what the hosted
version runs).

```bash
git clone https://github.com/jetaix/Innkeep
cd Innkeep
bun install
bun run dev
```

Open http://localhost:3000 and create your account (the first one owns this
Innkeep). A new account opens on a short guide: paste your Airbnb and/or
Booking.com calendar link (the one step that can't be skipped, since the
calendar is what brings your reservations in; your place is called "My
rental" until you rename it in Properties). The next screen shows every coming
reservation those links brought in, month by month. Booking.com's link says
"closed" for a booking and for dates you blocked alike, so until the extension
names them those nights are counted as "unavailable", never as closed; nights
Booking.com closes past its booking window are left out. The browser extension
comes next and can wait (**Later**). On the hosted version the guide ends on
the free week (**Start my free week**, or subscribe), then opens the dashboard.
The guide plays small sounds as you go (the speaker button turns them off).
Every page of the app leads back to the guide until one calendar link is
saved. Just looking? **Load sample data** on its
first screen. Data lives in `data/postgres` (PGlite, Postgres running inside
Innkeep); there is nothing else to set up, and no paid service is needed.

For production: `bun run build && bun run start`, behind HTTPS, on a machine with a
persistent disk.

## Features

- **Overview.** Today's arrivals and departures (or, on a quiet day, what
  comes next), the next 30 nights (with arrows to
  step 30 nights at a time through the coming months), net revenue for this month and next
  (shown as gross minus costs), the occupancy rate over the next 1, 6 or 12
  months (6 by default, the choice is kept in the browser) and the next
  reservations. Booking.com's closed periods count as coming bookings until
  the extension names the guest, so a host who only linked Booking.com's
  calendar never sees an empty page.
- **Calendar.** Every stay across channels on one timeline, with double
  bookings flagged. Below it, each property's full calendar link (every stay,
  dates only) to add to Google Calendar or hand to your cleaner.
- **Two-way sync.** Dates are what everything else hangs on, so they stay
  current by themselves: each listing's calendar link is imported every 15
  minutes, day and night, on startup, when you open the app and every few
  minutes while it stays open. Each platform gets a link that blocks what the
  other sold. At the top right of Overview and Reservations, a sync button
  says how old the dates are, reads them again at a press, and, when coming
  stays have dates but no guest name and the extension has not read the
  reservations for 12 hours, says what to do to bring the names in.
- **Reservations.** A summary on top (last 12 months and booked ahead, each
  platform's share of reservations and its average nights per stay, and a
  month by month chart), then tabs for upcoming, past and cancelled stays,
  as a list or by month, with nights and expected payout.
- **Cleaning.** A cleaning after every check-out of every booked stay, however
  far ahead, the time there is to do it, who does it, one status you change
  in place (message sent, waiting for reply, confirmed, refused, done), and a
  schedule to copy or print for your cleaner. A cancelled stay takes its
  cleaning with it. The page has two tabs: Schedule, and Cleaners, where
  each cleaner's line shows the places they clean (and stand in at) to tap
  on or off, with a warning for a place nobody cleans. A Telegram message tells you each time one has to be
  arranged in the next four months. The
  idea comes from [RentTools.io](https://github.com/Gribadan/RentTools.io) (MIT).
- **Guest messages.** Forward Airbnb's message emails (Gmail included) to your
  Innkeep address: the conversations show on the Messages page, next to the
  stay they belong to, and you reply from there: Innkeep emails your reply to
  Airbnb (or opens it in your own mail app on a server that sends no email). Off until a
  domain receives mail for it ([how](#guest-messages)).
- **Revenue.** Opens on revenue: what each month brings in (its costs stacked
  on what is left), nights booked, occupancy, and each platform month by month,
  every month up to the last booked night. A second tab, **Charges and
  fees**, holds the costs and the net: add cleaning per stay, commission as a
  percentage, monthly or yearly subscriptions and one-off bills.
- **Loans.** Add a mortgage or a works loan (amount, rate, duration, insurance),
  or import the bank's amortisation table from its PDF, CSV or text. Each
  monthly payment counts as a cost until the last one, next to what is still
  owed and what the loan costs in interest.
- **Pricing.** The price of each night on Airbnb and Booking.com side by side,
  what each platform leaves you after its cut, and suggestions to bring them
  in line. Prices are read from your own calendars by the browser extension.
- **Suggestions.** Rules over your own data: double bookings, calendars that
  stopped syncing, guests waiting for a reply, single unsold nights, pricing
  signals. Optionally, advice written by Claude for your listings.
- **Listing details.** One master copy with per-channel overrides, and a flag
  when a platform is out of date. The title field counts its characters
  against the 32 Airbnb shows in full.
- **Listing preview.** Each platform's public listing as guests see it, side
  by side: title, photos, rating, description, amenities and the price shown
  for the same stay.
- **Similar rentals.** Pick a stay on a property's page: the extension reads
  an Airbnb search for places like yours around your address, and Innkeep
  shows where your price stands (median, spread) and the rentals read, in a
  table you sort by name, rating, price a night or price of the stay. A
  rental's name opens its details (prices, rating, gap to yours) in a window,
  with a button to its Airbnb page.
- **Data freshness.** A section of Settings lists everything read from the platforms and
  from Claude, how old it is and the button that refreshes it; the sidebar
  counts what has gone stale. Each row syncs on its own: its **Sync** button
  sends the extension through that data's pages only. When Innkeep does not
  know the listing's number or public page yet, the run first finds them on
  the Booking.com extranet home or Airbnb's calendar (extension 0.18 or later).
  Press a column heading (data, source, last read, state) to sort the tables
  by it; state puts what needs updating first.
- **Reviews.** What guests wrote on Airbnb and Booking.com in one list, with
  ratings, your replies, and filters for unanswered and lower-rated ones and
  by rating (Excellent, Good, Mixed, Poor: the same bands on Airbnb's 5 stars
  and Booking.com's 10). The length and kind of stay are shown in your
  language, whatever language the platform page was read in.
- **Notifications.** On the iPhone app, a push for each new or cancelled
  booking, a morning summary at 9:00 (who leaves, who arrives, who is
  staying) and a Sunday summary at 10:00. On Telegram, a message when a
  cleaning has to be arranged. A [webhook](#webhook-for-new-reservations) for
  anything else, such as a Home Assistant speaker.
- **Accounts and members.** Everyone signs in with their own account; an
  admin invites others by link, as admin or visitor ([details](#security)).
- **Keyboard.** Command menu (`⌘K`), `G` then a letter to jump between pages,
  per-page shortcuts. `?` (or the keyboard button at the foot of the menu)
  opens every shortcut on a keyboard you can play with: press or click a key
  to see what it does, with a soft sound you can turn off.
- **MCP server.** Lets an AI assistant read what the dashboard shows
  (calendar, cleanings, revenue and costs, reviews, prices, suggestions) and
  make the everyday changes you ask for: add a stay, block dates, tick off a
  cleaning, add a cost.
- **Light and dark mode**: follow your system or pick one, from the switch at
  the foot of the menu or in Settings, Appearance.
- **English and French**, switchable from the sidebar or Settings, Appearance.

![Calendar](docs/screenshots/calendar.png)
![Revenue](docs/screenshots/revenue.png)

## iPhone app

Innkeep for iPhone ([`mobile/`](mobile/), on the App Store as Innkeep Club,
listed as "Rental Manager: Innkeep Club"; search rules in
[`mobile/docs/store/ASO.md`](mobile/docs/store/ASO.md)) signs in to innkeep.club or to your own Innkeep. It shows:

- **A welcome:** four full-colour slides on what Innkeep does, then Create an
  Account, I Already Have an Account and a demo.
- **Sign-in inside the app** (hosted version): Apple's own button and sheet,
  Continue with Google (Google's page in the system browser), or an e-mail
  address and the 6-digit code Clerk sends, with no password. The first time
  makes the account. Your own Innkeep signs in with its address, e-mail and
  password. It needs Clerk's Native API on, the app registered in Clerk
  (team ID and `club.innkeep.main`) and Sign in with Apple on the App ID.
- **First steps** for a new host: one screen opens Airbnb's or Booking.com's
  calendar page (**Open**) and takes either calendar link in one field, read
  as soon as it's pasted (a link typed by hand waits for **Read My Calendar**)
  and filed under the platform its address belongs to
  (the one step that can't be skipped; the place is called "My rental" until
  renamed). It also says the link can be pasted on www.innkeep.club from a
  computer instead: the screen moves on by itself. Every coming reservation
  then shows month by month, with the other platform's link as an optional
  extra, and **Open Innkeep** goes in. The extension isn't a step on the
  iPhone: Today's card offers it. A host who set everything up on a computer still
  sees their reservations, then goes on (to the free week's offer on the
  hosted Innkeep). A host whose space has no place left goes through the same
  steps again, without the offer. Small sounds (with a switch) and haptics
  mark each step. Right after them, before the free week, one screen offers
  notifications for new and cancelled reservations (**Turn On Notifications**
  or **Not Now**); iOS asks for permission only after the tap.
- **Today:** each place's day as one bar (who leaves, the window to clean in,
  who arrives), the month's figures, this month's calendar, the next arrivals
  (Booking.com's closed periods among them) and what needs attention. Until
  the Innkeep has heard from the browser extension, a card says why to add it
  (guests, payouts and prices, which calendar links don't carry) and what to
  do first (be signed in to Airbnb and the Booking.com Extranet in that
  browser), with **Add the Extension** or **Not Now**.
  New and cancelled reservations show at the top, each opening its stay,
  until **Got It**; the phone's own notifications stay a separate switch.
  When coming stays have dates but no guest name and the extension has not
  read the reservations for 12 hours, a sync button at the top right says what
  to do: sign in to Airbnb and Booking.com in Safari, open the Innkeep
  extension from Safari's menu, then **Update reservations**. The calendar
  links are read again as the app opens when the last read is over ten
  minutes old, and at once when a screen is pulled down; the same button
  shows when one has gone unread for 12 hours or fails.
- **Stays:** a list or a month calendar (this month through the same month
  next year), adding a stay or blocking dates.
- **Cleanings** to tick off or set back to do, with a button that opens
  Messages to ask the cleaner to confirm, and the same status as on the web
  (message sent, waiting for reply, confirmed, refused, done). Under
  **More**: the properties, reviews, revenue and costs, prices, suggestions,
  members and the account.
- **Widgets** on the Home Screen and the Lock Screen: this month, the next
  booking, and four on the next 12 months, each saying how it is worked out:
  what is booked before costs (with an estimate for a stay without a payout yet), the known
  payouts after platform fees, what is left after costs, and after the loan.
- **A Live Activity** with today's check-outs and check-ins on the Lock Screen
  and in the Dynamic Island, and an evening reminder when tomorrow's cleaning
  is not arranged. It needs the `APNS_…` settings on the server.
- **Quick actions** on a long press of the app icon, and **App Shortcuts** in
  Spotlight and Siri; `innkeep://` links open a screen directly.
- **Notification sounds:** pick one of eight Innkeep sounds, the iPhone's own
  or none for booking notifications.
- **App icon:** More › App Icon offers Innkeep's own icon, Night (dark) and
  Sunrise (coral to blue) for the Home Screen.
- **An App Clip:** a member invitation link opens it on an iPhone without the
  app, with the next two stays and a way to join (hosted version).
- **The Safari extension**, which comes inside the app, and Face ID to lock it.
  More › Safari Extension says whether it is connected, plays the film of its
  steps over Safari and lists them, and shows the Innkeep address and token
  its settings ask for, selectable and with **Copy or Send** (the share
  sheet: Copy, or AirDrop to a computer); More › Widgets explains the six widgets and
  how to add them to the Home Screen and the Lock Screen.
- **The subscription** (hosted version only): a 7-day free trial offered at
  the end of setting up; during the trial, the top right of every tab shows
  the days left and **Subscribe**, which opens that offer again; then managed
  in RevenueCat's Customer Center from the account screen.

After a good month on Revenue, the app asks once for an App Store rating
with Apple's own prompt. It reads well with VoiceOver, very large text and
for people with low vision.

Booking alerts give the guest's name when Innkeep knows it, on the Lock Screen
too; the widgets and the Live Activity show none. Every word is in English and
French.

The app is written with Expo's [Exact](https://exact.expo.dev/docs), not React
Native. [mobile/README.md](mobile/README.md) explains how to run it, test it
and build it; the [commands](#commands) below list the release ones.

## Self-hosted or hosted

|                | Self-hosted                               | Hosted, at [innkeep.club](https://innkeep.club)                                                                            |
| -------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Price          | Free, MIT                                 | 7-day free trial, then 10 € a month on the web (9,99 € in the App Store)                                                   |
| Database       | PGlite in `data/postgres`, nothing to set | Postgres on Supabase, one schema and role per account, row-level security                                                  |
| Sign-in        | Email and password, built in              | Clerk: Google, Apple, email code (in the iPhone app too)                                                                   |
| Billing        | None: no price, trial or paywall anywhere | Stripe on the web (trial days left atop every page), App Store through RevenueCat on the iPhone (days left atop every tab) |
| Scheduled work | A built-in timer                          | Vercel Schedules (Europe/Paris), calendars every 15 minutes                                                                |

Everything hosted-only is switched on by its environment variables and is off
by default, so a self-hosted Innkeep needs none of them.
[docs/DEPLOY.md](docs/DEPLOY.md) covers running it online yourself (Vercel and
Supabase, or your own server) and the hosted settings.

## Connecting a listing

On a property page, for each channel:

1. **Import.** Copy the calendar export link from the channel and paste it in
   Innkeep.
   - Airbnb: Calendar → Availability → Connect calendars → _Export calendar_
   - Booking.com: Extranet → Rates & Availability → Sync calendars → _Export_
2. **Export.** Copy the Innkeep link shown on the same card and add it in that
   screen as an imported calendar.

The export link for Airbnb contains everything _except_ Airbnb's own bookings
(and likewise for Booking.com), so a channel never sees its own reservations
echoed back.

## What it does not do

Airbnb and Booking.com give every host calendar links. Everything else
(reservation details, listing content, messaging, rates) is reserved for
approved software partners, and Innkeep is not one.

| Capability                     | Status      | How                                                                       |
| ------------------------------ | ----------- | ------------------------------------------------------------------------- |
| Calendar sync, both directions | Works       | iCal import and export                                                    |
| Double-booking detection       | Works       | Overlap check across channels                                             |
| Guest names, payouts, history  | Extension   | The browser extension reads them from your reservations pages             |
| Listing details on platforms   | Semi-manual | Edit once, copy into each platform, mark as published                     |
| Guest messages (Airbnb)        | Email       | Forward Airbnb's emails to your Innkeep address; replies go back by email |
| Changing prices on platforms   | No          | Suggestions tell you what to change; you change it there                  |
| Login and multiple users       | Yes         | An account each; members you invite, admin or visitor                     |

Calendar links carry dates only, so a booking first shows as "Guest name
missing". Its panel has a **Sync details** button that sends the extension
through that platform's reservations page; the line at the top of every page
says how old names and payouts are, and whether the calendars are current.

iCal is not instant: platforms re-read links on their own schedule, so a
double booking is still possible in the gap. Innkeep flags it; it cannot
prevent it. If you need instant sync and in-app messaging, a partner-API
product is the right tool; the site's **/alternatives** pages compare them
([how to find and edit them](docs/ALTERNATIVES.md)), including the ones with
free tiers.

## Configuration

Every setting is optional. Copy [.env.example](.env.example) to `.env.local`.
To run Innkeep online for you and your partner, with Telegram
notifications, see [docs/DEPLOY.md](docs/DEPLOY.md).
The Settings page shows what is switched on.

| Variable                | Default             | Purpose                                                                                                                                                                                                                       |
| ----------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATA_DIR`              | `./data`            | Folder the local database (PGlite) is kept in                                                                                                                                                                                 |
| `DATABASE_URL`          | unset               | A Postgres server (Supabase…) instead of the folder                                                                                                                                                                           |
| `PORT`                  | `3000`              | Port `bun run start` listens on                                                                                                                                                                                               |
| `HOSTNAME_BIND`         | `0.0.0.0`           | Address `bun run start` listens on                                                                                                                                                                                            |
| `APP_URL`               | from the request    | Public URL used in export links and given to the extension, Claude and the iPhone app (when the page is opened at the same name with or without `www.`, that address is given instead, since one only redirects to the other) |
| `CRON_SECRET`           | unset               | Turns on `/api/cron` for a scheduler (serverless hosts)                                                                                                                                                                       |
| `SYNC_INTERVAL_MINUTES` | `15`                | Background sync period, `0` to disable                                                                                                                                                                                        |
| `NOTIFY_TIME_ZONE`      | `Europe/Paris`      | Time zone of the phone's morning and Sunday summaries                                                                                                                                                                         |
| `SIGN_UP`               | `open`              | Who may sign up: anyone (`open`) or nobody new (`closed`)                                                                                                                                                                     |
| `OWNER_EMAIL`           | unset               | Only this address may take the data already there                                                                                                                                                                             |
| `SESSION_SECRET`        | made and kept       | Signs the sessions                                                                                                                                                                                                            |
| `ANTHROPIC_API_KEY`     | unset               | Claude's key; or paste it on the Suggestions page                                                                                                                                                                             |
| `AI_MODEL`              | `claude-opus-5-5`   | Model used for AI advice                                                                                                                                                                                                      |
| `MCP_TOKEN`             | unset               | Turns on the MCP server at `/api/mcp`                                                                                                                                                                                         |
| `EXTENSION_TOKEN`       | unset               | Lets the browser extension send details                                                                                                                                                                                       |
| `EXTENSION_STORE_URL`   | unset               | The Chrome Web Store page, once there (read at build); the ZIP download stays below it                                                                                                                                        |
| `SAFARI_EXTENSION_URL`  | the App Store page  | Where "Add to Safari" leads (read at build)                                                                                                                                                                                   |
| `TELEGRAM_BOT_TOKEN`    | unset               | With the chat below, turns on Telegram notifications                                                                                                                                                                          |
| `TELEGRAM_CHAT_ID`      | unset               | The person or group notifications go to                                                                                                                                                                                       |
| `TELEGRAM_LANGUAGE`     | `en`                | Language of the notifications: `en` or `fr`                                                                                                                                                                                   |
| `EXPO_ACCESS_TOKEN`     | unset               | Only if the Expo project requires it for push                                                                                                                                                                                 |
| `APNS_KEY`              | unset               | Apple's push key (the .p8 text), for the Live Activity                                                                                                                                                                        |
| `APNS_KEY_ID`           | unset               | That key's ID                                                                                                                                                                                                                 |
| `APNS_TEAM_ID`          | unset               | The Apple team the key belongs to                                                                                                                                                                                             |
| `APNS_BUNDLE_ID`        | `club.innkeep.main` | The app the Live Activity pushes go to                                                                                                                                                                                        |
| `INBOUND_EMAIL_DOMAIN`  | unset               | Turns on guest messages: the domain the forwarded emails arrive at                                                                                                                                                            |
| `RESEND_WEBHOOK_SECRET` | unset               | Guest messages through Resend: the webhook's signing secret                                                                                                                                                                   |
| `RESEND_API_KEY`        | unset               | Guest messages through Resend: reads each email's body, and sends replies with `REPLY_FROM_EMAIL`                                                                                                                             |
| `REPLY_FROM_EMAIL`      | unset               | With `RESEND_API_KEY`, Innkeep sends guest replies itself from this address (a domain Resend sends from)                                                                                                                      |
| `INBOUND_EMAIL_SECRET`  | unset               | Guest messages posted raw to `/api/inbound/email` instead                                                                                                                                                                     |
| `PUBLIC_DEMO`           | unset               | `1` shows a read-only demo on sample data to visitors not signed in                                                                                                                                                           |
| `LANDING_ONLY`          | unset               | `1` publishes only the landing and Alternatives pages                                                                                                                                                                         |

The hosted version adds the settings below. Each feature is off until its
variables are set, and they are explained in
[docs/DEPLOY.md](docs/DEPLOY.md#running-the-hosted-version). A self-hosted
Innkeep needs none of them and stays free.

| Variable                    | Purpose                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| `STRIPE_SECRET_KEY`         | With the price below, the 7-day trial and the monthly plan on the web                         |
| `STRIPE_PRICE_ID`           | The monthly price (10 € in EUR); signed-in pages show its amount and currency                 |
| `STRIPE_WEBHOOK_SECRET`     | Signing secret of the webhook at `/api/stripe/webhook`                                        |
| `REVENUECAT_API_KEY`        | The iPhone app's public RevenueCat key, for the App Store subscription                        |
| `REVENUECAT_WEBHOOK_AUTH`   | Authorization header of RevenueCat's webhook at `/api/revenuecat/webhook`                     |
| `REVENUECAT_ENTITLEMENT`    | The entitlement, `hosted` by default                                                          |
| `REVENUECAT_STRIPE_API_KEY` | Optional: RevenueCat's Stripe app key (`strp_…`), to list web subscriptions in RevenueCat too |
| `CLERK_PUBLISHABLE_KEY`     | With the secret key, sign-in through Clerk (Google, Apple, email code)                        |
| `CLERK_SECRET_KEY`          | Clerk's secret key                                                                            |
| `CLERK_JWT_KEY`             | Optional: checks sessions without a call to Clerk                                             |
| `ADMIN_USERNAME`            | With the password, the operator's page at `/admin`: every account and its plan                |
| `ADMIN_PASSWORD`            | The operator's password                                                                       |
| `APPLE_TEAM_ID`             | The team that signs the app, for invitation links and the App Clip (else `APNS_TEAM_ID`)      |

### Browser extension

Calendar links carry dates only. The **Innkeep** extension in
[`extension/`](extension/) reads the rest from your own Airbnb and Booking.com
pages: reservations with guest names (on Booking.com also payouts, past and
cancelled stays; on Airbnb, coming stays from the Today page, then each stay's
page for its payout),
nightly prices, your listing's details and photos, the public listing as
guests see it, and reviews. Its toolbar button offers **Update reservations**
(quick) and **Read everything** (a guided run through your pages in one tab);
each row of Settings › Data also has its own **Sync** for just that data.
The number beside Settings in the menu counts the rows to sync, and opens
that tab.
See [extension/README.md](extension/README.md) for setup and for the risk you
take by using it: the platforms' terms restrict automated data collection.

[Download the extension folder](https://github.com/jetaix/Innkeep/releases/download/extension/innkeep-extension.zip) on its own, as a ZIP to unzip and load
in Chrome, without the rest of the repository.

The same extension runs in **Safari**. On an iPhone or iPad it comes inside the
[iPhone app](#iphone-app): turn it on in the Settings app, Apps → Safari →
Extensions ([steps](extension/README.md#safari-on-an-iphone-or-ipad)). On a Mac,
`bun run build:safari` builds a small app that carries it (Xcode needed); see
[extension/README.md](extension/README.md#safari-on-a-mac). Both browsers run the
same files of `extension/`, so they read the same pages the same way; Safari on
iPhone gets a change with the next iPhone build
([why](extension/README.md#one-extension-for-chrome-and-safari)).

### Guest messages

Airbnb emails you each guest message. Forward those emails to the address the
Messages page gives you (in Gmail, the code or the approval link Gmail sends
to confirm forwarding shows on that page too), and the conversations appear in
Innkeep. Forward with a filter on `express@airbnb.com` only, and leave Gmail's
"Disable forwarding" selected: the other choice sends your whole inbox. When you
press Send, Innkeep emails your reply to Airbnb, which passes it on to the
guest; without `REPLY_FROM_EMAIL` the reply opens in your own mail app instead.
Innkeep never writes or sends a reply on its own. Booking.com's emails are not read yet.

It is off until a domain receives mail for it: set `INBOUND_EMAIL_DOMAIN`, then
either Resend (`RESEND_WEBHOOK_SECRET`, `RESEND_API_KEY`, a webhook at
`/api/inbound/resend`) or anything that can post the raw email to
`/api/inbound/email` with `INBOUND_EMAIL_SECRET`. The steps are in
[docs/DEPLOY.md](docs/DEPLOY.md#guest-messages).

### Claude (AI advice)

Open **Suggestions** in the sidebar and go to its Claude section, create an API key in the Anthropic Console,
paste it and press **Test and connect**. Innkeep checks the key before keeping
it in your local database; setting `ANTHROPIC_API_KEY` on the server works too
and takes precedence.

**Get advice** then sends one summary of your account to Anthropic: listing
text, stay dates and payouts, nightly prices by month, revenue and costs.
Guest names, messages, phone numbers and confirmation codes are never sent.
Claude has no data on other listings or your local market, so its pricing
advice comes from your own history and the prices your platforms show. Each
request is billed to your key; nothing runs in the background.

### Webhook for new reservations

Under Settings, Connections, give Innkeep an address and it posts there each
time a reservation arrives from a platform's calendar or the browser
extension:

```json
{
  "event": "reservation.new",
  "text": "New reservation on Airbnb: Inès, 10 nights at Maison Colibri, 12 March to 22 March.",
  "reservation": {
    "id": 42,
    "source": "airbnb",
    "channel": "Airbnb",
    "certain": true,
    "guest": "Inès",
    "property": "Maison Colibri",
    "checkIn": "2027-03-12",
    "checkOut": "2027-03-22",
    "nights": 10
  },
  "sentAt": "2027-01-04T09:12:00.000Z"
}
```

`text` is written to be read out loud, in the language the Settings page was
in when the address was saved. `certain` is false for dates that close on
Booking.com, whose calendar cannot tell a booking from dates you closed.
"Send a test" posts the same shape with `"event": "test"` and no reservation.
An address that answers anything but a 2xx is tried again on the next run, for
a day; a redirect is not followed.

To hear it on a speaker with [Home Assistant](https://www.home-assistant.io),
create an automation with a webhook trigger, give Innkeep its address, and
let it speak what arrives:

```yaml
triggers:
  - trigger: webhook
    webhook_id: innkeep-a-long-random-text
    allowed_methods: [POST]
    local_only: false
actions:
  - action: tts.speak
    target:
      entity_id: tts.google_translate_en_com
    data:
      media_player_entity_id: media_player.living_room_speaker
      message: "{{ trigger.json.text }}"
```

The address is then `https://<your Home Assistant>/api/webhook/innkeep-a-long-random-text`:
whoever knows it can make the speaker talk, so keep it to yourself. A hosted
Innkeep only posts to addresses on the internet. One that runs on a machine of
your own also posts to your own network (`http://homeassistant.local:8123/…`),
for the space of whoever runs it.

### MCP server

Set `MCP_TOKEN`, then add Innkeep to your assistant (Settings shows the exact
snippet for your address):

```json
{
  "mcpServers": {
    "innkeep": {
      "type": "http",
      "url": "https://your-innkeep/api/mcp",
      "headers": { "Authorization": "Bearer YOUR_MCP_TOKEN" }
    }
  }
}
```

It has 23 tools. Twelve only read; eleven change something, and only inside
Innkeep.

| Tool                          |         | What it does                                                                                                                                                                       |
| ----------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_properties`             | Reads   | Your places: capacity, nightly rate, the listing's title, description and house rules, and how each platform's calendar link is doing.                                             |
| `list_reservations`           | Reads   | Stays and blocked dates in a period, across Airbnb, Booking.com and direct bookings, with guest names, payouts, confirmation codes and a flag on double bookings.                  |
| `list_cancelled_reservations` | Reads   | The stays that were cancelled, which the calendar and the figures leave out.                                                                                                       |
| `get_cleaning_schedule`       | Reads   | A cleaning for each departure: the day, when the place is free, who cleans, whether a guest arrives the same day, whether it is done, and where the request to the cleaner stands. |
| `get_revenue`                 | Reads   | Revenue, costs, net and occupancy month by month, and what each platform brought in and cost.                                                                                      |
| `list_costs`                  | Reads   | What is counted against revenue: each cost with how often it falls, and each loan with what it costs a month.                                                                      |
| `list_reviews`                | Reads   | What guests wrote on Airbnb and Booking.com, with ratings and your replies.                                                                                                        |
| `get_pricing`                 | Reads   | The nightly price each platform shows for the nights ahead, what you keep after its cut, and where the two disagree.                                                               |
| `get_similar_rentals`         | Reads   | How your price for a stay compares with similar rentals nearby, for the stays you asked to compare.                                                                                |
| `list_suggestions`            | Reads   | What Innkeep thinks needs attention: double bookings, calendars that stopped syncing, listings that read poorly, pricing signals.                                                  |
| `get_advice`                  | Reads   | The advice Claude last wrote for you in the dashboard, when you have asked for some. It never asks for more.                                                                       |
| `get_data_freshness`          | Reads   | When each thing read from the platforms was last read, and what has gone stale.                                                                                                    |
| `block_dates`                 | Changes | Blocks nights on a place. It refuses when the dates overlap a stay, and the platforms close the nights at their next read of your calendar link, not at once.                      |
| `add_reservation`             | Changes | Adds a stay you took directly. It refuses dates that overlap another stay.                                                                                                         |
| `update_reservation`          | Changes | Changes a stay's guest name, notes and payout, and the dates of a stay you added. A platform's booking keeps its dates.                                                            |
| `delete_reservation`          | Changes | Removes a stay or a block you added. A platform's booking is refused: that is cancelled on the platform.                                                                           |
| `set_cleaning_status`         | Changes | Marks a cleaning done, skipped, or to do again, and where the request to the cleaner stands (sent, waiting, confirmed, refused).                                                   |
| `add_cleaning`                | Changes | Plans a cleaning no departure asks for.                                                                                                                                            |
| `add_cost`                    | Changes | Adds a cost: what it is, how much, how often.                                                                                                                                      |
| `delete_cost`                 | Changes | Removes a cost. Loans are changed in the dashboard.                                                                                                                                |
| `dismiss_suggestion`          | Changes | Puts a suggestion aside once it is dealt with.                                                                                                                                     |
| `restore_suggestions`         | Changes | Brings back the suggestions that were put aside.                                                                                                                                   |
| `sync_calendars`              | Changes | Reads every calendar link again, now. It fetches the platforms' public calendars and changes nothing on them.                                                                      |

Amounts are in minor units (cents) wherever a tool answers with money, and in
units of the currency ("450", "612.50") wherever one takes an amount.

What the server leaves out on purpose: who has access (members, invitations,
passwords, requests for access), the keys and tokens of Settings, adding or
deleting a property, loans, and anything on Airbnb or Booking.com themselves.
Whoever holds the token can read guest names, payouts and reviews and make
the changes above, so treat it like a password.

The website's [AI page](https://innkeep.club/ai) shows the same list with an
example conversation and its limits.

## Security

Everyone signs in with an account of their own, created on the sign-up page.
Each account has its own Innkeep, empty and separate from the others. From
Settings, Members, an admin invites other people into theirs with a link: an admin sees
and changes everything, a visitor sees the cleaning and the properties only,
and can mark a cleaning as done. Anyone can sign up and gets an empty Innkeep
of their own; `SIGN_UP=closed` takes nobody new, and invitations keep working.
On the hosted version, the operator's page at `/admin` lists every account and
its plan. Settings, Account
lists how each person signs in and how their account and data are
protected: on the hosted version, the ways in Clerk has for them (email code,
Google, Apple) and the region of the Supabase database, read from
`DATABASE_URL`; on a self-hosted Innkeep, its own password form. **Delete
my account** there removes an account after its address is typed again: alone
in its Innkeep, the whole space goes (its database schema and login role, or
its PGlite folder, every member and invitation, the Stripe subscription,
cancelled at once, and the Clerk user); in a shared Innkeep, only that person.
The main Innkeep's last admin, and the last admin of a space others share,
cannot delete their account. An App Store subscription is cancelled by the
person in their iPhone's Settings. See
[SECURITY.md](SECURITY.md) for the routes that are safe to expose and how to
report a vulnerability.

## Commands

Run from the repository's root unless the folder says otherwise. Everything
goes through Bun.

| Command                            | Folder    | What it does                                                              |
| ---------------------------------- | --------- | ------------------------------------------------------------------------- |
| `bun install`                      | root      | Installs, and points git at the hooks in `.githooks`                      |
| `bun run dev`                      | root      | Runs the app at http://localhost:3000, reloading on save                  |
| `bun run app`                      | root      | Builds if needed and starts it (what `start.command` and `start.bat` run) |
| `bun run build && bun run start`   | root      | Builds, then serves it for production                                     |
| `bun run check`                    | root      | Format, lint, types, tests and build, as CI does                          |
| `bun run test:e2e`                 | root      | The tests in a browser (Playwright)                                       |
| `bun run db:move`                  | root      | Copies an old SQLite or Turso database into Postgres                      |
| `bun run release:web`              | root      | Chooses the next web version by hand (releases are otherwise automatic)   |
| `bun run release:extension`        | root      | Chooses the next extension version by hand and builds its ZIP             |
| `bun run package:extension`        | root      | Builds the ZIP to upload to the Chrome Web Store                          |
| `bun run build:safari`             | root      | Builds the Safari extension's Mac app (Mac with Xcode)                    |
| `bun run store:screenshots`        | root      | Draws the App Store screenshots                                           |
| `bun exact.mjs web`                | `mobile/` | Serves the iPhone app in a browser                                        |
| `bun exact.mjs test web`           | `mobile/` | Runs the iPhone app's tests                                               |
| `bun exact.mjs test ios`           | `mobile/` | The same tests on an iPhone simulator, with its safe areas (Mac)          |
| `bun run release patch --no-build` | `mobile/` | Bumps the app's version and its release notes                             |
| `bun run ota`                      | `mobile/` | Sends a JS-only change to installed apps over the air (Mac, signing key)  |
| `bun run ios:local`                | `mobile/` | Builds on a Mac and sends to TestFlight, signing in with the ASC API key  |
| `bun run eas metadata:push`        | `mobile/` | Sends the App Store text and screenshots, without a build                 |

A new native build (widgets, Live Activity, App Intents, App Clip) comes from
the **iPhone build** workflow on GitHub Actions (Run workflow on `main`): it
builds, sends to TestFlight and tags an `ios-vX.Y.Z` release.

### Versions and releases

The web app (with its server), the iPhone app and the browser extension each
have their own version, and each version its own
[GitHub Release](https://github.com/jetaix/Innkeep/releases):

| Part                             | Version in                          | Raised by                                      | Release tag        | Shown in                 |
| -------------------------------- | ----------------------------------- | ---------------------------------------------- | ------------------ | ------------------------ |
| Web app and server               | `package.json`                      | Each merge to `main` (automatic)               | `web-vX.Y.Z`       | Settings, website footer |
| iPhone app                       | `mobile/eas.json` (`EXACT_VERSION`) | `bun run release patch --no-build` (`mobile/`) | `ios-vX.Y.Z`       | More, at the bottom      |
| Browser extension (and Safari's) | `extension/manifest.json`           | Each merge to `main` (automatic)               | `extension-vX.Y.Z` | Its popup and settings   |

The web app and the extension need no command: after each merge to `main`,
the **Releases** workflow (`scripts/auto-release.mjs`) raises the version of
each one the merged pull requests changed (a `feat` title raises the minor
version, anything else the patch version; `docs`, `test`, `ci` and `style`
alone release nothing), opens a `chore(release): …` pull request, starts its
checks, merges it once they pass, then tags `web-vX.Y.Z` / `extension-vX.Y.Z`
and publishes the release. It needs, once, the repository secret
`RELEASE_TOKEN`: a fine-grained personal access token of a maintainer, for
this repository only, with **Contents**, **Pull requests** and **Actions** set
to "Read and write" (Settings › Secrets and variables › Actions). Without it,
GitHub holds the release pull request's checks until someone presses **Approve
workflows to run**. To choose a
version yourself, raise it in your pull request with `bun run release:web
minor` or `bun run release:extension 1.0.0`: it is released as it is. The
iPhone app is released by the **iPhone build** workflow. A web release's notes
are its part of [CHANGELOG.md](CHANGELOG.md): write what changed under
"Unreleased" in each pull request; the release names that part with the new
version (or lists the merged titles when nobody wrote any).
The version in Settings links to its release, so a self-hosted server shows the
notes of the version it was built from.

## Stack

A client-rendered React app (Vite, TanStack Router and Query, StyleX) in `web/`, a Hono
server behind it, TypeScript, Postgres (PGlite in a local folder, or Supabase when
hosted) with Drizzle, zod, Vitest. The iPhone app in `mobile/` is written with
Expo's Exact; the browser extension in `extension/` is plain JavaScript, and
`safari/` wraps it for Safari.
[docs/TECH-BENCHMARK.md](docs/TECH-BENCHMARK.md) explains each choice and what
was considered instead. [CONTRIBUTING.md](CONTRIBUTING.md) describes how the
code is organised.

```bash
bun run check   # format, lint, types, tests, build
```

## Built in public

Everything about this project is in this repository, including the parts that
are usually kept private:

- **What is planned, and what is not:** [ROADMAP.md](ROADMAP.md).
- **What changed, release by release:** [CHANGELOG.md](CHANGELOG.md).
- **Why each technical choice was made:** [docs/TECH-BENCHMARK.md](docs/TECH-BENCHMARK.md).
- **Who it is for and what it promises:** [PRODUCT.md](PRODUCT.md).
- **How the French should read:** [docs/FRENCH.md](docs/FRENCH.md).
- **How it should look:** [DESIGN.md](DESIGN.md), also published on the
  [website](https://innkeep.club/design).
- **How it compares with paid products, with prices and sources:**
  [docs/ALTERNATIVES.md](docs/ALTERNATIVES.md).
- **What the extension reads from your accounts:**
  [docs/EXTENSION-PRIVACY.md](docs/EXTENSION-PRIVACY.md).

Much of the code is written with an AI coding assistant and reviewed by the
maintainer. Commits made that way carry a `Co-Authored-By` line, so you can
tell which ones.

## Taking part

- **Something is broken or confusing:** [open an issue](https://github.com/jetaix/Innkeep/issues/new/choose).
  A screenshot and the steps you took are enough.
- **You host one or two places and something is missing:** open a feature
  request and describe your week, not the feature. That is what decides the roadmap.
- **You want to change the code:** read [CONTRIBUTING.md](CONTRIBUTING.md)
  first; it says how the code is laid out and what will not be merged.
- **You speak French and something sounds translated:** the French is written
  natively, following [docs/FRENCH.md](docs/FRENCH.md) (voice, typography,
  glossary). Open an issue or a pull request with the better wording.
- **You polish a screen:** the interface follows
  [Impeccable](https://impeccable.style)'s design rules. Its skill is committed in
  `.claude/skills/impeccable`, so Claude Code offers `/impeccable` (for example
  `/impeccable polish`, `/impeccable audit`) in this repository.
- **You found a security problem:** do not open an issue; see [SECURITY.md](SECURITY.md).

Everyone taking part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE). Innkeep is not affiliated with Airbnb, Booking.com or
Hospitable.
