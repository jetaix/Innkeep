# Innkeep browser extension

A small browser extension that fills in what calendar links leave out. It
shows a "Send to Innkeep" button on pages of your own host accounts (once a
page is saved, by itself or with a click, the button becomes a light "Send
again"):

| Page                                                         | What it sends                                                                                                                                                                                                           |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Airbnb → Reservations                                        | Guest name, party size, dates, confirmation code, listing name, payout, status, date booked                                                                                                                             |
| Booking.com extranet → Reservations                          | Guest name, party size, dates, reservation number, status, date booked, price, commission and fees, payout after them                                                                                                   |
| Airbnb → listing editor                                      | Title, description, address, capacity, bedrooms and bathrooms, arrival and departure times, house rules, and the cards for prices, discounts, minimum stay, amenities, safety and policies                              |
| Airbnb → listing calendar                                    | The nightly price of each free night you scroll past, and the holiday label on it                                                                                                                                       |
| Booking.com extranet → Calendar                              | Each rate plan's nightly rate for the dates on screen                                                                                                                                                                   |
| Your public Airbnb listing, opened from Innkeep with dates   | The total a guest is shown for that stay, and the price before any discount                                                                                                                                             |
| Your public Booking.com page, opened from Innkeep with dates | The cheapest offer's total for that stay, and the price before any discount                                                                                                                                             |
| An Airbnb search, opened from a property's page in Innkeep   | For each rental the search lists: its Airbnb number, the card's title and name, rating and review count, bedrooms when shown, and the price of the stay. No card is opened, and a search you start yourself is not read |
| Booking.com extranet → Home                                  | The property's number (in the page's address) and the address of its public page, so Innkeep knows which listing is yours                                                                                               |
| Airbnb → Calendar, with no listing chosen, during a run      | The number of each listing in the calendar, so Innkeep knows which listing is yours                                                                                                                                     |
| Either public page, opened from Innkeep                      | The listing as guests see it: title, photos, rating and review count, description, highlights and the amenities shown up front. Not host details                                                                        |

Innkeep adds reservation details to stays it already imported from the
calendar link. It never creates an upcoming booking from the extension.
After updating Innkeep, reload the extension at `chrome://extensions`: Innkeep
tells you when the copy you loaded is older than it needs.
Finished stays are the exception: calendar links drop them, so the extension
adds them as history, which is what gives the Revenue page its past months.

## Publishing it

The extension can go on the Chrome Web Store as an unlisted item, so users
install it from a link and get updates by themselves instead of loading this
folder. [docs/CHROME-WEB-STORE.md](../docs/CHROME-WEB-STORE.md) has every step
and all the text to paste; its privacy policy is
[docs/EXTENSION-PRIVACY.md](../docs/EXTENSION-PRIVACY.md).

## Read this first

Airbnb's Terms of Service restrict collecting data from the platform by
automated means, and Booking.com's extranet terms may do the same. This extension is built to stay as close to "you, reading
your own page" as software can:

- It reads a page when **you open it** (directly, or with a button in
  Innkeep), or during a **run you start** from its toolbar popup. By default it
  sends what it reads without a click; untick "Send automatically" in its
  settings to require one outside a run.
- A run takes **one visible tab** through your own pages, one every few
  seconds, shows a banner with a **Stop** button on each, and ends on Innkeep.
  Nothing runs in the background or on a schedule.
- It calls **none of the platforms' APIs**, takes no cookies or session
  tokens, and never clicks, types or fills a form. Outside a run, the one
  thing it does to a tab is close it, and only a tab that Innkeep opened.
- It reads what the table above lists. It does **not** read phone numbers,
  messages, or the listing editor's cards for directions, door codes, wifi,
  check-in method, host and co-hosts.
- It sends data to **one address**: the Innkeep URL you enter in its settings.

Even so, whether this is acceptable under each platform's terms is their call,
not ours. You use it on your own host account at your own risk. If that risk is
not acceptable to you, do not install it; Innkeep works without it.

