#!/bin/bash
# The app as it's used on an iPhone, with a real finger on the glass: the plays beside this, by the finger that the whole site
# shares (site/scripts/ios_touch.mjs, which says what a play may do). A test shop on a server of its own, and everything asked
# for through proxy.mjs, which puts the finger's script in each page. .github/workflows/tuan-ios.yml runs it on a Mac; anywhere
# else Playwright's WebKit stands in for the phone (PLAYWRIGHT=<where it is>), to try a play out first.
#   bash scripts/ios/hand.sh app …          (in tools/tuan, `npm ci` done; pictures and what it said in site/ios-touch)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); TUAN=$(cd "$HERE/../.." && pwd); SITE=$(cd "$TUAN/../../site" && pwd)
STATE=$(mktemp -d); WORK=$(mktemp -d)
trap 'pkill -P $$ 2>/dev/null' EXIT
cd "$TUAN"
WRANGLER_SEND_METRICS=false CI=1 npx wrangler dev -c wrangler.jsonc -c tests/rooms/wrangler.jsonc --port 8793 --ip 127.0.0.1 --persist-to "$STATE" > "$WORK/server.log" 2>&1 &
for one in seed proxy; do npx esbuild "scripts/ios/$one.mjs" --bundle --platform=node --format=esm --log-level=error --outfile="$WORK/$one.mjs"; done
for i in $(seq 1 300); do curl -s -o /dev/null http://127.0.0.1:8793/tuan/ && break; sleep 1; done
node "$WORK/seed.mjs" http://127.0.0.1:8793 > "$WORK/made.txt" || { cat "$WORK/made.txt"; tail -20 "$WORK/server.log"; exit 1; }
# (the finger's own page is all there is in its folder, and the app's icon)
mkdir -p "$WORK/dist"; echo '<!doctype html><head></head><title>.</title>' > "$WORK/dist/ear.html"; cp src/client/icons/my-touch-icon.png "$WORK/dist/icon-180.png"
node "$WORK/proxy.mjs" 8861 8793 "$WORK/asked.log" http://127.0.0.1:4173/ear.html &
cd "$SITE"
MADE=$(tail -1 "$WORK/made.txt") HAND=finger DIST="$WORK/dist" PLAYS="$HERE/plays" BEHIND=http://127.0.0.1:8861 CLIP="温村好物商家 /tuan/my" PATIENCE="${PATIENCE:-2}" node scripts/ios_touch.mjs "$@"
RIGHT=$?
cp "$WORK/asked.log" "$WORK/server.log" ios-touch/ 2>/dev/null
exit $RIGHT
