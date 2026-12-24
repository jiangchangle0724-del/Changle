#!/bin/bash
# 打碟's phone page with a finger, on Apple's iPhone simulator (finger/Finger.swift): in Safari, and opened from the
# home screen as an app. macOS with Xcode only; .github/workflows/dj-ios.yml runs it.
#   bash run.sh OUT          (in site/, built already with VITE_ROOMS_URL=ws://127.0.0.1:4173/__rooms, and `npm ci` done)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); SITE=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
WORK=$(mktemp -d)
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
(cd "$SITE" && npx esbuild scripts/ios_dj/tv.mjs --bundle --platform=node --alias:cloudflare:workers=./tests/support/cloudflare-workers.mjs --outfile="$WORK/tv.cjs" --log-level=warning) || exit 1
node "$WORK/tv.cjs" 8787 "$WORK/code" > "$OUT/tv.log" 2>&1 &
node "$HERE/serve.mjs" 4173 "$SITE/dist" "$OUT/said.log" "$OUT/pictures" "$ID" > "$OUT/site.log" 2>&1 &
# WALK=film: only her films on the big screen (film.tsx), which need no finger
if [ "${WALK:-}" = film ]; then
  mkdir -p "$SITE/dist/film-check"
  (cd "$SITE" && npx esbuild scripts/ios_dj/film.tsx --bundle --minify --jsx=automatic --define:import.meta.env.DEV=true --define:process.env.NODE_ENV='"production"' --outfile=dist/film-check/film.js --log-level=warning) || exit 1
  echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>film</title><head></head><body></body><script src="/film-check/film.js"></script>' > "$SITE/dist/film-check/index.html"
  xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
  for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:4173/ && break; sleep 1; done
  xcrun simctl openurl "$ID" "http://127.0.0.1:4173/film-check/"
  for i in $(seq 1 240); do grep -qE '"through"|her film:' "$OUT/said.log" 2>/dev/null && break; sleep 1; done; stamp "the films are through"
  { echo "**Her films in Safari, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo; grep -E '"step":"film"|"error"' "$OUT/said.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
  ls -la "$OUT" "$OUT/pictures"; grep -q '"through"' "$OUT/said.log"; exit
fi
FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
for i in $(seq 1 60); do [ -s "$WORK/code" ] && curl -s -o /dev/null http://127.0.0.1:4173/ && break; sleep 1; done
CODE=$(cat "$WORK/code" 2>/dev/null); [ -n "$CODE" ] || { cat "$OUT/tv.log" "$OUT/site.log"; exit 1; }; stamp "the table and its TV are up: $CODE"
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
# (no film: two gigabytes of it in half an hour took more of this Mac than the phone got, Dec 24. The pictures say it)
TEST_RUNNER_PAGE="http://127.0.0.1:4173/#/r/$CODE" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
stamp "the finger is done"
# (what Safari's own processes had to say, and any that fell over)
xcrun simctl spawn "$ID" log show --last 25m --style compact --predicate 'process CONTAINS "WebKit" AND messageType IN {"error", "fault"}' 2>/dev/null | tail -c 1500000 > "$OUT/webkit.log"
mkdir -p "$OUT/crashes"; cp "$HOME"/Library/Logs/DiagnosticReports/*WebKit* "$OUT/crashes/" 2>/dev/null
{ echo "**A finger, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo; echo "| where | how it went |"; echo "|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; echo
  echo "The steps, and where the page has the player and the sheet at each (its picture is in the artifact):"; echo
  grep -E '"step"|"missing"|"late"|"error"|nopicture|"mac"' "$OUT/said.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
ls -la "$OUT" "$OUT/pictures"