It also depends on the layout of Airbnb's page. When Airbnb changes that page,
the extension will report rows as unreadable until it is updated. It refuses
to guess: a row it cannot read with certainty is skipped.

## Setup

Innkeep walks you through this at **/extension** (the button in the corner of
every page until the extension is connected), with the folder path, address
and token ready to copy. The same steps:

1. **Token.** The extension needs a password to reach Innkeep, set as
   `EXTENSION_TOKEN` in `.env.local`. Starting Innkeep with `start.command`,
   `start.bat` or `npm run app` creates one for you. Otherwise add a long
   random string yourself and restart. Settings → Browser extension should
   show **On**.
2. **Extensions page.** In Chrome (or Edge, Brave, Arc), open
   `chrome://extensions` and turn on **Developer mode** (top right). It is
   needed because the extension is loaded from a folder, not from the Chrome
   Web Store.
3. **Load it.** Click **Load unpacked** and choose this `extension/` folder. A
   card named Innkeep Club appears. Without the repository on your computer,
   [download the folder](https://github.com/jetaix/Innkeep/releases/download/extension/innkeep-extension.zip), unzip it and choose `innkeep-extension`.
4. **Pin it.** Click the puzzle-piece icon next to the address bar and pin
   Innkeep, so its icon stays in the toolbar.
5. **Connect it.** Click the icon, then **Settings** at the bottom of the
   popup. The Innkeep address is filled in with Innkeep Club's
   (`https://www.innkeep.club`); if you run Innkeep yourself, type its address
   instead (for example `http://localhost:3000`). Paste the token, then **Save and test**. Chrome asks permission to reach that
   one address; allow it. The page should say "Connected".
6. **Read your data.** Sign in to Airbnb and Booking.com in the same browser,
   then press **Refresh everything** in Innkeep, or **Read everything** in the
   extension's popup.

After updating Innkeep, reload the extension (the round arrow on its card at
`chrome://extensions`) and refresh any Airbnb or Booking.com tab that was
already open: tabs opened before a reload keep the old script.

Chrome may show "Disable developer mode extensions" when it starts. Dismiss
it; disabling would switch the extension off.

### Safari on a Mac

Safari takes an extension only inside an app, so `safari/` holds a small Xcode
project that wraps this folder. It needs a Mac with Xcode.

1. **Build it.** Run `bun run build:safari`. It writes
   `safari/build/Build/Products/Release/Innkeep.app`.
2. **Allow it.** In Safari, open Settings → Advanced and tick **Show features
   for web developers**. Then Settings → Developer → **Allow unsigned
   extensions**. Safari asks for your password, and forgets this choice each
   time it quits: the app is signed for this Mac only, not by Apple.
3. **Open the app once**, then turn on Innkeep in Safari's Settings
   → Extensions.
4. **Let it read the sites.** Safari asks per site: on Airbnb and Booking.com,
   click the extension's icon and choose **Always Allow on This Website**.
   Until then the "Send to Innkeep" button does not appear.
5. **Connect it** as in step 5 above: icon → **Settings**, address, token,
   **Save and test**.

After changing a file in this folder, build again and reopen Safari.

### Safari on an iPhone or iPad

The same Xcode project has an iPhone and iPad app. There is no script for it:
open `safari/Innkeep/Innkeep.xcodeproj` in Xcode, choose
the scheme **Innkeep (iOS)**, pick your device or a simulator, set
your own team under Signing, and press Run.

1. **Turn it on.** In the Settings app, open Apps → Safari → Extensions and
   switch on Innkeep.
2. **Let it read the sites.** On Airbnb and Booking.com, open the page menu in
   Safari's address bar, choose the extension and allow it on that website.
3. **Connect it.** Same menu → Innkeep → **Settings**, then the
   address, the token and **Save and test**. On a real device the address must
   be one the phone can reach: `localhost` there is the phone itself.

Checked in the iOS Simulator: the extension connects to Innkeep and reads the
Airbnb reservations page. Booking.com and the two runs of the popup have not
been tried on a phone.

### One click from Innkeep

Once connected, the Reservations page in Innkeep shows **Update reservations
from Airbnb / Booking.com**. Each button opens your reservations page in a new
tab; the extension sends what it shows and closes the tab, and Innkeep
refreshes when you are back on it. The Airbnb button opens the **Upcoming** tab of Airbnb's Today page
(`airbnb.xx/hosting?tab=upcoming`): Airbnb retired its reservations table, so
the extension reads each coming stay's code, dates and guest's first name there
(version 0.19 or later). That page shows no payouts, so a run then opens the page of
each Airbnb stay Innkeep has no payout for (`airbnb.xx/hosting/stay/<code>`, at most 25
per run) and reads what you earn there (version 0.20 or later).
The Booking.com button asks for arrivals from a year ago to 18 months ahead,
first page only.

Each row of **Settings › Data** has its own **Sync** too. It opens one tab
that goes through that data's pages only (the calendar for nightly prices,
the public page for the preview, and so on) and ends back on the Data page.
When Innkeep does not know the listing's number or Booking.com public page
yet, the run first opens the extranet home (`admin.booking.com`) or Airbnb's
calendar, which name them, then a second run reads the data. That first step
needs version 0.18 or later.

