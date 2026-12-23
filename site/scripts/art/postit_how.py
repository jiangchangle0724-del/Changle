#!/usr/bin/env python3
"""额头便利贴's pictures for its card (看图就会, src/games/rules/frames.ts), and the one its link carries when
somebody shares it: the game's own people, paper and marker pen on a stage (postit_stage.tsx).

  python3 scripts/art/postit_how.py [address] [wear clue last link] [zh en]     the site must be running (npm run dev); Playwright, Pillow and imagequant here

Writes public/art/v1/how/postit-wear.{zh,en}.webp, postit-clue.{zh,en}.webp, postit-last.webp and
postit-last-dry.webp (for a table with its own penalty: nobody drinks), 1080 x 454, and public/og/post-it.png,
1200 x 630. A picture that is live is never changed in place (docs/ART.md): give the new one a new name. The
link's picture may be. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if a in ("wear", "clue", "last", "last-dry", "link")] or ["wear", "clue", "last", "last-dry", "link"]
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

# 540 x 227, taken at twice that. A narrow phone shows only the middle five sixths (x 46 to 494), a wide card (a
# computer, a phone on its side) only the middle two thirds of its height (y 40 to 187): whatever matters is in both
FLOOR = 150
last = lambda pose: {
    "floor": FLOOR,
    "beams": [{"x": 270, "w": 230, "a": 0.5}],
    "figures": [
        {"c": 1, "pose": "cheer", "x": 146, "foot": 188, "size": 150, "paper": "lemon", "pile": 3, "dark": 0.04},
        {"c": 0, "pose": "cheer", "x": 270, "foot": 197, "size": 160, "paper": "lemon", "pile": 5, "crown": True},
        {"c": 4, "pose": pose, "x": 396, "foot": 191, "size": 156, "paper": "lemon", "pile": 1},
    ],
}
SHOTS = {
    # everybody can read it but the one who wears it
    "wear": {
        "floor": FLOOR,
        "beams": [{"x": 270, "w": 270, "a": 0.5}],
        "figures": [
            {"c": 1, "pose": "cheer", "x": 126, "foot": 186, "size": 146, "lean": -5, "dark": 0.1},
            {"c": 4, "pose": "cheer", "x": 416, "foot": 186, "size": 146, "lean": 5, "dark": 0.1},
            {"c": 0, "x": 270, "foot": 205, "size": 228, "paper": "lemon", "note": "孙悟空|Monkey King"},
        ],
        "bubbles": [{"x": 402, "y": 63, "size": 21, "say": "我是谁？|Who am I?", "to": [322, 100], "off": -36}],
    },
    # one phone: held to the forehead, and the others give clues
    "clue": {
        "floor": FLOOR,
        "beams": [{"x": 270, "w": 270, "a": 0.5}],
        "figures": [
            {"c": 9, "pose": "idle", "x": 120, "foot": 190, "size": 144, "lean": -9, "dark": 0.05},
            {"c": 2, "pose": "cheer", "x": 420, "foot": 190, "size": 146, "dark": 0.05},
            {"c": 0, "x": 270, "foot": 205, "size": 226, "paper": "lime", "phone": "企鹅|Penguin"},
        ],
        "bubbles": [
            {"x": 116, "y": 63, "size": 19, "say": "不会飞！|Can't fly!", "to": [116, 110], "turn": -3},
            {"x": 424, "y": 60, "size": 19, "say": "住南极！|Loves ice!", "to": [424, 108], "turn": 3},
        ],
    },
    "last": last("drink"),
    "last-dry": last("wow"),
}
# 1200 x 630, one for both languages; some chat apps show only the middle 630 of it
LINK = {
    "w": 1200, "h": 630, "floor": 440, "title": {"y": 40, "size": 104},
    "beams": [{"x": 600, "w": 640, "a": 0.5}, {"x": 210, "w": 360, "a": 0.24, "lean": -9}, {"x": 990, "w": 360, "a": 0.24, "lean": 9}],
    "figures": [
        {"c": 4, "x": 316, "foot": 556, "size": 372, "paper": "aqua", "note": "火锅|Hot pot", "lean": -3, "dark": 0.06},
        {"c": 1, "x": 884, "foot": 556, "size": 372, "paper": "pink", "note": "企鹅|Penguin", "lean": 3, "dark": 0.06},
        {"c": 0, "x": 600, "foot": 592, "size": 470, "paper": "lemon", "note": "孙悟空|Monkey King"},
    ],
    "loose": [
        {"paper": "lime", "x": 92, "y": 200, "size": 120, "turn": -16, "tilt": 24, "blur": 1.5},
        {"paper": "lemon", "x": 1112, "y": 236, "size": 132, "turn": 14, "tilt": -26, "blur": 1.5},
        {"paper": "lilac", "x": 1168, "y": 560, "size": 230, "turn": -12, "tilt": -20, "blur": 7},
        {"paper": "peach", "x": 26, "y": 580, "size": 220, "turn": 18, "tilt": 22, "blur": 7},
    ],
}


def open_game(browser, lang, dpr):
    page = browser.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s)" % json.dumps(json.dumps(settings)))
    page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
    page.goto(f"{BASE}/g/post-it/play", wait_until="networkidle")
    page.wait_for_selector(".pi-shelf")
    page.evaluate("(g) => { document.documentElement.lang = g; }", "zh-CN" if lang == "zh" else "en")
    return page


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")


DRAW = "async ([shot, zh]) => { const m = await import('/scripts/art/postit_stage.tsx'); await m.draw(shot, zh); }"

if __name__ == "__main__":
    out = os.environ.get("DRAFT")
    with sync_playwright() as p:
        b = p.chromium.launch()
        for lang in LANGS:
            page = open_game(b, lang, 2)
            for name in (n for n in WANT if n in SHOTS):
                words = "note" in json.dumps(SHOTS[name]) or "phone" in json.dumps(SHOTS[name])
                if not words and lang != LANGS[0]:
                    continue
                page.evaluate(DRAW, [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = take(page, 540, 227)
                to = os.path.join(out or HOW, f"postit-{name}{'.' + lang if words else ''}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        if "link" in WANT:
            page = open_game(b, "zh", 2)
            page.evaluate(DRAW, [LINK, True])
            im = take(page, LINK["w"], LINK["h"]).resize((LINK["w"], LINK["h"]), Image.LANCZOS)
            # (WeChat and iMessage fetch it before they show the link: a palette keeps it small)
            to = os.path.join(out or os.path.join(PUBLIC, "og"), "post-it.png")
            imagequant.quantize_pil_image(im.convert("RGBA"), dithering_level=1.0, max_colors=256, min_quality=0, max_quality=100).save(to, optimize=True)
            print("link", os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
