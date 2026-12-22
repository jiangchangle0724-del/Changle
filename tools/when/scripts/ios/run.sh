#!/bin/bash
# 约时间 in Safari on Apple's iPhone simulator, going through itself (drive.js): a film of it at a fifth of its
# speed (a Mac without a graphics card draws a few frames a second, so at full speed there is little to see),
# and what the pages noted. Then a friend with a finger (finger/): Apple's own test tool taps and types where a
# script can't, on the phone's keyboard. macOS with Xcode only; .github/workflows/when-ios.yml runs it.
# Usage: bash run.sh OUT [speed …]          (npm ci and npm run build done in tools/when)
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); shift; [ $# -gt 0 ] || set -- 0.2
STATE=$(mktemp -d)
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT

# the newest iPhone this Xcode has, Pro if there is one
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
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 2>/dev/null
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null

(cd "$HERE/../.." && WRANGLER_SEND_METRICS=false exec npx wrangler dev --port 8787 --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --persist-to "$STATE") > "$OUT/server.log" 2>&1 &
curl -s --retry 60 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:8787/when/
node "$HERE/proxy.mjs" 8890 8787 "$OUT/report.json" > "$OUT/proxy.log" 2>&1 &
curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:8890/when/

# Safari's first start shows its own welcome; get that over with on a picture
xcrun simctl openurl "$ID" http://127.0.0.1:8890/when/share/apple-touch-icon.png; sleep 25
for speed in "$@"; do
  rm -f "$OUT/report.json"
  xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/film-$speed.mp4" & film=$!
  sleep 5
  xcrun simctl openurl "$ID" "http://127.0.0.1:8890/when?drive=$speed"
  for i in $(seq 1 420); do [ -s "$OUT/report.json" ] && break; sleep 1; done
  # (it gave up on the way: what is on the screen says why)
  [ -s "$OUT/report.json" ] || xcrun simctl io "$ID" screenshot "$OUT/stuck-$speed.png"
  sleep 1; kill -INT $film; wait $film 2>/dev/null
  mv "$OUT/report.json" "$OUT/notes-$speed.json" 2>/dev/null
done
python3 - "$OUT" "$@" <<'P'
import json, os, sys
out, lines = sys.argv[1], []
for speed in sys.argv[2:]:
    path = f"{out}/notes-{speed}.json"
    if not os.path.exists(path): lines.append(f"speed {speed}: it never came to the end"); continue
    r = json.load(open(path))
    lines += [f"**Speed {speed}** · {r['screen']} · {r['agent']}" + (f" · stopped: {r['stopped']}" if r["stopped"] else ""), "", "| page | title | carried | what flew | whole at once | ms after the tap | took, ms | longest without a frame, ms |", "|---|---|---|---|---|---|---|---|"]
    for n in r["notes"]:
        if "error" in n: lines.append(f"| error | {n['error']} | | | | | | |"); continue
        if "keyboard" in n: lines.append(f"| with the keyboard up | {n['keyboard']} | | | | | | |"); continue
        lines.append("| " + " | ".join(str(n.get(k, "–")) for k in ("page", "title", "carried", "flew", "whole", "afterTap", "took", "longest")) + " |")
    lines.append("")
text = "\n".join(lines); print(text)
if os.environ.get("GITHUB_STEP_SUMMARY"): open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(text + "\n")
P

# a friend with a finger, at a gathering of its own
day() { date -j -v+"$1"d +%F; }
KEY=$(printf 'h%.0s' $(seq 43))
api() { curl -s -X POST "http://127.0.0.1:8787/when/api$1" -H "content-type: application/json" -H "x-when-key: $KEY" -d "$2"; }
CODE=$(api /events "{\"title\":\"周五火锅\",\"days\":[$(for n in 3 4 5 6 7; do printf '"%s",' "$(day $n)"; done | sed 's/,$//')],\"grain\":\"periods\"}" | python3 -c 'import json, sys; print(json.load(sys.stdin)["code"])')
api "/e/$CODE/me" "{\"name\":\"小李\",\"answers\":{\"$(day 4):eve\":2}}" > /dev/null
command -v xcodegen > /dev/null || brew install --quiet xcodegen > "$OUT/xcodegen.log" 2>&1
WORK=$(mktemp -d); cp "$HERE"/finger/* "$WORK"; cd "$WORK"
xcodegen generate --quiet
to=(-project Finger.xcodeproj -scheme Finger -destination "platform=iOS Simulator,id=$ID" -derivedDataPath "$WORK/built" -parallel-testing-enabled NO)
xcodebuild build-for-testing "${to[@]}" > "$OUT/finger-build.log" 2>&1 || tail -40 "$OUT/finger-build.log"
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/finger.mp4" & film=$!
TEST_RUNNER_PAGE="http://127.0.0.1:8787/when/$CODE" xcodebuild test-without-building "${to[@]}" -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
kill -INT $film; wait $film 2>/dev/null
xcrun xcresulttool export attachments --path "$WORK/result.xcresult" --output-path "$OUT/finger" > /dev/null
{ echo "**A friend with a finger**"; echo; echo "| when | what | where | a finger reaches it | the keys begin at |"; echo "|---|---|---|---|---|"
  grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo; grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; } | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
ls -la "$OUT"
