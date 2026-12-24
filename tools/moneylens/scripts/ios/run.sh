#!/bin/bash
# The demo in Safari on Apple's iPhone simulator, going through itself (tour.js): a picture of every screen, as a person
# sees it, with Safari's own bars and Apple's fonts, and what each got wrong. macOS with Xcode only;
# .github/workflows/moneylens-ios.yml runs it. (npm ci and npm run build done in tools/moneylens)
#   bash run.sh OUT [zh en]        SLOW=3 for a Mac without a graphics card
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); shift; [ $# -gt 0 ] || set -- zh
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }

# the newest Xcode on this Mac (an older one can't drive a newer iPhone), and the newest iPhone it has, Pro if there is one
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -vi beta | sort -V | tail -1)
[ -z "$XCODE" ] || export DEVELOPER_DIR="$XCODE/Contents/Developer"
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
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
# (Safari hasn't started yet: it starts in Chinese)
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 2>/dev/null

(cd "$HERE/../.." && npx tsx scripts/ios/sample.ts "$OUT")
node "$HERE/serve.mjs" 8890 "$OUT" "$ID" > "$OUT/serve.log" 2>&1 &
curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:8890/demo
# Opens an address, and sees that Safari has asked for it: on a slow Mac it can stay at its own first page.
go() {
  local asked; asked=$(grep -cF "$2" "$OUT/serve.log")
  for try in 1 2 3; do
    xcrun simctl openurl "$ID" "$1"
    for i in $(seq 1 60); do [ "$(grep -cF "$2" "$OUT/serve.log")" -gt "$asked" ] && return 0; sleep 1; done
    xcrun simctl terminate "$ID" com.apple.mobilesafari; sleep 3
  done
  xcrun simctl io "$ID" screenshot "$OUT/stuck.png"; return 1
}
# Safari's first start shows its own welcome; get that over with on a picture
go http://127.0.0.1:8890/assets/icon-192.png icon-192.png; sleep 15; stamp "Safari is up"
for lang in "$@"; do
  rm -f "$OUT/report.json"
  go "http://127.0.0.1:8890/demo?tour=$lang&slow=${SLOW:-1}" "tour=$lang"
  for i in $(seq 1 900); do [ -s "$OUT/report.json" ] && break; sleep 1; done
  [ -s "$OUT/report.json" ] || xcrun simctl io "$ID" screenshot "$OUT/$lang-stuck.png"
  mv "$OUT/report.json" "$OUT/notes-$lang.json" 2>/dev/null; stamp "$lang is done"
done
python3 - "$OUT" "$@" <<'P' | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
import json, os, sys
out = sys.argv[1]
for lang in sys.argv[2:]:
    path = f"{out}/notes-{lang}.json"
    if not os.path.exists(path): print(f"**{lang}**: it never came to the end\n"); continue
    r = json.load(open(path))
    print(f"**{lang}** · {r['screen']} · {r['agent']}\n")
    print("\n".join(f"- {n['what']} ({n['at']}): {n['where']}" for n in r["notes"]) or "nothing wrong"); print()
P
ls "$OUT"
