#!/bin/bash
# 打碟's phone page with a finger, on Apple's iPhone simulator (finger/Finger.swift): in Safari, and opened from the
# home screen as an app. macOS with Xcode only; .github/workflows/dj-ios.yml runs it.
#   bash run.sh OUT          (in site/, built already with VITE_ROOMS_URL=ws://127.0.0.1:4173/__rooms, and `npm ci` done)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); SITE=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
STATE=$(mktemp -d); WORK=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -vi beta | sort -V | tail -1)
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
(cd "$SITE" && WRANGLER_SEND_METRICS=false CI=1 exec npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1 --persist-to "$STATE") > "$OUT/rooms.log" 2>&1 &
node "$HERE/serve.mjs" 4173 "$SITE/dist" "$OUT/said.log" "$OUT/pictures" "$ID" > "$OUT/site.log" 2>&1 &
FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
for i in $(seq 1 300); do curl -s -o /dev/null http://127.0.0.1:8787/ && curl -s -o /dev/null http://127.0.0.1:4173/ && break; sleep 1; done; stamp "the servers are up"
(cd "$SITE" && exec nice -n 10 node "$HERE/tv.mjs" http://127.0.0.1:4173 "$WORK/code") > "$OUT/tv.log" 2>&1 &
for i in $(seq 1 120); do [ -s "$WORK/code" ] && break; sleep 1; done
CODE=$(cat "$WORK/code" 2>/dev/null); [ -n "$CODE" ] || { cat "$OUT/tv.log"; tail -20 "$OUT/rooms.log"; exit 1; }; stamp "the TV is up: $CODE"
# on the home screen as an app, as Safari's 添加到主屏幕 would leave it (through Safari's own sheet it never got there on a
# Mac this slow): there when the phone comes up again
CLIPS="$HOME/Library/Developer/CoreSimulator/Devices/$ID/data/Library/WebClips/$(uuidgen).webclip"; mkdir -p "$CLIPS"
cp "$SITE/dist/apple-touch-icon.png" "$CLIPS/icon.png"
python3 - "$CLIPS/Info.plist" "http://127.0.0.1:4173/#/r/$CODE" <<'PY'
import plistlib, sys
plistlib.dump({"URL": sys.argv[2], "Title": "打碟", "FullScreen": True, "IconIsPrecomposed": True, "IconIsScreenShotBased": False, "ClassicMode": False, "ConfigurationIsManaged": False, "ContentMode": "UIWebClipContentModeRecommended", "IgnoreManifestScope": False, "IsAppClip": False, "Orientations": 0, "ScenelessBackgroundLaunch": False, "WebClipStatusBarStyle": "UIWebClipStatusBarStyleDefault"}, open(sys.argv[1], "wb"))
PY
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone again, the page on its home screen"
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
xcrun simctl io "$ID" recordVideo --codec hevc --force "$OUT/finger.mp4" & film=$!
TEST_RUNNER_PAGE="http://127.0.0.1:4173/#/r/$CODE" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
stamp "the finger is done"
kill -INT $film; wait $film 2>/dev/null
{ echo "**A finger, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo; echo "| where | how it went |"; echo "|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; echo
  echo "The steps, and where the page has the player and the sheet at each (its picture is in the artifact):"; echo
  grep -E '"step"|"missing"|"late"|"error"|nopicture|"mac"' "$OUT/said.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
ls -la "$OUT" "$OUT/pictures"
