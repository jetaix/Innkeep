# Changelog

What changed in Innkeep, newest first, written for the people who use it. The
format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
versions follow [Semantic Versioning](https://semver.org/). Before 1.0, a
minor version may change how things work.

## Unreleased

## 0.5.1 - 2026-12-28

### Changed

- iPhone, the "Next 12 months" widget: its title is now "12 months", which the
  small French widget no longer cuts, and it says that its amount is before
  your costs, on the Home Screen and the Lock Screen. On the Lock Screen, that
  takes the place of the number of nights and stays. It needs the next app
  build.

## 0.5.0 - 2026-12-22

### Added

- Three more iPhone widgets on the next 12 months, for the Home Screen and the
  Lock Screen, one per way of counting. "Payouts" is what the platforms pay you
  after their fees, known payouts only; "After costs" takes off twelve months
  of your costs; "After loan" takes off twelve loan payments too. Each writes
  its own sum, such as "€10,240 after costs − €6,000 loan", and More › Widgets
  explains them. They need the next app build and an up-to-date Innkeep.
- Overview and Reservations: a sync button at the top right says how old your
  dates are, or how many coming stays have no guest name. Its window syncs the
  dates at once and explains how to get the names.

### Changed

- iPhone, More › Widgets: "Next 12 Months" now says that its figure is after
  platform fees, and that a stay with no payout yet counts at your nightly
  price.
- Hosted version: calendars now sync every 15 minutes, day and night, even
  when nobody has Innkeep open. An open tab also syncs them every 5 minutes.

### Fixed

- Alerts: a Booking.com guest who cancelled is no longer announced as a new
  reservation when the same nights are taken again. They stay cancelled, and
  the nights show without a name until the reservations page gives one.
- Alerts, morning summary and webhook: nights Booking.com's calendar gives
  without saying why are now called unavailable, not closed, since they are
  often a booking.
- README, privacy policy and App Store text: they now say that a booking alert
  can show the guest's name on the Lock Screen, as it always has. Widgets and
  the Live Activity still show none.
- Safari extension: its settings and popup use Innkeep's fonts, like Chrome's.
  Safari reads the same Airbnb and Booking.com pages as Chrome (Airbnb's Today
  page and each stay's page); on iPhone this arrives with the next app build.

## 0.4.0 - 2026-12-19

### Added

- Browser extension 0.20: real Airbnb payouts. Airbnb's Today page shows no
  money, so **Update reservations** then opens the page of each Airbnb stay
  Innkeep has no payout for and reads what you earn (the "You earn" total),
  Airbnb's host service fee and the booking date. Those stays stop being
  estimated (≈).
- The browser extension shows its version at the foot of its popup and its
  settings, "Version 0.18.1 · What’s new", linked to that version’s notes on
  GitHub (in French when the browser is).
- iPhone, More: a "What's New" row at the bottom shows the app's version and
  build ("Version 0.1.15 (58)") and opens that version's notes on GitHub.

### Changed

- Releases are automatic: each merge to `main` raises the web app's and the
  browser extension's versions when they changed, and publishes their GitHub
  Releases. No `bun run release:web` to remember.
- Browser extension 0.20.2: once a page is saved in Innkeep (by itself or
  with a click), its box says so and its button becomes a light **Send
  again**, instead of still asking to **Send to Innkeep**. The box is now
  frosted glass, and each save plays a short glow in Innkeep's colours
  (none when the system asks for reduced motion).
- The count on Settings in the menu now leads somewhere: the item opens the
  Data tab, which shows the same count, with each source to refresh marked
  in its list.
- Browser extension 0.20.1: its settings start with Innkeep Club's address
  (`https://www.innkeep.club`) filled in; self-hosted Innkeeps type their own.
- Extension page on a hosted Innkeep: under the Chrome Web Store button, a
  download of the newest version, for when the store is a few days behind.
- The "Refreshing your data" page no longer shows the line asking to update
  names and payouts (a run is already under way there). It says plainly that
  there is nothing to do, and only after ten seconds without the extension
  answering does it show three numbered steps (check it is installed, reload
  it from chrome://extensions, come back) and a **Try again** button.
- The line at the top of every page when reservations pages were last read a
  week ago or more now says what is old: guest names and payouts. When every
  calendar link was imported in the last half hour it says so too ("Your
  calendars are up to date, so no booking is missing"), so a booking made today
  showing without a name no longer looks like a bug. Its button reads **Update
  names and payouts**.
- A reservation from Airbnb or Booking.com with no guest name says why in its
  panel (the calendar link gives dates only) and has a **Sync details** button
  that sends the extension through that platform's reservations page alone.

### Fixed

- Automatic releases no longer wait for a click: the Releases workflow opens
  its `chore(release)` pull request with the `RELEASE_TOKEN` secret, so its
  checks run like on any pull request instead of waiting for "Approve
  workflows to run".

- Browser extension 0.19: the extension now runs on Airbnb's Today page (`/hosting?tab=upcoming`), the page Innkeep opens for your Airbnb reservations. Chrome left it out because the extension only ran on `/hosting/…` addresses, so the Airbnb button opened the page but read nothing.
- Browser extension settings: after **Save and test** connects, the
  notifications line no longer keeps saying "This extension is not connected
  to your Innkeep yet" next to "Connected"; it sets notifications up again and
  says whether they are on.
- Browser extension 0.19: **Update reservations** reads Airbnb again. Airbnb
  retired its reservations table and sends every old address to the Today
  page, so Innkeep now opens that page's Upcoming tab
  (`airbnb.fr/hosting?tab=upcoming`) and the extension reads each coming
  stay's guest name there. That page shows no payouts or finished stays, so
  those keep what Innkeep already had.

## 0.3.0 - 2026-12-16

### Added

- Innkeep has versions you can see. Settings and the website's footer show
  "Version 0.3.0 · What's new", which opens this version's notes on GitHub
  (the same page for innkeep.club and a server of your own). Each version of
  the web app is a GitHub Release tagged `web-v<version>`, next to the iPhone
  app's (`ios-v…`) and the browser extension's (`extension-v…`). For
  maintainers: `bun run release:web` starts a new version.
- Settings › Data: every row has its own **Sync**, which sends the extension
  through that data's pages only (nightly prices, the listing preview, reviews,
  admin pages, listing settings, each platform's reservations). When Innkeep
  does not know the listing's number or Booking.com public page yet, the run
  finds them first on the extranet home or Airbnb's calendar: no more "read
  your reservations first" or "add your public page address". Extension 0.18
  learns those two pages.
- iPhone, More: two new screens. **Safari Extension** says whether the
  extension is connected and turned on in Safari, plays the short film of its
  steps over Safari, and lists the steps (on a computer, where the app has no
  Safari extension). **Widgets** shows Innkeep's three widgets and how to add
  them to the Home Screen and the Lock Screen.

- A member invitation link opens an App Clip on an iPhone that does not have
  Innkeep yet. A big countdown says how many days until the next guests arrive
  (or until the ones staying leave), over a two-week strip with the next two
  stays (the rental and the dates, never a guest's name). It lets the person join with a name and a
  password, and offers the full app, where they stay signed in. With the app
  installed, the link opens the app instead. Hosted version only; it needs the
  app's next build and an App Clip experience in App Store Connect.
- Two more widgets for the iPhone's Home Screen and Lock Screen. "Next
  booking" says whether guests are in tonight and until when, and the date of
  the next arrival with its number of nights; it turns over on its own at
  midnight. "Next 12 months" shows what the stays already booked bring in over
  the coming year, each stay's payout split by night as on the Revenue page.
  Both count guest bookings only, never closed dates. They need the app's next
  build.
- The calendars are also read twice in the afternoon and evening by the
  GitHub workflow (13:17 and 18:17 UTC), on top of the 9:00 morning run.
- The morning summary starts with today at each place: who checks out and
  who checks in, with the place's hours, and the guest staying through, with
  the day they leave. It says so even on a morning with no new booking.
- Two summaries on the phone. Every morning at 9:00, after the calendars of
  Airbnb and Booking.com are synced, the app says what arrived and what was
  cancelled since the morning before, with the first stays by name, or that
  nothing changed. Every Sunday at 10:00 it sums up the week: how many new
  reservations, for how many nights, and how many cancellations. The hours are
  Paris time, summer and winter; `NOTIFY_TIME_ZONE` sets another time zone.
  On Vercel, the scheduled run now happens at 9:00 instead of 6:17 or 7:17,
  through Vercel Schedules, which follow Paris time.

- On Settings, Apps, each part shows what it works with, by name and mark:
  iPhone for the app, Google Chrome and Safari for the extension, Claude and
  ChatGPT for the AI assistant.
- A webhook for new reservations. Under Settings, Connections, give Innkeep an
  address and it posts a sentence there each time a reservation arrives, such
  as "New reservation on Airbnb: Inès, 10 nights at Maison Colibri, 12 March to
  22 March", with the stay's facts beside it. A home automation such as Home
  Assistant can say it on a speaker. "Send a test" tries the address; a
  reservation it did not take is posted again on the next run. See the README,
  "Webhook for new reservations".
- For contributors: end-to-end tests. `bun run test:e2e` starts Innkeep on an
  empty database and drives it in a browser; every pull request runs them and
  gets the result as a comment. See CONTRIBUTING.md, “End-to-end tests”.
- Handing a task to your AI assistant, in one click. Where Innkeep gives a
  request written for an assistant, buttons now open Claude, ChatGPT, Claude
  Code or Codex with the request already in the box, beside "Copy the
  request". Nothing is sent until you press Enter, and opening also copies
  the request in case the box comes up empty. It is on the home page's
  install panel, and new in Settings, Apps and on the AI page: "Let your
  assistant connect itself" gives the assistant what it needs to add
  Innkeep's MCP server and check it. A request that holds your token is never
  put in a link to a website.
- The day on the iPhone's Lock Screen and in the Dynamic Island: a Live
  Activity listing who leaves and who arrives today, with the hours and the
  place. An admin turns it on under More, "Today on the Lock Screen". On a day
  when a guest leaves or arrives the Innkeep starts it in the morning, with the
  app closed, and keeps it to what the day becomes once the app has been
  opened. The Innkeep asks Apple's push service itself, at the new
  `/api/app/live-activity`, and needs the team's APNs key for it: `APNS_KEY`,
  `APNS_KEY_ID` and `APNS_TEAM_ID`. Without them the app says it cannot be
  started yet. It comes with the next version of the iPhone app.
- Push notifications in the iPhone app when a booking arrives or is cancelled
  on Airbnb or Booking.com. An admin turns them on under More; a tap opens the
  stay. The Innkeep sends them through Expo's push service after each calendar
  sync and each upload from the extension, at the new `/api/app/push-device`.
  `EXPO_ACCESS_TOKEN` is only needed if the Expo project requires it. Expo
  needs the project's APNs key, and the iPhone App ID the Push Notifications
  capability: see `mobile/docs/APP-STORE.md`.
- Each iPhone build sent to TestFlight now tells testers what to test: the
  version's English App Store notes. The release waits for Apple to process
  the build before it sets them.
- The phone app is built for iPhone only for now: Android is left out of its
  builds and releases.
- On an iPhone, the setup checklist says whether Innkeep's Safari extension is
  turned on, with where to turn it on. iOS does not tell an app this, so the
  extension tells the app itself, each time Safari starts it; the moment stays
  on the phone. The extension's App ID now needs the App Groups capability:
  see `mobile/docs/APP-STORE.md`.
- "Add the Extension" on the iPhone app's setup checklist, where the app
  carries the Safari extension: it opens Safari on your Innkeep's extension
  page with a 33-second film of the steps floating over it in picture in
  picture (turn it on, connect it, allow it on Airbnb and Booking.com), in
  English or French. The film is made from screenshots of Safari by
  `mobile/tools/guide-video.mjs`. The app now declares the audio background
  mode, which picture in picture needs: see `mobile/README.md`.
- The home page offers the browser extension from its first screen: an "Add
  to Chrome, free" button with Chrome's mark in its own colours, which opens the Chrome Web
  Store. It shows where `EXTENSION_STORE_URL` is set, as the link lower down
  did.
- Four more screenshots for the extension's Chrome Web Store listing, in
  `docs/store/`: the button on a page, a run, what arrives in Innkeep, and
  the one address it sends to. `docs/CHROME-WEB-STORE.md` gives their order.

- A "This month" widget for the iPhone app, on the Home Screen and the Lock
  Screen: what the month has brought in after costs so far, and the share of
  its nights booked, in English or French. It asks the Innkeep the phone is
  connected to, at the new `/api/app/month`. The store build now needs the
  widget's App ID and profile: see `mobile/docs/APP-STORE.md`.

- The MCP server covers the whole dashboard. An assistant can now read the
  cleaning schedule, cancelled reservations, costs and loans, reviews, nightly
  prices, similar rentals, Claude's last advice and how fresh the data is, as
  well as revenue per platform. It can add, change and delete a direct stay,
  mark a cleaning or add one, add or delete a cost, dismiss or bring back
  suggestions, and sync the calendars. Who has access, the keys in Settings
  and the platforms themselves stay out of its reach.
- Revenue per platform, on the Revenue page: for the month or the year on
  screen, what Airbnb, Booking.com and direct stays each brought in, their
  share, what their stays cost (commission, cleanings, fees per night) and
  what was kept, in total and per night.
- Similar rentals, on a property's page. Pick a stay: Innkeep opens an Airbnb
  search for whole homes around the address, for your guests and bedrooms, and
  the extension (0.17 or later) reads what each one costs. The page then
  shows your price beside the median, where a night stands among them, and
  whether there is room to raise it. Rentals of another size are listed but
  left out of the figures.
- A property's page opens on an overview: what needs your eye on that
  property first, then the state of each platform and where the price stands.
  Platforms, details and the comparison each have a section of their own.
- A phone app for iPhone and Android, in `mobile/`. Its welcome asks to sign
  in or for access, and its light follows the phone as you tilt it. Signed in,
  it has today's figures, the stays as a list or a month calendar (add one,
  change it, block dates, see the cancelled ones), the cleanings (done,
  skipped, one added by hand), the properties and their calendars, reviews,
  revenue and costs, prices, suggestions, the members and their roles,
  invitations, requests for access and your password. A member with the
  visitor role sees the cleaning and the properties only, as on the web.
- A loan can be edited, and takes the monthly payment you type, insurance
  included: that amount is what each month costs, instead of one worked out
  from the rate. Loans entered before keep their computed payment until edited.
- Suggestions read each listing as a guest does: a title that could be any
  place, a description in one block, too few photos, amenities ticked but
  never written about, what several reviews complain of, and low reviews left
  without a reply.
- Claude's advice now includes an audit of each listing (clarity, trust,
  conversion, search, the stay itself) with three titles and an opening
  paragraph to copy, written only from what the listing and the reviews say.
- Accounts. Anyone can create an account with a name, an email and a
  password, and signs in with them. Each account has an Innkeep of its own,
  empty and kept in a separate database; whoever creates it is its admin.
- Members with a role. An admin creates an invitation link in Settings and
  chooses the role; the person opens it, picks a password and is in. An admin
  sees and changes everything; a visitor sees the cleaning and the properties
  only, and can mark a cleaning as done.
- Sign-up is in beta by default: only the addresses the host approves can
  create an account. Requests for access are now kept and listed under
  Settings, Beta access, where the host approves them or adds an address.
  `SIGN_UP=open` takes anyone, `SIGN_UP=closed` nobody.
- Your account in Settings: change your password, sign out. An admin can make
  a link for a member who forgot theirs. Innkeep sends no email.
- Loans on the Revenue page: enter the amount borrowed, the rate, the duration
  and the insurance, and the monthly payment counts as a cost until the last
  one. Each loan shows what is still owed and what the borrowing costs.
- The Revenue page opens on one question per property: is it profitable? A
  verdict, what an average month leaves or costs, and the income, charges and
  loan behind it.
- A loan takes its bank's amortisation table, read from the bank's PDF or a CSV
  file, or pasted: each month then costs exactly what the bank takes.
- Clicking a reservation on the Reservations page opens its details in a panel
  beside the list, where the guest name, payout and notes can be changed.
- A line chart of reservations per month on the Reservations page.

- A public demo (`PUBLIC_DEMO=1`): visitors see a read-only dashboard on
  sample bookings, and the host signs in at `/login` to see their own.

- A new look for the public pages and a redrawn logo: two overlapping doorways.
- The landing page takes early-access requests for a hosted version, and
  presents the self-hosted one as the second way to use Innkeep.
- Four guides for small hosts, in English and French: syncing calendars,
  avoiding double bookings, choosing a free channel manager, and working out
  what a month pays.
- A password for the whole app (`APP_PASSWORD`), a Docker image, and support
  for a hosted database, so Innkeep can run on a server.
- Telegram messages for each cleaning to arrange, with a ready-to-send message
  for the cleaner.
- Month and year views in the calendar; a view by month and an overview on the
  Reservations page; a view by year on Revenue; filtering reviews by stars.
- The design file is public: `/design` shows it with its colours and type,
  and `/design.md` serves the file itself.
- An AI page on the website: what an assistant can do through the MCP server,
  how to connect one, and where it stops.
- A button to download the browser extension as a ZIP from the Extension page.
- Home-screen icons and an app manifest, so Innkeep installs like an app.
- Reservations ends with a Cancelled section: the guest stays a platform
  cancelled, for the past year and ahead, kept for the record. They free their
  dates and count in no total; one opens like any other reservation.
- For contributors: how to upgrade Expo's command line for the phone app,
  which is pinned in `mobile/package.json` and not installed globally. See
  mobile/README.md, “Upgrading Expo's command line”.

### Changed

- iPhone, first steps: "Add the Extension" now floats the short film of the
  steps over Safari in picture in picture, as intended (it opened Safari alone
  before; needs a new app build). The steps no longer offer to send the link to
  a computer or to sign out, and notice by themselves when something was done
  elsewhere. Their main buttons are larger.
- The iPhone app's welcome is now a short looping film of Innkeep's own
  screens (a month of stays, cleanings ticked off, revenue growing) behind one
  sentence, "Airbnb and Booking.com, one calendar", a line on why it is safe to
  try (7 days free, data in the EU, open source) and Create an Account / I
  Already Have an Account. With Reduce Motion or Low Power Mode on, the film's
  first frame shows still. Needs a new app build. Ask for Access and the light
  game are gone: anyone can create an account.
- The hosted version is open to everyone: the early access waitlist is gone.
  Every "Request early access" button now starts the free trial's sign-up, and
  anyone can create an account. On your own server, sign-up is open by default
  too; set `SIGN_UP=closed` to take nobody new (`SIGN_UP=beta` and the Beta
  access list in Settings are removed).
- Pricing, "What a guest really pays": each 3-night stay now shows your
  Booking.com calendar total next to Airbnb's, one line per platform, with what
  the guest pays and a Check button on each line. The gap between the two guest
  totals is said in words beside the dates, a discount shows as a crossed-out
  price, and when the totals were read is said once below the table. It fits a
  phone without scrolling sideways.
- A new account now opens on the setup guide on the web, and every page leads
  back to it until one Airbnb or Booking.com calendar link is saved: without a
  calendar, no reservation comes in. The extension steps after it are marked
  optional, and the guide's first screen can still load sample data.
- The setup guide's calendar step shows your next four weeks filling in beside
  the form as soon as a link reads, with a tick and what each link found. The
  guide's progress is one segment per step, its first and last titles turn to
  glass under the pointer as on the home page, it plays small sounds (with a
  switch to turn them off), and a hosted space's first run ends on its free week
  with Subscribe. Every animation has a calmer version when the system asks for
  reduced motion.
- A new host on the iPhone app now sets up on the phone, as on the web: name
  a place, paste at least one Airbnb or Booking.com calendar link, and watch
  the next four weeks fill in (run a finger along them to read each day). The
  extension is optional and can wait; before, the app held you until the
  extension had synced from a computer. A soft sound and a tap in the hand
  mark each step, with a switch to turn the sounds off, and a hosted space
  still ends on its free week from the App Store.
- Innkeep now keeps its data in Postgres. On your own computer or server it
  is PGlite, a Postgres that runs inside Innkeep, in `data/postgres`: there is
  still nothing to install. The first start of this version copies your
  `data/innkeep.db` and the files in `data/spaces/` into it by itself and
  leaves the old files alone. The hosted version and Vercel installs use a
  Postgres server such as Supabase through `DATABASE_URL`;
  `bun run db:move` copies a Turso database there. `DATABASE_PATH`,
  `TURSO_DATABASE_URL` and the other `TURSO_…` settings are no longer read,
  except by the move (see docs/DEPLOY.md, "Moving from SQLite or Turso").

- A notification about a reservation, on the iPhone and from the browser
  extension, says how many nights the stay is: "Léa Martin · 12 Dec to 15 Dec
  · 3 nights · Canal Loft".
- Four pages ask less of the eye. Cleaning: the request to the cleaner is set
  in one place, under its message, which opens only while it has not been
  sent. Reviews: with nothing read yet, one card says what to do, without a
  score of empty bars or the same link once per property. Suggestions:
  connecting Claude is folded under one line, and a link to it opens it.
  Revenue: the months ahead are listed once something is booked in them.
- On Revenue, the table of months starts with the newest month, and a click
  on any column heading sorts it by that column (again to turn the order
  round). "Revenue per platform" covers the last 12 months rather than the
  current one, so every platform booked in that time is listed.
- On Revenue, each "Is it profitable?" card says above its income, charges
  and loan that they are the average of the last 12 months (or of the months
  since the first stay).
- Settings, AI assistant (MCP): when MCP_TOKEN is set, step 1 says where your
  token is (Vercel's environment variables, or the .env file) and, if it is
  lost, gives the command that makes a new one and where to put it, instead of
  only "a token is set".
- Settings, Connections, Calendar sync explains how it works: opening Innkeep
  imports calendars more than 10 minutes old, and for the owner, what calls
  Innkeep in the background. On Vercel, a scheduler asks /api/cron with
  CRON_SECRET as its password: Vercel once a day, the repository's Sync
  workflow every 15 minutes once INNKEEP_URL and CRON_SECRET are added on
  GitHub. On your own server, SYNC_INTERVAL_MINUTES.
- On Revenue, "Add a charge" and "Add a loan" are buttons that open their
  form in a dialog, instead of two long forms under the lists.
- On Pricing, "No prices yet" and its steps come first on the page, before
  the period and the buttons that read the calendars.
- The foot of the menu is an avatar with your name. It opens Settings and
  Sign out; the theme and the language are chosen in Settings. Someone with
  visitor access, who has no Settings, finds them in that menu.
- The line at the top of every page asks to refresh only your reservations,
  and only once they were last read seven days ago or more: "Your reservations
  were last read 9 days ago", with Update reservations and Later. It used to
  come back whenever anything was more than a day old. The rest stays under
  Settings, Data.
- On Cleaning, a request to the cleaner reads "Request sent", then "Request
  confirmed", and a button beside "Mark done" moves it on by one step, so the
  message no longer has to be opened to say so.
- On the Overview, a reservation under "Next reservations" opens in a panel
  beside the page, as on Reservations, instead of leaving for the calendar.
- The Reservations chart shows two lines over the same months: the
  reservations, counted in the month the guest arrives, and the nights
  booked, counted in the month each night falls in.
- `list_suggestions` of the MCP server answers an object (`suggestions`, each
  with its `key`, and `dismissed`) where it answered a list.
- **Breaking:** `APP_PASSWORD` is gone, and an Innkeep with no password is no
  longer open to anyone who reaches it: everyone signs in with an account.
  The first account created takes the data already there, so create yours
  right after updating; set `OWNER_EMAIL` to your address beforehand and only
  that address can take it. On Turso, accounts beyond the first need
  `TURSO_ORG`, `TURSO_API_TOKEN` and `TURSO_GROUP_TOKEN`.
- The server's own settings (`ANTHROPIC_API_KEY`, the Telegram bot and chat,
  `EXTENSION_TOKEN`, `MCP_TOKEN`) serve the first account's space only. Other
  spaces have tokens of their own, shown in their Settings.
- The Revenue chart shows each month as two bars side by side: what came in
  and what went out.
- The Booking.com reservations page opens on arrivals from today to
  31 December of next year.
- Every page works on a phone.
- Settings are in four tabs. Assistant moved into Suggestions and Data into Settings.
- The Pricing page is simpler and shows a year by default.
- Properties are shown as photo cards.
- The project uses bun for installs and scripts, and Biome for formatting and linting.
- For contributors: the phone app's builds run Expo's command line 28.1.1
  (27.11.0 before).

### Removed

- The Calendar's "Add booking or block" button, and its N shortcut. Click an
  empty night to add a booking or block dates, or use "Add a booking" on
  Reservations.
- The Next.js app. Innkeep has run on the app in `web/` since the previous
  change; `bun run dev:next` and `bun run build:next` are gone.
- Guest messaging. Messages are read and answered on each platform.

### Fixed

- Signing out says so: the button shows "Signing out…" with a spinner until the
  sign-in page opens, cannot be pressed twice, and no longer waits for every open
  page to be reloaded first. The iPhone app shows "Signing Out…" while it takes
  its notifications back from your Innkeep.
- The morning summary no longer reports a run of closed dates on Booking.com
  as a cancellation and a new booking of six months. Booking.com names a run
  of closed nights afresh each day as it moves on; Innkeep now takes it as the
  same closed dates, and the summary counts closed dates apart from bookings.
  The nights past how far ahead the platforms take bookings (about a year),
  which they close and which move on every day, are no longer told at all,
  and a date in another year shows its year.

- "Read everything" in the extension no longer signs you out of Booking.com at
  the end of the run. It went last through the extranet pages listed in
  Booking's own menu, at addresses that sent the tab to sign-in; a run now
  reads the extranet's photos page only, and the other property pages are read
  when you open them yourself.
- Adding or editing a stay whose check-out is not after its check-in now says
  so in your language, instead of `Check "checkOut".`.
- Pointing at the first or last reservation of a list no longer paints a
  square corner over the rounded card, on Reservations and on the Overview.
- A link to any page of Innkeep, the sign-in page and the dashboard included,
  now previews with its name and picture when shared in a message. The public
  pages keep their preview tags in the page head once the app has loaded.
- The address in `OWNER_EMAIL` gets the data already there in every case: it
  joins the members invited under the shared password, and an account that
  signed up before the variable was set moves there the next time it signs in.
- In the public demo, a visitor could trigger the host's Telegram test
  message, list the chats of the host's bot, or start a paid request for
  advice. Those actions are now for the host only.

- With a password set, a request from someone not signed in could be aimed at
  the sign-in page to run a save against the host's data. Such requests now
  only ever see the sample data.

- The extension refused pages opened from Innkeep, and could loop on
  Booking.com's sign-in page.
- Telegram requests hung on hosts without IPv6.
- Tests could reach a hosted database when its address was set in the shell.

## 0.2.0 - 2026-11-19

The first version in this repository.

### Added

- One calendar for Airbnb and Booking.com, with two-way sync over calendar
  links and double bookings flagged.
- Reservations, a cleaning schedule, revenue after costs, a price comparison
  across platforms, reviews, and suggestions drawn from your own data.
- Optional advice written by Claude, and an MCP server for AI assistants.
- The Innkeep Companion browser extension, which reads guest names, payouts,
  prices and reviews from your own Airbnb and Booking.com pages.
- Pages comparing Innkeep with other channel managers.
- English and French, light and dark mode, keyboard navigation.
