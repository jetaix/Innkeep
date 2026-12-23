# App Store search (ASO)

How the iPhone listing is written so hosts find Innkeep when they search the App Store.
These rules apply to every change of the name, subtitle or keywords in
`store.config.json`; `tools/aso.test.ts` checks the ones a machine can check.

Source: "The Ultimate Guide to ASO (App Store Optimization)", by
[@tyd3n\_](https://x.com/tyd3n_/status/2117694233301725635) (Nov 3, 2026, read Dec 21,
2026). Apple's own rules: App Review Guidelines 2.3.7 (metadata) and App Store Connect Help,
"Platform version information" (field limits).

## Which fields rank

| Field            | Limit | Counts for search | Write it for                            |
| ---------------- | ----- | ----------------- | --------------------------------------- |
| Name (`title`)   | 30    | Most              | The main keyword, then the brand        |
| Subtitle         | 30    | Yes               | More keywords, as a short benefit       |
| Keywords         | 100   | Yes (hidden)      | Single words that aren't elsewhere      |
| Promotional text | 170   | No                | People: what's new, what's worth trying |
| Description      | 4,000 | No                | People: why download it                 |

Apple combines words from the name, subtitle and keywords into searches, so a word needs to
be in only one of them, and once.

## Rules

1. **Keyword before brand.** Nobody searches "Innkeep" yet, so the name starts with what the
   app is, then the brand: `Rental Manager: Innkeep Club`, not `Innkeep Club: Rental
   Manager`. The brand stays `Innkeep Club` ("Innkeep" alone belongs to another developer).
2. **Subtitle adds keywords.** It reads as a benefit, and uses none of the name's words.
3. **Keywords field: single words, commas, no spaces.** `vacation,turnover,cleaner`, not
   `vacation rental, turnover cleaning`. Never repeat a word of the name or subtitle, never
   `app`, `iphone`, `innkeep`, `club` or the category names. Use as many of the 100
   characters as relevant words allow (aim for 90 or more).
4. **No other company's names.** Never Airbnb, Booking.com, Vrbo, Abritel, Hospitable, or any
   other app or brand in the name, subtitle or keywords (App Review 2.3.7). The description may
   name the platforms Innkeep reads, as it does now, with the "not affiliated" line.
5. **Pick reachable keywords.** Prefer words with real search intent from hosts (not guests),
   and with competition a small app can beat, over the biggest terms. `vacation rental` alone
   is mostly guests; `rental manager`, `channel manager`, `turnover`, `cleaner` are hosts.
6. **Localize by how people search, not by translating.** French keywords are chosen from
   what French hosts type (`gîte`, `meublé de tourisme`, `gestion locative`, `location
   saisonnière`, `ménage`, `conciergerie`), following `docs/FRENCH.md`, and may differ in
   meaning from the English ones. Check an AI's or a tool's suggestions before using them.
7. **Description and promotional text are for people.** No keyword stuffing. Promotional text
   (changeable without a new version) carries what's new or seasonal.
8. **First three screenshots sell a benefit.** They show in search results. A headline says
   what the host gets ("Know what your rentals earn"), not a feature name, in large, contrasted
   text. Changes to their order or content go through a product page test
   ([PRODUCT-PAGES.md](PRODUCT-PAGES.md)).
9. **Ratings.** Asked at a happy moment only, with Apple's prompt ([RATINGS.md](RATINGS.md)).
10. **Change slowly, and log it.** Name, subtitle and keywords change only with a new version
    (bump with `bun run release patch --no-build`, never on a version in App Review), at most
    one keyword change per version, and each change gets a line in the log below with what
    was searched before and after. Judge on downloads from App Store search (App Analytics ›
    Sources), not only on rank, over at least 4 weeks.

Pricing per country (a lower price where $9.99 is expensive) is in the guide too; prices are
Jonathan's decision and aren't changed by an ASO pass.

## Log

| Version | Date       | Change                                                                                                                                                                                                                                                                                                                                                                                                                                    | Result to check                                              |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 0.1.16  | 2026-12-21 | Name `Innkeep Club` → `Rental Manager: Innkeep Club` / `Gîte et meublé : Innkeep Club`. Subtitle → `STR host calendar & cleaning` / `Gestion locative saisonnière`. Keywords rewritten as single words with no repeats (EN `vacation,short-term,property,reservation,turnover,cleaner,schedule,occupancy,income,channel,cohost`, FR `location,courte,durée,ménage,planning,calendrier,hôte,réservation,loueur,tourisme,chambre,revenus`). | Search downloads 4 weeks after release vs the 4 weeks before |
