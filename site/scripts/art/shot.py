"""追着镜头跑's own pictures (docs/ART.md): a phone on legs with two after it, a squad that made it into the print, and
the one who didn't.

    python shot.py               all, into site/public/art/v1/shot
    python shot.py squad         one of them
    python shot.py --draft gone  small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/shot")
SKIN = "#fbf8ff"


def limbs(left, right, m):
    """arms of its own, in a pose: elbow and hand, each side"""
    for sx, (elbow, hand) in ((-1, left), (1, right)):
        tube([(sx * 0.54, -0.02, 0.62), (elbow[0], -0.06, elbow[1]), (hand[0], -0.10, hand[1])], 0.088, m, bez=False)
        ball(0.115, (hand[0], -0.10, hand[1]), m=m, seg=24)


def poser(loc, k, left, right, mood="wow", rot=(0, 0, 0), color=SKIN, look=(0, 0)):
    with Collect() as c:
        dumpling((0, 0, 0), 1.0, color=color, arms="none", mood=mood, look=look)
        limbs(left, right, mat("skin" if color == SKIN else "skin" + color, color, rough=0.34, coat=0.55, sss=0.22))
    return group([o for o in c.objs if o.parent is None], loc, rot, k)


def camera_phone(loc, rot, k=1.0):
    """the phone that won't stand still: a big lens, legs, and in a hurry"""
    with Collect() as c:
        box((0.96, 0.20, 1.52), (0, 0, 1.12), r=0.09, m=mat("case", "#8f7bff", rough=0.25, coat=0.9, sss=0))
        box((0.82, 0.03, 1.36), (0, -0.10, 1.12), r=0.012, m=mat("glass", "#241f4a", rough=0.12, coat=1, sss=0))
        cyl(0.33, 0.12, (0, -0.13, 1.22), (90, 0, 0), b=0.03, m=mat("ring", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0))
        ball(0.27, (0, -0.16, 1.22), (1, 0.42, 1), mat("lens", "#1b3a6b", rough=0.05, coat=1), 48)
        ball(0.075, (-0.09, -0.275, 1.32), (1, 0.4, 1), mat("shine", "#eaf4ff", rough=0.1, emit=1.6), 24)
        ball(0.07, (0.28, -0.12, 1.68), (1, 0.45, 1), mat("rec", "#ff4d6d", rough=0.2, coat=1, emit=1.4), 24)
        leg = mat("leg", "#8f7bff", rough=0.3, coat=0.8, sss=0)
        tube([(-0.22, 0, 0.44), (-0.44, -0.02, 0.30), (-0.62, 0, 0.42)], 0.075, leg)
        tube([(0.22, 0, 0.44), (0.34, -0.02, 0.24), (0.22, -0.04, 0.06)], 0.075, leg)
        shoe = mat("shoe", "#ff6a3d", rough=0.3, coat=0.9)
        ball(0.14, (-0.70, -0.04, 0.42), (0.8, 1.2, 1.2), shoe, 24)
        ball(0.14, (0.28, -0.08, 0.07), (1.45, 1.1, 0.62), shoe, 24)
    return group([o for o in c.objs if o.parent is None], loc, rot, k)


def speed(where):
    for x, z, l in where: capsule((x, 0.1, z), (x + l, 0.1, z), 0.028, mat("speed", "#a9c4ff", rough=0.3, coat=0.8, emit=0.5))


def toy():
    camera_phone((0.80, 0.0, 0.02), (0, 11, -16), 1.0)
    poser((-0.52, -0.10, 0.03), 0.92, ((-0.98, 0.70), (-0.92, 1.26)), ((0.98, 0.78), (1.30, 0.98)), mood="wow", rot=(0, 9, 14), look=(0.5, 0.2))
    speed([(-1.42, 0.30, 0.24), (-1.36, 0.10, 0.20)])


def print_(loc, rot, w=2.7, h=2.1):
    """a paper print, its picture the colour of a lit room"""
    with Collect() as c:
        box((w, 0.07, h + 0.34), (0, 0, h / 2 + 0.17), r=0.03, m=mat("paper", "#fffaf0", rough=0.6, coat=0.1, sss=0))
        box((w - 0.26, 0.03, h - 0.22), (0, -0.045, h / 2 + 0.31), r=0.012, m=mat("room", "#4a3f96", rough=0.45, coat=0.4, emit=0.18, sss=0))
    return group([o for o in c.objs if o.parent is None], loc, rot, 1)


def squad():
    print_((0, 0.42, 0.02), (-5, 0, 0), 3.3, 1.72)
    poser((-1.00, 0.02, 0.32), 0.80, ((-0.98, 0.78), (-0.90, 1.36)), ((0.98, 0.78), (0.90, 1.36)), mood="wow")
    poser((0.02, -0.12, 0.32), 0.84, ((-0.92, 0.94), (-0.34, 1.42)), ((0.92, 0.94), (0.34, 1.42)), mood="smile", color="#ffd9e4")
    poser((1.00, 0.02, 0.32), 0.80, ((-0.94, 0.42), (-0.56, 0.24)), ((0.88, 0.74), (0.98, 1.30)), mood="wow", color="#d8f3ff")


def gone():
    """everybody in it but one: a blank where they should be"""
    print_((-0.42, 0.42, 0.02), (-5, 0, -3), 2.5, 1.95)
    poser((-1.02, 0.06, 0.36), 0.66, ((-0.98, 0.78), (-0.90, 1.36)), ((0.98, 0.78), (0.90, 1.36)), mood="wow", color="#ffd9e4")
    ghost = mat("ghost", "#fffaf0", rough=0.5, coat=0.2, emit=0.55)
    pts = []
    for i in range(40):
        a = i * 2 * math.pi / 40; r = 1 / max(abs(math.cos(a)) ** 3 + abs(math.sin(a)) ** 3, 1e-6) ** (1 / 3)
        pts.append((0.06 + 0.40 * r * math.cos(a), 0.80 + 0.38 * r * math.sin(a)))
    for i in range(0, 40, 2):
        (x0, z0), (x1, z1) = pts[i], pts[(i + 1) % 40]; capsule((x0, 0.24, z0), (x1, 0.24, z1), 0.026, ghost)
    poser((1.34, -0.22, 0.03), 0.80, ((-0.98, 0.72), (-1.36, 0.92)), ((0.92, 0.94), (0.92, 1.46)), mood="dizzy", rot=(0, -13, -12), look=(-0.6, 0.1))
    speed([(1.98, 0.40, 0.24), (2.02, 0.62, 0.20)])


# name: (what, pitch, how wide the frame, where it looks (x, z), drawn at, kept at)
SHOTS = dict(squad=(squad, 10, 3.95, (0.0, 1.02), 800, 560), gone=(gone, 10, 4.3, (0.16, 1.0), 800, 560))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, (x, z), big, small = SHOTS[name] if name in SHOTS else (toy, 14, 3.2, (0.1, 1.0), 800, 560); start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (x, 0, z))
        png = f"{OUT}/shot-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
