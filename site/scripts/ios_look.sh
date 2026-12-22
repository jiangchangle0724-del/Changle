#!/bin/bash
# The built site in Apple's iPhone simulator (macOS with Xcode only; .github/workflows/ios-look.yml runs it).
# Usage: bash scripts/ios_look.sh [path ...]     pictures land in ios-look/
# ONLY="freeze" bash scripts/ios_look.sh         just the scenes that begin with these words (ios_scenes.mjs)
set -u
cd "$(dirname "$0")/.."
OUT=ios-look; mkdir -p "$OUT"

# Every call to the simulator has so long, and is then let go. One that never answers (a Mac with too much
# to do, a page that holds Safari up) used to hold the run till GitHub ended it, and every picture with it.
# What was given up on is in log.txt, with what Safari had to say about it.
log() { echo "$(date +%H:%M:%S) $*" | tee -a "$OUT/log.txt"; }
within() { # within SECONDS COMMAND...
  local s=$1 p w r; shift
  "$@" & p=$!
  ( sleep "$s"; kill -9 "$p" ) > /dev/null 2>&1 & w=$!
  wait "$p" 2>/dev/null; r=$?
  kill "$w" 2>/dev/null; wait "$w" 2>/dev/null
  [ $r -eq 137 ] && log "gave up after ${s}s: $*"
  return $r
}
film() { xcrun simctl io "$ID" recordVideo --codec h264 --force "$1" > /dev/null 2>&1 & FILM=$!; }
cut_film() {
  local i=0
  kill -INT "$FILM" 2>/dev/null
  while kill -0 "$FILM" 2>/dev/null && [ $i -lt 40 ]; do sleep 0.5; i=$((i + 1)); done
  kill -9 "$FILM" 2>/dev/null && log "a film that wouldn't stop"
  wait "$FILM" 2>/dev/null
}
# a page, so many seconds, its picture; Safari starts afresh when it couldn't give one
look() { # look NAME PATH SECONDS
  within 40 xcrun simctl openurl "$ID" "http://127.0.0.1:4173$2"; sleep "$3"
  if within 40 xcrun simctl io "$ID" screenshot "$OUT/$1.png" > /dev/null 2>&1; then log "$1"; return; fi
  log "no picture of $1"
  within 40 xcrun simctl spawn "$ID" log show --last 2m --style compact --predicate 'process CONTAINS "Safari" OR process CONTAINS "WebKit"' > "$OUT/$1.txt" 2>&1
  tail -400 "$OUT/$1.txt" > "$OUT/$1.log"; rm -f "$OUT/$1.txt"
  within 20 xcrun simctl terminate "$ID" com.apple.mobilesafari
}
PAGES=("$@")
# (the wheel's ?c= is its own classic wheel: a link of the game's own opens the game itself, with nobody at the table yet)
[ ${#PAGES[@]} -eq 0 ] && PAGES=(/ /g/kings-game /tools /wish /me /g/truth-or-dare/play /g/undercover/play /g/kings-game/play /g/seven-eight-nine/play /g/name-that-tune/play '/g/wheel-of-fate/play?c=WzEsIiIsW1sic2lwIl0sWyJmdWxsIl0sWyJwaWNrIl0sWyJuZWlnaGJvcnMiXSxbImFsbCJdLFsic2FmZSJdLFsidHJ1dGgiXSxbImRhcmUiXSxbInR3byJdLFsiYWdhaW4iXV1d')

npx vite preview --host 127.0.0.1 --port 4173 --strictPort > "$OUT/server.log" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; within 30 xcrun simctl shutdown all 2>/dev/null; cp ~/Library/Logs/DiagnosticReports/*WebKit* "$OUT/" 2>/dev/null' EXIT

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
log "simulator $ID"
within 60 xcrun simctl boot "$ID"; within 400 xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 2>/dev/null
# the site opens in the phone's language: Chinese first, as most of its visitors have it
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
within 60 xcrun simctl shutdown "$ID"; within 60 xcrun simctl boot "$ID"; within 400 xcrun simctl bootstatus "$ID" -b > /dev/null
log "it's up"
curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:4173/

# Safari's first start shows its own welcome; get that over with on a blank page
within 60 xcrun simctl openurl "$ID" "http://127.0.0.1:4173/robots.txt"; sleep 25
if [ -z "${ONLY:-}" ]; then
film "$OUT/home.mp4"
sleep 3
i=0
for page in "${PAGES[@]}"; do
  # (named without what's after a ?: GitHub keeps no file with one in its name)
  name="$(printf %02d $i)$(echo "${page%%\?*}" | tr / -)"
  if [ $i -eq 0 ]; then
    within 40 xcrun simctl openurl "$ID" "http://127.0.0.1:4173$page"
    for s in 1 2 3; do sleep 1.5; within 20 xcrun simctl io "$ID" screenshot "$OUT/00-arriving-$s.png" > /dev/null 2>&1; done
    sleep 4; cut_film
    within 40 xcrun simctl io "$ID" screenshot "$OUT/$name.png" > /dev/null 2>&1
  else look "$name" "$page" 6; fi
  i=$((i + 1))
done
fi
# games under way (ios_scenes.mjs puts a driver into this copy of the site that taps for us)
if [ $# -eq 0 ]; then
  node scripts/ios_scenes.mjs dist > "$OUT/scenes.tsv"
  while IFS=$'\t' read -r name page seconds film <&3; do
    # (the run has 30 minutes, npm's part of them, and what isn't handed in by then is lost)
    if [ $SECONDS -gt 1380 ]; then log "no time left for $name"; continue; fi
    if [ -n "$film" ]; then film "$OUT/$name.mp4"; sleep 2; fi
    look "$name" "$page" "$seconds"
    if [ -n "$film" ]; then cut_film; fi
  done 3< "$OUT/scenes.tsv"
fi
ls -la "$OUT"
