# App Store product page tests

Product page optimization (PPO) shows a share of App Store visitors another
version of the product page, called a treatment, and measures which one gets
more downloads. These are the rules for every test we run, then the current
test.

Sources (read Dec 14, 2026):
[Product page optimization](https://developer.apple.com/app-store/product-page-optimization/),
App Store Connect Help:
[Create a test](https://developer.apple.com/help/app-store-connect/create-product-page-optimization-tests/create-a-test/),
[Configure test treatments](https://developer.apple.com/help/app-store-connect/create-product-page-optimization-tests/configure-test-treatments/),
[Apply a treatment](https://developer.apple.com/help/app-store-connect/create-product-page-optimization-tests/apply-a-test-treatment-to-your-product-page/),
and the tech talk
[Make the most of product page optimization](https://developer.apple.com/videos/play/tech-talks/110349/).

## What Apple allows

- A test changes only the **app icon**, the **screenshots** and the **app
  previews**. Name, subtitle, description and keywords can't be tested.
- Up to **3 treatments** per test, **one test at a time**, **90 days** at most.
  A test can't be edited once started.
- **Traffic proportion** is the share of visitors sent to treatments, split
  evenly between them (40 % with 2 treatments: 20 % each, 60 % see the
  original). Visitors keep the same version for the whole test. Only iOS 15 or
  later.
- **Localizations**: all by default. A visitor whose language is left out is
  not in the test. Fewer languages means a longer test.
- New screenshots and previews must be **approved by App Review** before the
  test can start. They are sent on their own, without a new app version.
  Reordering screenshots already on the App Store needs no review.
- An **alternate icon** must already be in the binary of the version on the
  App Store (asset catalog, 1024 × 1024). So an icon test needs a new build
  first. A visitor who downloads from an icon treatment keeps that icon on
  their phone.
- Not available for custom product pages.
- **Applying** a treatment copies its screenshots and previews to the page
  (one per test, can't be undone) and ends the test. The icon is not applied:
  make it the default icon in the next version.
- The duration estimate in App Store Connect is only a guide.

## Our rules

1. **One hypothesis per test, written down first** (below), based on what we
   know about hosts, not on taste.
2. **Change one kind of asset per test.** Screenshots only, or icon only. Not
   both, or we can't tell what made the difference.
3. **Make treatments clearly different.** The first three screenshots are what
   search results show, so that's where treatments differ. Subtle changes take
   much longer to reach a result.
4. **Two treatments at most.** Innkeep has little traffic; each extra
   treatment makes the test longer. Send about two thirds of traffic to the
   test so the original and each treatment get about a third.
5. **Test in every language we ship** (en-US and fr-FR), with the same idea
   in both.
6. **Run whole weeks** (at least 14 days, in 7-day steps) so weekends count.
   Don't apply or stop before a treatment is marked better or worse with **at
   least 90 % confidence**. If nothing is conclusive after 90 days, keep the
   original.
7. **The original winning is a result too.** Note what we learned and test
   the next idea.
8. Avoid starting a test during a big change in traffic (launch, in-app event,
   featuring, ads); note those dates when reading results.
9. Treatments follow the same rules as our screenshots: drawn with
   `bun run store:screenshots`, every string in French and English, no real
   guest names, honest numbers from the demo.
10. Record each test below: dates, hypothesis, result, decision.

## Test 1: what should the first screenshot sell? (proposed Dec 2026)

Original: 1 Today, 9 Lock Screen, 2 Stays, 3 Stay, 4 Cleaning, 5 Private,
6 Revenue, 7 Pricing, 8 Reviews.

### Treatment A, money first

Hypothesis: hosts with one or two rentals decide on money. Opening on what
the month really leaves them, Airbnb and Booking.com together, gets more
downloads than opening on the day's schedule.

Screenshots, in this order (files in `mobile/docs/store/`):
`ppo/a/{lang}/1-money.png`, `{lang}/7-pricing.png`, `{lang}/1-today.png`,
`{lang}/9-lockscreen.png`, `{lang}/2-stays.png`, `{lang}/3-stay.png`,
`{lang}/4-cleaning.png`, `{lang}/8-reviews.png`, `{lang}/5-private.png`.

### Treatment B, Lock Screen first

Hypothesis: what no website gives a host is their day on the Lock Screen
without opening anything. Leading with the Live Activity, then cleanings,
gets more downloads than leading with the in-app dashboard.

Screenshots, in this order:
`ppo/b/{lang}/1-lockscreen.png`, `{lang}/4-cleaning.png`, `{lang}/1-today.png`,
`{lang}/2-stays.png`, `{lang}/3-stay.png`, `{lang}/6-revenue.png`,
`{lang}/7-pricing.png`, `{lang}/8-reviews.png`, `{lang}/5-private.png`.

Icon and app previews: unchanged (original).

### Setup

- Reference name: `2027-01 First screenshot: money vs Lock Screen`
- 2 treatments, traffic proportion about 66 %
- Localizations: English (U.S.) and French (France)
- Duration: as long as it takes to reach 90 % confidence, at least 14 days,
  90 days at most. Start after the 0.1.11 featuring window and in-app events
  are settled, or note their dates.

### App Store Connect, step by step (French UI)

1. App Store Connect › Apps › Innkeep › dans la barre latérale,
   **Optimisation de la page produit** › **Créer un test**.
2. Nom de référence : `2027-01 First screenshot: money vs Lock Screen`.
   Nombre de traitements : **2**. Proportion du trafic : **66 %** (ou la
   valeur la plus proche).
3. Localisations : garder **Anglais (États-Unis)** et **Français**.
4. Facultatif : ouvrir **Estimer la durée du test**, choisir une amélioration
   de 10 % et noter la durée annoncée. Puis **Créer le test**.
5. **Traitement A** › **Modifier le nom** › `A Money first`. Onglet
   **Aperçus et captures d'écran de l'app**, langue Anglais : iPhone 6,9 / 6,3
   pouces, supprimer les captures, déposer les 9 fichiers `en` de A dans
   l'ordre ci-dessus. Recommencer en Français avec les fichiers `fr`.
6. **Traitement B** › **Modifier le nom** › `B Lock Screen first`, et même
   chose avec les fichiers de B.
7. Ne pas toucher à l'icône.
8. **Soumettre pour vérification** (le test seul, sans nouvelle version).
   Une fois approuvé, **Démarrer le test**.
9. Suivre dans **App Analytics** › **Optimisation de la page produit**, une
   fois par semaine. Appliquer un traitement seulement s'il est marqué
   meilleur avec au moins 90 % de confiance : nom du test › **Appliquer le
   traitement à la page produit actuelle**. Pour que `eas metadata:push` ne
   le défasse pas, reporter le nouvel ordre dans `store.config.json`.

### Results

Not started.
