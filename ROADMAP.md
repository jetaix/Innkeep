# Roadmap

Innkeep is small on purpose: a change earns its place when a host with one or
two rentals would notice it. This page says what is being worked on, what
comes after, and what will not be built. It has no dates, because one person
maintains the project and dates would be guesses.

Something missing? [Open a feature request](https://github.com/jetaix/Innkeep/issues/new/choose)
and describe your week as a host. That weighs more than a vote.

## Now

- **Hosted early access.** A version run for you at innkeep.club, with
  nothing to install: an account each, data in Postgres on Supabase, a 7-day
  free trial then 10 € a month (9,99 € in the iPhone app in France). The website takes
  requests; what is left is opening it to everyone.
- **Booking.com guest messages by email.** Airbnb's message emails already
  show on the Messages page when the host forwards them; Booking.com's come
  next.
- **A recorded product demo.** The landing page plays a demo drawn in code; a
  short recorded film of the real app comes next.

## Next

- **French addresses for the public pages.** The pages exist in French, but on
  the same address as English, so search engines only see the English ones.
- **Per-night pricing and minimum stays.**

## Later

- **Partner-API adapters,** for hosts who hold their own credentials with
  Airbnb or Booking.com.

## Not planned

- **Acting on Airbnb or Booking.com unattended.** No background crawling, no
  calls to their private APIs, no automated clicking or typing, no handling of
  a host's password or session.
- **Sending replies to guests or changing prices on the platforms by itself.**
  Innkeep tells you what to do, or hands a reply to your own mail app; you send it.
- **Features that only make sense for agencies** with dozens of listings. The
  [alternatives](docs/ALTERNATIVES.md) cover that well.
