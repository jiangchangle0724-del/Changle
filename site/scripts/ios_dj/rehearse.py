"""The iPhone check (run.sh) without a Mac: Playwright's phone and a made-up finger, to see that the page's own way
through it (serve.mjs, DRIVE) finds every button. What only an iPhone does (its keyboard, what it draws) isn't here.

Needs the rooms server on 8787 and the site built with VITE_ROOMS_URL=ws://127.0.0.1:4173/__rooms.
usage: python3 scripts/ios_dj/rehearse.py DIST OUT [webkit|chromium]
"""
import json, os, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

dist, out = sys.argv[1], sys.argv[2]
which = sys.argv[3] if len(sys.argv) > 3 else "webkit"
os.makedirs(out, exist_ok=True)
BAR = 62  # what stands over Safari's page on the glass
B = "http://127.0.0.1:4173"


def ask(path, what=None):
    return json.load(urllib.request.urlopen(urllib.request.Request(B + path, data=json.dumps(what or {}).encode(), method="POST"), timeout=5))


srv = subprocess.Popen(["node", os.path.join(os.path.dirname(__file__), "serve.mjs"), "4173", dist, f"{out}/said.log", f"{out}/pictures"])
try:
    time.sleep(1.5)
    with sync_playwright() as p:
        tb = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        tv = tb.new_page(viewport={"width": 1280, "height": 720})
        tv.goto(B + "/dj")
        tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=60000)
        tv.get_by_role("button", name=re.compile("开始派对|Start")).first.click()
        code = tv.url[-4:]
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
        tb.close()
finally:
    srv.terminate()
said = open(f"{out}/said.log").read()
print("\n".join(l[:230] for l in said.splitlines() if re.search(r'"step"|missing|late|error|never', l)))
