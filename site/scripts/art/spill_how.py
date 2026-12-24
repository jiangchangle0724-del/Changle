#!/usr/bin/env python3
"""端稳了's three pictures for its card (看图就会, src/games/rules/frames.ts): the game's own bowls and people on
额头便利贴's stage (spill_stage.tsx).

  python3 scripts/art/spill_how.py [address] [hold gears last] [zh en]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/spill-{hold,gears,last}.{zh,en}.webp, 1080 x 454. A picture that is live is never changed
in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
NAMES = ("hold", "gears", "last")
WANT = [a for a in ARGS if a in NAMES] or list(NAMES)
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
PIC = "/art/v1/spill/"

# 540 x 227, taken at twice that; whatever matters is within x 46 to 494 and y 40 to 187 (postit_how.py says why)
SHOTS = {
    "hold": {
        "floor": 150, "beams": [{"x": 270, "w": 300, "a": 0.46}],
        "figures": [{"c": 14, "pose": "wow", "x": 108, "foot": 197, "size": 150}, {"c": 9, "pose": "cheer", "x": 432, "foot": 197, "size": 150}],
        "things": [{"pic": PIC + "phone.webp", "x": 270, "y": 112, "w": 190}],
    },
    "gears": {
        "floor": 150, "beams": [],
        "figures": [{"c": 1, "pose": "idle", "x": 96, "foot": 198, "size": 128}, {"c": 9, "pose": "wow", "x": 360, "foot": 198, "size": 128, "flip": True}, {"c": 14, "pose": "cheer", "x": 454, "foot": 198, "size": 134}],
        "things": [{"pic": PIC + "phone.webp", "x": 186, "y": 142, "w": 92}],
        "fires": [{"gear": "slow", "x": 140, "y": 66, "size": 36, "w": 420}, {"gear": "fast", "x": 405, "y": 66, "size": 36, "w": 420}],
    },
    "last": {
        "floor": 150, "beams": [{"x": 380, "w": 250, "a": 0.6}],
        "figures": [{"c": 1, "pose": "wow", "x": 84, "foot": 194, "size": 108, "dark": 0.25}, {"c": 9, "pose": "cheer", "x": 330, "foot": 198, "size": 156}],
        "things": [{"pic": PIC + "over.webp", "x": 184, "y": 134, "w": 124}, {"pic": PIC + "gold.webp", "x": 440, "y": 106, "w": 104}, {"pic": PIC + "calm.webp", "x": 440, "y": 104, "w": 62}],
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
                page.evaluate("async ([shot, zh]) => { const m = await import('/scripts/art/spill_stage.tsx'); await m.drawSpill(shot, zh); }", [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 540, "height": 227}))).convert("RGB")
                to = os.path.join(OUT, f"spill-{name}.{lang}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
