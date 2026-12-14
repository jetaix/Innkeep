#!/bin/sh
# Puts the Safari extension (../extension, wrapped by the Xcode project
# in ../safari) inside the iPhone app Exact has just archived. Exact builds a
# fixed set of extensions and Safari's is not one of them, so this adds it
# afterwards: it compiles the extension, places it in the app's PlugIns folder,
# adds the app's own translations of its App Shortcuts (native/lproj) and its notification sounds,
# signs it with a profile of its own, signs the app again with the entitlements
# it already had, and writes the archive back.
#
#   sh .ci/graft-safari.sh <archive.ipa> <the extension's bundle id>
#
# Run in the step that sourced .ci/sign-ios.sh: it needs EXACT_IDENTITY and the
# keychain that step made, and CI_IOS_SAFARI_PROFILE, a provisioning profile for
# the extension's bundle id made with the same certificate. The device build
# and the store build call it; the unsigned and Simulator builds do not.
set -eu
ipa=$1
id=$2
here=$PWD
safari="$here/../safari/Innkeep"
for needed in "$safari/Innkeep.xcodeproj" "$here/../extension/manifest.json"; do
  test -e "$needed" || {
    echo "The Safari extension is not on this worker: $needed is missing. The build must be sent from the repository's root, with safari/ and extension/." >&2
    exit 1
  }
done
: "${EXACT_IDENTITY:?source .ci/sign-ios.sh first}"
: "${CI_IOS_SAFARI_PROFILE:?the provisioning profile of the Safari extension}"

work=$(mktemp -d)
# The keychain's own clean-up (.ci/sign-ios.sh) is this shell's EXIT trap: leave it, and clear this folder by hand.
unzip -q "$ipa" -d "$work/ipa"
app=$(find "$work/ipa/Payload" -maxdepth 1 -name '*.app' | head -n 1)
test -d "$app"
plist() { /usr/libexec/PlistBuddy -c "$1" "$2"; }
version=$(plist "Print :CFBundleShortVersionString" "$app/Info.plist")
build=$(plist "Print :CFBundleVersion" "$app/Info.plist")
minimum=$(plist "Print :MinimumOSVersion" "$app/Info.plist")
host=$(plist "Print :CFBundleIdentifier" "$app/Info.plist")
case "$id" in
  "$host".*) ;;
  *)
    echo "An extension's bundle id starts with its app's: $id is not under $host." >&2
    exit 1
    ;;
esac

# The extension alone, unsigned: it is signed below, with the app's certificate.
xcodebuild -project "$safari/Innkeep.xcodeproj" -target "Innkeep Extension (iOS)" \
  -configuration Release -sdk iphoneos -quiet \
  SYMROOT="$work/products" OBJROOT="$work/objects" \
  PRODUCT_BUNDLE_IDENTIFIER="$id" MARKETING_VERSION="$version" CURRENT_PROJECT_VERSION="$build" \
  IPHONEOS_DEPLOYMENT_TARGET="$minimum" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY= DEVELOPMENT_TEAM= \
  build
built=$(find "$work/products" -maxdepth 2 -name '*.appex' | head -n 1)
test -d "$built"
test -f "$built/manifest.json"

mkdir -p "$app/PlugIns"
appex="$app/PlugIns/InnkeepSafari.appex"
rm -rf "$appex"
cp -R "$built" "$appex"
# The App Store wants a bundle's executable named as its folder (ITMS-90362): Xcode built it as
# "<product>.appex" around "<product>", and it is kept here as InnkeepSafari.appex.
executable=$(plist "Print :CFBundleExecutable" "$appex/Info.plist")
if [ "$executable" != InnkeepSafari ]; then
  mv "$appex/$executable" "$appex/InnkeepSafari"
  plist "Set :CFBundleExecutable InnkeepSafari" "$appex/Info.plist"
