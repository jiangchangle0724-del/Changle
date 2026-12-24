#!/usr/bin/env python3
"""接得上's three pictures for its card (看图就会, src/games/rules/frames.ts): the game's own card, fuse and 团子 on
额头便利贴's stage (saynext_stage.tsx).

  python3 scripts/art/saynext_how.py [address] [say slap boom] [zh en]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/saynext-{say,slap,boom}.{zh,en}.webp, 1080 x 454. A picture that is live is never changed
in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
NAMES = ("say", "slap", "boom")
WANT = [a for a in ARGS if a in NAMES] or list(NAMES)
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
PIC = "/art/v1/saynext/"

# 540 x 227, taken at twice that; whatever matters is within x 46 to 494 and y 40 to 187 (postit_how.py says why)
SHOTS = {
    "say": {
        "floor": 150, "beams": [{"x": 270, "w": 280, "a": 0.55}],
        "figures": [{"c": 3, "pose": "cheer", "x": 92, "foot": 198, "size": 128}, {"c": 8, "pose": "wow", "x": 450, "foot": 198, "size": 124, "flip": True}],
        "card": {"x": 270, "y": 66, "w": 196, "left": 0.7, "side": "left", "zh": "一马当先", "en": "TIGER"},
        "said": [{"zh": "先见之明！", "en": "RABBIT!", "x": 128, "y": 50, "size": 23, "side": "left"}],
    },
    "slap": {
        "floor": 150, "beams": [{"x": 270, "w": 280, "a": 0.55}],
        "figures": [{"c": 3, "pose": "cheer", "x": 84, "foot": 198, "size": 116}, {"c": 8, "pose": "wow", "x": 456, "foot": 198, "size": 132, "flip": True}],
        "card": {"x": 266, "y": 78, "w": 178, "left": 0.55, "side": "right", "zh": "先见之明", "en": "RABBIT"},
        "go": {"x": 270, "y": 26, "w": 128},
    },
    "boom": {
        "floor": 150, "beams": [{"x": 270, "w": 300, "a": 0.6}],
        "figures": [{"c": 3, "pose": "cheer", "x": 96, "foot": 198, "size": 128}, {"c": 12, "pose": "cheer", "x": 446, "foot": 198, "size": 116, "flip": True}],
        "things": [{"pic": PIC + "boom.webp", "x": 270, "y": 114, "w": 212}],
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
                page.evaluate("async ([shot, zh]) => { const m = await import('/scripts/art/saynext_stage.tsx'); await m.drawSaynext(shot, zh); }", [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 540, "height": 227}))).convert("RGB")
                to = os.path.join(OUT, f"saynext-{name}.{lang}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
