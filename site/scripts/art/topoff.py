"""顶住了's own pictures (docs/ART.md): 团子 with a very full glass on its head, lying down with it, and losing it.

    python topoff.py                every one, into site/public/art/v1/topoff
    python topoff.py carry lie      some of them
    python topoff.py --draft lie    small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/topoff")
DRINK = lambda c="#3df0c4": mat("drink", c, rough=0.08, coat=1.0, sss=0.1, emit=0.55)


def glass(color="#3df0c4", level=0.98, straw=True):
    """a tall tumbler of something that glows, to the very brim"""
    g = mat("glass", "#dff6ff", rough=0.04, coat=1, sss=0, alpha=0.16)
    lathe(round_profile([(0, 0.0), (0.34, 0.0), (0.37, 0.06), (0.46, 1.10), (0.42, 1.10), (0.335, 0.12), (0, 0.11)], 0.025), g, 128)
    torus(0.44, 0.022, (0, 0, 1.10), m=mat("lip", "#ffffff", rough=0.06, coat=1, sss=0))
    d = DRINK(color); top = 0.12 + (1.08 - 0.12) * level; r = 0.33 + 0.085 * level
    lathe(round_profile([(0, 0.13), (0.325, 0.13), (r, top - 0.03), (r - 0.03, top), (0, top)], 0.02), d, 128)
    for i in range(9): ball(0.022 + 0.012 * (i % 3), (0.36 * math.cos(-2.4 + i * 0.21), 0.36 * math.sin(-2.4 + i * 0.21), 0.26 + 0.082 * ((i * 4) % 9)), m=mat("fizz", "#eafff8", rough=0.1, coat=1, emit=0.5), seg=16)
    if straw: tube([(0.05, 0.05, 0.5), (0.20, 0.04, 1.26), (0.26, 0.03, 1.52), (0.46, 0.02, 1.60)], 0.040, mat("straw", "#ff5ad8", rough=0.2, coat=1), bez=False)


def drops(where, color="#3df0c4"):
    d = DRINK(color)
    for x, y, z, r in where: ball(r, (x, y, z), (1, 1, 1.2), d, 32)


def balancing(mood="squeeze", arms="sway", lean=0):
    dumpling((0, 0, 0), 1.0, arms=arms, mood=mood, look=(0, 0.6))
    with Collect() as c: glass()
    group([o for o in c.objs if o.parent is None], (0.0, 0, 1.12), (0, lean, 0), 0.86)
    drops(((0.52, -0.2, 1.96, 0.07), (0.62, -0.24, 1.70, 0.055), (-0.52, -0.2, 2.02, 0.05)))


def toy(): balancing()


def carry():
    with Collect() as c: balancing("wow", "sway", 5)
    group([o for o in c.objs if o.parent is None], (0, 0, 0.05), (0, 5, 0), 1.0)


def floor_mat():
    box((2.9, 1.7, 0.12), (0.05, 0, 0.06), r=0.055, m=mat("mat", "#7a5cff", rough=0.6, coat=0.2, sss=0.1))
    for x in (-1.1, -0.35, 0.40, 1.15): box((0.03, 1.62, 0.01), (x, 0, 0.122), r=0.004, m=mat("seam", "#5b3fe0", rough=0.7))


def lie():
    """flat on its back on a mat, the phone on its forehead"""
    floor_mat()
    dumpling((0.62, 0.05, 0.66), 1.0, rot=(-90, 0, 90), arms="sway", mood="blink")
    with Collect() as c:
        box((0.50, 0.96, 0.09), (0, 0, 0.045), r=0.04, m=mat("case", "#2c2955", rough=0.25, coat=0.9, sss=0))
        box((0.44, 0.88, 0.02), (0, 0, 0.094), r=0.008, m=mat("scr", "#3df0c4", rough=0.1, coat=1, emit=0.7, sss=0))
    group(c.objs, (-0.36, 0.05, 1.20), (0, 0, 0), 1.0)


def drop():
    """off it went"""
    dumpling((-0.35, 0, 0), 1.0, arms="cheer", mood="dizzy")
    with Collect() as c: glass(level=0.55, straw=False)
    group([o for o in c.objs if o.parent is None], (0.92, -0.1, 1.38), (0, 118, 0), 0.80)
    d = DRINK(); tube([(1.62, -0.12, 1.12), (1.80, -0.12, 0.92), (1.84, -0.12, 0.45)], 0.12, d, bez=True, radii=[1.0, 0.9, 0.55])
    cyl(0.40, 0.05, (1.80, -0.12, 0.03), b=0.022, m=d); drops(((1.36, -0.3, 0.66, 0.08), (2.14, -0.2, 0.34, 0.07), (1.44, -0.4, 0.10, 0.06)))


# name: (what, pitch, how wide the frame, where it looks (x, z), drawn at, kept at)
SHOTS = dict(carry=(carry, 14, 2.95, (0.08, 1.16), 800, 560), lie=(lie, 38, 3.2, (0.05, 0.55), 800, 560), drop=(drop, 18, 3.75, (0.50, 0.95), 800, 560))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, (x, z), big, small = SHOTS[name]; start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (x, 0, z))
        png = f"{OUT}/topoff-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
