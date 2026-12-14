# Accessibility

Apple's editors look at accessibility when they pick apps to feature, and the App Store shows
it on the product page as **Accessibility Nutrition Labels**. This file holds the rules the
iPhone app follows, what was audited, and what still has to be checked on a real iPhone.

Sources (read 2026-12-14):

- Human Interface Guidelines, Accessibility:
  https://developer.apple.com/design/human-interface-guidelines/accessibility
- Overview of Accessibility Nutrition Labels:
  https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels
- Evaluation criteria: VoiceOver
  (https://developer.apple.com/help/app-store-connect/manage-app-accessibility/voiceover-accessibility-evaluation-criteria/),
  Larger Text
  (https://developer.apple.com/help/app-store-connect/manage-app-accessibility/larger-text-evaluation-criteria),
  Sufficient Contrast
  (https://developer.apple.com/help/app-store-connect/manage-app-accessibility/sufficient-contrast-evaluation-criteria).

## Rules for the app

- **Labels.** Every control has a short label that makes sense on its own. An icon-only
  button gets `aria-label`. A label never says the control's type or state ("button",
  "checked"): the role and `aria-checked` say that.
- **Pictures.** A decorative symbol or drawing is `aria-hidden=true`. A drawing that carries
  information (the day's bar, the cleaning bar) is `role="img"` with its meaning in words.
- **Not colour alone.** A colour always repeats a word: a pill's text, a badge, a minus
  sign, the legend under the calendar.
- **Text size.** Text uses a text style (`font="-exact-body"`, `-exact-footnote`, …) or
  `rem`, never a bare number, so it follows Dynamic Type up to the largest size. A cap
  (`min(-exact-caption1, 16px)`) is allowed only where the same words are also given in
  full, wrapping, nearby (the day's sentence under each bar). Rows that put things side by
  side use `flex-wrap="wrap"` so they stack at large sizes.
- **Contrast.** Text meets 4.5:1 (3:1 for bold or 18 pt and up), checked in light and dark.
  Text that warns or fails uses `critical.text`, not the system red, which is 3.6:1 on white.
  Run `bun exact.mjs contract forma check app.forma` after changing a colour.
- **Targets.** A control is at least 44 by 44 points; rows use `min-height=44`.
- **Gestures.** Every swipe has a button too (a cost or loan has Delete in its form). Lists'
  swipe actions also show in VoiceOver's Actions rotor.
- **Motion.** Animations stop under Reduce Motion (`media.prefersReducedMotion`); the
  welcome's light and tilt already do.
- **Lock Screen.** Widgets, the Live Activity and notification previews never show a guest's
  name, whatever the accessibility setting.

## Audit, 2026-12-14 (app 0.1.11, web build at 390x844, text at 200 % and 312 %)

Fixed in the accessibility pull request:

- Cleaning list at the largest text sizes: the badge and the tick box squeezed the place's
  name to one letter a line. The row now wraps.
- Red text (errors, a failing calendar, a month at a loss) was 3.6:1 on white; it now uses
  `critical.text` (5.5:1 light, 8.2:1 dark).
- Past days in the month calendar were drawn at 1.7:1; now the secondary label colour.
- Reviews read "4.8 slash 5"; VoiceOver now says "4.8 out of 5".
- The welcome's floating tiles were reachable by VoiceOver with no label; now hidden.
- Costs and loans could only be deleted by a swipe; their forms now have a Delete button
  that asks first.
- The App Clip's join form: its error uses `critical.text` too. The rest of the clip was
  already labelled, and its countdown strip is hidden from VoiceOver with the same days
  given in words. Its countdown's pop and slides now stop under Reduce Motion.

Already right: icon-only buttons are labelled, the day's bar and the cleaning bar are read
as sentences, the tab bar, radio groups and switches have their roles, toolbar and
toggles carry `aria-label`, rows are 44 points high, the welcome's motion stops under
Reduce Motion, and dark mode is complete.

Known and accepted: the system's secondary label grey is 3.3:1 on the light ground. It is
Apple's own colour and gets darker under Increase Contrast, which is what Apple's
Sufficient Contrast criteria ask of apps that use the system colours.

## To check on a real iPhone before claiming a label

The web build stands in for the phone here; these need the device (Settings ›
Accessibility):

1. **VoiceOver** on, then sign in, add a stay, tick a cleaning, add and delete a cost,
   change a review's screen, and turn on notifications. Every element is spoken, in
   reading order, and nothing behind a sheet is reachable.
2. **Larger Text** at the largest accessibility size: Today, Stays (list and month),
   Cleaning, More, Revenue, Account, and the stay, cost and loan forms. Nothing overlaps;
   long-press a tab to see its Large Content Viewer.
3. **Increase Contrast** and **Dark Mode** on Today and Revenue.
4. **Reduce Motion**: the welcome's light stays still.
5. **Voice Control**: "Show names", then "Tap Add a Stay".
6. The **Live Activity** and the three **widgets** with VoiceOver: each check-out and
   check-in should say which way the guests go; the direction is an icon today.

Once 1 to 5 pass, set the labels in App Store Connect (Apps › Innkeep Club, then App
Accessibility in the sidebar; "Accessibilité de l'app" in French): VoiceOver, Voice Control, Larger Text, Dark Interface, Differentiate Without
Color Alone, Sufficient Contrast, Reduced Motion. Captions and Audio Descriptions don't
apply (no video). Only then may a featuring nomination mention accessibility.
