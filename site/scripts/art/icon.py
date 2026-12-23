"""The site's own icon: 骰子团子 on its turntable, lamps lit, as on the home page (docs/ART.md).

    python icon.py            public/icons/ and apple-touch-icon.png (ten minutes on two cores)
    python icon.py --draft    small and quick, into scripts/art/out only
    python icon.py --lay      the light behind it again, on the toys drawn before

A tab's icon, at 16 pixels, is public/favicon.svg: the same face drawn flat. Phones and browsers keep an icon by its
address, so a new picture gets a new number: here, in index.html and in public/manifest*.webmanifest.

The toy is drawn on nothing; the light behind it is laid in afterwards, so a colour can be tried in a second."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from kit import *
from bpy_extras.object_utils import world_to_camera_view      # (there once bpy is)
from table import RD, disc

OUT, PUBLIC = os.path.join(HERE, "out"), os.path.join(HERE, "../../public")
draft, lay = "--draft" in sys.argv, "--lay" in sys.argv
PX, SAMPLES = (420, 24) if draft else (1024, 160)
K = 1.18        # the table, to the toy
LAMPS = 26


def scene(path, mood="happy", arms="none", pitch=14, lens=118, dist=7.4, target=(0, 0, 0.47), K=K, tilt=0, lamps=LAMPS, px=PX, samples=SAMPLES):
    """draws the toy, and says where on the picture each lamp is"""
    s = reset(); s.view_settings.exposure = 0.12
    light("AREA", (-2.6, -5.0, 4.6), (0, 0, 0.6), 430, "#fff2e2", 2.6)
    light("AREA", (3.8, -4.2, 2.0), (0, 0, 0.6), 90, "#d9dcff", 3.0)
    light("AREA", (-3.6, 2.6, 2.2), (0, 0, 0.8), 460, "amber", 1.4, 2.6)
    light("AREA", (3.8, 2.4, 2.4), (0, 0, 0.8), 460, "cyan", 1.4, 2.6)
    light("AREA", (0, 0.4, 5.6), (0, 0, 0), 120, "#ffffff", 3.0)
    with Collect() as c: disc()
    group([o for o in c.objs if o.parent is None], (0, 0, 0), scale=K)
    dumpling((0, 0, 0.075 * K), 1.0, arms=arms, mood=mood, rot=(0, tilt, 0))
    cols = [("#fff0c4", 9), ("#ff8fc0", 7), ("#fff0c4", 9), ("#8fd8ff", 6)]
    where = []
    r = (RD - 0.115) * K
    for i in range(lamps):
        a = 2 * math.pi * (i + 0.5) / lamps
        p = (r * math.cos(a), r * math.sin(a), 0.03)
        col, e = cols[i % len(cols)]
        ball(0.055, p, m=mat("lamp", col, rough=0.2, emit=e), seg=24)
        where.append((p, col))
    camera(pitch, target=target, dist=dist, lens=lens)
    s.render.resolution_x = s.render.resolution_y = px
    if not (lay and os.path.exists(path)): render(path, px, samples)
    cam = s.camera; bpy.context.view_layer.update()
    spots = []
    for p, col in where:
        v = world_to_camera_view(s, cam, Vector(p)); spots.append((v.x, 1 - v.y, col))
    return spots


def rgb(h): h = GEL.get(h, h).lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def back(n, mid="#ff5fa2", edge="#7a35ee", deep="#2a1470", at=(0.5, 0.44)):
    """a spotlight on a curtain: `mid` behind the head, `deep` in the corners"""
    import numpy as np
    y, x = np.mgrid[0:n, 0:n] / n
    d = np.hypot(x - at[0], (y - at[1]) * 1.05)
    stops = [(0.0, "#ffc2dc"), (0.34, mid), (0.62, edge), (0.92, deep)]
    ch = [np.interp(d, [s for s, _ in stops], [rgb(c)[k] for _, c in stops]) for k in range(3)]
    return Image.fromarray(np.stack(ch, -1).astype("uint8"), "RGB")


def put(png, spots, n):
    """the light behind it, the toy, and each lamp's glow"""
    toy = Image.open(png).convert("RGBA").resize((n, n), Image.LANCZOS)
    im = back(n)
    im.paste(toy, (0, 0), toy)
    glow = Image.new("RGB", (n, n))
    d = ImageDraw.Draw(glow)
    for x, y, col in spots:
        k = n * 0.028
        d.ellipse((x * n - k, y * n - k, x * n + k, y * n + k), fill=rgb(col))
    soft = glow.filter(ImageFilter.GaussianBlur(n * 0.020))
    # (the lamps behind the toy don't shine through it)
    head = Image.new("L", (n, n), 255); ImageDraw.Draw(head).rounded_rectangle([n * v for v in HEAD], n * 0.14, fill=0)
    soft.paste((0, 0, 0), (0, 0), ImageChops.invert(head.filter(ImageFilter.GaussianBlur(n * 0.01))))
    return ImageChops.screen(im, soft.point(lambda v: int(v * 0.85)))


def rounded(im, r=0.225):
    """for where nobody else cuts the corners: a computer's desktop, a tab"""
    n = im.width; m = Image.new("L", (n * 4, n * 4)); ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), r * n * 4, fill=255)
    im = im.convert("RGBA"); im.putalpha(m.resize((n, n), Image.LANCZOS)); return im


# (where the head is on the picture: left, top, right, bottom)
HEAD = (0.25, 0.17, 0.81, 0.74)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    pose = dict(mood="happy", tilt=6, pitch=10, K=0.9)
    # the icon itself, and one from a step further back for Android, which may cut a circle out of it
    near, far = f"{OUT}/icon.png", f"{OUT}/icon-far.png"
    one = put(near, scene(near, lens=126, target=(0, 0, 0.52), **pose), PX)
    one.save(f"{OUT}/icon-on.png")
    HEAD = (0.29, 0.21, 0.74, 0.70)
    two = put(far, scene(far, lens=104, target=(0, 0, 0.53), **pose, **({} if draft else dict(px=768, samples=96))), 768)
    two.save(f"{OUT}/icon-far-on.png")
    if not draft:
        size = lambda im, n: im.resize((n, n), Image.LANCZOS)
        for v in ("-v2", ""):      # (the names without a number are what phones that had it before still ask for)
            for n in (192, 512): rounded(size(one, n)).save(f"{PUBLIC}/icons/icon-{n}{v}.png", optimize=True)
            size(two, 512).save(f"{PUBLIC}/icons/maskable-512{v}.png", optimize=True)
        for path in ("icons/touch-180-v2.png", "apple-touch-icon.png"): size(one, 180).save(f"{PUBLIC}/{path}", optimize=True)