Starting from nothing? Open your listing in Airbnb's listing editor first: it
creates the property from the real listing. Then paste the calendar links in
Innkeep.

### The toolbar popup

Click the Innkeep icon. It has two buttons, which Innkeep also
offers on its Data page and when you open it with data more than a day old:

- **Update reservations** opens your Airbnb and Booking.com reservations
  pages in one tab, one after the other, reads them and ends on Innkeep's
  Reservations page. Under a minute.
- **Read everything** also goes through your calendars, each section of
  Airbnb's listing editor, the Booking.com extranet's photos page, your
  public listings and their reviews. A few minutes; keep the tab open. The
  extranet's other property pages (facilities, policies and the like) are
  read when you open them yourself.

Sign in to both platforms first: a page that asks you to sign in gives
nothing and is passed. The popup says afterwards how many pages gave data and
which did not. Pages that need scrolling or paging (the Airbnb calendar,
Booking.com reviews) are read as far as they show on arrival; open them
yourself to cover the rest.

A run is the part of this extension most likely to be noticed by a platform:
it loads a few dozen of your own pages in a row. It goes at a human pace and
only when you ask, but that judgement is theirs. Use the single buttons in
Innkeep instead if you prefer to stay closer to ordinary browsing.

Extranet pages are kept only when they describe the property. Pages about
money, invoices, bank details, the account, its users, guests or messages are
never read, whatever they are called.

### Notifications

In the extension's **Settings**, tick **Notify me about new, changed and
cancelled reservations** and allow it when the browser asks. A first
notification confirms it works.

While the browser is open, the extension asks your Innkeep (and nothing else)
every five minutes what happened to your reservations, and shows a
notification for each new stay, change of dates or cancellation. A click opens
the Reservations page. Innkeep words them in the browser's language, English
or French.

- Innkeep learns of a change when it imports your calendar links (every 15
  minutes by default), so a notification can come up to twenty minutes late,
  and without the guest's name until a reservations page has been read.
- Booking.com's calendar does not tell a booking from dates you closed, so
  those notifications say "Dates now closed on Booking.com".
- Innkeep must be running and reachable. Nothing is shown while the browser is
  closed, and what happened meanwhile is shown when it opens again.
- Not in Safari, which does not offer notifications to extensions.

### Nightly prices

The **Pricing** page in Innkeep has a button for each calendar. On Airbnb,
scroll through the months you want: the calendar only keeps a few in the page,
and the extension remembers the prices as they pass. On Booking.com, move the
calendar forward; each screen holds about a month. These tabs are never closed
for you. Nights already booked show no price on Airbnb and are skipped.

### What a guest pays

The Pricing page lists a few sample stays with a **Check Airbnb** and a
**Check Booking.com** button. Each opens your public listing for those dates;
the extension reads the total and closes the tab. Booking.com needs your
public page address in the property's listing page URL field. It only does this on a tab Innkeep
opened, and Innkeep refuses a price for a listing that is not yours. Innkeep
never loads these pages by itself: one click, one page.

