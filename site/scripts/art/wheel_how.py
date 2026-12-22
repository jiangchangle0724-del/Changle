#!/usr/bin/env python3
"""命运转盘's pictures for its card (看图就会, src/games/rules/frames.ts), and the one its link carries when
somebody shares it: the game's own 3D wheel, its toys and its people (wheel_stage.tsx).

  python3 scripts/art/wheel_how.py [address] [full write land link] [zh en]     the site must be running (npm run dev); Playwright, Pillow and imagequant here

Writes public/art/v1/how/wheel-{full,write,land}.{zh,en}.webp, 1080 x 454, and public/og/wheel-of-fate.png,
1200 x 630. Nobody drinks in any of them, so they do for a table with its own penalty too. A picture that is
live is never changed in place (docs/ART.md): give the new one a new name. The link's picture may be.
"""
import io, json, os, sys

import imagequant
from PIL import Image, ImageEnhance
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if a in ("full", "write", "land", "link")] or ["full", "write", "land", "link"]
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

BLUE = "radial-gradient(62% 130% at 50% 60%, #24407f, #1a1c47 55%, #0e0c22)"
WARM = "radial-gradient(60% 130% at 50% 40%, #7a4a1e, #2c1a3a 58%, #0e0c22)"
# 540 x 227, taken at twice that. A narrow phone shows only the middle five sixths: nothing to read outside x 46 to 494
PEOPLE = [{"name": "阿明|Ann", "color": "#2ee6a8"}, {"name": "小夏|Mia", "color": "#ff5fa2"}, {"name": "Leo", "color": "#ffb82e"}, {"name": "蓝莓|Ben", "color": "#8c86ff"}, {"name": "Jo", "color": "#31b9ff"}, {"name": "桃子|Zoe", "color": "#ff8c42"}]
SHOTS = {
    "full": {
        "light": BLUE,
        "wheels": [{"x": 270, "y": 196, "r": 189, "front": 0, "slices": ["唱一句歌", "truth", "跳十秒舞", "safe", "again", "夸左边的人", "学动物叫", "dare", "摆搞怪表情"]}],
        "people": [{"x": 60, "y": 160, "size": 122, "c": 1, "mood": "cheer", "hat": "party"}, {"x": 480, "y": 160, "size": 122, "c": 4, "mood": "wow"}],
    },
    "write": {
        "light": BLUE,
        "wheels": [{"x": 270, "y": 126, "r": 118, "front": 0, "people": [{**p, "mood": "cheer" if i in (0, 2, 5) else "idle"} for i, p in enumerate(PEOPLE)]}],
        "people": [{"x": 66, "y": 162, "size": 122, "c": 1, "mood": "cheer"}, {"x": 474, "y": 162, "size": 122, "c": 4, "mood": "cheer", "hat": "beanie"}],
        "chips": [{"x": 132, "y": 50, "say": "唱一句副歌|Sing a chorus", "lean": -8, "size": 20}, {"x": 410, "y": 46, "say": "学猫叫三声|Meow 3 times", "lean": 7, "size": 20}],
    },
    "land": {
        "light": WARM,
        "wheels": [{"x": 270, "y": 152, "r": 150, "front": 0, "off": 0.1, "host": "cheer", "slices": ["学动物叫", "truth", "跳十秒舞", "safe", "again", "夸左边的人", "唱一句歌", "dare", "摆搞怪表情"], "look": {"near": 1, "lit": 1, "pop": 1, "glow": 1, "glowOf": 0}}],
        "people": [{"x": 86, "y": 152, "size": 132, "c": 1, "mood": "squeeze", "hat": "cat", "lean": -4}, {"x": 460, "y": 160, "size": 112, "c": 4, "mood": "cheer"}],
        "says": [{"x": 124, "y": 44, "say": "喵～|Meow!", "lean": -6}],
    },
}
# 1200 x 630: both languages see the same one
LINK = {
    "w": 1200, "h": 630,
    "light": "radial-gradient(58% 90% at 70% 52%, #2a4a96, #1b1d4b 56%, #0e0c22)",
    "title": {"x": 74, "y": 106},
    "wheels": [{"x": 800, "y": 330, "r": 296, "front": 0, "off": 0.12, "host": "cheer", "slices": ["学动物叫", "truth", "跳十秒舞", "safe", "again", "夸左边的人", "唱一句歌", "dare", "摆搞怪表情"], "look": {"lit": 0.001, "pop": 1}}],
    "people": [{"x": 492, "y": 512, "size": 184, "c": 1, "mood": "wave", "hat": "cat", "lean": -4}, {"x": 1108, "y": 512, "size": 190, "c": 4, "mood": "cheer", "hat": "party"}],
}


def open_game(browser, lang, dpr):
    page = browser.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(("Ann", "Ben", "Cat"))]}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(settings)))
    page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
    page.goto(f"{BASE}/g/wheel-of-fate/play", wait_until="networkidle")
    page.wait_for_timeout(900)
    return page


def vivid(im):
    """drawn in software, without a screen's own glow, it comes out a little pale"""
    return ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.22)).enhance(1.05)


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")


DRAW = "async ([shot, zh]) => { const m = await import('/scripts/art/wheel_stage.tsx'); await m.draw(shot, zh); }"

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for lang in LANGS:
            page = open_game(b, lang, 2)
            for name in (n for n in WANT if n in SHOTS):
                page.evaluate(DRAW, [{"w": 540, "h": 227, **SHOTS[name]}, lang == "zh"])
                im = take(page, 540, 227)
                im = vivid(im)
                im = im if im.size == (1080, 454) else im.resize((1080, 454), Image.LANCZOS)
                to = os.path.join(HOW, f"wheel-{name}.{lang}.webp")
                for q in (86, 80, 74, 68):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 78_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        if "link" in WANT:
            page = open_game(b, "zh", 1)
            page.evaluate(DRAW, [LINK, True])
            im = vivid(take(page, LINK["w"], LINK["h"]))
            # (WeChat and iMessage fetch it before they show the link: a palette keeps it small)
            to = os.path.join(PUBLIC, "og/wheel-of-fate.png")
            imagequant.quantize_pil_image(im.convert("RGBA"), dithering_level=1.0, max_colors=256, min_quality=0, max_quality=100).save(to, optimize=True)
            print("link", os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
