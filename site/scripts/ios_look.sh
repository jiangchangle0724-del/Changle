#!/bin/bash
# The built site in Apple's iPhone simulator (macOS with Xcode only; .github/workflows/ios-look.yml runs it).
# Usage: bash scripts/ios_look.sh [path ...]     pictures land in ios-look/
set -u
cd "$(dirname "$0")/.."
OUT=ios-look; mkdir -p "$OUT"
PAGES=("$@")
[ ${#PAGES[@]} -eq 0 ] && PAGES=(/ /g/kings-game /tools /wish /me /g/truth-or-dare/play /g/undercover/play /g/kings-game/play /g/seven-eight-nine/play /g/name-that-tune/play)

# (into this copy of the built site only: people at the table, and a game that plays itself; scripts/ios_look/)
cp scripts/ios_look/seed.html dist/ios-seed.html
cp scripts/ios_look/drive.js dist/ios-drive.js
python3 - <<'PY'
p = "dist/index.html"
s = open(p).read()
if "ios-drive.js" not in s: open(p, "w").write(s.replace("</body>", '<script src="/ios-drive.js"></script></body>', 1))
PY

npx vite preview --host 127.0.0.1 --port 4173 --strictPort > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT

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
echo "simulator $ID"
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 2>/dev/null
# the site opens in the phone's language: Chinese first, as most of its visitors have it
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:4173/

# Safari's first start shows its own welcome; get that over with on a blank page
xcrun simctl openurl "$ID" "http://127.0.0.1:4173/robots.txt"; sleep 25
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/home.mp4" & FILM=$!
sleep 3
i=0
for page in "${PAGES[@]}"; do
  # (a game being played needs people to play it)
  case "$page" in */play) open="/ios-seed.html?to=$page" ;; *) open="$page" ;; esac
  xcrun simctl openurl "$ID" "http://127.0.0.1:4173$open"
  if [ $i -eq 0 ]; then
    for s in 1 2 3; do sleep 1.5; xcrun simctl io "$ID" screenshot "$OUT/00-arriving-$s.png" > /dev/null 2>&1; done
    sleep 4; kill -INT $FILM; wait $FILM 2>/dev/null
  else sleep 6; fi
  xcrun simctl io "$ID" screenshot "$OUT/$(printf %02d $i)$(echo "$page" | tr / -).png" > /dev/null 2>&1
  i=$((i + 1))
done

# a round of King's Game that plays itself, filmed: its court in 3D as an iPhone draws it
xcrun simctl openurl "$ID" "http://127.0.0.1:4173/robots.txt"; sleep 3
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/king.mp4" & FILM=$!
sleep 2
xcrun simctl openurl "$ID" "http://127.0.0.1:4173/ios-seed.html?to=/g/kings-game/play&drive=king"
for s in $(seq -w 1 24); do sleep 2.6; xcrun simctl io "$ID" screenshot --type=jpeg "$OUT/king-$s.jpg" > /dev/null 2>&1; done
kill -INT $FILM; wait $FILM 2>/dev/null
ls -la "$OUT"
