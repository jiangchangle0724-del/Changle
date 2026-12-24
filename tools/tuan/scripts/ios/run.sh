#!/bin/bash
# 放到手机桌面 (T116) on Apple's iPhone simulator, by a finger that does what the page teaches (finger/Finger.swift).
# macOS with Xcode only; .github/workflows/tuan-ios.yml runs it.
#   bash scripts/ios/run.sh OUT          (in tools/tuan, `npm ci` done)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); TUAN=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
STATE=$(mktemp -d); WORK=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -viE "beta|candidate" | sort -V | tail -1)
[ -z "$XCODE" ] || export DEVELOPER_DIR="$XCODE/Contents/Developer"
xcodebuild -version | tr '\n' ' '; echo
# the newest iPhone there is, on the newest iOS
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
WRANGLER_SEND_METRICS=false CI=1 npx wrangler dev -c wrangler.jsonc -c tests/rooms/wrangler.jsonc --port 8793 --ip 127.0.0.1 --persist-to "$STATE" > "$OUT/server.log" 2>&1 &
for one in seed proxy; do npx esbuild "scripts/ios/$one.mjs" --bundle --platform=node --format=esm --log-level=error --outfile="$WORK/$one.mjs"; done
FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
# (the home screen is an app too: it takes the language when the phone starts)
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
for i in $(seq 1 300); do curl -s -o /dev/null http://127.0.0.1:8793/tuan/ && break; sleep 1; done
node "$WORK/seed.mjs" http://127.0.0.1:8793 || { tail -20 "$OUT/server.log"; exit 1; }
node "$WORK/proxy.mjs" 8790 8793 "$OUT/asked.log" &
# (every page asked for once before the phone does, so the server has it ready; and the phone left to finish starting)
for one in / /s/ios-shop /cart /me /sell /my /my/orders /my/goods /my/shop /my/new/ios-shop /my/s/ios-shop; do curl -s -o /dev/null -m 60 "http://127.0.0.1:8790/tuan$one"; done; sleep 60; stamp "all asked for once"
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
TEST_RUNNER_PAGE="http://127.0.0.1:8790/in" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
RIGHT=$?; stamp "the finger is done"
xcrun xcresulttool export attachments --path "$WORK/result.xcresult" --output-path "$OUT/pictures" > /dev/null
python3 - "$OUT/pictures" <<'PY'
import json, os, re, sys
d = sys.argv[1]
for t in json.load(open(f"{d}/manifest.json")):
    for a in t.get("attachments", []):
        f, n = a["exportedFileName"], a.get("suggestedHumanReadableName", "")
        m = re.match(r"(\d\d .*?)_\d+_", n)
        if f.endswith(".png") and m: os.rename(f"{d}/{f}", f"{d}/{m[1].replace(' ', '-')}.png")
        elif not f.endswith(".png"): os.remove(f"{d}/{f}")
PY
{ echo "**$(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//'), $(xcodebuild -version | head -1)**"; echo; echo "| what | how, or where | right |"; echo "|---|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; echo
  echo "What the phone asked for:"; echo; sed 's/^/    /' "$OUT/asked.log"; } | tee -a "$SUMMARY"
ls -la "$OUT" "$OUT/pictures"
exit $RIGHT
