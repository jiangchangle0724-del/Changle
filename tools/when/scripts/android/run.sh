#!/bin/bash
# 约时间 in Chrome on an Android phone (Google's emulator), with a finger: finger.mjs taps, drags and types there
# and says where everything was and whether the finger reached it. Linux with KVM and the Android SDK, as on
# GitHub's machines; .github/workflows/when-android.yml runs it (npm ci and npm run build done in tools/when).
#   bash run.sh OUT
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export ANDROID_AVD_HOME="$HOME/.android/avd"; mkdir -p "$ANDROID_AVD_HOME"
IMAGE="system-images;android-36;google_apis;x86_64"
stamp() { echo "$(date +%T)  $*"; }
trap 'adb emu kill > /dev/null 2>&1; pkill -P $$ 2>/dev/null' EXIT

stamp "getting the phone"
yes | sdkmanager --licenses > /dev/null 2>&1
sdkmanager emulator platform-tools "$IMAGE" > "$OUT/sdk.log" 2>&1 || { tail -5 "$OUT/sdk.log"; exit 1; }
echo no | avdmanager create avd --force -n phone -k "$IMAGE" -d pixel_7 > "$OUT/avd.log" 2>&1 || { cat "$OUT/avd.log"; exit 1; }
stamp "starting"
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swiftshader_indirect -camera-back none -camera-front none -memory 4096 -cores 4 > "$OUT/emulator.log" 2>&1 & PHONE=$!
(cd "$HERE/../.." && WRANGLER_SEND_METRICS=false exec npx wrangler dev --port 8787 --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --persist-to "$(mktemp -d)") > "$OUT/server.log" 2>&1 &
for i in $(seq 1 180); do
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  kill -0 $PHONE 2>/dev/null || { tail -20 "$OUT/emulator.log"; exit 1; }
  sleep 2
done
stamp "the phone is up"
for i in $(seq 1 120); do curl -sf -o /dev/null http://127.0.0.1:8787/when/ && break; sleep 1; done; stamp "the server is up"
# the page is at the same address on the phone; its own keyboard comes up even though there's a real one
adb reverse tcp:8787 tcp:8787 > /dev/null
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system accelerometer_rotation 0
sleep 10
node "$HERE/finger.mjs" "$OUT" 2>&1 | tee "$OUT/finger.log"
{ echo "**A finger, on Android** · $(grep -o 'PHONE .*' "$OUT/finger.log" | sed 's/^PHONE //')"; echo; echo "| when | what | where, or how | right | the page |"; echo "|---|---|---|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo; grep "^STOPPED" "$OUT/finger.log"; } >> "$SUMMARY"
stamp "done"
! grep -q "^STOPPED\|| NO |" "$OUT/finger.log"