### Reviews

The **Reviews** page in Innkeep has a button per platform. It opens your
public listing on its reviews: each review's publicly shown name, rating,
date, text and your reply are read. Airbnb's reviews window loads more as you
scroll; Booking.com shows ten per page. The extension remembers reviews as
they appear and closes the tab once it has seen as many as the page says
there are. Reviewer names stay in your Innkeep and are not part of what is
sent to Claude.

### Listing details

The editor spreads its cards over two tabs, **Your space** and **Arrival
guide**; open each once and Innkeep keeps both. For a property Innkeep
already has, the extension only fills in what you have not set (an empty
field, or one still at its starting value) and never overwrites your edits.
Prices, discounts, minimum stay, amenities and policies are kept as the editor
words them, in your language, under **Set on Airbnb** on the property page.
The same page has a **Read again** link that opens the editor for you.

The result tells you how many stays were updated and how many are "not in your
Innkeep calendar yet": those are rows the calendar link has not delivered
(sync first) or that Airbnb no longer lists as booked.

## How matching works

The calendar link decides which current and upcoming stays exist and on which
dates; the extension only adds details to them. A row is matched by its
confirmation code (present in Airbnb's calendar link), or failing that by
identical check-in and check-out dates, using the listing name or the
Booking.com property id to tell two properties apart. A name you typed
yourself is kept.

A finished stay with no match is added as history, on the property its
listing name or Booking.com property id points to. If that is in doubt (for
example a listing you no longer have), it is reported and left out.

Cancelled rows are kept as cancelled stays: they block no dates and count for
no revenue, but the record is there. A Booking.com payout is the
price minus the "commission and fees" column, so if you send Booking.com
payouts, do not also keep a Booking.com commission charge on the Revenue page:
it would be counted twice.

## Not supported yet

- Guest messages on either platform.
- The payout breakdown on a reservation's own page (cleaning fee, taxes).
- Photos, and the parts of a listing the editor only shows after a click: the
  full amenities list, every house rule, per-night prices.
- Booking.com listing details.
- All-numeric dates. Airbnb writes the month as a word in the languages
  tested (French on the live page; English, German and Spanish in unit tests).
- Firefox.

## One extension for Chrome and Safari

Chrome and Safari run the same files, from this folder: the same pages read,
the same parsing, the same Innkeep address (`https://www.innkeep.club` on the
hosted version). `safari/Innkeep/Innkeep.xcodeproj` holds no copy of them; it
points at each file here. So:

- **Change the logic here, once.** Never add Safari-only or Chrome-only data
  logic, URLs or parsing. If a browser truly needs something different (a
  Safari API that Chrome lacks), keep it in the same file, behind a feature
  check, and say why in a comment and in the pull request.
- **A new file or folder here is added to the Xcode project too**, in both
  extension targets (iOS and macOS). `extension/safari.test.ts` fails until it
  is, and also fails if a copy of the extension appears under `safari/`, or if
  the iPhone build (`mobile/.ci/graft-safari.sh`) starts changing more of the
  manifest than Safari's permission and description.
- **Safari ships with the iPhone app.** A change here reaches Chrome with a
  Chrome Web Store upload, and Safari on iPhone only with the next iPhone build
  (the extension cannot be updated over the air). Say both in the pull request.

## Files

| File                         | Role                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| `manifest.json`              | Permissions: storage, the one Innkeep address you approve, and notifications if you ask for them |
| `parse.js`                   | Pure text parsing, unit tested in `parse.test.ts`                                                |
| `airbnb.js`, `booking.js`    | Say which page elements to read                                                                  |
| `ui.js`                      | The "Send to Innkeep" control and automatic sending                                              |
| `background.js`              | The only code that uses the network, and only to reach Innkeep                                   |
| `options.html`, `options.js` | Connection settings                                                                              |
| `safari.test.ts`             | Checks that Safari's Xcode project ships every file of this folder                               |
| `../safari/`                 | The Xcode project that wraps this folder for Safari on a Mac, iPhone and iPad                    |