fi
test -x "$appex/InnkeepSafari"
# An extension carries its app's version and build number, or the App Store refuses the pair.
plist "Set :CFBundleIdentifier $id" "$appex/Info.plist"
plist "Set :CFBundleShortVersionString $version" "$appex/Info.plist"
plist "Set :CFBundleVersion $build" "$appex/Info.plist"
# Safari gives the extension its call to the native half (the setup checklist's "I am on") only
# with this permission. It is added here and not in ../extension/manifest.json, which Chrome reads
# too: there it would be a new permission to accept, for a call Chrome never makes.
# The App Store takes a Safari extension's description of 112 characters at most (ITMS-90849);
# Chrome's summary, from the same manifest, may run to 132, so Safari's is written here.
MANIFEST="$appex/manifest.json" bun -e '
  const { readFileSync, writeFileSync } = require("node:fs");
  const manifest = JSON.parse(readFileSync(process.env.MANIFEST, "utf8"));
  manifest.permissions = [...new Set([...(manifest.permissions ?? []), "nativeMessaging"])];
  manifest.description =
    "Reads your own Airbnb and Booking.com host pages and sends what they show to your Innkeep, and nowhere else.";
  if (manifest.description.length > 112) throw new Error("Safari takes a description of 112 characters at most");
  writeFileSync(process.env.MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
'

# What the extension may do is what its profile grants: its App ID and team, and the App Group it
# shares with the app, where it leaves the moment it was last on for the setup checklist to read.
security cms -D -i "$CI_IOS_SAFARI_PROFILE" > "$work/profile.plist"
granted=$(plist "Print :Entitlements:application-identifier" "$work/profile.plist")
case "$granted" in
  *".$id") ;;
  *)
    echo "CI_IOS_SAFARI_PROFILE is for $granted: it must be for $id." >&2
    exit 1
    ;;
esac
team=$(plist "Print :Entitlements:com.apple.developer.team-identifier" "$work/profile.plist")
task=$(plist "Print :Entitlements:get-task-allow" "$work/profile.plist" 2>/dev/null || echo false)
group="group.$host"
if plist "Print :Entitlements:com.apple.security.application-groups" "$work/profile.plist" 2>/dev/null |
  sed 's/^[[:space:]]*//' | grep -Fqx "$group"; then
  shared="<key>com.apple.security.application-groups</key><array><string>$group</string></array>"
  # The extension's native half reads the group's name here; without the key it keeps nothing.
  plist "Add :InnkeepAppGroup string $group" "$appex/Info.plist"
else
  shared=
  echo "warning: CI_IOS_SAFARI_PROFILE does not grant $group, so the extension cannot tell the app it is on and the setup checklist will not tick \"on in Safari\". Start this build from a computer once more, so that Expo makes the profile again with the App Group (see the README)." >&2
fi
cat > "$work/safari.entitlements" <<ENTITLEMENTS
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>application-identifier</key>
	<string>$granted</string>
	<key>com.apple.developer.team-identifier</key>
	<string>$team</string>
	<key>get-task-allow</key>
	<$task/>
	$shared
</dict>
</plist>
ENTITLEMENTS
# Why the extension reads and writes user defaults: the App Group it shares with the app,
# where it says it is on. The same declaration as the app's own (PrivacyInfo.xcprivacy).
cp "$here/PrivacyInfo.xcprivacy" "$appex/PrivacyInfo.xcprivacy"
cp "$CI_IOS_SAFARI_PROFILE" "$appex/embedded.mobileprovision"
codesign --force --sign "$EXACT_IDENTITY" --timestamp=none --entitlements "$work/safari.entitlements" "$appex"

# The App Shortcuts' French titles and phrases (modules/apple/AppShortcuts.swift): Exact writes
# each <language>.lproj's InfoPlist.strings and copies no .lproj of the app's own, so they go in here,
# beside it, before the app is signed again.
for lproj in "$here"/native/lproj/*.lproj; do
  test -d "$lproj" || continue
  mkdir -p "$app/$(basename "$lproj")"
  for strings in "$lproj"/*.strings; do
    plutil -lint -s "$strings"
    cp "$strings" "$app/$(basename "$lproj")/"
  done
done

# The notification sounds (assets/sounds, picked in the app): a push names one by its file, and iOS
# looks for it at the top of the app's bundle, where Exact does not put the app's assets. So they are
# copied there, beside the executable.
# https://developer.apple.com/documentation/usernotifications/unnotificationsound
for sound in "$here"/assets/sounds/*.wav; do
  test -f "$sound" || continue
  cp "$sound" "$app/"
done

# The app's seal covers what is inside it: sign it again, with exactly the entitlements Exact signed it with.
codesign -d --entitlements - --xml "$app" > "$work/app.entitlements" 2>/dev/null
test -s "$work/app.entitlements"
codesign --force --sign "$EXACT_IDENTITY" --timestamp=none --entitlements "$work/app.entitlements" "$app"
codesign --verify --deep --strict --verbose=1 "$app"

rm -f "$ipa"
(cd "$work/ipa" && zip -qry "$work/out.ipa" Payload)
case "$ipa" in
  /*) mv "$work/out.ipa" "$ipa" ;;
  *) mv "$work/out.ipa" "$here/$ipa" ;;
esac
rm -rf "$work"
echo "Grafted the Safari extension ($id, version $version build $build${shared:+, in $group}) into $(basename "$app")."
