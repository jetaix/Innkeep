# In-app events

Three events for the App Store, written to be run again: duplicate one in App
Store Connect (Distribution › Évènements intégrés), change its dates, and
submit it. Apple's limits: event name 30 characters, short description 50,
long description 120; an event lasts at most 31 days and can be shown up to
14 days before it starts; 10 published at once.

The images (event card 3840 × 2160, details page 2160 × 3840, English and
French) are in the project files, `in-app-events/`. Apple asks for no words or
logo in them: they show the app's own screens.

## Deep links

From 0.1.12 the app answers the `innkeep` scheme: `innkeep:///revenue` opens
the Revenue screen, as the app icon's menu does. Any route in `app.contract`
works (`innkeep:///pricing`, `innkeep:///stays`, `innkeep:///` for Today).
Before 0.1.12 is on the App Store, leave the deep link empty: the event then
opens the app on Today.

## 1. Year-end review

|                   | English                                                                                                              | French                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Name              | Your Year in Rentals                                                                                                 | Votre année en location                                                                                             |
| Short description | See what each month left you, after costs                                                                            | Ce que chaque mois vous a laissé, charges déduites                                                                  |
| Long description  | Close the year with your revenue month by month, after costs and loans, and spot the quiet months to fill next year. | Bouclez l’année : vos revenus mois par mois, charges et crédits déduits, et les mois creux à remplir l’an prochain. |

Badge Special Event. Purpose: keep active users informed. Priority high.
Every year, about 15 December to 14 January. Deep link `innkeep:///revenue`.
Images `revenue-card`, `revenue-detail`.

## 2. High season prices

|                   | English                                                                                                        | French                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Name              | Get Ready for High Season                                                                                      | Prêt pour la haute saison                                                                                             |
| Short description | Set your nightly prices before the rush                                                                        | Vos prix à la nuit, prêts avant l’affluence                                                                           |
| Long description  | Compare your Airbnb and Booking.com prices night by night, and close the gaps before the busy season fills up. | Comparez vos prix Airbnb et Booking.com nuit par nuit, et corrigez les écarts avant que la haute saison se remplisse. |

Badge Challenge (set the prices before the event ends). Purpose: appropriate
for all users. Priority normal. Twice a year: about 15 March to 14 April
(summer), and 1 to 31 October (winter holidays and ski). Deep link
`innkeep:///pricing`. Images `pricing-card`, `pricing-detail`.

## 3. What's new (today: the Lock Screen)

|                   | English                                                                                                                 | French                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Name              | Your Day at a Glance                                                                                                    | Votre journée d’un coup d’œil                                                                                      |
| Short description | Check-outs and check-ins on your Lock Screen                                                                            | Départs et arrivées sur l’écran verrouillé                                                                         |
| Long description  | Today’s check-outs and check-ins on the Lock Screen, ticked off as they pass, and a cleaning reminder the night before. | Départs et arrivées du jour sur l’écran verrouillé, cochés à leur heure, et un rappel de ménage la veille au soir. |

Badge Major Update. Purpose: bring back lapsed users. Priority high. For 31
days from the day the version with the feature is on the App Store. For the
next big feature, duplicate it and change the words, images and link. Deep
link `innkeep:///`. Images `lockscreen-card`, `lockscreen-detail`.
