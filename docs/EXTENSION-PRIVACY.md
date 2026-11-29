# Innkeep browser extension: privacy policy

_Last updated: 25 November 2026_

The Innkeep extension is a browser extension for hosts who use
[Innkeep](https://github.com/jetaix/Innkeep), a free, open-source dashboard
they run on their own computer or server. This page says what the extension
reads, where it sends it, and what it never does.

## In one sentence

The extension reads pages of **your own** Airbnb and Booking.com host accounts
in your browser and sends what they show to **your own** Innkeep, at the
address you typed in its settings. It sends nothing to the extension's
authors, and nothing to anyone else.

## What it reads

Only from pages you open, or that it opens during a run you start yourself:

- **Reservations:** guest name, number of guests, dates, confirmation code,
  status, date booked, payout; on Booking.com also the price and commission.
- **Nightly prices** shown in your calendars, and the total a guest is shown
  on your public listing for given dates.
- **Your listing:** title, description, address, check-in and check-out
  times, house rules, amenities, photos' addresses, rating.
- **Similar rentals:** when you open an Airbnb search from a property's page
  in Innkeep, what each result's card shows publicly: the rental's number,
  title, rating, review count and the price of the stay. Nothing about their
  hosts, and nothing from a search you start yourself.
- **Reviews** of your listing as shown on its public page: the reviewer's
  public name, rating, date, text, and your reply.
- **Property pages of your host admin** (for example photos, facilities,
  policies), kept as text.

## What it never reads

- Passwords, cookies, session tokens or payment card details.
- Guest phone numbers and messages.
- Door codes, directions, wifi details and check-in instructions.
- Pages about payouts to your bank, invoices, bank details, taxes or your
  account's users.
- Any website other than Airbnb and Booking.com.

## Where the data goes

- To **one address**: the Innkeep address you saved in the extension's
  settings, over the connection you chose. Chrome asks your permission for
  that address when you save it.
- The extension has no server of its own. Its authors receive **no data**:
  no reservations, no usage statistics, no error reports.
- It does not sell data, show advertising, or share data with third parties.

Your Innkeep stores what it receives in a database file on your own machine.
What happens to it there is under your control and outside this extension.

## What it keeps in your browser

Its settings, in Chrome's local extension storage on your device: your
Innkeep address, the access token of your Innkeep, whether to send
automatically, whether to notify you, and the number of the last event it
notified you about. Removing the extension deletes them.

## Notifications

Off unless you tick "Notify me about new, changed and cancelled reservations"
in the settings; Chrome then asks your permission. While it is on, the
extension asks **your own Innkeep** every five minutes what happened to your
reservations and shows a notification for each new stay, change of dates or
cancellation. It contacts no other address for this, and it does not open or
read Airbnb or Booking.com to do it.

## What it does to pages

It adds a small "Send to Innkeep" control on supported pages. It does not
change the content of Airbnb or Booking.com, does not click, type or submit
anything there, and does not call their APIs. During a run you start from its
popup, it moves one visible tab through a fixed list of your own pages and
shows a Stop button on each.

## Your choices

- Turn off automatic sending in the settings, so nothing is sent without a
  click.
- Stop a run at any time with its Stop button.
- Untick the notifications box in the settings to stop the regular check.
- Remove the extension at any time from `chrome://extensions`. Data already
  in your Innkeep stays there until you delete it in Innkeep.

## Other people's data

Reservations and reviews contain personal data of your guests. You are
responsible for holding it lawfully, as you already are when you read it on
the platforms. Airbnb's and Booking.com's terms restrict automated collection
of data; using this extension on your account is your decision.

## In Safari

In Safari, on a Mac, iPhone or iPad, the extension comes inside the app
Innkeep for Safari. It is the same extension and this policy applies to it
word for word, with Safari asking the permissions that Chrome asks above. The
app itself only explains how to turn the extension on: it reads nothing and
sends nothing. Remove the app to remove the extension and its settings.

## Changes and contact

Changes to this policy are published in this file, with the date above.
Questions: open an issue at <https://github.com/jetaix/Innkeep/issues>.

The extension's full source code is in the
[`extension/`](../extension/) folder of this repository.
