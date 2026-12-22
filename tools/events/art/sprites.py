"""
The rendered pictures made into what the page loads (assets/v1): python sprites.py --city DIR --toys DIR --mascot DIR
--extras DIR [--font unbounded.woff2]. The PNGs aren't kept in git; README.md says how to draw them again.
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../assets/v1")
args = sys.argv[1:]
flag = lambda n: args[args.index(n) + 1] if n in args else None


def save(im, name, quality=76, alpha=86):
    path = os.path.join(OUT, name + ".webp")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=quality, alpha_quality=alpha, method=6)
    return os.path.getsize(path)


def scaled(path, w):
    im = Image.open(path).convert("RGBA")
    return im if im.width == w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def trim(im, pad=6):
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad)))


def fade_out(im, rows=64, cols=64):
    """The lamps' glow thins out before the picture's edge, or the edge would show as a line in the sky. The city and the table (opaque) stay whole."""
    a = np.asarray(im).copy()
    alpha = a[..., 3].astype(np.float32)
    h, w = alpha.shape
    ease = lambda t: t * t * (3 - 2 * t)
    y = ease(np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / rows, 0, 1))[:, None]
    x = ease(np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / cols, 0, 1))[None, :]
    solid = np.clip((alpha - 90) / 110, 0, 1)
    a[..., 3] = np.round(alpha * (solid + (1 - solid) * x * y)).astype(np.uint8)
    return Image.fromarray(a)


total = 0
if d := flag("--city"):
    for f in sorted(os.listdir(d)):
        if f.endswith(".png"):
            big = scaled(os.path.join(d, f), 1320)
            # with the lamps lit the glow round them thins out to nothing: squeezed harder, its edge would show as a ring
            lit = not 4 <= int(f[:-4]) <= 24
            if lit:
                big = fade_out(big)
            total += save(big, f"city/w-s/{f[:-4]}", 74, 100 if lit else 90)
            total += save(big.resize((760, 532), Image.LANCZOS), f"city/w-m/{f[:-4]}", 55, 90 if lit else 72)
if d := flag("--toys"):
    for f in sorted(os.listdir(d)):
        if f.endswith(".png"):
            im = Image.open(os.path.join(d, f)).convert("RGBA")
            # each toy as large as its square lets it be, so a row of them looks even
            t = trim(im, 4)
            side = max(t.size)
            sq = Image.new("RGBA", (side, side))
            sq.paste(t, ((side - t.width) // 2, side - t.height if t.width > t.height else (side - t.height) // 2))
            total += save(sq.resize((420, 420), Image.LANCZOS), f"toy/{f[:-4]}", 76)
            total += save(sq.resize((156, 156), Image.LANCZOS), f"toy/{f[:-4]}-s", 78)
if d := flag("--mascot"):
    poses = [f"walk{i}" for i in range(6)] + ["idle", "blink", "happy", "wow"]
    for outfit in ("scarf", "rain", "sun", "party"):
        if not os.path.exists(os.path.join(d, f"{outfit}-idle.png")):
            continue
        cell = 330
        sheet = Image.new("RGBA", (cell * 10, cell))
        for i, p in enumerate(poses):
            sheet.paste(scaled(os.path.join(d, f"{outfit}-{p}.png"), cell), (i * cell, 0))
        total += save(sheet, f"mascot/walk-{outfit}", 74)
    if os.path.exists(os.path.join(d, "roll-12.png")):
        cell = 360
        sheet = Image.new("RGBA", (cell * 13, cell))
        for i in range(13):
            sheet.paste(scaled(os.path.join(d, f"roll-{i:02d}.png"), cell), (i * cell, 0))
        total += save(sheet, "mascot/roll", 74)
        total += save(trim(Image.open(os.path.join(d, "roll-00.png")).convert("RGBA")).resize((204, 204), Image.LANCZOS), "mascot/dice", 80)
if d := flag("--extras"):
    for name, w in (("sun", 276), ("moon", 276), ("cloud1", 420), ("cloud2", 420), ("cloud3", 420), ("look", 396)):
        p = os.path.join(d, name + ".png")
        if not os.path.exists(p):
            continue
        im = Image.open(p).convert("RGBA")
        if name.startswith("cloud"):
            im = trim(im)
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        total += save(im, ("mascot/" if name == "look" else "sky/") + name, 78)
if f := flag("--font"):
    from fontTools import subset

    o = subset.Options()
    o.flavor, o.layout_features = "woff2", ["*"]
    font = subset.load_font(f, o)
    s = subset.Subsetter(o)
    s.populate(text="0123456789:/°×–$.%+-, AMPamp")
    s.subset(font)
    os.makedirs(os.path.join(OUT, "font"), exist_ok=True)
    subset.save_font(font, os.path.join(OUT, "font/unbounded-n.woff2"), o)
print(f"{total / 1024:.0f} KB")
