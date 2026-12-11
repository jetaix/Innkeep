#!/bin/sh
# Compiles the delete wave's shaders (native/DistortionWaveShaders.metal, from
# Distortion waves' SwiftUI port) into assets/delete-wave.metallib, which
# modules/apple/DeleteWave.swift loads. Exact builds the Swift of
# modules/apple but no Metal, so this runs before it: on a build worker from
# .ci/prepare-native.sh, and by hand before `bun exact.mjs ios` on a Mac.
# Without the file the app runs as before, with no wave.
# Run as `sh .ci/wave-shaders.sh ios|ios-simulator`, from mobile/.
set -eu
case "${1:-ios}" in
  ios) sdk=iphoneos; min=-mios-version-min=17.0 ;;
  ios-simulator) sdk=iphonesimulator; min=-mios-simulator-version-min=17.0 ;;
  *) exit 2 ;;
esac
xcrun -sdk "$sdk" metal "$min" -o assets/delete-wave.metallib native/DistortionWaveShaders.metal
