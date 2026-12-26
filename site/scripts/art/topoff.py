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


def tub():
    """a team's tub: thick clear glass with a gold lip and two gold rings, empty. The page draws the water behind it
    (src/party/topoff/Tubs.tsx has the same numbers: inside it is 0.80 wide at 0.13 and 0.99 at 1.42)"""
    g = mat("glass", "#e9f5ff", rough=0.03, coat=1, sss=0, alpha=0.13); gold = mat("gold", "gold", rough=0.16, metal=0.92, coat=0.6, sss=0)
    lathe(round_profile([(0, 0.0), (0.82, 0.0), (0.88, 0.07), (1.07, 1.42), (0.99, 1.42), (0.80, 0.14), (0, 0.13)], 0.035), g, 200)
    torus(1.03, 0.058, (0, 0, 1.42), m=gold)
    # (only the front of the foot: the far side of it is behind the water)
    tube([(0.845 * math.sin(a), -0.845 * math.cos(a), 0.035) for a in [math.radians(t) for t in range(-90, 91, 5)]], 0.030, gold, bez=False)
    for k in (0.25, 0.5, 0.75):  # a line for every quarter, in front
        z = 0.13 + 1.29 * k; r = 0.88 + 0.19 * (z - 0.07) / 1.35 + 0.004
        tube([(r * math.sin(a), -r * math.cos(a), z) for a in [0.42 + 0.05 * i for i in range(9 if k == 0.5 else 6)]], 0.014, mat("line", "#ffffff", rough=0.3, coat=0.5, emit=0.35), bez=False)
    for sx in (-1, 1):
        ball(0.085, (sx * 1.04, -0.05, 1.12), m=gold); torus(0.19, 0.036, (sx * 1.10, -0.10, 0.94), (90, 0, 24 * sx), m=gold)


def calm(im, name):
    """clear glass comes out grainy: its flat parts are smoothed, its edges kept (else the tub is 78 KB)"""
    if name != "tub": return im
    import numpy as np
    from scipy.ndimage import median_filter
    a = np.asarray(im).astype("float32"); soft = np.stack([median_filter(a[..., i], 9) for i in range(4)], -1)
    keep = np.clip(np.abs(a - soft).max(-1, keepdims=True) / 40 - 0.6, 0, 1)  # (an edge, a glint)
    a = a * keep + soft * (1 - keep)
    a[..., 3] *= 0.42 + 0.58 * np.clip((a[..., 3] - 130) / 80, 0, 1)  # (the glass thinner, the gold as it is: the water shows its colour)
    return Image.fromarray(a.round().astype("uint8"), "RGBA")


# name: (what, pitch, how wide the frame, where it looks (x, z), drawn at, kept at)
SHOTS = dict(carry=(carry, 14, 2.95, (0.08, 1.16), 800, 560), lie=(lie, 38, 3.2, (0.05, 0.55), 800, 560), drop=(drop, 18, 3.75, (0.50, 0.95), 800, 560), tub=(tub, 14, 2.90, (0.0, 0.72), 800, 560))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, (x, z), big, small = SHOTS[name]; start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (x, 0, z))
        png = f"{OUT}/topoff-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: calm(Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS), name).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
