#!/bin/bash
# 约时间 in Safari on Apple's iPhone simulator. macOS with Xcode only; .github/workflows/when-ios.yml runs it.
#   bash run.sh OUT 0.2      it goes through itself (drive.js): a film of it at a fifth of its speed (a Mac without a
#                            graphics card draws a few frames a second, so at full speed there is little to see), and
#                            what the pages noted. More speeds, more films.
#   bash run.sh OUT finger   a finger does it (finger/): Apple's own test tool taps, drags and types on the phone's
#                            keyboard, and says where everything was and whether the finger reached it.
# (npm ci and npm run build done in tools/when)
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); shift; [ $# -gt 0 ] || set -- 0.2
STATE=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT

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
stamp() { echo "$(date +%T)  $*"; }
# the phone, the server and the finger's own build take minutes each on a slow Mac: all at once
stamp "starting"
xcrun simctl boot "$ID"
(cd "$HERE/../.." && WRANGLER_SEND_METRICS=false exec npx wrangler dev --port 8787 --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --persist-to "$STATE") > "$OUT/server.log" 2>&1 &
if [ "$1" = finger ]; then
  WORK=$(mktemp -d)
  FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
  xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
fi
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
# (Safari hasn't started yet: it starts in Chinese)
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 2>/dev/null
for i in $(seq 1 300); do curl -sf -o /dev/null http://127.0.0.1:8787/when/ && break; sleep 1; done; stamp "the server is up"

if [ "$1" = finger ]; then
  wait $BUILD || { tail -40 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
  # a gathering of somebody else's, with one answer in it
  day() { date -j -v+"$1"d +%F; }
  KEY=$(printf 'h%.0s' $(seq 43))
  api() { curl -s -X POST "http://127.0.0.1:8787/when/api$1" -H "content-type: application/json" -H "x-when-key: $KEY" -d "$2"; }
  CODE=$(api /events "{\"title\":\"周五火锅\",\"days\":[$(for n in 3 4 5 6 7 8 9; do printf '"%s",' "$(day $n)"; done | sed 's/,$//')],\"grain\":\"periods\"}" | python3 -c 'import json, sys; print(json.load(sys.stdin)["code"])')
  [ -n "$CODE" ] || { tail -20 "$OUT/server.log"; exit 1; }
  api "/e/$CODE/me" "{\"name\":\"小李\",\"answers\":{\"$(day 4):eve\":2}}" > /dev/null
  # the gathering the finger makes gets a friend as well, once its host has a seat: nobody sets a time alone
  (while sleep 3; do
    MINE=$(grep -oE 'POST /when/api/e/[a-z0-9]{8}/me' "$OUT/server.log" | cut -d/ -f5 | grep -v "$CODE" | tail -1)
    [ -n "$MINE" ] || continue
    ALL=$(curl -s "http://127.0.0.1:8787/when/api/e/$MINE" | python3 -c 'import json, sys; print(json.dumps({day + ":eve": 2 for day in json.load(sys.stdin)["state"]["days"]}))')
    api "/e/$MINE/me" "{\"name\":\"小李\",\"answers\":$ALL}" > "$OUT/friend.json"; break
  done) &
  # (what a map's 分享 leaves on the clipboard: Finger.swift pastes it)
  printf 'Science World\nhttps://maps.app.goo.gl/AbCdEfGh12345678' | xcrun simctl pbcopy "$ID" &
  xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/finger.mp4" & film=$!
  for try in 1 2 3; do
    rm -rf "$WORK/result.xcresult"
    TEST_RUNNER_PAGE="http://127.0.0.1:8787/when/$CODE" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
    # (a slow Mac is still busy with the phone it has just started, and the test tool gives up before it has begun)
    grep -q "failed to initialize for UI testing" "$OUT/finger.log" || break
    stamp "the test tool wasn't ready"; sleep 20
  done
  stamp "the finger is done"
  kill -INT $film; wait $film 2>/dev/null
  xcrun xcresulttool export attachments --path "$WORK/result.xcresult" --output-path "$OUT/pictures" > /dev/null
  { echo "**A finger, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo; echo "| when | what | where, or how | right | the keyboard |"; echo "|---|---|---|---|---|"
    grep -o 'FINGER |.*' "$OUT/finger.log" | sed 's/^FINGER //'; echo; grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
  ls -la "$OUT" "$OUT/pictures"
  exit 0
fi

node "$HERE/proxy.mjs" 8890 8787 "$OUT/report.json" > "$OUT/proxy.log" 2>&1 &
curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:8890/when/
# Opens an address, and sees that Safari has asked for it: on a slow Mac it can stay at its own first page.
go() {
  local asked; asked=$(grep -cF "$2" "$OUT/proxy.log")
  for try in 1 2 3; do
    xcrun simctl openurl "$ID" "$1"
    for i in $(seq 1 60); do [ "$(grep -cF "$2" "$OUT/proxy.log")" -gt "$asked" ] && return 0; sleep 1; done
    xcrun simctl terminate "$ID" com.apple.mobilesafari; sleep 3
  done
  xcrun simctl io "$ID" screenshot "$OUT/stuck.png"; return 1
}
# Safari's first start shows its own welcome; get that over with on a picture
go http://127.0.0.1:8890/when/share/apple-touch-icon.png apple-touch-icon.png; sleep 15
for speed in "$@"; do
  rm -f "$OUT/report.json"
  xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/film-$speed.mp4" & film=$!
  sleep 5
  go "http://127.0.0.1:8890/when?drive=$speed" "drive=$speed"
  for i in $(seq 1 420); do [ -s "$OUT/report.json" ] && break; sleep 1; done
  # (it gave up on the way: what is on the screen says why)
  [ -s "$OUT/report.json" ] || xcrun simctl io "$ID" screenshot "$OUT/stuck-$speed.png"
  sleep 1; kill -INT $film; wait $film 2>/dev/null
  mv "$OUT/report.json" "$OUT/notes-$speed.json" 2>/dev/null
done
python3 - "$OUT" "$@" <<'P' | tee -a "$SUMMARY"
import json, os, sys
out, lines = sys.argv[1], []
for speed in sys.argv[2:]:
    path = f"{out}/notes-{speed}.json"
    if not os.path.exists(path): lines.append(f"speed {speed}: it never came to the end"); continue
    r = json.load(open(path))
    lines += [f"**Speed {speed}** · {r['screen']} · {r['agent']}" + (f" · stopped: {r['stopped']}" if r["stopped"] else ""), "", "| page | title | carried | what flew | whole at once | ms after the tap | took, ms | longest without a frame, ms |", "|---|---|---|---|---|---|---|---|"]
    for n in r["notes"]:
        if "error" in n: lines.append(f"| error | {n['error']} | | | | | | |"); continue
        for what, words in (("keyboard", "with the keyboard up"), ("bill", "the slip on the ticket"), ("restored", "put back as it was left")):
            if what in n: lines.append(f"| {words} | {n[what]} | | | | | | |"); break
        if "page" not in n: continue
        lines.append("| " + " | ".join(str(n.get(k, "–")) for k in ("page", "title", "carried", "flew", "whole", "afterTap", "took", "longest")) + " |")
    lines.append("")
print("\n".join(lines))
P
ls -la "$OUT"
