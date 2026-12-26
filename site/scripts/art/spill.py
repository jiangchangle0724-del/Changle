"""端稳了's own pictures (docs/ART.md): the bowl from straight above (the soup in it is drawn live), whoever floats
in it, a phone that is a bowl, and one that went over.

    python spill.py                 every one, into site/public/art/v1/spill
    python spill.py bowl phone      some of them
    python spill.py --draft phone   small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *
from models import sdf_mesh, smin, smax
from passphrase import GOLD
import numpy as np

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/spill")
SOUP = lambda: mat("soup", "#ff7a2a", rough=0.05, coat=1.0, sss=0.25)


def bowl_shape(outer, inner, band):
    lathe(round_profile([(0, 0.0), (0.46, 0.0), (0.48, 0.08), (0.92, 0.34), (1.10, 0.86), (1.02, 0.87), (0.86, 0.40), (0.50, 0.17), (0, 0.15)], 0.05), inner, 200)
    lathe(round_profile([(0.44, -0.01), (0.485, 0.07), (0.93, 0.33), (1.112, 0.85), (1.09, 0.86), (0.90, 0.36), (0.44, 0.06)], 0.03), outer, 200)
    torus(1.06, 0.048, (0, 0, 0.865), m=band)


def china():
    return mat("out", "#6f4dff", rough=0.14, coat=1.0, sss=0.08), mat("in", "#f3eeff", rough=0.22, coat=0.9, sss=0.15), mat("band", "#ff5ad8", rough=0.16, coat=1)


def bowl(): bowl_shape(*china())


def gold(): bowl_shape(GOLD(), mat("gin", "#ffd977", rough=0.2, metal=0.7, coat=0.6, sss=0), GOLD())


def calm(): dumpling((0, 0, 0), 1.0, arms="none", mood="smile")


def scared(): dumpling((0, 0, 0), 1.0, arms="cheer", mood="wow")


def scallions(R, z, n, seed=3):
    rs = random.Random(seed); g = mat("scal", "#58dc74", rough=0.35, coat=0.6)
    for i in range(n):
        a = i * 6.283 / n + rs.uniform(-0.3, 0.3); r = R * rs.uniform(0.72, 0.95)
        torus(0.055, 0.021, (r * math.cos(a), r * math.sin(a), z), (rs.uniform(-18, 18), rs.uniform(-18, 18), 0), g)


def full(mood="smile", arms="none"):
    """a bowl of soup to the very brim, and somebody in it"""
    bowl_shape(*china())
    s = SOUP(); cyl(1.02, 0.04, (0, 0, 0.84), b=0.02, m=s)
    scallions(0.95, 0.875, 8)
    oil = mat("oil", "#ffc04d", rough=0.05, coat=1); rs = random.Random(5)
    for _ in range(12): a, r = rs.uniform(0, 6.28), rs.uniform(0.5, 0.92); ball(rs.uniform(0.03, 0.06), (r * math.cos(a), r * math.sin(a), 0.862), (1, 1, 0.16), oil, 20)
    dumpling((0, -0.02, 0.62), 0.62, arms=arms, mood=mood)


def drops(where):
    s = SOUP()
    for x, y, z, r in where: ball(r, (x, y, z), (1, 1, 1.18), s, 32)


def phone():
    """a phone flat on its back, and its screen is a bowl of soup"""
    box((2.3, 3.7, 0.20), (0, 0.1, 0.10), r=0.09, m=mat("case", "#2c2955", rough=0.25, coat=0.9, sss=0))
    box((2.14, 3.52, 0.03), (0, 0.1, 0.205), r=0.012, m=mat("glass", "#4de3ff", rough=0.12, coat=1, emit=0.35, sss=0))
    with Collect() as c: full("happy", "cheer")
    group([o for o in c.objs if o.parent is None], (0, 0.05, 0.22), (0, 0, 0), 0.86)


def over():
    """it went"""
    with Collect() as c: bowl_shape(*china())
    group(c.objs, (0.52, 0.42, 0.98), (0, -112, -18), 0.80)
    def f(X, Y, Z):
        d = None
        for x, y, r in ((-0.10, 0.0, 0.52), (-0.66, -0.12, 0.42), (-0.36, -0.52, 0.36), (0.40, -0.44, 0.34), (0.66, 0.02, 0.30), (-1.08, -0.42, 0.17), (-0.02, -0.92, 0.15), (0.86, -0.58, 0.13)):
            q = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z * 3.4) ** 2) - r; d = q if d is None else smin(d, q, 0.13)
        return smax(d, 0.0 - Z, 0.03)
    sdf_mesh(f, (-1.4, -1.2, -0.02), (1.2, 0.8, 0.26), 190, SOUP())
    dumpling((-0.30, -0.50, 0.10), 0.60, rot=(0, -10, 0), arms="cheer", mood="dizzy")
    scallions(0.8, 0.16, 5)


def toy():
    """the toy: 团子 with a bowl far too full held over its head"""
    dumpling((0, 0, 0), 1.0, arms="cheer", mood="wow")
    with Collect() as c:
        bowl_shape(*china()); cyl(1.02, 0.05, (0, 0, 0.85), b=0.02, m=SOUP()); scallions(0.8, 0.885, 7)
        s = SOUP()
        tube([(0.80, -0.50, 0.86), (1.12, -0.62, 1.06), (1.28, -0.66, 0.80)], 0.10, s, bez=True, radii=[1.3, 1.0, 0.45])
    group(c.objs, (0, 0, 1.12), (4, 9, 0), 0.80)
    drops(((1.06, -0.62, 1.30, 0.10), (1.24, -0.6, 0.98, 0.075), (-0.98, -0.5, 2.02, 0.09)))


# name: (what, pitch, how wide the frame, where it looks, drawn at, kept at)
SHOTS = dict(bowl=(bowl, 90, 2.30, 0.4, 900, 720), gold=(gold, 90, 2.30, 0.4, 900, 720), calm=(calm, 34, 1.75, 0.55, 420, 288), scared=(scared, 34, 2.05, 0.60, 420, 288), phone=(phone, 40, 3.45, 0.42, 800, 560), over=(over, 32, 3.10, 0.60, 800, 560))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, z, big, small = SHOTS[name]; start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (0, 0, z))
        png = f"{OUT}/spill-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
