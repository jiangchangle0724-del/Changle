"""Draw the site's 3D pictures and put them in site/public/art/v1 (docs/ART.md).

    python draw.py king dice          these toys: on a plate (dish), alone large (hero) and small (thumb)
    python draw.py fire cake          the party's own (party.py: thrown faces, song moods, sounds): alone only
    python draw.py cozy abroad        what stands on 我从来没有's cards (cards.py): alone only
    python draw.py mascot             骰子团子's moods
    python draw.py guests             the people at a table: bodies, arms, faces, hats, the table's number sign
    python draw.py table              the lazy Susan: the disc, its inlay, its bulbs, the lid
    python draw.py bottle die-3 ...   what stands on a game's own stage (props.py); `props`: all of them
    python draw.py jar                the wish page's jar and its stars (wishjar.py; `npx tsx scripts/art/wishpile.ts > scripts/art/out/wishpile.json` first)
    python draw.py show               神回复's stage (show.py): its comedians, hook, golden mic, words and curtain; or `show:a-idle` …
    python draw.py all
    python draw.py --draft king       small and quick, into scripts/art/out only

About a minute a picture on two cores. The big PNGs stay in scripts/art/out (not in git)."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *
from guests import guests
from inlay import inlay
from models import ALL, GAMES
from party import PARTY
from cards import CARDS
from props import PROPS, TUMBLE
from show import SHOW, curtain
from table import table
import wishjar

ALL.update(PARTY)
ALL.update(CARDS)

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1")
# drawn again after they were live: phones keep a picture for a year, so these went into a new folder (REDRAWN in src/lib/art.ts)
AGAIN = dict(freeze="v2", wheel="v2")
MOODS = dict(
    idle=dict(arms="none"), blink=dict(arms="none", mood="blink"), left=dict(arms="none", look=(-1.4, 0.1)), right=dict(arms="none", look=(1.4, 0.1)),
    wave=dict(arms="wave", mood="happy"), cheer=dict(arms="cheer", mood="happy"), dizzy=dict(arms="sway", mood="dizzy"), wow=dict(arms="cheer", mood="wow"),
    point=dict(arms="point", mood="smile", look=(1.0, -0.3)),
)
args = sys.argv[1:]
draft = "--draft" in args
names = [a for a in args if not a.startswith("--")]
if "all" in names: names = ["table", "jar", "mascot", "props", *(n for n in ALL if n != "cloche")]
if "props" in names: names = [n for x in names for n in ([f"prop:{p}" for p in PROPS] if x == "props" else [x])]
if "show" in names: names = [n for x in names for n in ([*(f"show:{p}" for p in SHOW), "show:curtain"] if x == "show" else [x])]
names = [f"prop:{n}" if n in PROPS and n not in ALL and n != "table" else n for n in names]
px, samples = (lambda n: n // 2, 20) if draft else (lambda n: n, 40)


def webp(png, name, size, quality=76):
    if draft: return
    im = Image.open(png).convert("RGBA")
    if im.width != size: im = im.resize((size, round(im.height * size / im.width)), Image.LANCZOS)
    path = os.path.join(os.path.dirname(ART), AGAIN.get(os.path.basename(name), "v1"), name + ".webp"); os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=quality, alpha_quality=82, method=6)


def toy(name, on_plate, png):
    fn, rim = ALL[name]
    reset(); studio()
    with Collect() as c: fn()
    tops = [o for o in c.objs if o.parent is None]
    if on_plate:
        group(tops, (0, 0, 0.115)); plate(rim=rim); camera(35, 3.02, (0, 0, 0.62)); render(png, px(640), samples)
    else:
        # nothing under it to throw light back up: a table nobody sees, and a soft lamp in front
        group(tops); bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0); camera(20, 2.55, (0, 0, 0.80)); render(png, px(720), samples)


os.makedirs(OUT, exist_ok=True)
for name in names:
    if name == "guests" or (name == "mascot" and "all" in args): guests(OUT, webp, draft)
    if name == "guests": continue
    start = time.time()
    if name == "table":
        png = f"{OUT}/table.png"; table(png, px(1296), samples * 2); webp(png, "table/base", 1296, 80)
        png = f"{OUT}/cloche.png"; toy("cloche", True, png); webp(png, "table/cloche", 448)
        if not draft: inlay(os.path.join(ART, "table"))
    elif name == "jar":
        import json
        for part, how in (("scene", wishjar.scene), ("front", wishjar.front), ("pile", lambda *a: wishjar.whole(*a, json.load(open(f"{OUT}/wishpile.json"))))):
            png = f"{OUT}/jar-{part}.png"; how(png, px(1296), samples * 3); webp(png, f"jar/{part}", 1296, 84)
        # one star of each colour, in a row, for the page's own words
        row = Image.new("RGBA", (144 * len(wishjar.COLORS), 144))
        for k, col in enumerate(wishjar.COLORS):
            png = f"{OUT}/star-{col}.png"; wishjar.one(png, col, px(432), samples); row.paste(Image.open(png).convert("RGBA").resize((144, 144), Image.LANCZOS), (144 * k, 0))
        row.save(f"{OUT}/jar-stars.png"); webp(f"{OUT}/jar-stars.png", "jar/stars", row.width, 82)
    elif name.startswith("prop:"):
        name = name[5:]; make, big, small = PROPS[name]
        png = f"{OUT}/prop-{name}.png"; reset(); make(); render(png, px(big), samples)
        if not name.startswith("tumble-"): webp(png, f"prop/{name}", small, 80)
        elif not draft and name == f"tumble-{TUMBLE - 1}":  # the frames go to the page as one strip
            strip = Image.new("RGBA", (small * TUMBLE, small))
            for k in range(TUMBLE): strip.paste(Image.open(f"{OUT}/prop-tumble-{k}.png").convert("RGBA").resize((small, small), Image.LANCZOS), (small * k, 0))
            strip.save(f"{OUT}/prop-tumble.png"); webp(f"{OUT}/prop-tumble.png", "prop/tumble", small * TUMBLE, 76)
    elif name == "show:curtain":
        png = f"{OUT}/show-curtain.png"; curtain(png, px(640), px(1280), samples); webp(png, "show/curtain", 512, 72)
    elif name.startswith("show:"):
        name = name[5:]; make, frame, big, small = SHOW[name]
        png = f"{OUT}/show-{name}.png"; reset(); studio(); bounce(color="#8f86c8") if name[:2] in ("a-", "b-", "mi", "cr") else light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 160, "#ffffff", 5.0)
        make(); camera(**frame); render(png, px(big), samples)
        im = Image.open(png).convert("RGBA"); box = im.getbbox() if name[:2] not in ("a-", "b-") else None  # (every pose keeps the same frame)
        if box: im.crop(box).save(png)
        webp(png, f"show/{name}", small, 80)
    elif name == "mascot":
        for mood, pose in MOODS.items():
            png = f"{OUT}/mascot-{mood}.png"
            reset(); studio(); bounce(color="#8f86c8"); dumpling((0, 0, 0), 1.0, **pose); camera(27, 2.5, (0, 0, 0.62)); render(png, px(512), samples); webp(png, f"mascot/{mood}", 360)
    else:
        if name in GAMES:
            png = f"{OUT}/{name}-dish.png"; toy(name, True, png); webp(png, f"dish/{name}", 448)
        png = f"{OUT}/{name}.png"; toy(name, False, png); webp(png, f"hero/{name}", 640); webp(png, f"thumb/{name}", 288, 74)
    print("drew", name, round(time.time() - start), "s", flush=True)
