#!/bin/bash
# Pages turned on an iPhone's Safari in Apple's simulator, filmed (finger/Finger.swift), on made-up shops (turns-seed.mjs).
#   bash turns.sh OUT
set -u
HERE=$(cd "$(dirname "$0")" && pwd); TUAN=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd)
WORK=$(mktemp -d); STATE=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }
XCODE=$(ls -d /Applications/Xcode_*.app 2>/dev/null | grep -viE "beta|candidate" | sort -V | tail -1)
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
stamp "starting"
# (the site's own sign-in server isn't asked from here)
echo "127.0.0.1 changle.test rooms.changle.ca" | sudo tee -a /etc/hosts > /dev/null
xcrun simctl boot "$ID"
cd "$TUAN"
[ -d node_modules ] || npm ci --no-audit --no-fund > "$OUT/npm.log" 2>&1
WRANGLER_SEND_METRICS=false CI=1 npx wrangler dev -c wrangler.jsonc -c tests/rooms/wrangler.jsonc --port 8793 --ip 127.0.0.1 --persist-to "$STATE" > "$OUT/server.log" 2>&1 &
for one in turns-seed live; do npx esbuild "scripts/ios/$one.mjs" --bundle --platform=node --format=esm --log-level=error --outfile="$WORK/$one.mjs"; done
FINGER=(-project "$HERE/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
(cd "$WORK" && openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.pem -days 30 -subj "/CN=Turns CA" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" &&
  openssl req -newkey rsa:2048 -nodes -keyout own.key -out own.csr -subj "/CN=changle.test" &&
  printf 'subjectAltName=DNS:changle.test\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n' > own.ext &&
  openssl x509 -req -in own.csr -CA ca.pem -CAkey ca.key -CAcreateserial -out own.pem -days 30 -extfile own.ext) 2>&1 | tail -3
for i in $(seq 1 300); do curl -s -o /dev/null http://127.0.0.1:8793/tuan/ && break; sleep 1; done
node "$WORK/turns-seed.mjs" http://127.0.0.1:8793 "$HERE/pics" || { tail -20 "$OUT/server.log"; exit 1; }
node "$WORK/live.mjs" 8799 8793 "$OUT/pages.log" "$WORK/own.key" "$WORK/own.pem" > "$OUT/live.log" 2>&1 &
python3 "$HERE/swipe-server.py" "$HERE/swipe.html" "$OUT/plain.log" "$WORK/own.key" "$WORK/own.pem" &
sleep 2; curl -s --cacert "$WORK/ca.pem" -o /dev/null -w "the pages answer %{http_code} in %{time_total}s\n" https://changle.test:8799/tuan/
for one in / /cart /me /s/cloud /my /my/orders /my/goods /my/shop; do curl -s --cacert "$WORK/ca.pem" -o /dev/null -m 60 "https://changle.test:8799/tuan$one"; done
xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl keychain "$ID" add-root-cert "$WORK/ca.pem"
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
xcrun simctl shutdown "$ID"; xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
xcrun simctl io "$ID" recordVideo --codec=h264 --mask=ignored --force "$OUT/turns.mp4" 2> "$OUT/film.log" & FILM=$!
for i in $(seq 1 100); do grep -q "Recording started" "$OUT/film.log" && break; sleep 0.1; done
python3 -c 'import time; print("%.3f" % time.time())' | tee "$OUT/film-began.txt"
TEST_RUNNER_PAGE="https://changle.test:8799" TEST_RUNNER_PLAIN="https://changle.test:8899" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
stamp "the finger is done"
kill -INT $FILM; wait $FILM; cat "$OUT/film.log"
{ echo "**$(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//'), $(xcodebuild -version | head -1)**"; echo
  grep -o 'TURN |.*' "$OUT/finger.log" | sed 's/^/    /'; echo
  grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sed 's/^/    /'; } | tee -a "$SUMMARY"
echo "== kept?"; cat "$OUT/plain.log"; grep -E "opened|pageshow|pageswap" "$OUT/pages.log" | cut -c1-160
ls -la "$OUT"; wc -l "$OUT/pages.log"
