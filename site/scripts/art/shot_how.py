#!/usr/bin/env python3
"""追着镜头跑's three pictures for its card (看图就会, src/games/rules/frames.ts): the players in its poses and its 团子 on
额头便利贴's stage (shot_stage.tsx).

  python3 scripts/art/shot_how.py [address] [line run in] [zh en]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/shot-{line,run,in}.{zh,en}.webp, 1080 x 454. A picture that is live is never changed
in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
NAMES = ("line", "run", "in")
WANT = [a for a in ARGS if a in NAMES] or list(NAMES)
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
PIC = "/art/v1/shot/"

# 540 x 227, taken at twice that; whatever matters is within x 46 to 494 and y 40 to 187 (postit_how.py says why)
SHOTS = {
    "line": {
        "floor": 150, "beams": [{"x": 270, "w": 280, "a": 0.55}],
        "figures": [{"c": 3, "pose": "cheer", "x": 80, "foot": 198, "size": 122}, {"c": 8, "pose": "wow", "x": 462, "foot": 198, "size": 122, "flip": True}],
        "sheet": {"x": 270, "y": 44, "w": 256, "h": 132, "poses": [{"pose": 5, "c": 4, "h": "flower"}, {"pose": 6, "c": 9, "h": "beanie"}, {"pose": 25, "c": 10, "h": "sprout"}], "pick": 1},
    },
    "run": {
        "floor": 150, "beams": [{"x": 330, "w": 300, "a": 0.55}],
        "figures": [{"c": 3, "pose": "cheer", "x": 92, "foot": 198, "size": 126}, {"c": 6, "pose": "cheer", "x": 196, "foot": 202, "size": 126}],
        "dashes": [{"x": 22, "y": 170, "w": 24}, {"x": 12, "y": 188, "w": 34}],
        "things": [{"pic": "/art/v1/hero/shot.webp", "x": 376, "y": 108, "w": 216}],
    },
    "in": {
        "floor": 150, "beams": [{"x": 270, "w": 320, "a": 0.6}],
        "figures": [],
        "things": [{"pic": PIC + "squad.webp", "x": 158, "y": 108, "w": 190}, {"pic": PIC + "gone.webp", "x": 380, "y": 112, "w": 200}],
        "said": [{"zh": "全队 +3", "en": "ALL IN! +3", "x": 158, "y": 172, "size": 22, "gel": "lemon"}, {"zh": "少一个", "en": "ONE SHORT", "x": 380, "y": 172, "size": 22, "gel": "coral"}],
    },
}

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch()
        for lang in LANGS:
            page = b.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=2, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
            settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []}
            page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s)" % json.dumps(json.dumps(settings)))
            page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
            page.goto(f"{BASE}/g/passphrase/play", wait_until="networkidle")
            page.evaluate("(g) => { document.documentElement.lang = g; }", "zh-CN" if lang == "zh" else "en")
            for name in WANT:
                page.evaluate("async ([shot, zh]) => { const m = await import('/scripts/art/shot_stage.tsx'); await m.drawShot(shot, zh); }", [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 540, "height": 227}))).convert("RGB")
                to = os.path.join(OUT, f"shot-{name}.{lang}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
