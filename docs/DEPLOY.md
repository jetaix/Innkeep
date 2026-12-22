# Running Innkeep online for your household

The [install guide](INSTALL.md) runs Innkeep on one computer, while its window
is open. This page is for the next step: an Innkeep that is always on, that
you and your partner open from any phone or computer, and that can message
you on Telegram.

There are two ways to do it. Both give the same Innkeep.

|                       | Vercel and Supabase                   | Your own server (Docker)       |
| --------------------- | ------------------------------------- | ------------------------------ |
| Cost                  | Free plans are enough for a household | A few euros a month, or a Pi   |
| Upkeep                | None: updates deploy on every push    | You update and back up         |
| Database              | Supabase, a hosted Postgres           | PGlite, a folder on a volume   |
| Sync and messages     | A scheduler calls Innkeep             | A timer inside Innkeep         |
| HTTPS, public address | Included                              | Your reverse proxy or a tunnel |

## Option 1: Vercel and Supabase

1. **Database.** On [supabase.com](https://supabase.com) create a project in a
   region near you. Under _Connect_, copy the **transaction pooler** address
   (port 6543), with the database password in it. Innkeep creates its tables
   on the first request. Any other Postgres works the same way. To check the
   address before you deploy, run `DATABASE_URL='…' bun run db:check` from a
   clone: it opens a throwaway account's space through it, then removes it.
2. **Project.** Import the repository on [vercel.com](https://vercel.com) and
   set its function region to the one closest to the database.
3. **Environment variables**, in the Vercel project's settings:

   | Variable       | Value                                                             |
   | -------------- | ----------------------------------------------------------------- |
   | `DATABASE_URL` | The pooler address, `postgresql://postgres.<ref>:…:6543/postgres` |
   | `CRON_SECRET`  | A long random value                                               |
   | `TELEGRAM_…`   | See [Telegram notifications](#telegram-notifications)             |

4. **Deploy**, open the address and create your account straight away: the
   first account owns this database. See [Accounts](#accounts) for who else
   may sign up; to keep it to yourself, add `SIGN_UP=closed`.

### The scheduler

Vercel keeps no process awake, so something has to ask Innkeep to sync the
calendars and send the Telegram messages: a `GET /api/cron` with the header
`Authorization: Bearer <CRON_SECRET>`.

- `vercel.json` already asks Vercel to do it **every 15 minutes, day and
  night**, so the dates stay current with nobody on the app; **every morning
  at 9:00 Paris time**, which also sends the phone's summary of new and
  cancelled reservations; and **on Sundays at 10:00** for the week's summary. These are
  [Vercel Schedules](https://vercel.com/docs/schedules), which keep to Paris
  time through summer time; on the free plan each run may start up to 15
  minutes late. `/api/cron/daily` and `/api/cron/weekly` do nothing when called
  outside their hour. For another time zone, change `timezone` there and set
  `NOTIFY_TIME_ZONE` to the same. To try one now: `vercel schedules invoke
  daily-summary` (only between 9:00 and 10:00), or the schedule's page in the
  Vercel dashboard. Schedules this frequent (`calendar-sync` and
  `live-activity`) take a paid plan: on the free one, remove those two from
  `vercel.json` and use the next point.
- As a second caller, or in place of the frequent schedules, this repository
  has a GitHub Actions workflow that calls it twice a day, at 13:17 and 18:17 UTC (add hours
  to its cron for more), [sync.yml](../.github/workflows/sync.yml). In the repository's
  settings, under _Secrets and variables_ then _Actions_, add the variable
  `INNKEEP_URL` (your address) and the secret `CRON_SECRET` (the same value as
  on Vercel). GitHub may run it late, sometimes by hours, and pauses schedules in a
  repository with no activity for 60 days. Any other scheduler that can send
  the header works as well.

Opening Innkeep also syncs calendars that are out of date, whatever the
scheduler does.

## Option 2: Your own server

It needs a small machine that stays on, with Docker and a disk that survives
restarts: a €4 to €6 a month virtual server, Fly.io, Railway, or a Raspberry
Pi at home. 512 MB of memory is enough. There is no database to set up:
Innkeep keeps its data with PGlite, Postgres running inside Innkeep itself, in
a folder on the volume. To use a Postgres server of your own instead, set
`DATABASE_URL`.

```bash
docker build -t innkeep .
```

```bash
docker run -d --name innkeep --restart unless-stopped \
  -p 3000:3000 \
  -v innkeep-data:/data \
  -e APP_URL='https://innkeep.example.com' \
  -e TELEGRAM_BOT_TOKEN='123456:ABC...' \
  -e TELEGRAM_CHAT_ID='-1001234567890' \
  -e TELEGRAM_LANGUAGE='fr' \
  innkeep
```

- The volume mounted at `/data` holds the database. Without it, every update
  starts from empty.
- Put it behind HTTPS. Fly.io and Railway do that for you; on your own server
  use a reverse proxy such as Caddy, which gets a certificate by itself. Airbnb
  and Booking.com must be able to reach the calendar links, so a private
  network alone is not enough.
- Add `EXTENSION_TOKEN` if you use the browser extension, and enter the
  public address in the extension's settings.

## Accounts

Nobody opens the dashboard without an account. On a new Innkeep, open it and
choose **Create an account**: a name, an email and a password. That first
account owns the data.

- **Your household.** Under Settings, Members, an admin creates an invitation
  link and chooses a role: admin (everything) or visitor (the cleaning and the
  properties, and marking a cleaning as done). The person picks a password of
  their own. Innkeep sends no email, so you pass the link on yourself.
- **A forgotten password.** An admin creates a reset link for that member in
  the same place. A space with a single admin who forgets their password has
  nobody to ask: keep it somewhere safe.
- **Other people.** Anyone else who signs up gets an empty Innkeep of their
  own, in a separate database, never yours. Anyone may, unless you set
  `SIGN_UP=closed`: then nobody new can, and invitations into your own
  Innkeep keep working.
- **Where their data goes.** A PGlite folder in `spaces/` beside yours on
  your own server. On Postgres (Supabase or your own), each space gets a schema
  of its own and a login role that can reach that schema and nothing else, so
  no query of one space can read another's. Innkeep makes the role itself:
  the user in `DATABASE_URL` must be allowed to create roles (Supabase's
  `postgres` is). Row level security is on for every table, so Supabase's
  public API, which Innkeep does not use, reads nothing.
- **Your server's settings stay yours.** `ANTHROPIC_API_KEY`, the Telegram bot
  and chat, `EXTENSION_TOKEN` and `MCP_TOKEN` serve the first account's space
  only. Other spaces get tokens of their own in their Settings and paste their
  own Anthropic key.

After twenty wrong passwords in ten minutes, sign-in is refused until the ten
minutes have passed.

### Upgrading from the shared password

Innkeep used to open with one shared password, `APP_PASSWORD`. That variable
is no longer read: remove it. After the update nobody is signed in, and **the
first account created takes the data already there**. Create yours right
after updating.

To close that window, set `OWNER_EMAIL` to your address before updating: then
only an account created with that address gets the existing data, and anyone
who signs up before you gets an empty space. Innkeep does not verify email
addresses, so someone who knows yours could still sign up with it first:
create your account soon either way.

`OWNER_EMAIL` also works afterwards. If the members you had invited are
already there, the account with that address joins them as an admin. If you
signed up before setting it and landed in an empty space, set it, redeploy
and sign in again: your account moves to the existing data.

Someone who is not signed in never reaches anyone's data: they are sent to
the sign-in page.

### Running the hosted version

What follows is for the hosted Innkeep, the one that charges. A self-hosted
Innkeep sets none of it and never shows a price, a trial or a paywall.

- **Billing.** With `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` set, every space
  but the first (the main database, the operator's own) gets a 7-day free
  trial from sign-up, then needs the 10 € monthly subscription. While the
  trial runs, an admin sees the days left at the top right of every page, with
  a button to Checkout. Spaces that
  existed before the update get their 7 days from the update. Subscribing
  happens on Stripe's Checkout, managing it (card, invoices, cancelling) on
  Stripe's customer portal, both opened from Settings, Account. What is left of
  the trial carries over when someone subscribes early. Checkout asks for the
  address and works out tax with Stripe Tax, so turn Stripe Tax on, make the
  price **tax inclusive** (the 10 € already holds the VAT), in the currency you want to charge (`eur`), with the product tax
  code `txcd_10103001` (SaaS, business use), and add a registration for each
  place you must collect tax in: with none, Stripe only watches the thresholds.
  Point a Stripe webhook
  at `/api/stripe/webhook` with the events `checkout.session.completed` and
  `customer.subscription.created`, `.updated` and `.deleted`, `invoice.paid`
  and `invoice.payment_failed`, and set its signing secret as
  `STRIPE_WEBHOOK_SECRET`. Innkeep reads every call at Stripe's API version
  `2026-11-18.endive`, whatever the account's default; give the webhook
  endpoint the same version. A failed renewal keeps the space open three days
  from the day it fell due while Stripe retries. Once the trial is over and
  nothing is paid, the dashboard leads to the page to subscribe and the API
  answers 402; the data stays.
- **The iPhone app's subscription.** The app sells the same subscription
  through the App Store; RevenueCat checks it and tells the server about
  renewals and expiries. Set `REVENUECAT_API_KEY` (the app's public iOS key),
  point RevenueCat's webhook at `/api/revenuecat/webhook` with an
  Authorization header, and set the same value as `REVENUECAT_WEBHOOK_AUTH`.
  The entitlement is `hosted` unless `REVENUECAT_ENTITLEMENT` says otherwise.
  The app hands its purchase to `POST /api/app/billing/apple` (`{ jws }`), and
  RevenueCat knows each space as `innkeep-space-<id>`.
- **Web subscriptions in RevenueCat too (optional).** To see Stripe and App
  Store subscribers in one RevenueCat dashboard, connect Stripe in RevenueCat
  (Project settings, Apps & providers, Stripe; the project owner only), add
  the Stripe product to the `hosted` entitlement, and set
  `REVENUECAT_STRIPE_API_KEY` to the public key of RevenueCat's Stripe app
  (`strp_…`). Each Stripe event that starts, changes or ends a subscription
  then sends it to RevenueCat under the same `innkeep-space-<id>`. Stripe's
  webhook still decides the space's plan: the RevenueCat webhook skips events
  whose store is `STRIPE`, and a RevenueCat error is logged without failing
  Stripe's webhook.
- **Signing in with Clerk.** With `CLERK_PUBLISHABLE_KEY` and
  `CLERK_SECRET_KEY` set, the sign-in and sign-up pages show Clerk's forms
  instead of the email and password ones. Turn on what Clerk should offer in
  its dashboard (email, Google, Apple, passkeys) and add this Innkeep's address
  to its allowed origins. `CLERK_JWT_KEY` (the PEM public key from Clerk's API
  keys page) lets the server check sessions without asking Clerk. Clerk's
  session opens an Innkeep session of its own. A first sign-in with an address
  Clerk verified opens the account that has it, so people who signed up with
  a password keep their data, or creates one unless `SIGN_UP=closed`.
  The iPhone app signs in on `/app-sign-in` in the system browser and comes
  back to `club.innkeep.main:/clerk` with a one-time code, which it trades at
  `POST /api/app/session/clerk/redeem`. A self-hosted Innkeep without Clerk's
  keys keeps email and password, and needs no Clerk account.
- **The operator's page.** `/admin`, behind `ADMIN_USERNAME` and
  `ADMIN_PASSWORD`, shows how many accounts there are and who, with each
  one's plan. It sees no one's data. Changing either value signs the operator
  out.

### A public demo

Add `PUBLIC_DEMO=1` to show Innkeep to visitors. They then get the public
pages and a dashboard on the sample bookings, which they can read but not
change, instead of the sign-in page. Settings and the extension pages stay
for people who are signed in. Do not combine it with `LANDING_ONLY`, which switches the dashboard
off altogether.

The addresses that machines call keep their own secrets and do not use the
session: the calendar links you give Airbnb and Booking.com, the browser
extension and the MCP server.

## Guest messages

Airbnb emails the host each guest message, and passes an email reply on to
the guest. Innkeep reads those emails when the host forwards them to an
address of their own, shows the conversations on the Messages page, and sends
the host's reply (or opens it in the host's mail app, see below). It is off until a domain receives mail for it:

```sh
INBOUND_EMAIL_DOMAIN=in.example.com   # each space's address is m<number>-<signature>@ this domain
```

Then pick one way for the mail to reach Innkeep:

- **Resend** (the hosted Innkeep): add the domain to Resend for receiving (an
  MX record), create a webhook for `email.received` that points to
  `https://<your Innkeep>/api/inbound/resend` (use the exact host your site answers on: a redirect, such as innkeep.club to www.innkeep.club, makes Resend give up), and set
  `RESEND_WEBHOOK_SECRET` (the webhook's signing secret) and `RESEND_API_KEY`
  (to read the email, since the event carries no body).
- **Anything else** (a mail server, a Cloudflare Email Worker, a script): post
  the raw email with a secret of your choice in `INBOUND_EMAIL_SECRET`:

  ```sh
  curl -X POST "https://<your Innkeep>/api/inbound/email?to=<the space's address>" \
    -H "Authorization: Bearer $INBOUND_EMAIL_SECRET" \
    -H "Content-Type: message/rfc822" --data-binary @message.eml
  ```

To have Innkeep send replies itself instead of opening the host's mail app,
verify a sending domain in Resend and set (with `RESEND_API_KEY`, which then
needs sending access too):

```sh
REPLY_FROM_EMAIL="Innkeep <messages@example.com>"   # From of every reply; Reply-To is the space's address
```

The host finds their address, and the code Gmail sends to confirm forwarding,
on the Messages page. Messages stay in the space's own data.

## Telegram notifications

Innkeep sends a message each time a cleaning has to be arranged: when a new
booking brings a new check-out, or when you add a cleaning by hand. It says
the day, the place, from when it is free and when the next guest arrives,
without guest names. Right after it comes the request for each cleaning as a
message of its own, worded for your cleaner ("can you clean on … between … and
…?"), so you can forward or copy it as it is. If a stay
you were told about is cancelled or moved, a second message says that
cleaning is no longer needed.

1. In Telegram, talk to **@BotFather**, send `/newbot` and follow the two
   questions. It gives you a token: that is `TELEGRAM_BOT_TOKEN`.
2. For both of you to get the messages, create a group, add your partner and
   the bot. For yourself only, just open the bot and press **Start**.
3. Set `TELEGRAM_BOT_TOKEN` and restart Innkeep. Send any message in that
   chat, then open **Settings** and press **Find my group**: Innkeep asks
   Telegram which chats the bot was written to in, and you pick yours. A first
   message arrives there straight away.

To fix the chat in the server's settings instead, set `TELEGRAM_CHAT_ID` to its
number (negative for a group); it then takes precedence over the one picked in
Settings.

Messages go out after each calendar sync: every 15 minutes on your own
server, or each time the scheduler calls on Vercel. The first run tells you about every cleaning already planned, in one message.

## Backups and updates

On Vercel, updates deploy when you push, and the database upgrades itself on
the next request. Supabase backs up daily on its paid plans; on the free plan,
export a copy now and then with `pg_dump "$DATABASE_URL" > backup.sql` (the
session pooler or direct address, not the transaction pooler).

On your own server, back up by copying the volume's `postgres` and `spaces`
folders while Innkeep is stopped. To update: pull the code, build the image
again, remove the container and run it again with the same volume.

### Moving from SQLite or Turso

Innkeep kept its data in SQLite until December 2026.

- **Your own server, or your computer:** nothing to do. On its first start
  the new version copies `innkeep.db` and every file in `spaces/` into
  PGlite, beside them, and leaves the old files as they were. Keep them until
  you have checked your data, then delete them.
- **Turso:** create the Supabase project first, then, from a clone of the
  repository, with the Turso tokens and the Supabase **session pooler**
  address (port 5432):

  ```bash
  export TURSO_AUTH_TOKEN=… TURSO_GROUP_TOKEN=…
  export DATABASE_URL='postgresql://postgres.<ref>:…@…pooler.supabase.com:5432/postgres'
  bun run db:move libsql://<your-database>.turso.io --dry-run   # count the rows
  bun run db:move libsql://<your-database>.turso.io             # copy them
  ```

  It copies the main database and then every space into its own schema, and
  only reads Turso. Then set `DATABASE_URL` on Vercel to the transaction
  pooler address, remove the `TURSO_…` variables, and deploy. The target must
  be empty: to try again, create a fresh project or empty it first.
