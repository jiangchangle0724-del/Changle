#!/bin/bash
# the two heads, then every suit, two at a time (one for each of the workspace's processors)
cd "$(dirname "$0")"
export PYTHONPATH=..:.
[ $# = 0 ] && "${PYTHON:-python3}" head.py | cut -c1-120
printf "%s\n" ${@:-track-g track-b pop-g jeans-g dress-g summer-g kimono-g disco-g tang-g goat-g suit-b fedora-b hoodie-b beanie-b cowboy-b beach-b waiter-b wealth-b school-g school-b senior-g drum-b} | xargs -P 2 -I{} sh -c '"${PYTHON:-python3}" build.py {} > /tmp/coach-{}.log 2>&1 || echo "failed: {}"; grep "gz points" /tmp/coach-{}.log'
