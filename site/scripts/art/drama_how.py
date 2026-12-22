#!/usr/bin/env python3
"""戏精大赏's pictures for its card (看图就会, src/games/rules/frames.ts), and the one its link carries when
somebody shares it: the game's own sets, curtain and paper puppets (drama_stage.tsx).

  python3 scripts/art/drama_how.py [address] [act mask caught link] [zh en]     the site must be running (npm run dev); Playwright, Pillow and imagequant here

Writes public/art/v1/how/drama-act.{zh,en}.webp, drama-mask.webp and drama-caught.{zh,en}.webp, 1080 x 454, and
public/og/drama-queens.png, 1200 x 630. Nobody drinks in any of them, so they do for a table with its own
penalty too. A picture that is live is never changed in place (docs/ART.md): give the new one a new name.
The link's picture may be.
"""
import io, json, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if a in ("act", "mask", "caught", "link")] or ["act", "mask", "caught", "link"]
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

GRAN = {"role": "奶奶", "who": "gran", "color": "#ff9cc5"}
SON = {"role": "服务员", "who": "p3", "color": "#31b9ff"}
AUNT = {"role": "厨师", "who": "mia", "color": "#ffb82e"}
BRIDE = {"role": "新娘", "who": "b2", "color": "#ff5fa2"}
GROOM = {"role": "老板", "who": "leo2", "color": "#8c86ff"}

# 540 x 227, taken at twice that. A narrow phone shows only the middle five sixths: nothing to read outside x 46 to 494
SHOTS = {
    # reading a line off the phone, and it's a soap opera
    "act": {
        "set": "scene-family-new-year-dumplings", "dark": 0.18, "down": 4, "curtain": 0.17,
        "light": {"x": 166, "foot": 172, "r": 62},
        "figures": [
            {**SON, "x": 280, "foot": 176, "h": 142, "mood": "scared", "arms": [36, 36], "dark": 0.22},
            {**AUNT, "x": 384, "foot": 176, "h": 142, "mood": "laugh", "open": True, "arms": [20, 60], "dark": 0.22},
            {**GRAN, "x": 166, "foot": 178, "h": 152, "mood": "angry", "open": True, "arms": [14, 96]},
        ],
        "line": {"y": 178, "size": 25, "who": "奶奶|Grandma", "say": "谁把我的饺子偷吃了？|Who ate my dumplings?!", "sung": 0.6},
    },
    # one of them is lying
    "mask": {
        "set": "scene-family-new-year-dumplings", "dark": 0.62, "down": 4, "curtain": 0.17,
        "light": {"x": 270, "foot": 208, "r": 84},
        "figures": [
            {**GRAN, "x": 140, "foot": 206, "h": 158, "mood": "scared", "arms": [24, 24], "dark": 0.55, "lean": -3},
            {**AUNT, "x": 400, "foot": 206, "h": 158, "mood": "scared", "arms": [24, 24], "dark": 0.55, "lean": 3},
            {**SON, "x": 270, "foot": 212, "h": 186, "mood": "sly", "arms": [30, 30], "masked": True},
        ],
    },
    # found out: tomatoes, and tomorrow's front page
    "caught": {
        "set": "scene-family-new-year-dumplings", "dark": 0.3, "down": 4, "curtain": 0.17,
        "light": {"x": 156, "foot": 210, "r": 78},
        "figures": [{**SON, "x": 156, "foot": 214, "h": 184, "mood": "scared", "arms": [122, 122]}],
        "things": [
            {"is": "splat", "x": 168, "y": 172, "size": 50, "turn": 20},
            {"is": "splat", "x": 128, "y": 92, "size": 34, "turn": -30},
            {"is": "tomato", "x": 74, "y": 66, "size": 34, "turn": -24},
            {"is": "tomato", "x": 226, "y": 44, "size": 30, "turn": 30},
            {"is": "tomato", "x": 66, "y": 146, "size": 26, "turn": 12},
            {"is": "mask", "x": 226, "y": 196, "size": 62, "turn": 24},
        ],
        "paper": {"x": 266, "y": 12, "w": 214, "turn": 4, "head": "「偷饺子的人」/当场落网！|Dumpling Thief/Caught!", "who": {**SON, "mood": "scared", "arms": [40, 40]}},
    },
}
# 1200 x 630: both languages see the same one
LINK = {
    "w": 1200, "h": 630, "set": "scene-love-who-objected", "zoom": 1.02, "down": 2, "dark": 0.32, "curtain": 0.2,
    "title": {"y": 40, "size": 124},
    "light": {"x": 600, "foot": 588, "r": 200},
    "figures": [
        {**GRAN, "x": 330, "foot": 584, "h": 332, "mood": "angry", "open": True, "arms": [14, 92]},
        {**BRIDE, "x": 872, "foot": 584, "h": 332, "mood": "cry", "arms": [40, 24]},
        {**GROOM, "x": 600, "foot": 600, "h": 392, "mood": "sly", "arms": [28, 28], "masked": True},
    ],
    "things": [
        {"is": "tomato", "x": 446, "y": 330, "size": 74, "turn": -20},
        {"is": "tomato", "x": 756, "y": 292, "size": 60, "turn": 26},
        {"is": "rose", "x": 1012, "y": 556, "size": 104, "turn": 74},
        {"is": "rose", "x": 206, "y": 566, "size": 92, "turn": -66},
    ],
}


def open_game(browser, lang, dpr):
    page = browser.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    # (three names, or it asks for them first and the game's own styles aren't there)
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(("Ann", "Ben", "Cat"))]}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(settings)))
    page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
    page.goto(f"{BASE}/g/drama-queens/play", wait_until="networkidle")
    page.wait_for_selector(".dm-bills")
    page.evaluate("(g) => { document.documentElement.lang = g; }", "zh-CN" if lang == "zh" else "en")
    return page


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")


DRAW = "async ([shot, zh]) => { const m = await import('/scripts/art/drama_stage.tsx'); await m.draw(shot, zh); }"

if __name__ == "__main__":
    out = os.environ.get("DRAFT")
    with sync_playwright() as p:
        b = p.chromium.launch()
        for lang in LANGS:
            page = open_game(b, lang, 2)
            for name in (n for n in WANT if n in SHOTS):
                words = "line" in SHOTS[name] or "paper" in SHOTS[name]
                if not words and lang != LANGS[0]:
                    continue
                page.evaluate(DRAW, [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = take(page, 540, 227)
                to = os.path.join(out or HOW, f"drama-{name}{'.' + lang if words else ''}.webp")
                for q in (86, 80, 74, 68, 60):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        if "link" in WANT:
            page = open_game(b, "zh", 1)
            page.evaluate(DRAW, [LINK, True])
            im = take(page, LINK["w"], LINK["h"])
            # (WeChat and iMessage fetch it before they show the link: a palette keeps it small)
            to = os.path.join(out or os.path.join(PUBLIC, "og"), "drama-queens.png")
            imagequant.quantize_pil_image(im.convert("RGBA"), dithering_level=1.0, max_colors=256, min_quality=0, max_quality=100).save(to, optimize=True)
            print("link", os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
