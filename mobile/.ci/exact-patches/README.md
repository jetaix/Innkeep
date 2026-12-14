# Changes to Exact

`.ci/prepare-native.sh` applies each `*.patch` here to the Exact checkout
(`EXACT_REF` in `eas.json`) before it builds. A patch that no longer applies
stops the build: when `EXACT_REF` moves, check whether Exact made the change
itself, and remove the patch or make it again against the new commit.

To try a native build on your own computer with them, apply them to your
clone of Exact too: `git -C ../../exact apply ../Innkeep/mobile/.ci/exact-patches/*.patch`.

## app-roots-outside-app-group.patch

The app's `app:/data`, `app:/cache` and `app:/tmp` stay in its own container,
not in the App Group it shares with its widget and Safari extension.

Exact puts them in the App Group for an app with a widget, and each launch
then holds a lock in each of them for as long as it runs (ibex2's staging
directories, `.exact-staging/<launch>/.lock`). iOS kills an app that is
suspended while it holds a lock in a shared container: RunningBoard's
`0xdead10cc`, on every move to the background in 0.1.7 and 0.1.8 on TestFlight.
Innkeep reads and writes no `app:/` files, and its widget reads none either,
so nothing moves.

Made again for Exact `d1f55bc` (14 December 2026): Exact moved its own update
store out of the App Group (its issue 20261113, `0xdead10cc`), but still puts
`app:/` there, so the patch stays.
