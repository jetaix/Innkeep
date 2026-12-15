#!/bin/sh
# Says what the provisioning profile of a device build allows, before the long
# build: a build signed with the wrong kind of profile is made without a word
# and then refuses to install. Needs EXACT_PROFILE, as .ci/sign-ios.sh does.
# Run as `sh .ci/check-profile.sh <bundle id>`. Prints no secret: a profile's
# name, kind, dates, and the last four characters of each phone it lists.
set -eu
plist=$(mktemp)
trap 'rm -f "$plist"' EXIT
security cms -D -i "$EXACT_PROFILE" > "$plist" 2>/dev/null || {
  echo "EXACT_PROFILE is not a provisioning profile: upload the .mobileprovision file itself." >&2
  exit 1
}
read_key() { /usr/libexec/PlistBuddy -c "Print :$1" "$plist" 2>/dev/null || true; }
name=$(read_key Name)
app=$(read_key Entitlements:application-identifier)
expires=$(read_key ExpirationDate)
everyone=$(read_key ProvisionsAllDevices)
phones=$(/usr/libexec/PlistBuddy -c "Print :ProvisionedDevices" "$plist" 2>/dev/null | grep -Ec '^ +[0-9A-Fa-f-]{20,}$' || true)
echo "Provisioning profile: $name"
echo "  for the app: $app"
echo "  expires: $expires"
case "$app" in
  *".$1" | *".*") ;;
  *)
    echo "This profile is for another app: it must be for $1." >&2
    exit 1
    ;;
esac
if [ "$everyone" = true ]; then
  echo "  kind: in-house (any phone of the organisation)"
elif [ "$phones" -gt 0 ]; then
  echo "  kind: ad hoc or development, for $phones registered phone(s), whose identifiers end in:"
  /usr/libexec/PlistBuddy -c "Print :ProvisionedDevices" "$plist" | grep -E '^ +[0-9A-Fa-f-]{20,}$' | sed -E 's/.*(.{4})$/    …\1/'
  echo "  A phone installs this build only if it is in that list (Settings > General > About, or Finder, shows a phone's identifier)."
else
  echo "This is an App Store profile: it lists no phone, so the build it signs installs through TestFlight only." >&2
  echo "For a build a phone installs directly, create an Ad Hoc profile for $1 at developer.apple.com (Profiles > + > Ad Hoc), tick your phones, and upload it as EXACT_PROFILE in the development environment on expo.dev." >&2
  exit 1
fi
