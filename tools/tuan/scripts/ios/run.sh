#!/bin/bash
# 温村好物 put on an iPhone's home screen, with a finger, in Apple's simulator (finger/Finger.swift). macOS with Xcode
# only; .github/workflows/tuan-ios.yml runs it.
#   bash run.sh OUT [zh|en]          (in tools/tuan, `npm ci` done)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); TUAN=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); TONGUE=${2:-zh}
STATE=$(mktemp -d); WORK=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -viE "beta|candidate" | sort -V | tail -1)
[ -z "$XCODE" ] || export DEVELOPER_DIR="$XCODE/Contents/Developer"
xcodebuild -version | tr '\n' ' '; echo
xcrun simctl list runtimes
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
(cd "$TUAN" && WRANGLER_SEND_METRICS=false CI=1 exec npx wrangler dev -c wrangler.jsonc -c tests/rooms/wrangler.jsonc --port 8793 --ip 127.0.0.1 --persist-to "$STATE") > "$OUT/server.log" 2>&1 &
FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
if [ "$TONGUE" = en ]; then LANGS="en-CA"; PLACE=en_CA; else LANGS="zh-Hans-CA en-CA"; PLACE=zh_CA; fi
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array $LANGS
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string $PLACE
# (the home screen is the phone's own app: it takes the language when the phone starts)
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "and speaks $TONGUE"
for i in $(seq 1 300); do curl -s -o /dev/null http://127.0.0.1:8793/tuan/ && break; sleep 1; done; stamp "the server is up"
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
TEST_RUNNER_PAGE="http://127.0.0.1:8793${3:-/tuan/}" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
stamp "the finger is done"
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
{ echo "**$(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//'), $(xcodebuild -version | head -1), $TONGUE**"; echo; echo "| when | what | where, or how | right |"; echo "|---|---|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
ls -la "$OUT" "$OUT/pictures"
