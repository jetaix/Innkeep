<p align="center">
  <img src="docs/brand/innkeep-mark.svg" width="72" height="72" alt="" />
</p>

<h1 align="center">Innkeep</h1>

<p align="center">
  The open-source channel manager for hosts with one or two places.<br />
  One calendar for Airbnb and Booking.com, revenue after costs, and suggestions on what to fix.
</p>

<p align="center">
  <strong>Innkeep works with a Chrome extension, included in this repository.</strong><br />
  Calendar links only carry dates. The extension reads the rest (guests, payouts, prices, reviews)<br />
  from your own Airbnb and Booking.com pages. <a href="extension/README.md">How it works and what it reads</a>.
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
  <a href="#what-it-does-not-do">Limits</a> ·
  <a href="docs/ALTERNATIVES.md">Alternatives</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

> **Status: early, and built in public.** Innkeep is at version 0.2 with one
> maintainer, and it still changes every week. Expect rough edges, read [what it does not do](#what-it-does-not-do),
> and say so when something breaks. A hosted version is being prepared: you can
> [ask for early access](https://innkeep.club/#access) on the website.

![The Innkeep landing page: one calendar for every place you rent](docs/screenshots/landing.png)

![Innkeep overview: revenue, next reservations and suggestions](docs/screenshots/overview.png)

## Why

Channel managers are built and priced for agencies. If you rent out one or two
places, you mostly need three things: calendars that never disagree, a clear
view of who is coming and what it pays, and a nudge when something needs
attention. Innkeep does those, runs on your own machine, and keeps your data in
a single file you own.

## Quick start

Not technical? Follow the step-by-step guide instead:
[docs/INSTALL.md](docs/INSTALL.md) ([en français](docs/INSTALLATION.fr.md)).
It needs no terminal: you download a folder and double-click a file.

Requires Node.js 22 or 24 (24 is what the hosted version runs).

```bash
git clone https://github.com/jetaix/Innkeep
cd Innkeep
bun install
bun run dev
```

Open http://localhost:3000/overview and click **Load sample data**, or add your
first property. Data lives in `data/innkeep.db` (SQLite); there is nothing else
to set up.

For production: `bun run build && bun run start`, behind HTTPS, on a machine with a
persistent disk.

## Features

- **Calendar.** Every stay across channels on one timeline, with double
  bookings flagged.
- **Two-way sync.** Imports each listing's calendar link every 15 minutes, on
  startup and whenever you open the app after a pause, and
  gives each platform a link that blocks what the other sold.
- **Reservations.** Who is staying, arriving this week and later, with nights
  and expected payout.
- **Cleaning.** A cleaning after every check-out, the time there is to do it,
  who does it, done or skipped, and a schedule to copy or print for your
  cleaner. A Telegram message tells you each time one has to be arranged. The
  idea comes from [RentTools.io](https://github.com/Gribadan/RentTools.io) (MIT).
- **Revenue.** Month-by-month revenue, costs and net. Add cleaning per stay,
  commission as a percentage, monthly or yearly subscriptions and one-off bills.
- **Pricing.** The price of each night on Airbnb and Booking.com side by side,
  what each platform leaves you after its cut, and suggestions to bring them
  in line. Prices are read from your own calendars by the browser extension.
- **Suggestions.** Rules over your own data: double bookings, calendars that
  stopped syncing, guests waiting for a reply, single unsold nights, pricing
  signals. Optionally, advice written by Claude for your listings.
- **Listing details.** One master copy with per-channel overrides, and a flag
  when a platform is out of date.
- **Listing preview.** Each platform's public listing as guests see it, side
  by side: title, photos, rating, description, amenities and the price shown
  for the same stay.
- **Data freshness.** A section of Settings lists everything read from the platforms and
  from Claude, how old it is and the button that refreshes it; the sidebar
  counts what has gone stale.
- **Reviews.** What guests wrote on Airbnb and Booking.com in one list, with
  ratings, your replies, and filters for unanswered and lower-rated ones.
