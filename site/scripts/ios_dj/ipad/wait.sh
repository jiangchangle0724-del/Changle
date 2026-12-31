#!/bin/bash
# The walk (run.sh) runs in the background: waits for it, SECS at most, and says how far it is. The workflow sends what's
# there on after each of these.    bash wait.sh SECS
end=$((SECONDS + $1))
while kill -0 "$(cat walk.pid)" 2>/dev/null && [ $SECONDS -lt $end ]; do sleep 5; done
kill -0 "$(cat walk.pid)" 2>/dev/null && echo "still walking" || echo "through"
tail -5 dj-ipad/run.log; grep -E '"page":|"step"' dj-ipad/said.log 2>/dev/null | tail -25; tail -9 dj-ipad/load.log
[ -s dj-ipad/summary.md ] && ! [ -e walk.told ] && cat dj-ipad/summary.md >> "${GITHUB_STEP_SUMMARY:-/dev/null}" && touch walk.told
exit 0
