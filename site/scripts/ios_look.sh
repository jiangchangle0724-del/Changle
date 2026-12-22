#!/bin/bash
# The built site in Apple's iPhone simulator (macOS with Xcode only; .github/workflows/ios-look.yml runs it).
# Usage: bash scripts/ios_look.sh [path ...]     pictures land in ios-look/
# ONLY="freeze" bash scripts/ios_look.sh         just the scenes that begin with these words (ios_scenes.mjs)
# The site is built for a rooms server on this machine (VITE_ROOMS_URL), so nothing here reaches the real one.
# After the pages comes an online table: made-up people sit round it (fake_table.mjs), the host turns it and
# starts a game, and it is filmed (table.mp4).
set -u
cd "$(dirname "$0")/.."
OUT=ios-look; mkdir -p "$OUT"
PAGES=("$@")
# (the wheel's ?c= is its own classic wheel: a link of the game's own opens the game itself, with nobody at the table yet)
[ ${#PAGES[@]} -eq 0 ] && PAGES=(/ /g/kings-game /tools /wish /me /g/truth-or-dare/play /g/undercover/play /g/kings-game/play /g/seven-eight-nine/play /g/name-that-tune/play '/g/wheel-of-fate/play?c=WzEsIiIsW1sic2lwIl0sWyJmdWxsIl0sWyJwaWNrIl0sWyJuZWlnaGJvcnMiXSxbImFsbCJdLFsic2FmZSJdLFsidHJ1dGgiXSxbImRhcmUiXSxbInR3byJdLFsiYWdhaW4iXV1d')

npx vite preview --host 127.0.0.1 --port 4173 --strictPort > "$OUT/server.log" 2>&1 &
SERVER=$!
npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1 > "$OUT/rooms.log" 2>&1 &
ROOMS=$!
trap 'kill $SERVER $ROOMS $PEOPLE 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
PEOPLE=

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
if [ -z "${ONLY:-}" ]; then
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/home.mp4" & FILM=$!
sleep 3
i=0
for page in "${PAGES[@]}"; do
  xcrun simctl openurl "$ID" "http://127.0.0.1:4173$page"
  if [ $i -eq 0 ]; then
    for s in 1 2 3; do sleep 1.5; xcrun simctl io "$ID" screenshot "$OUT/00-arriving-$s.png" > /dev/null 2>&1; done
    sleep 4; kill -INT $FILM; wait $FILM 2>/dev/null
  else sleep 6; fi
  # (named without what's after a ?: GitHub keeps no file with one in its name)
  xcrun simctl io "$ID" screenshot "$OUT/$(printf %02d $i)$(echo "${page%%\?*}" | tr / -).png" > /dev/null 2>&1
  i=$((i + 1))
done

# an online table: sit down at it as someone with a name (a page of this run's own puts one on the phone)
cat > dist/ios-sit.html <<'HTML'
<!doctype html><script>localStorage.setItem("lazysusan.name", "Steve"); localStorage.setItem("changle.dressed", "1"); location.replace("/t/KQ7B");</script>
HTML
node scripts/fake_table.mjs KQ7B 5 --play > "$OUT/people.log" 2>&1 & PEOPLE=$!
sleep 3
xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/table.mp4" & FILM=$!
sleep 2
xcrun simctl openurl "$ID" "http://127.0.0.1:4173/ios-sit.html"
for s in $(seq 1 14); do sleep 1.6; xcrun simctl io "$ID" screenshot "$OUT/table-$(printf %02d $s).png" > /dev/null 2>&1; done
kill -INT $FILM; wait $FILM 2>/dev/null
rm -f dist/ios-sit.html
fi
# games under way (ios_scenes.mjs puts a driver into this copy of the site that taps for us)
if [ $# -eq 0 ]; then
  node scripts/ios_scenes.mjs dist > "$OUT/scenes.tsv"
  while IFS=$'\t' read -r name page seconds film <&3; do
    if [ -n "$film" ]; then xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/$name.mp4" & FILM=$!; sleep 2; fi
    xcrun simctl openurl "$ID" "http://127.0.0.1:4173$page"; sleep "$seconds"
    xcrun simctl io "$ID" screenshot "$OUT/$name.png" > /dev/null 2>&1
    if [ -n "$film" ]; then kill -INT $FILM; wait $FILM 2>/dev/null; fi
  done 3< "$OUT/scenes.tsv"
fi
ls -la "$OUT"
