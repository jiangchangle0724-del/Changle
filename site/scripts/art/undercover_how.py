#!/usr/bin/env python3
"""谁是卧底's pictures for its card (看图就会, src/games/rules/frames.ts), and the one its link carries when somebody
shares it: the game's own stage, people and cards (undercover_stage.tsx).

  python3 scripts/art/undercover_how.py [address] [word say vote link] [zh en]     the site must be running (npm run dev); Playwright, Pillow and imagequant here

Writes public/art/v1/how/undercover-word.{zh,en}.webp, undercover-say.{zh,en}.webp and undercover-vote.webp, 1080 x 454,
and public/og/undercover.png, 1200 x 630. A picture that is live is never changed in place (docs/ART.md): give the new
one a new name. The link's picture may be. DRAFT=<folder> puts them there instead, to look at.
"""
import io, json, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if a in ("word", "say", "vote", "link")] or ["word", "say", "vote", "link"]
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

# 1080 x 454. A narrow phone shows only the middle five sixths (x 92 to 988), a wide card (a computer, a phone on its
# side) only the middle two thirds of its height (y 80 to 374): whatever matters is in both
FOUR = [{"id": "a", "c": 1}, {"id": "b", "c": 3}, {"id": "c", "c": 0}, {"id": "d", "c": 2}]
SIX = [{"id": "a", "c": 0}, {"id": "b", "c": 3, "hat": "cap"}, {"id": "c", "c": 1, "hat": "bunny"}, {"id": "d", "c": 5, "hat": "phones"}, {"id": "e", "c": 4, "hat": "bow"}, {"id": "f", "c": 2, "hat": "sprout"}]
SHOTS = {
    # the same word for everybody but one
    "word": {
        "stage": {"w": 800, "h": 500, "x": 0, "y": 0, "zoom": 1.35, "top": 133, "bottom": 217, "sides": 100},
        "cast": FOUR, "view": {"kind": "line", "ids": ["a", "b", "c", "d"], "head": 0, "label": 0},
        "looks": {"a": {"face": "happy"}, "b": {"face": "happy"}, "c": {"face": "sly"}, "d": {"face": "happy"}},
        "cardSize": 104,
        "cards": [{"who": "a", "say": "饺子|Dumpling", "turn": -4}, {"who": "b", "say": "饺子|Dumpling", "turn": 2}, {"who": "c", "say": "包子|Steamed bun", "odd": True, "turn": -3, "up": 0.04}, {"who": "d", "say": "饺子|Dumpling", "turn": 4}],
    },
    # one after another, without saying it
    "say": {
        "stage": {"w": 1080, "h": 720, "x": 0, "y": 200},
        "cast": SIX, "view": {"kind": "ring", "front": "b"}, "watch": "b",
        "looks": {"b": {"face": "talk", "pose": "talk"}, "a": {"face": "sly"}, "f": {"face": "think"}},
        "bubble": {"who": "b", "say": "皮薄馅大！|Thin skin, big filling!", "at": [0, -196], "to": [26, -120], "size": 42},
    },
    # everybody points at one, and it was that one
    "vote": {
        "stage": {"w": 1080, "h": 720, "x": 0, "y": 150},
        "cast": SIX, "view": {"kind": "ring", "centre": "a"}, "watch": "a", "light": "siren",
        "looks": {"a": {"role": "uc", "out": True, "face": "shock"}, **{k: {"pose": "point", "face": "happy"} for k in "bcdef"}},
    },
}
# 1200 x 630, one for both languages; some chat apps show only the middle 630 of it
LINK = {
    "w": 1200, "h": 630, "title": {"y": 34, "size": 104},
    "stage": {"w": 1200, "h": 830, "x": 0, "y": 186, "top": 190, "lampless": True},
    "cast": SIX, "view": {"kind": "ring", "front": "a"}, "watch": "a",
    "looks": {"a": {"role": "uc", "face": "sly"}, "b": {"face": "think"}, "f": {"face": "think"}, "c": {"face": "worry"}, "e": {"face": "worry"}},
}


def open_game(browser, lang, dpr):
    page = browser.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(["Ann", "Ben", "Cy", "Di", "Eve"])]}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s)" % json.dumps(json.dumps(settings)))
    page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
    page.goto(f"{BASE}/g/undercover/play", wait_until="networkidle")
    page.wait_for_selector(".uc-stage")
    return page


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB").resize((w, h), Image.LANCZOS)


DRAW = "async ([shot, zh]) => { const m = await import('/scripts/art/undercover_stage.tsx'); await m.draw(shot, zh); }"

if __name__ == "__main__":
    out = os.environ.get("DRAFT")
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
        for lang in LANGS:
            page = open_game(b, lang, 2)
            for name in (n for n in WANT if n in SHOTS):
                words = "|" in json.dumps(SHOTS[name], ensure_ascii=False)
                if not words and lang != LANGS[0]:
                    continue
                page.evaluate(DRAW, [{"w": 1080, "h": 454, **SHOTS[name]}, lang == "zh"])
                im = take(page, 1080, 454)
                to = os.path.join(out or HOW, f"undercover-{name}{'.' + lang if words else ''}.webp")
                for q in (88, 82, 76, 70, 62):
                    im.save(to, quality=q, method=6)
                    if os.path.getsize(to) < 64_000:
                        break
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        if "link" in WANT:
            page = open_game(b, "zh", 2)
            page.evaluate(DRAW, [LINK, True])
            im = take(page, LINK["w"], LINK["h"])
            # (WeChat and iMessage fetch it before they show the link: a palette keeps it small)
            to = os.path.join(out or os.path.join(PUBLIC, "og"), "undercover.png")
            imagequant.quantize_pil_image(im.convert("RGBA"), dithering_level=1.0, max_colors=256, min_quality=0, max_quality=100).save(to, optimize=True)
            print("link", os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
