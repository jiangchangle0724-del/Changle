#!/usr/bin/env python3
"""接头暗号's three pictures for its card (看图就会, src/games/rules/frames.ts): the game's own windows and people on
额头便利贴's stage (passphrase_stage.tsx); and `link`, what a chat shows with a link to it: public/og/passphrase.jpg, 1200 x 630,
the building with the name of the game over it (WeChat shows only the square in the middle).

  python3 scripts/art/passphrase_how.py [address] [eyes word knock link] [zh en]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/passphrase-{eyes,word,knock}.{zh,en}.webp, 1080 x 454. A picture that is live is never changed
in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if a in ("eyes", "word", "knock", "link")] or ["eyes", "word", "knock"]
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")

# 540 x 227, taken at twice that; whatever matters is within x 46 to 494 and y 40 to 187 (postit_how.py says why)
WORDS = ["仙人掌|Cactus", "灯塔|Anchor", "雨伞|Honey", "钢琴|Ghost", "珍珠|Shell", "螃蟹|Pearl"]
KEY = ["civil", "red", "blue", "killer", "red", "red"]
BEAM = [{"x": 270, "w": 280, "a": 0.42}]
SHOTS = {
    # the captain has the key, the others look the other way
    "eyes": {
        "floor": 150, "beams": BEAM,
        "figures": [{"c": 14, "pose": "wow", "x": 118, "foot": 196, "size": 158}],
        "cards": [{"x": 340, "y": 36, "w": 290, "cols": 3, "tall": 62, "words": WORDS, "keyed": KEY}],
    },
    # one word and one number
    "word": {
        "floor": 150, "beams": BEAM,
        "figures": [
            {"c": 14, "pose": "cheer", "x": 112, "foot": 197, "size": 160},
            {"c": 9, "pose": "idle", "x": 362, "foot": 192, "size": 128, "dark": 0.06},
            {"c": 1, "pose": "wow", "x": 446, "foot": 197, "size": 134, "dark": 0.06},
        ],
        "cards": [],
        "clue": {"x": 262, "y": 70, "size": 31, "say": "海边|Beach", "n": 3},
    },
    # over they go: theirs, theirs, and the one nobody wants
    "knock": {
        "floor": 150, "beams": BEAM,
        "figures": [{"c": 9, "pose": "cheer", "x": 112, "foot": 197, "size": 156}],
        "cards": [{"x": 340, "y": 36, "w": 290, "cols": 3, "tall": 62, "words": WORDS, "shown": [None, "red", None, "killer", "red", None]}],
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
                if name == "link":
                    if lang != LANGS[0]:
                        continue
                    page.evaluate("async () => { const m = await import('/scripts/art/passphrase_stage.tsx'); await m.drawLink(); }")
                    page.wait_for_timeout(400)
                    im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 1200, "height": 630}))).convert("RGB").resize((1200, 630), Image.LANCZOS)
                    to = os.path.join(os.environ.get("DRAFT") or os.path.join(OUT, "../../../og"), "passphrase.jpg")
                    im.save(to, quality=86, optimize=True, progressive=True, subsampling=0)
                    print(name, os.path.getsize(to) // 1024, "KB", flush=True)
                    continue
                page.evaluate("async ([shot, zh]) => { const m = await import('/scripts/art/passphrase_stage.tsx'); await m.drawPass(shot, zh); }", [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 540, "height": 227}))).convert("RGB")
                to = os.path.join(OUT, f"passphrase-{name}.{lang}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
