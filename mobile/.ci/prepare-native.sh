#!/bin/sh
# Puts Exact on a build worker: the commit eas.json names (EXACT_REF), its
# packages, the pinned Rust with one platform's target, and the Hermes bundle
# that bakes app.ts. From Exact's guide, docs/reference.md "Native CI
# preparation". Run as `sh .ci/prepare-native.sh ios|ios-simulator|android|web`,
# or `packages` for a job that only installs the app's dependencies (a store
# submission): those name Exact's packages through .exact/checkout.
# For Android, APK_ABIS names the processors to build for (arm64-v8a alone
# when unset): a phone is arm64-v8a, an emulator on an Intel computer x86_64.
set -eu
# A build's worker comes with the Bun eas.json pins. A submission's comes with its image's
# own, which can be years older and cannot run Exact: it gets the pinned one here, kept
# for the job's later steps.
bun_pin=$(bun -e 'console.log(require("./eas.json").build.base.bun)')
if [ "$(bun --version)" != "$bun_pin" ]; then
  curl --proto '=https' --tlsv1.2 -fsSL https://bun.sh/install -o /tmp/bun-install.sh
  BUN_INSTALL="$HOME/.bun-$bun_pin" bash /tmp/bun-install.sh "bun-v$bun_pin"
  export PATH="$HOME/.bun-$bun_pin/bin:$PATH"
  test "$(bun --version)" = "$bun_pin"
fi
# A build reads EXACT_REF from its profile in eas.json; a submission is given none.
EXACT_REF="${EXACT_REF:-$(bun -e 'console.log(require("./eas.json").build.base.env.EXACT_REF)')}"
export EXACT="$PWD/../exact"
# Exact downloads its pinned Hermes bundle from expo/ibex, whose releases moved to
# expo/ibex2 on 11 Dec 2026 (expo/exact d5818ef17): the old address now answers 404.
export HERMES_LEAN_SYS_MIRROR="${HERMES_LEAN_SYS_MIRROR:-https://github.com/expo/ibex2/releases/download}"
git clone https://github.com/expo/exact.git "$EXACT"
git -C "$EXACT" checkout --detach "$EXACT_REF"
# What this app changes in Exact until Exact changes it: .ci/exact-patches/README.md.
for patch in .ci/exact-patches/*.patch; do
  [ -e "$patch" ] || continue
  git -C "$EXACT" apply --verbose "$PWD/$patch"
done
bun install --frozen-lockfile --cwd "$EXACT"
# The app's packages are named through .exact/checkout: the launcher makes that link to this clone.
bun exact.mjs --help >/dev/null
if [ "$1" = packages ]; then
  set-env EXACT "$EXACT"
  set-env PATH "$PATH"
  exit 0
fi
if ! command -v rustup >/dev/null; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs -o /tmp/exact-rustup.sh
  sh /tmp/exact-rustup.sh -y --profile minimal --default-toolchain none --no-modify-path
fi
export PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
pin=$(bun -e 'console.log(Bun.TOML.parse(await Bun.file(process.env.EXACT + "/rust-toolchain.toml").text()).toolchain.channel)')
case "$1" in
  ios) triples=aarch64-apple-ios ;;
  ios-simulator) triples=aarch64-apple-ios-sim ;;
  android)
    triples=
    for abi in $(printf '%s' "${APK_ABIS:-arm64-v8a}" | tr , ' '); do
      case "$abi" in
        arm64-v8a) triples="$triples aarch64-linux-android" ;;
        x86_64) triples="$triples x86_64-linux-android" ;;
        *) exit 2 ;;
      esac
    done
    ;;
  # The checks run the app in a browser: Exact's own setup installs what that takes.
  web)
    rustup toolchain install "$pin" --profile minimal
    bun "$EXACT/scripts/exact.mjs" setup
    set-env EXACT "$EXACT"
    set-env HERMES_LEAN_SYS_MIRROR "$HERMES_LEAN_SYS_MIRROR"
    set-env PATH "$PATH"
    exit 0
    ;;
  *) exit 2 ;;
esac
# The delete wave's shaders, which Exact does not compile (.ci/wave-shaders.sh).
case "$1" in
  ios | ios-simulator) sh .ci/wave-shaders.sh "$1" ;;
esac
for triple in $triples; do
  rustup toolchain install "$pin" --profile minimal --target "$triple"
  cargo +"$pin" run --locked --manifest-path "$EXACT/vendor/ibex/crates/hermes-lean-sys-installer/Cargo.toml" -- --target "$triple"
done
cargo +"$pin" fetch --locked --manifest-path "$EXACT/Cargo.toml"
set-env EXACT "$EXACT"
set-env HERMES_LEAN_SYS_MIRROR "$HERMES_LEAN_SYS_MIRROR"
set-env PATH "$PATH"
