#!/bin/bash
# 两清 with a finger, in Chrome on Google's Android emulator (android.mjs). Linux with KVM and the Android SDK, as on
# GitHub's machines; .github/workflows/split-phones.yml runs it.
#   bash android.sh OUT
# The site is built already (site/dist), and `npm ci` done in tools/split and in site. OUT gets a picture of every step
# and what the pages said (said.log).
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
IMAGE="system-images;android-36;google_apis;x86_64"
trap 'adb emu kill > /dev/null 2>&1; pkill -P $$ 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }

stamp "getting the phone"
yes | sdkmanager --licenses > /dev/null 2>&1
sdkmanager emulator platform-tools "$IMAGE" > "$OUT/sdk.log" 2>&1 || { tail -5 "$OUT/sdk.log"; exit 1; }
echo no | avdmanager create avd --force -n phone -k "$IMAGE" -d pixel_7 > "$OUT/avd.log" 2>&1 || { cat "$OUT/avd.log"; exit 1; }
stamp "starting"
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swiftshader_indirect -camera-back none -camera-front none -memory 4096 -cores 4 > "$OUT/emulator.log" 2>&1 & PHONE=$!
(cd "$HERE/../.." && WRANGLER_SEND_METRICS=false CI=1 exec npx wrangler dev -c wrangler.jsonc -c tests/rooms/wrangler.jsonc --port 8794 --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --persist-to "$(mktemp -d)") > "$OUT/server.log" 2>&1 &
node "$HERE/serve.mjs" 4173 8794 "$HERE/../../../../site/dist" "$OUT/said.log" > "$OUT/site.log" 2>&1 &
for i in $(seq 1 180); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  kill -0 $PHONE 2>/dev/null || { tail -20 "$OUT/emulator.log"; exit 1; }
  sleep 2
done
stamp "the phone is up"
for i in $(seq 1 120); do [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/split/api/nothing)" = 404 ] && break; sleep 1; done; stamp "the server is up"
# (the page has the same address on the phone, and its own keyboard comes up though this machine has one)
adb reverse tcp:4173 tcp:4173 > /dev/null
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system accelerometer_rotation 0
sleep 10
node "$HERE/android.mjs" "$OUT" 2>&1 | tee "$OUT/finger.log"
{ echo "**A finger, on Android** · $(grep -o 'PHONE .*' "$OUT/finger.log" | sed 's/^PHONE //')"; echo; echo "| when | what | where, or how | right | the page |"; echo "|---|---|---|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo; grep "^STOPPED" "$OUT/finger.log"; echo
  echo "What the pages said went wrong:"; echo; grep '"error"' "$OUT/said.log" | sed 's/^/    /' || echo "    nothing"; } >> "$SUMMARY"
stamp "done"
! grep -q "^STOPPED\|| NO |" "$OUT/finger.log"
