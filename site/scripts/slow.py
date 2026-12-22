"""A machine without a graphics chip draws WebGL in software (你画我猜's neon wall and street): with
several pages open nobody gets a turn, and a check times out. With SLOW=1 in the environment each page
draws only a few pictures a second, which is all a check needs.

usage: SLOW=1 python3 scripts/net_test.py draw
"""
import os

FEWER = """{ const q = new Map(); let n = 0;
  window.requestAnimationFrame = f => { const i = ++n; q.set(i, setTimeout(() => { q.delete(i); f(performance.now()); }, %d)); return i; };
  window.cancelAnimationFrame = i => { clearTimeout(q.get(i)); q.delete(i); }; }"""


def ease(page, ms=300):
    if os.environ.get("SLOW"):
        page.add_init_script(FEWER % ms)
