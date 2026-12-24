#!/bin/bash
# What an iPhone's Safari shows under its own swipe back to a page that had been scrolled, filmed (finger/Finger.swift, swipe.html).
#   bash swipe.sh OUT
set -u
HERE=$(cd "$(dirname "$0")" && pwd); TUAN=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
WORK=$(mktemp -d); STATE=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -viE "beta|candidate" | sort -V | tail -1)
[ -z "$XCODE" ] || export DEVELOPER_DIR="$XCODE/Contents/Developer"
xcodebuild -version | tr '\n' ' '; echo
ID=$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
found = []
for runtime, devices in json.load(sys.stdin)["devices"].items():
    m = re.search(r"iOS-(\d+)-(\d+)", runtime)
    if not m: continue
    for d in devices:
        n = re.match(r"iPhone (\d+) ?(Pro)?$", d["name"])
        if n: found.append((int(m[1]), int(m[2]), int(n[1]), bool(n[2]), d["udid"], d["name"]))
found.sort(); print(found[-1][4]); print(found[-1], file=sys.stderr)')
stamp "starting"
xcrun simctl boot "$ID"
cd "$TUAN"
python3 "$HERE/swipe-server.py" "$HERE/swipe.html" "$OUT/pages.log" &
FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
xcrun simctl io "$ID" recordVideo --codec=h264 --mask=ignored --force "$OUT/turns.mp4" 2> "$OUT/film.log" & FILM=$!
for i in $(seq 1 100); do grep -q "Recording started" "$OUT/film.log" && break; sleep 0.1; done
python3 -c 'import time; print("%.3f" % time.time())' | tee "$OUT/film-began.txt"
TEST_RUNNER_PAGE="http://127.0.0.1:8899" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
stamp "the finger is done"
kill -INT $FILM; wait $FILM; cat "$OUT/film.log"
{ echo "**$(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//'), $(xcodebuild -version | head -1)**"; echo
  grep -o 'TURN |.*' "$OUT/finger.log" | sed 's/^/    /'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
ls -la "$OUT"; wc -l "$OUT/pages.log"
