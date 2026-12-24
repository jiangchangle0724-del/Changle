"""The four pictures of the post, 1080 × 1440 (README.md): the cover's words on its 3D scene, then the game's own
screens, three times as sharp, each under a line of big words.

usage: python3 scripts/tune_film/pictures.py [1] [2] [3] [4]
"""
import json, os, sys
which = sys.argv[1:] or ["1", "2", "3", "4"]
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = os.environ.get("BASE", "http://127.0.0.1:5173")
sys.argv = [sys.argv[0], BASE + "/"]                                         # (tune_quiz_check reads its address there)
sys.path[:0] = [os.path.join(HERE, ".."), os.path.join(HERE, "..", "art")]
import tune_quiz_check as T                                                  # it knows how to feed Chromium Apple's songs
from fonts import CJK
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from playwright.sync_api import sync_playwright
from tape import OUT
W, H = 1080, 1440
f = lambda n: ImageFont.truetype(CJK, n, index=2)
PEOPLE = [("阿强", 0, "party"), ("小美", 1, "bow"), ("老王", 2, "bunny"), ("Kelly", 3, "phones")]
# the shelf as it is on the 28th of December
DAY = """(() => { const D = Date, off = new D(2026, 11, 28, 20, 0).getTime() - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; })();"""


def screens():
    with sync_playwright() as p:
        b = T.browser_of(p); c = b.new_context(viewport={"width": 390, "height": 720}, device_scale_factor=3, has_touch=True, is_mobile=True, locale="zh-CN")
        c.route("**/itunes-assets/**", T.serve_preview); c.route("**/api/ev", lambda r: r.abort()); g = c.new_page()
        crew = [{"id": f"q{k}", "name": a, "c": x, "h": h} for k, (a, x, h) in enumerate(PEOPLE)]
        put = {"lazysusan.settings.v1": {"lang": "zh", "players": crew, "sound": True, "music": False, "family": False, "customPenalty": ""}, "changle.tune.how": {"level": "easy", "total": 8}}
        g.add_init_script("".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(json.dumps(v))});" for k, v in put.items()) + "sessionStorage.setItem('lazysusan.entered', '1');" + DAY)
        g.goto(BASE + "/g/name-that-tune/play", wait_until="networkidle"); g.wait_for_timeout(1200)
        g.locator(".crate-all").click(); g.wait_for_timeout(1500); g.screenshot(path=f"{OUT}/s-all.png")
        g.locator(".crate-grid button", has_text="KTV").first.click(); g.wait_for_timeout(1500)
        g.locator(".tb-acts .btn-primary").click(); T.step(g, "play"); g.wait_for_timeout(1600); g.screenshot(path=f"{OUT}/s-play.png")
        g.locator(".bz-pad").nth(3).dispatch_event("pointerdown"); g.wait_for_timeout(900); g.screenshot(path=f"{OUT}/s-four.png"); b.close()


def ground(a, b):
    """the game's room: night, a wash of the record's colour from above, another from the corner"""
    im = Image.new("RGB", (W, H), "#100c26")
    for box, how, blur, col in (((-300, -620, W + 300, 620), 150, 190, a), ((500, 900, W + 500, H + 400), 90, 200, b)):
        m = Image.new("L", (W, H), 0); ImageDraw.Draw(m).ellipse(box, fill=how); im.paste(Image.new("RGB", (W, H), col), (0, 0), m.filter(ImageFilter.GaussianBlur(blur)))
    return im


def screen(path, box, width, r=54):
    """a part of a screen (in the page's own points) with round corners and a thin bright edge"""
    im = Image.open(path).convert("RGB").crop([round(v * 3) for v in box]); im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    def mask(size, r):
        m = Image.new("L", (size[0] * 3, size[1] * 3), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r * 3, fill=255); return m.resize(size, Image.LANCZOS)
    out = Image.new("RGBA", (im.width + 16, im.height + 16), (0, 0, 0, 0)); out.paste(Image.new("RGBA", out.size, "#4a4080"), (0, 0), mask(out.size, r + 8)); out.paste(im, (8, 8), mask(im.size, r)); return out


def page(n, a, b, big, size, small, shot, box, width, at):
    im = ground(a, b); d = ImageDraw.Draw(im); d.text((W / 2, 84), big, font=f(size), fill="#ffffff", anchor="mt"); d.text((W / 2, 84 + size * 1.24 + 6), small, font=f(38), fill="#c9c0ee", anchor="mt")
    pic = screen(f"{OUT}/{shot}.png", box, width); sh = Image.new("L", im.size, 0); sh.paste(pic.getchannel("A").point(lambda v: v * 200 // 255), (at[0], at[1] + 26))
    im.paste("#04030e", (0, 0), sh.filter(ImageFilter.GaussianBlur(34))); im.paste(pic, at, pic); keep(im, n)


def keep(im, n): im.save(f"{OUT}/{n}.jpg", "JPEG", quality=93, subsampling=0); print(f"{OUT}/{n}.jpg")


def cover(lines=("前奏一响", "谁先拍到？"), size=134, y0=74, gap=1.2, down=92, top=210):
    """the scene (`../art/how_tune.py <any folder> cover`), moved down a little: its wall is a plain wash up there, so it stretches"""
    src = Image.open(os.path.join(HERE, "..", "art", "out", "cover-tune.png")).convert("RGB"); im = Image.new("RGB", (W, H))
    im.paste(src.crop((0, 0, W, top)).resize((W, top + down), Image.BICUBIC), (0, 0)); im.paste(src.crop((0, top, W, H - down)), (0, top + down))
    # (a full-width mark at the end is half empty: the line is centred without it, and moved a little)
    at = lambda i, t: ((W - f(size).getlength(t.rstrip("？"))) / 2 - (30 if t.endswith("？") else 0), y0 + i * size * gap)
    glow = Image.new("L", (W, H), 0)
    for i, t in enumerate(lines): ImageDraw.Draw(glow).text(at(i, t), t, font=f(size), fill=255, anchor="lt")
    im.paste("#14093f", (0, 8), glow.filter(ImageFilter.GaussianBlur(22)))
    for i, t in enumerate(lines): ImageDraw.Draw(im).text(at(i, t), t, font=f(size), fill="#ffffff", anchor="lt")
    keep(im, 1)


if set(which) & {"2", "3", "4"}: screens()
if "1" in which: cover()
if "2" in which: page(2, "#c2308a", "#3a1f8a", "听出来，就拍自己的团子", 80, "拍到，歌就停。谁快一眼看得见", "s-play", (0, 52, 390, 720), 700, (182, 268))
if "3" in which: page(3, "#c2308a", "#1f3a9a", "四个歌名，10 秒选一个", 80, "对了加分，错了喝一口", "s-four", (0, 52, 390, 720), 700, (182, 268))
if "4" in which: page(4, "#6a3df0", "#0d7f8f", "二十多张唱片，想听哪张放哪张", 68, "跨年有专门一张，从倒数唱到零点以后", "s-all", (0, 92, 390, 720), 800, (132, 252))
