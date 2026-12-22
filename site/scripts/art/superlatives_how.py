"""看图就会 of 最佳称号 as three photographs of its own stage (public/art/v1/how/superlatives-*.webp, 1080 × 454):
the pieces are awards.py's and rogue13's, laid out by a page and photographed. No words in them: the card
says each frame in the reader's language.

usage: python3 scripts/art/superlatives_how.py   (needs playwright and Pillow, no server)
"""
import io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

ART = pathlib.Path(__file__).resolve().parents[2] / "public" / "art" / "v1"
A = (ART / "awards").as_uri()
seat = lambda c, mood: next(iter(sorted((ART / "rogue").glob(f"**/{c}-{mood}.webp")))).as_uri()
back = lambda c: f"{A}/who/{c}-back.webp"
hand = (ART / "prop" / "hand-1.webp").as_uri()
rose = (ART / "thumb" / "rose.webp").as_uri()


def img(src, x, y, w, extra=""):
    """a picture by its middle and its foot"""
    return f'<img src="{src}" style="left:{x}px;top:{y}px;width:{w}px;{extra}">'


def doll(c, mood, x, foot, d):
    """someone d tall standing at `foot` (58% of the picture is the body, the feet are 82% down)"""
    w = d / 0.58
    return f'<i class="sh" style="left:{x - d * .5}px;top:{foot - d * .07}px;width:{d}px;height:{d * .14}px"></i>' + img(seat(c, mood), x - w / 2, foot - w * 0.82, w)


def page(body, stage="left:-135px;width:1350px;top:-218px"):
    return f"""<!doctype html><style>*{{margin:0}}body{{width:1080px;height:454px;overflow:hidden;position:relative;background:#0e0c22}}
img,i{{position:absolute}}.st{{{stage}}}.sh{{border-radius:50%;background:radial-gradient(closest-side,rgba(14,12,34,.75),transparent)}}
.beam{{top:-40px;height:560px;width:420px;background:linear-gradient(rgba(255,233,184,.5),rgba(255,233,184,.08) 80%,transparent);clip-path:polygon(46% 0,54% 0,100% 100%,0 100%);-webkit-mask-image:linear-gradient(90deg,transparent,#000 38%,#000 62%,transparent)}}
.dark{{inset:0;background:radial-gradient(60% 90% at 50% 55%,transparent 30%,rgba(14,12,34,.82))}}
.q{{left:0;right:0;font:900 150px/1 Arial;text-align:center;color:#1f1030;font-style:normal}}</style><img class="st" src="{A}/stage-wide.webp">{body}"""


def bits(n, x0, x1, y0, y1, seed=3):
    import random
    r = random.Random(seed); cols = ["#ffcf5a", "#ffe9b8", "#ffb82e", "#4be38f", "#f5f4fd", "#ff5fa2", "#31b9ff"]
    return "".join(f'<i style="left:{r.uniform(x0, x1):.0f}px;top:{r.uniform(y0, y1):.0f}px;width:{r.uniform(8, 14):.0f}px;height:{r.uniform(7, 20):.0f}px;background:{r.choice(cols)};rotate:{r.uniform(0, 180):.0f}deg"></i>' for _ in range(n))


def titles():
    w = 500; h = w * 826 / 1200; x = 540 - w / 2; y = -42
    ropes = "".join(f'<i style="left:{x + w * k - 4}px;top:-10px;width:8px;height:{y + h * .16 + 10}px;background:linear-gradient(90deg,#b9761d,#ffcf5a 45%,#b9761d)"></i>' for k in (.165, .835))
    sign = ropes + img(f"{A}/sign.webp", x, y, w) + img(f"{A}/sign-0.webp", x, y, w) + f'<b class="q" style="position:absolute;top:{y + h * .29 + 15}px">?</b>'
    people = [(0, "idle", 116, 392, 140), (4, "wow", 278, 418, 156), (1, "idle", 802, 418, 156), (2, "wow", 964, 392, 140), (3, "idle", 446, 440, 166), (5, "idle", 634, 440, 166)]
    return page('<i class="beam" style="left:330px"></i>' + sign + "".join(doll(*p) for p in people))


def pointing():
    w = 300
    hands = [(150, 60, 104), (70, 250, 80), (200, 415, 48), (930, 60, -104), (1010, 250, -80), (880, 415, -48)]
    # (the finger points up in the picture: turned to where the middle one stands)
    hs = "".join(img(hand, x - w / 2, y - w / 2, w, f"transform:rotate({a}deg)") for x, y, a in hands)
    return page('<i class="beam" style="left:330px"></i>' + doll(1, "wow", 540, 412, 270) + '<i class="dark"></i>' + hs)


def prize():
    size = 452; left = 540 - size * .428; feet = 322; top = feet - size * .812
    podium = 440; roses = [(372, 338, -40), (452, 366, 60), (628, 368, 10), (706, 336, 110)]
    house = [(0, 80), (4, 230), (2, 380), (3, 540), (5, 700), (6, 850), (7, 1000)]
    return page('<i class="beam" style="left:230px;rotate:-6deg;transform-origin:50% 0"></i><i class="beam" style="left:430px;rotate:6deg;transform-origin:50% 0"></i>'
                + img(f"{A}/halo-0.webp", 540 - 178, 0, 356) + img(f"{A}/podium.webp", 540 - podium / 2, feet - podium * .111, podium)
                + img(f"{A}/who/1-arm.webp", left, top, size) + img(f"{A}/who/1-win.webp", left, top, size) + "".join(img(rose, x - 25, y - 25, 50, f"transform:rotate({a}deg)") for x, y, a in roses)
                + bits(52, 0, 1080, 0, 380) + "".join(img(back(c), x - 88, 356, 176) for c, x in house))


with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1080, "height": 454})
    for name, draw in (("title", titles), ("point", pointing), ("win", prize)):
        f = pathlib.Path("/tmp") / f"superlatives-{name}.html"; f.write_text(draw()); pg.goto(f.as_uri()); pg.wait_for_function("[...document.images].every(i => i.complete)")
        im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB"); out = ART / "how" / f"superlatives-{name}.webp"; im.save(out, "WEBP", quality=80, method=6); print(out.name, im.size, out.stat().st_size)
    b.close()
