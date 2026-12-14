# App Store featuring nominations

How to nominate Innkeep for App Store featuring. Every nomination follows Apple's CSV
template, [`featuring/apple-template.csv`](featuring/apple-template.csv), even when it is
typed into the form by hand: its limits are stricter than what the form shows.

Apple's guidance: <https://developer.apple.com/app-store/getting-featured/> and
<https://developer.apple.com/help/app-store-connect/reference/nominations-template>.

## The template's fields

| Column                                | Required       | Rule                                                                    |
| ------------------------------------- | -------------- | ----------------------------------------------------------------------- |
| Nomination ID                         | Only to update | Blank for a new nomination                                              |
| Related Apps                          | Yes            | Innkeep's Apple ID: `6839398035` (up to 9 more, comma-separated)        |
| Nomination Name                       | Yes            | Internal; **60 characters max**                                         |
| Nomination Type                       | Yes            | Exactly `New Content`, `App Enhancements` or `App Launch`               |
| Nomination Description                | Yes            | **1,000 characters max**, in English                                    |
| Publish Date (Start)                  | Yes            | `YYYY-MM-DD`, at least 3 weeks after submitting                         |
| Publish Date (End)                    | No             | `YYYY-MM-DD`, for a time frame                                          |
| Relevant Countries or Regions         | No             | 3-letter ISO codes, comma-separated; blank keeps the app's availability |
| Launch in certain markets first?      | No             | `Yes` / `No`                                                            |
| New in-app event for this nomination? | No             | `Yes` / `No`                                                            |
| Related In-App Events                 | No             | Up to 25 event IDs, comma-separated                                     |
| Platforms                             | No             | `iOS (iPhone)` (others: `iOS (iPad)`, `macOS`, …)                       |
| Localization                          | No             | `en-US, fr-FR`                                                          |
| Supplemental Materials                | No             | Up to 5 URLs                                                            |
| Pre-order?                            | No             | `Yes` / `No`                                                            |
| Helpful Details                       | No             | **500 characters max**: team, privacy, localization, what stands out    |

## Rules for Innkeep

- Pick the type: `App Enhancements` for new features in an update, `New Content` for
  content, offers or in-app events, `App Launch` only for an app not yet released.
- Write the description and helpful details in English (Apple's editors read English);
  check the character counts (`wc -m`) before importing.
- Say only what has shipped or is in review, from `store.config.json` and `releases/`.
  Never claim accessibility work that hasn't been audited: claim only the Accessibility
  Nutrition Labels that pass the iPhone checks in `ACCESSIBILITY.md`.
- Never put guest names or personal data in a nomination or its linked materials.
- Aim for 3 weeks to 3 months of lead time, and avoid late December.
- One nomination per update. Save each one here as `featuring/YYYY-MM-vX.Y.Z.csv`
  (a copy of the template with one filled row), so the next one starts from it.

## Submitting

App Store Connect (French UI): **Apps › Innkeep › Mise en avant › Nominations**, then
**Commencer** the first time. Either **Importer des candidatures** and pick the CSV (imported
nominations are submitted straight away, no draft), or **Créer une candidature** and paste
the same fields (can be saved as a draft). In-app events can be attached later by editing
the nomination.

## History

| File                                                             | Type             | Publish window           | Status              |
| ---------------------------------------------------------------- | ---------------- | ------------------------ | ------------------- |
| [`featuring/2027-01-v0.1.11.csv`](featuring/2027-01-v0.1.11.csv) | App Enhancements | 2027-01-11 to 2027-01-31 | Drafted Dec 14 2026 |
