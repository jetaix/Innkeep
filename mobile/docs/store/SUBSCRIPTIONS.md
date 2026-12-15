# Subscriptions on the App Store page

The app sells an auto-renewable subscription (Innkeep hosted, monthly, through
RevenueCat). App Review refuses a submission whose App Store page lacks a working
link to the Terms of Use (Guideline 3.1.2; refusal of 15 December 2026).

Rules for `store.config.json`, in every localization:

- The description ends with the subscription in plain words (monthly, renews
  automatically, the free trial, charged to the Apple Account, cancel at least
  24 hours before the period ends) and two links: the Terms of Use and the
  privacy policy.
- Innkeep uses Apple's standard licence agreement:
  https://www.apple.com/legal/internet-services/itunes/dev/stdeula/. A custom
  one would instead go in App Store Connect, App Information, License Agreement.
- `privacyPolicyUrl` stays filled in.
- Keep the trial length and the price true to what RevenueCat and App Store
  Connect sell; change the text in the same pull request as the offer.

Send the text with `bun run eas metadata:push` in `mobile/` (no build needed).
