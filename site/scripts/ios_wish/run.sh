#!/bin/bash
# 许愿罐 with a finger, in Safari on Apple's iPhone simulator (Finger.swift). macOS with Xcode only;
# .github/workflows/wish-ios.yml runs it. The wish server is played in the page (../ios_look/wishes.js): nothing real
# is asked or told.
#   bash run.sh OUT          (in site/, built already)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); SITE=$(cd "$HERE/../.." && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); WORK=$(mktemp -d)
SUMMARY=${GITHUB_STEP_SUMMARY:-/dev/null}
trap 'pkill -P $$ 2>/dev/null; xcrun simctl shutdown all 2>/dev/null' EXIT
stamp() { echo "$(date +%T)  $*"; }

# the page of the runner's copy, with what it hears and the made-up server in front of everything
cp "$HERE/ear.js" "$SITE/dist/ios-wish-ear.js"; cp "$SITE/scripts/ios_look/wishes.js" "$SITE/dist/ios-wishes.js"
python3 - "$SITE/dist/wish.html" <<'P'
import re, sys
at = sys.argv[1]; html = open(at, encoding="utf-8").read()
if "ios-wish-ear" not in html:
    open(at, "w", encoding="utf-8").write(re.sub(r"<head[^>]*>", lambda m: m[0] + '<script src="/ios-wish-ear.js"></script><script src="/ios-wishes.js"></script>', html, count=1))
P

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
stamp "starting"
xcrun simctl boot "$ID"
node "$SITE/scripts/ios_dj/serve.mjs" 4173 "$SITE/dist" "$OUT/said.log" > "$OUT/site.log" 2>&1 &
# (打碟's Xcode project, with this finger in the place of its own)
cp -R "$SITE/scripts/ios_dj/finger" "$WORK/finger"; cp "$HERE/Finger.swift" "$WORK/finger/Finger.swift"
FINGER=(-project "$WORK/finger/Finger.xcodeproj" -scheme Finger -derivedDataPath "$WORK/built")
xcodebuild build-for-testing "${FINGER[@]}" -destination "generic/platform=iOS Simulator" ARCHS="$(uname -m)" > "$OUT/build.log" 2>&1 & BUILD=$!
xcrun simctl bootstatus "$ID" -b > /dev/null; stamp "the phone is up"
# (Safari hasn't started yet: it starts in Chinese)
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLanguages -array zh-Hans-CA en-CA
xcrun simctl spawn "$ID" defaults write "Apple Global Domain" AppleLocale -string zh_CA
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:4173/wish && break; sleep 1; done
wait $BUILD || { grep -E "error:" "$OUT/build.log" | sort -u | head -40; tail -20 "$OUT/build.log"; exit 1; }; stamp "the finger is built"
for try in 1 2 3; do
  rm -rf "$WORK/result.xcresult"
  TEST_RUNNER_PAGE="http://127.0.0.1:4173/wish" xcodebuild test-without-building "${FINGER[@]}" -destination "platform=iOS Simulator,id=$ID" -parallel-testing-enabled NO -resultBundlePath "$WORK/result.xcresult" > "$OUT/finger.log" 2>&1
  # (a slow Mac is still busy with the phone it has just started, and the test tool gives up before it has begun)
  grep -q "failed to initialize for UI testing" "$OUT/finger.log" || break
  stamp "the test tool wasn't ready"; sleep 20
done
stamp "the finger is done"
# (the test tool films as it goes: a second film, by simctl, only slowed the phone down. What it kept, by its own name)
xcrun xcresulttool export attachments --path "$WORK/result.xcresult" --output-path "$WORK/kept" > /dev/null
python3 - "$WORK/kept" "$OUT" <<'P'
import json, os, re, shutil, sys
kept, out = sys.argv[1:]
for test in json.load(open(f"{kept}/manifest.json")):
    for a in test.get("attachments", []):
        name, file = a.get("suggestedHumanReadableName") or "", a["exportedFileName"]
        if file.endswith(".mp4"): shutil.move(f"{kept}/{file}", f"{out}/film.mp4")
        elif file.endswith(".png"): shutil.move(f"{kept}/{file}", f"{out}/{re.sub(r'_[0-9]+_[0-9A-F-]{36}', '', name)}")
        elif name.startswith("App UI hierarchy"): shutil.move(f"{kept}/{file}", f"{out}/what it saw at the end.txt")
P
{ echo "**A finger in 许愿罐, on $(xcrun simctl list devices | grep "$ID" | sed 's/ (.*//;s/^ *//')**"; echo
  python3 "$HERE/judge.py" "$OUT/finger.log" "$OUT/said.log"; echo $? > "$WORK/verdict"
  echo; grep -E "error:|Test Case.*(passed|failed)" "$OUT/finger.log" | sort -u | head -20 | sed 's/^/    /'; } | tee -a "$SUMMARY"
ls -la "$OUT"
exit "$(cat "$WORK/verdict")"
