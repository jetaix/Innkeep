# Ratings and reviews

A product page with few ratings is rarely featured, so the iPhone app asks for a rating at a
happy moment, with Apple's own prompt. This file holds the rules and when Innkeep asks.

Sources (read 2026-12-14):

- StoreKit, Requesting App Store reviews:
  https://developer.apple.com/documentation/storekit/requesting-app-store-reviews
- Human Interface Guidelines, Ratings and reviews:
  https://developer.apple.com/design/human-interface-guidelines/ratings-and-reviews

## Apple's rules

- Use the system prompt (`AppStore.requestReview(in:)`, through `@exact/store-review`).
  Apple shows it at most 3 times in 365 days for an app, may show nothing, and people can
  turn it off for every app. The app can't know whether it showed.
- Ask only after people have used the app for a while, at the end of something that went
  well. Never at launch (any launch), never during onboarding, never in the middle of a task.
- Never as the result of a tap: no "Rate us" button calls the prompt. A button, if one is
  ever added, opens `https://apps.apple.com/app/id6839398035?action=write-review` instead.
- Leave at least one to two weeks between asks.
- Resetting the rating summary at a new version gives fresher ratings but fewer of them;
  Innkeep doesn't reset it while it has few ratings.
- No home-made rating prompt or "do you like the app?" question before Apple's
  (App Review Guidelines 5.6.1), and nothing offered in return for a rating.

## When Innkeep asks (decided by Jonathan, 2026-12-14)

After a good month, on the Revenue screen:

- the last finished month left money after costs and had at least one arrival;
- the person is an admin of the Innkeep, signed in (not the demo);
- the app has been opened on at least 5 different days, the first at least 14 days ago;
- nothing is wrong on screen (Revenue loaded, no refused change), and no setup checklist,
  free-week offer or expired plan is showing;
- they stay on Revenue for 2 seconds;
- at most once for a given month, and at least 60 days after the previous ask.

Options set aside: after a cleaning is confirmed; on the 10th day of use.

The code is the `rating` block in `app.contract` and `goodMonth` in `app.ts`. It is native
(StoreKit), so it needs a new build, not an over-the-air update. TestFlight and development
builds never show the prompt to people: on a development build it shows every time it is
asked, on TestFlight never.
