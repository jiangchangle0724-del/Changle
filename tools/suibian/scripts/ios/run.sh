#!/bin/bash
# 随便 in Safari on Apple's iPhone simulator, going through itself (drive.js): how smooth each step is, with
# pictures and a film. macOS with Xcode only; .github/workflows/suibian-ios.yml runs it, for two versions, so
# there's a before and an after from the same machine.
# Usage: bash run.sh OUT name folder [name folder ...]     a folder is a checkout's tools/suibian, npm ci done
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"; OUT=$(cd "$1" && pwd); shift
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

n=0
while [ $# -ge 2 ]; do
  name=$1; dir=$2; shift 2; n=$((n + 1))
  server=$((8787 + n)); page=$((8890 + n)); report="$OUT/$name.json"
  (cd "$dir" && WRANGLER_SEND_METRICS=false exec npx wrangler dev --port $server --inspector-port $((9229 + n)) --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --var SESSION_SECRET:test-secret --var GOOGLE_CLIENT_ID:test --var GOOGLE_CLIENT_SECRET:test --var GUEST_TABLES_A_DAY:1000 --persist-to "$OUT/state-$name") > "$OUT/$name-server.log" 2>&1 &
  curl -s --retry 60 --retry-connrefused --retry-delay 1 -o /dev/null "http://127.0.0.1:$server/eat/"
  node "$HERE/proxy.mjs" $page $server "$report" > "$OUT/$name-proxy.log" 2>&1 &
  curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null "http://127.0.0.1:$page/eat/"
  # Safari's first start shows its own welcome; get that over with on a blank page
  if [ $n -eq 1 ]; then xcrun simctl openurl "$ID" "http://127.0.0.1:$page/eat/icon.svg"; sleep 25; fi
  xcrun simctl openurl "$ID" "http://127.0.0.1:$page/eat/?drive=1"
  xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/$name.mp4" & film=$!
  for i in $(seq 1 90); do [ -s "$report" ] && break; xcrun simctl io "$ID" screenshot "$OUT/$name-$(printf %02d $i).png" > /dev/null 2>&1; sleep 0.8; done
  kill -INT $film; wait $film 2>/dev/null
  mv "$report" "$OUT/$name-filmed.json" 2>/dev/null
  # Then for the numbers, with nothing else going on: three rounds, the middle one of each step.
  xcrun simctl openurl "$ID" "http://127.0.0.1:$page/eat/?drive=3"
  for i in $(seq 1 300); do [ -s "$report" ] && break; sleep 1; done
done
rm -rf "$OUT"/state-*
python3 - "$OUT" <<'P'
import glob, json, os, sys
out = sys.argv[1]
runs = {os.path.basename(p)[:-5]: json.load(open(p)) for p in sorted(glob.glob(f"{out}/*.json"), key=os.path.getmtime) if not p.endswith("-filmed.json")}
lines = []
for name, r in runs.items(): lines.append(f"{name}: {r['agent']} {r['screen']} {'; '.join(r['errors']) or 'no errors'}")
steps = list(dict.fromkeys(s for r in runs.values() for s in r["steps"]))
lines += ["", "| ms the screen stood still (longest wait for a frame) | " + " | ".join(runs) + " |", "|---|" + "---|" * len(runs)]
for s in steps: lines.append(f"| {s} | " + " | ".join(f"{r['steps'][s]['still']} ({r['steps'][s]['max']})" if s in r["steps"] else "–" for r in runs.values()) + " |")
text = "\n".join(lines)
print(text)
if os.environ.get("GITHUB_STEP_SUMMARY"): open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(text + "\n")
P
ls "$OUT" | head -80
