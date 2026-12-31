#!/bin/bash
# 打碟's big screen on Apple's iPad simulator, in Safari, with the real YouTube and a real finger on the video (Dec 26: the
# night's first song stayed a black picture on Steve's iPad, and a tap on it did nothing). macOS with Xcode only;
# .github/workflows/dj-ipad.yml runs it.
#   bash run.sh OUT OLD NEW     (in site/; OLD and NEW: the site built with VITE_ROOMS_URL=ws://127.0.0.1:4173/__rooms; `npm ci` done)
#   STEPS=glass,new-asked …     the walk's pages (serve.mjs), all of them without it
#   DEVICE=iphone …             on an iPhone instead: a lighter one, whose Safari treats a video and a finger the same way
set -u
HERE=$(cd "$(dirname "$0")" && pwd); SITE=$(cd "$HERE/../../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); OLD=$(cd "$2" && pwd); NEW=$(cd "$3" && pwd)
WORK=$(mktemp -d)
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -vi beta | sort -V | tail -1)
[ -z "$XCODE" ] || export DEVELOPER_DIR="$XCODE/Contents/Developer"
xcodebuild -version | tr '\n' ' '; echo
ID=$(xcrun simctl list devices available -j | python3 -c '
import json, os, re, sys
found = []
for runtime, devices in json.load(sys.stdin)["devices"].items():
    m = re.search(r"iOS-(\d+)-(\d+)", runtime)
    if not m: continue
    for d in devices:
        if os.environ.get("DEVICE") == "iphone":
            n = re.match(r"iPhone (\d+)$", d["name"])
            if n: found.append((int(m[1]), int(m[2]), int(n[1]), 0, d["udid"], d["name"]))
        elif d["name"].startswith("iPad"): found.append((int(m[1]), int(m[2]), "mini" in d["name"], "(A16)" in d["name"], d["udid"], d["name"]))
found.sort(); print(found[-1][4]); print(found[-1], file=sys.stderr)')
stamp "starting"
( while sleep 20; do date +%T; sysctl -n vm.swapusage; top -l 1 -o mem -n 7 -stats pid,command,cpu,mem 2>/dev/null | tail -7; done ) > "$OUT/load.log" 2>&1 &
xcrun simctl boot "$ID"
# (a name of its own for the page: YouTube is choosy about who shows its videos, and a bare number is nobody)
NAME=tv.changle.ca; echo "127.0.0.1 $NAME" | sudo tee -a /etc/hosts > /dev/null || NAME=127.0.0.1
(cd "$SITE" && npx esbuild scripts/ios_dj/ipad/table.mjs --bundle --platform=node --alias:cloudflare:workers=./tests/support/cloudflare-workers.mjs --outfile="$WORK/table.cjs" --log-level=warning) || exit 1
node "$WORK/table.cjs" 8787 > "$OUT/table.log" 2>&1 &
HOST_NAME=$NAME node "$HERE/serve.mjs" 4173 "old=$OLD,new=$NEW" "$OUT/said.log" "$OUT/pictures" "$ID" > "$OUT/site.log" 2>&1 &
FINGER=(-project "$HERE/../finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the iPad is up"
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "up again, in Chinese"
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:4173/ && curl -s -o /dev/null http://127.0.0.1:8787/ && break; sleep 1; done
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
TEST_RUNNER_BIG=1 xcodebuild test-without-building "${FINGER[@]}" -only-testing:Finger/Finger/test3BigScreen -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
stamp "the finger is done"
{ echo "**The big screen on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; echo
  grep -E '"page"|"step"|"missing"|"late"|"error"|"mac"|nopicture|by its number' "$OUT/said.log" | sed 's/^/    /'; } | tee -a "$OUT/summary.md"
ls -la "$OUT" "$OUT/pictures"
