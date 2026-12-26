#!/bin/bash
# 两清 with a finger, in Safari on Apple's iPhone simulator (finger/Finger.swift). macOS with Xcode only;
# .github/workflows/split-phones.yml runs it.
#   bash iphone.sh OUT
# The site is built already (site/dist: on Linux, a Mac's disk doesn't tell photos.ts from Photos.tsx), and `npm ci`
# done in tools/split. OUT gets a picture of every step, a film of the screen, and what the pages said (said.log).
# WALK=dock: only the two buttons at the page's foot, after the keyboard has been up, in Safari and from the home screen
# (dock.mjs, with 打碟's finger, which presses where the page says).
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
STATE=$(mktemp -d); WORK=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }

# the newest Xcode on this Mac (an older one can't drive a newer iPhone), and the newest iPhone it has, Pro if there is one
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

# the phone, the server and the finger's own build take minutes each on a slow Mac: all at once
stamp "starting"
xcrun simctl boot "$ID"
(cd "$HERE/../.." && WRANGLER_SEND_METRICS=false CI=1 exec npx wrangler dev -c wrangler.jsonc -c tests/rooms/wrangler.jsonc --port 8794 --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --persist-to "$STATE") > "$OUT/server.log" 2>&1 &
SITE="$HERE/../../../../site"; PROJECT="$HERE/finger"
if [ "${WALK:-}" = dock ]; then
  PROJECT="$SITE/scripts/ios_dj/finger"
  node "$HERE/dock.mjs" 4173 8794 "$SITE/dist" "$OUT/said.log" "$OUT/pictures" "$ID" > "$OUT/site.log" 2>&1 &
else
  node "$HERE/serve.mjs" 4173 8794 "$SITE/dist" "$OUT/said.log" > "$OUT/site.log" 2>&1 &
fi
FINGER=(-project "$PROJECT/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
# (Safari hasn't started yet: it starts in Chinese)
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 2>/dev/null
for i in $(seq 1 300); do [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/split/api/nothing)" = 404 ] && break; sleep 1; done; stamp "the server is up"
# (Safari's first start takes minutes on a slow Mac, its own welcome with it: on a picture, before anybody waits for a page)
xcrun simctl openurl "$ID" http://127.0.0.1:4173/apple-touch-icon.png
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"

if [ "${WALK:-}" = dock ]; then
  LINK=$(node "$HERE/ledger.mjs" http://127.0.0.1:4173 crowd) || { tail -20 "$OUT/server.log"; exit 1; }
  # on the home screen as an app, as Safari's 添加到主屏幕 would leave it: there when the phone comes up again
  CLIP="$HOME/Library/Developer/CoreSimulator/Devices/$ID/data/Library/WebClips/$(uuidgen).webclip"; mkdir -p "$CLIP"
  cp "$SITE/dist/apple-touch-icon.png" "$CLIP/icon.png"
  python3 - "$CLIP/Info.plist" "$LINK" <<'PY'
import plistlib, sys
plistlib.dump({"URL": sys.argv[2], "Title": "两清", "FullScreen": True, "IconIsPrecomposed": True, "IconIsScreenShotBased": False, "ClassicMode": False, "ConfigurationIsManaged": False, "ContentMode": "UIWebClipContentModeRecommended", "IgnoreManifestScope": False, "IsAppClip": False, "Orientations": 0, "ScenelessBackgroundLaunch": False, "WebClipStatusBarStyle": "UIWebClipStatusBarStyleDefault"}, open(sys.argv[1], "wb"))
PY
  xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone again, the page on its home screen"
  TEST_RUNNER_PAGE="$LINK" TEST_RUNNER_ICON="两清" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
  stamp "the finger is done"
  { echo "**The foot of 两清 after the keyboard, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo
    grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
    grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; echo
    grep -E '"step"|"missing"|"late"|"error"|nopicture|"mac"' "$OUT/said.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
  ls -la "$OUT" "$OUT/pictures"
  exit
fi

LINK=$(node "$HERE/ledger.mjs" http://127.0.0.1:4173) || { tail -20 "$OUT/server.log"; exit 1; }
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/finger.mp4" & film=$!
# (a slow Mac can be too slow for Apple's own test runner to start: "Timed out waiting for AX loaded notification". Again then)
for try in 1 2 3; do
  rm -rf "$WORK/result.xcresult"
  TEST_RUNNER_PAGE="$LINK" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
  grep -q "failed to initialize for UI testing" "$OUT/finger.log" || break
  stamp "the finger didn't start (try $try)"; sleep 20
done
stamp "the finger is done"
kill -INT $film; wait $film 2>/dev/null
xcrun xcresulttool export attachments --path "$WORK/result.xcresult" --output-path "$OUT/pictures" > /dev/null
{ echo "**A finger, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo; echo "| when | what | where, or how | right | the keyboard |"; echo "|---|---|---|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; echo
  echo "What the pages said went wrong:"; echo; grep '"error"' "$OUT/said.log" | sed 's/^/    /' || echo "    nothing"; } | tee -a "$SUMMARY"
ls -la "$OUT" "$OUT/pictures"
