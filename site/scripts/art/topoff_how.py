#!/usr/bin/env python3
"""顶住了's three pictures for its card (看图就会, src/games/rules/frames.ts): the game's own 团子, glass and tubs on
额头便利贴's stage (topoff_stage.tsx).

  python3 scripts/art/topoff_how.py [address] [lie walk tubs] [zh en]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/topoff-{lie,walk,tubs}.{zh,en}.webp, 1080 x 454. A picture that is live is never changed
in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
NAMES = ("lie", "walk", "tubs")
WANT = [a for a in ARGS if a in NAMES] or list(NAMES)
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
PIC = "/art/v1/topoff/"

# 540 x 227, taken at twice that; whatever matters is within x 46 to 494 and y 40 to 187 (postit_how.py says why)
SHOTS = {
    "lie": {
        "floor": 140, "beams": [{"x": 262, "w": 320, "a": 0.5}],
        "figures": [{"c": 9, "pose": "cheer", "x": 440, "foot": 197, "size": 138}],
        "things": [{"pic": PIC + "lie.webp", "x": 250, "y": 118, "w": 232}],
    },
    "walk": {
        "floor": 150, "beams": [{"x": 270, "w": 260, "a": 0.55}],
        "figures": [{"c": 14, "pose": "wow", "x": 104, "foot": 198, "size": 132}, {"c": 9, "pose": "wow", "x": 440, "foot": 198, "size": 132, "flip": True}],
        "things": [{"pic": PIC + "carry.webp", "x": 270, "y": 112, "w": 200}],
        "up": {"x": 376, "y": 62, "size": 30},
    },
    "tubs": {
        "floor": 150, "beams": [{"x": 366, "w": 230, "a": 0.6}],
        "figures": [{"c": 1, "pose": "wow", "x": 88, "foot": 196, "size": 116, "dark": 0.2}, {"c": 9, "pose": "cheer", "x": 462, "foot": 198, "size": 140}],
        "things": [], "tubs": {"x": 268, "y": 58, "w": 282, "pink": 34, "mint": 78},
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
                page.evaluate("async ([shot, zh]) => { const m = await import('/scripts/art/topoff_stage.tsx'); await m.drawTopoff(shot, zh); }", [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 540, "height": 227}))).convert("RGB")
                to = os.path.join(OUT, f"topoff-{name}.{lang}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
