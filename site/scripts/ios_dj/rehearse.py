"""The iPhone check (run.sh) without a Mac: Playwright's phone and a made-up finger, to see that the page's own way
through it (serve.mjs, DRIVE) finds every button. What only an iPhone does (its keyboard, what it draws) isn't here.

Needs the site built with VITE_ROOMS_URL=ws://127.0.0.1:4173/__rooms.
usage (in site/): [WALK=sheets] python3 scripts/ios_dj/rehearse.py DIST OUT [webkit|chromium]
"""
import json, os, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

dist, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
which = sys.argv[3] if len(sys.argv) > 3 else "webkit"
os.makedirs(out, exist_ok=True)
BAR = 62  # what stands over Safari's page on the glass
B = "http://127.0.0.1:4173"


def ask(path, what=None):
    return json.load(urllib.request.urlopen(urllib.request.Request(B + path, data=json.dumps(what or {}).encode(), method="POST"), timeout=5))


here = os.path.dirname(os.path.abspath(__file__))
code_in = f"{out}/code"
if os.path.exists(code_in):
    os.remove(code_in)
subprocess.run(["npx", "esbuild", f"{here}/tv.mjs", "--bundle", "--platform=node", "--alias:cloudflare:workers=./tests/support/cloudflare-workers.mjs", f"--outfile={out}/tv.cjs", "--log-level=warning"], cwd=os.path.join(here, "../.."), check=True)
env = {**os.environ, "ROOMS_PORT": "8797"}
table = subprocess.Popen(["node", f"{out}/tv.cjs", "8797", code_in])
srv = subprocess.Popen(["node", f"{here}/serve.mjs", "4173", dist, f"{out}/said.log", f"{out}/pictures"], env=env)
try:
    while not os.path.exists(code_in):
        time.sleep(0.2)
    time.sleep(1)
    code = open(code_in).read()
    with sync_playwright() as p:
        b = getattr(p, which).launch()
        ctx = b.new_context(viewport={"width": 402, "height": 714}, screen={"width": 402, "height": 874}, has_touch=True, is_mobile=True, locale="zh-CN", device_scale_factor=2,
                            user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1")
        pg = ctx.new_page()
        pg.goto(f"{B}/#/r/{code}")
        end = time.time() + 240
        while time.time() < end:
            w = ask("/__next")
            if not w:
                pg.wait_for_timeout(120)
                continue
            if w["do"] == "tap":
                pg.touchscreen.tap(w["x"], w["y"] - BAR)
            elif w["do"] == "pull":
                pg.evaluate("(d) => window.scrollBy(0, d)", w["y"] - w["to"])
            elif w["do"] == "shot":
                pg.screenshot(path=f"{out}/pictures/{w['name']}.png")
            ask("/__did", {"id": w["id"]})
            if w["do"] == "end":
                break
        b.close()
finally:
    srv.terminate()
    table.terminate()
said = open(f"{out}/said.log").read()
print("\n".join(l[:230] for l in said.splitlines() if re.search(r'"step"|missing|late|error|never', l)))
