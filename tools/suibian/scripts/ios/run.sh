#!/bin/bash
# 随便 in Safari on Apple's iPhone simulator, going through itself (drive.js): how smooth each step is, with a
# film. macOS with Xcode only; .github/workflows/suibian-ios.yml runs it, for two versions, so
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

# Both servers first, each asked for a page once: starting one takes the whole machine for a while.
names=(); n=0
while [ $# -ge 2 ]; do
  names+=("$1"); n=$((n + 1))
  (cd "$2" && WRANGLER_SEND_METRICS=false exec npx wrangler dev --port $((8787 + n)) --inspector-port $((9229 + n)) --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1 --var SESSION_SECRET:test-secret --var GOOGLE_CLIENT_ID:test --var GOOGLE_CLIENT_SECRET:test --var GUEST_TABLES_A_DAY:1000 --persist-to "$OUT/state-$1") > "$OUT/$1-server.log" 2>&1 &
  curl -s --retry 90 --retry-connrefused --retry-delay 1 -o /dev/null "http://127.0.0.1:$((8787 + n))/eat/"
  node "$HERE/proxy.mjs" $((8890 + n)) $((8787 + n)) "$OUT/$1-now.json" > "$OUT/$1-proxy.log" 2>&1 &
  curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null "http://127.0.0.1:$((8890 + n))/eat/"
  shift 2
done
# Safari's first start shows its own welcome; get that over with on a blank page
xcrun simctl openurl "$ID" "http://127.0.0.1:8891/eat/icon.svg"; sleep 25
# An iPhone just started indexes and updates for minutes, and the first version would pay for it: wait for quiet.
for i in $(seq 1 30); do load=$(sysctl -n vm.loadavg | awk '{ print int($2) }'); echo "load $load"; [ "$load" -lt 5 ] && break; sleep 10; done

# once ROUND NAME PORT SECONDS: the page goes through itself once; its report is kept as NAME-ROUND.json
once() {
  rm -f "$OUT/$2-now.json"
  xcrun simctl openurl "$ID" "http://127.0.0.1:$3/eat/?drive=1"
  for i in $(seq 1 "$4"); do [ -s "$OUT/$2-now.json" ] && break; sleep 1; done
  mv "$OUT/$2-now.json" "$OUT/$2-$1.json" 2>/dev/null
}
# The numbers, with nothing else going on: three rounds, and the versions take turns. The machine goes on settling
# down for half an hour, so the one measured last always looked smoother than it was.
for r in 1 2 3; do
  for k in $(seq 1 $n); do once $r "${names[$((k - 1))]}" $((8890 + k)) 150; done
done
python3 - "$OUT" "${names[@]}" <<'P'
import glob, json, os, sys
out, names = sys.argv[1], sys.argv[2:]
runs, lines = {}, []
for name in names:
    rounds = [json.load(open(p)) for p in sorted(glob.glob(f"{out}/{name}-[1-3].json"))]
    if not rounds: lines.append(f"{name}: no report"); continue
    # The middle one of each step.
    steps = {}
    for s in dict.fromkeys(s for r in rounds for s in r["steps"]):
        got = sorted((r["steps"][s] for r in rounds if s in r["steps"]), key=lambda x: x["still"])
        steps[s] = got[len(got) // 2]
    errors = sorted({e for r in rounds for e in r["errors"]})
    runs[name] = {**rounds[0], "errors": errors, "steps": steps}
    json.dump(runs[name], open(f"{out}/{name}.json", "w"), ensure_ascii=False, indent=1)
    lines.append(f"{name}: {len(rounds)} rounds, {rounds[0]['agent']} {rounds[0]['screen']} {'; '.join(errors) or 'no errors'}")
steps = list(dict.fromkeys(s for r in runs.values() for s in r["steps"]))
lines += ["", "| ms the screen stood still (longest wait for a frame) | " + " | ".join(runs) + " |", "|---|" + "---|" * len(runs)]
for s in steps: lines.append(f"| {s} | " + " | ".join(f"{r['steps'][s]['still']} ({r['steps'][s]['max']})" if s in r["steps"] else "–" for r in runs.values()) + " |")
text = "\n".join(lines)
print(text)
if os.environ.get("GITHUB_STEP_SUMMARY"): open(os.environ["GITHUB_STEP_SUMMARY"], "a").write(text + "\n")
P
# Then a film of each, once through, the newest version first in case the time runs out (its numbers are kept apart:
# filming slows it down).
for k in $(seq $n -1 1); do
  name=${names[$((k - 1))]}
  xcrun simctl io "$ID" recordVideo --codec h264 --force "$OUT/$name.mp4" & film=$!
  sleep 1; once filmed "$name" $((8890 + k)) 180
  sleep 1; kill -INT $film; wait $film 2>/dev/null
done
rm -rf "$OUT"/state-*
ls "$OUT" | head -80
