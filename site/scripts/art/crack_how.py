#!/usr/bin/env python3
"""憋住别笑's three pictures for its card (看图就会, src/games/rules/frames.ts): the game's own dumplings and people
on 额头便利贴's stage (crack_stage.tsx).

  python3 scripts/art/crack_how.py [address] [sit tease gone] [zh en]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/crack-{sit,tease,gone}.{zh,en}.webp, 1080 x 454. A picture that is live is never changed
in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
NAMES = ("sit", "tease", "gone")
WANT = [a for a in ARGS if a in NAMES] or list(NAMES)
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
PIC = "/art/v1/crack/"

# 540 x 227, taken at twice that; whatever matters is within x 46 to 494 and y 40 to 187 (postit_how.py says why)
SHOTS = {
    "sit": {
        "floor": 150, "beams": [{"x": 270, "w": 340, "a": 0.5}],
        "figures": [],
        "things": [{"pic": PIC + "calm.webp", "x": 128, "y": 122, "w": 134}, {"pic": PIC + "phone.webp", "x": 270, "y": 112, "w": 158}, {"pic": PIC + "strain.webp", "x": 412, "y": 122, "w": 134}],
    },
    "tease": {
        "floor": 150, "beams": [{"x": 400, "w": 260, "a": 0.4}],
        "figures": [{"c": 14, "pose": "cheer", "x": 96, "foot": 198, "size": 138}, {"c": 9, "pose": "wow", "x": 214, "foot": 198, "size": 138}],
        "things": [{"pic": PIC + "strain.webp", "x": 352, "y": 144, "w": 126}, {"pic": PIC + "calm.webp", "x": 456, "y": 152, "w": 108}],
        "says": {"zh": "用播音腔念外卖订单", "en": "Read a takeout order like the evening news", "x": 160, "y": 38, "w": 270},
    },
    "gone": {
        "floor": 150, "beams": [{"x": 390, "w": 260, "a": 0.6}],
        "figures": [],
        "things": [{"pic": PIC + "burst.webp", "x": 156, "y": 118, "w": 172}, {"pic": PIC + "stone.webp", "x": 388, "y": 106, "w": 168}],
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
                page.evaluate("async ([shot, zh]) => { const m = await import('/scripts/art/crack_stage.tsx'); await m.drawCrack(shot, zh); }", [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 540, "height": 227}))).convert("RGB")
                to = os.path.join(OUT, f"crack-{name}.{lang}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
