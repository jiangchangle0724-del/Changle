"""接得上's own pictures (docs/ART.md): 团子 speaking into a microphone that is a lit bomb, and just after it went off.

    python saynext.py              both, into site/public/art/v1/saynext
    python saynext.py lit          one of them
    python saynext.py --draft lit  small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/saynext")
HOT = "#ffb020"


def spark(loc, k=1.0):
    x, y, z = loc
    group([shape(star(0.30 * k, 0.12 * k, 8), 0.06, 0.02, (0, 0, 0), (90, 0, 0), mat("spark", "#ffd23f", rough=0.2, coat=1, emit=1.6)),
           shape(star(0.17 * k, 0.07 * k, 8, 70), 0.06, 0.02, (0, -0.06, 0), (90, 0, 0), mat("core", "#fff6d8", rough=0.2, coat=1, emit=2.4))], (x, y, z))
    for i in range(7):
        a = i * 0.9 + 0.3; r = (0.40 + 0.10 * (i % 3)) * k
        ball(0.028 * k, (x + r * math.cos(a), y - 0.04, z + r * math.sin(a)), m=mat("bit", HOT, rough=0.2, emit=1.8), seg=16)


def mic():
    """a stage microphone whose head is a round bomb, its fuse alight"""
    cyl(0.13, 0.80, (0, 0, 0.40), b=0.04, m=mat("grip", "#8f7bff", rough=0.28, coat=0.9, sss=0), r2=0.19)
    torus(0.205, 0.05, (0, 0, 0.82), m=mat("ring", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0))
    ball(0.50, (0, 0, 1.24), m=mat("bomb", "#ff6a3d", rough=0.24, coat=1, sss=0.1))
    torus(0.503, 0.032, (0, 0, 1.24), m=mat("band", "#ffd9a8", rough=0.2, coat=1))
    cyl(0.15, 0.15, (0.13, 0, 1.75), (0, 14, 0), b=0.03, m=mat("cap", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0))
    tube([(0.15, 0, 1.80), (0.22, 0, 2.06), (0.46, 0, 2.16), (0.62, 0, 2.02)], 0.045, mat("fuse", "#f4e3c2", rough=0.7, coat=0.1), bez=True)
    spark((0.66, -0.04, 1.99))


def toy(mood="wow"):
    dumpling((-0.42, 0.10, 0), 1.0, arms="point", mood=mood, look=(0.5, 0.3))
    with Collect() as c: mic()
    group([o for o in c.objs if o.parent is None], (0.74, -0.24, 0.02), (0, -10, 0), 0.86)


def boom():
    """sooty, and nobody hurt"""
    burst = mat("puff", "#ffcf6b", rough=0.5, coat=0.2, emit=0.25)
    group([shape(star(1.42, 0.98, 13), 0.12, 0.05, (0, 0, 0), (90, 0, 0), mat("bang", "#ff6a3d", rough=0.35, coat=0.8, emit=0.25)),
           shape(star(1.18, 0.78, 13, 76), 0.12, 0.05, (0, -0.10, 0), (90, 0, 0), burst)], (0, 0.75, 0.98))
    dumpling((0, 0, 0), 1.0, color="#b9b2cf", arms="sway", mood="dizzy")
    soot = mat("soot", "#5b5575", rough=0.8, coat=0)
    for x, z, r in ((-0.40, 0.98, 0.10), (0.42, 0.88, 0.075), (0.30, 0.26, 0.09), (-0.44, 0.32, 0.06)): ball(r, (x, -0.50, z), (1, 0.18, 0.8), soot, 24)
    puff = mat("smoke", "#cfc8e6", rough=0.7, coat=0, sss=0.2)
    for x, z, r in ((0.05, 1.32, 0.17), (0.20, 1.55, 0.13), (0.10, 1.74, 0.09), (-0.95, 0.16, 0.20), (-1.20, 0.10, 0.13), (0.98, 0.16, 0.22), (1.25, 0.10, 0.12)): ball(r, (x, -0.1, z), m=puff, seg=32)


# name: (what, pitch, how wide the frame, where it looks (x, z), drawn at, kept at)
SHOTS = dict(lit=(toy, 14, 2.95, (0.12, 1.02), 800, 560), boom=(boom, 12, 3.35, (0.0, 0.90), 800, 560))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, (x, z), big, small = SHOTS[name]; start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (x, 0, z))
        png = f"{OUT}/saynext-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
