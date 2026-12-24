"""暗号上菜's own pictures (docs/ART.md): the lid, what is under it, and the pot.

    python orderup.py                 every one, into site/public/art/v1/orderup
    python orderup.py lid red         some of them
    python orderup.py --draft pot     small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *
from models import sdf_mesh, sd_cap, sd_ell, smin, smax, W, INK
import numpy as np

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/orderup")
GOLD = lambda: mat("gold", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0)


def saucer(rim, body="#f4f1ff"):
    plate(color=body, rim=rim, R=1.16)


def bowl_of(rim, soup, inside):
    """a wide bowl, filled"""
    lathe(round_profile([(0, 0.0), (0.42, 0.0), (0.44, 0.07), (0.80, 0.24), (1.04, 0.56), (0.97, 0.57), (0.75, 0.30), (0, 0.18)], 0.05), mat("bowl", rim, rough=0.16, coat=1.0, sss=0.08))
    torus(1.005, 0.042, (0, 0, 0.565), m=mat("bowli", inside, rough=0.2, coat=1))
    cyl(0.945, 0.03, (0, 0, 0.47), b=0.01, m=mat("soup", soup, rough=0.07, coat=1.0, sss=0.2))


def pepper(loc, rot, k=1.0, color="#ff1f2d", eyes=False):
    with Collect() as c:
        body = mat("pep", color, rough=0.14, coat=1.0, sss=0.1); stem = mat("stem", "#3fd36b", rough=0.3, coat=0.7)
        pts = [(-0.62, 0, 0.0), (-0.30, 0, -0.10), (0.08, 0, -0.08), (0.42, 0, 0.06), (0.70, 0, 0.34)]
        tube(pts, 0.25, body, bez=True, radii=[1.0, 1.12, 0.92, 0.55, 0.10])
        ball(0.20, (-0.76, 0, 0.03), (0.6, 1.05, 1.05), stem); tube([(-0.80, 0, 0.05), (-0.96, 0, 0.10), (-1.06, 0, 0.24)], 0.055, stem, bez=True)
    return group(c.objs, loc, rot, k)


def lid():
    saucer("#8f7bff")
    s = mat("dome", "#c9c2f4", rough=0.14, metal=0.72, coat=0.9, sss=0)
    with Collect() as c:
        lathe(round_profile([(0.0, 0.80), (0.34, 0.77), (0.68, 0.60), (0.88, 0.32), (0.94, 0.08), (1.02, 0.06), (1.03, 0.02), (0.92, 0.02), (0.84, 0.32), (0, 0.74)], 0.05), s, 160)
        torus(0.955, 0.020, (0, 0, 0.075), m=GOLD()); ball(0.125, (0, 0, 0.93), m=GOLD()); cyl(0.07, 0.10, (0, 0, 0.82), b=0.02, m=s)
    group(c.objs, (0, 0, 0.13))


def red():
    bowl_of("#ff3b30", "#e0240f", "#ff6a55")
    oil = mat("oil", "#ff8a1f", rough=0.05, coat=1); rs = random.Random(4)
    for i in range(15):
        a, r = rs.uniform(0, 6.28), rs.uniform(0.1, 0.84); ball(rs.uniform(0.035, 0.085), (r * math.cos(a), r * math.sin(a), 0.488), (1, 1, 0.16), oil, 24)
    pepper((-0.18, 0.10, 0.62), (0, 0, 24), 0.62); pepper((0.30, -0.34, 0.60), (0, 0, 196), 0.46)
    beef = mat("beef", "#c4493c", rough=0.4, coat=0.5, sss=0.2)
    for x, y, r in ((0.46, 0.36, 20), (-0.52, -0.38, -30)): box((0.42, 0.30, 0.13), (x, y, 0.53), (8, -6, r), 0.06, beef)
    for i in range(6): a = i * 1.05 + 0.4; torus(0.055, 0.021, (0.62 * math.cos(a), 0.62 * math.sin(a), 0.51), (rs.uniform(-25, 25), rs.uniform(-25, 25), 0), mat("scal", "#58dc74", rough=0.35, coat=0.6))


def clear():
    bowl_of("#18b7e8", "#fff0cf", "#3fd0ff")
    white = mat("ball", "#fffdf8", rough=0.28, coat=0.8, sss=0.3)
    for x, y, r in ((-0.36, 0.20, 0.27), (0.12, 0.42, 0.24), (0.04, -0.20, 0.26)): ball(r, (x, y, 0.52), (1, 1, 0.85), white)
    g = mat("goji", "#ff5a3c", rough=0.2, coat=1)
    for x, y, r in ((0.52, 0.10, 30), (-0.62, -0.28, 80), (0.40, -0.50, 0), (-0.20, -0.62, 50)): o = ball(0.07, (x, y, 0.50), (1.5, 0.9, 0.8), g, 24); o.rotation_euler = (0, 0, math.radians(r))
    leaf = mat("leaf", "#4fd36b", rough=0.3, coat=0.8, sss=0.15)
    for x, y, r in ((0.62, -0.24, 30), (0.52, 0.50, 120), (-0.66, 0.42, 60)): o = ball(0.17, (x, y, 0.51), (1.2, 0.62, 0.16), leaf, 32); o.rotation_euler = (0, 0, math.radians(r))
    for i in range(5): a = i * 1.26; torus(0.05, 0.019, (0.76 * math.cos(a), 0.76 * math.sin(a), 0.50), (12, -14, 0), leaf)


def plain():
    saucer("#6d678f", "#d9d5ea")
    bun = mat("bun", "#ece6da", rough=0.42, coat=0.3, sss=0.3)
    def f(X, Y, Z):
        a = np.arctan2(Y, X); r = np.hypot(X, Y)
        return smax(sd_ell(X, Y, Z, (0, 0, 0.26), (0.64, 0.64, 0.46)) + 0.028 * np.cos(a * 11 + Z * 3) * np.clip((Z - 0.30) * 2.2, 0, 1) * np.clip(1.2 - r, 0, 1), 0.04 - Z, 0.08)
    sdf_mesh(f, (-0.8, -0.8, -0.02), (0.8, 0.8, 0.95), 130, bun, (0, 0, 0.09)); ball(0.10, (0, 0, 0.79), (1, 1, 0.6), bun)


def chili():
    saucer("#ff1f2d", "#2a1f4a")
    with Collect() as c:
        body = mat("dev", "#ff1226", rough=0.13, coat=1.0, sss=0.1, emit=0.12)
        sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (0, 0, 0.80), (0.54, 0.48, 0.50)), sd_cap(X, Y, Z, (0.0, 0, 0.55), (0.26, -0.10, 0.10), 0.33, 0.07), 0.16), (-0.7, -0.7, -0.05), (0.7, 0.7, 1.4), 120, body)
        for s in (-1, 1): tube([(s * 0.30, 0, 1.18), (s * 0.44, 0, 1.36), (s * 0.40, 0, 1.58)], 0.085, INK(), bez=True, radii=[1.0, 0.75, 0.16])
        stem = mat("stem", "#3fd36b", rough=0.3, coat=0.7); ball(0.17, (0, 0, 1.27), (1, 1, 0.5), stem); tube([(0, 0, 1.30), (0.03, 0, 1.45), (0.10, 0, 1.52)], 0.05, stem, bez=True)
        face(0, -0.46, 0.86, 0.92, mood="smile", cheek=mat("ck", "#ff7a5a", rough=0.5, coat=0.2))
        for s in (-1, 1): tube([(s * 0.10, -0.49, 1.02), (s * 0.34, -0.42, 1.11)], 0.026, INK())
    group(c.objs, (0, 0, 0.12), (-10, 0, 0), 1.0)


def swirl(R, n=60, a=0.0):
    """the wall down the middle of a two-broth pot"""
    return [(R * math.sin(math.pi * t) * 0.42 * (1 if t < 0 else 1), R * t) for t in np.linspace(-1, 1, n)]


def pot_body():
    """鸳鸯锅: brass, two ears, red on the left and clear on the right"""
    brass = mat("brass", "#ffb84d", rough=0.17, metal=0.82, coat=0.6, sss=0); R = 0.98
    lathe(round_profile([(0, 0.10), (0.80, 0.10), (0.98, 0.26), (1.06, 0.72), (1.13, 0.76), (1.13, 0.82), (1.00, 0.82), (0.93, 0.34), (0.70, 0.22), (0, 0.22)], 0.05), brass, 160)
    for s in (-1, 1): tube([(s * 1.06, -0.26, 0.66), (s * 1.36, -0.22, 0.74), (s * 1.36, 0.22, 0.74), (s * 1.06, 0.26, 0.66)], 0.062, brass, bez=True)
    wall = swirl(R)
    z = 0.64
    left = [(R * math.cos(a), R * math.sin(a)) for a in np.linspace(math.pi / 2, 3 * math.pi / 2, 60)] + wall
    right = [(R * math.cos(a), R * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 60)] + wall[::-1]
    shape(left, 0.05, 0.006, (0, 0, z), m=mat("hot", "#e8230f", rough=0.06, coat=1, sss=0.15)); shape(right, 0.05, 0.006, (0, 0, z), m=mat("mild", "#ffedc4", rough=0.07, coat=1, sss=0.25))
    tube([(x, y, z + 0.09) for x, y in wall], 0.048, brass); return z


def pot():
    z = pot_body(); rs = random.Random(6); oil = mat("oil", "#ff9327", rough=0.05, coat=1)
    for _ in range(26):
        x, y = rs.uniform(-0.85, -0.06), rs.uniform(-0.8, 0.8)
        if math.hypot(x, y) < 0.84 and x < 0.42 * math.sin(math.pi * y / 0.98) * 0.98 - 0.12: ball(rs.uniform(0.03, 0.07), (x, y, z + 0.028), (1, 1, 0.16), oil, 20)
    pepper((-0.52, 0.12, z + 0.10), (0, 0, 62), 0.42); pepper((-0.40, -0.44, z + 0.10), (0, 0, 160), 0.34)
    leaf = mat("leaf", "#4fd36b", rough=0.3, coat=0.8); white = mat("ball", "#ffffff", rough=0.28, coat=0.8, sss=0.3)
    for x, y in ((0.62, 0.50), (0.30, 0.66)): ball(0.15, (x, y, z + 0.03), (1, 1, 0.85), white)
    for x, y, r in ((0.72, 0.06, 30), (0.16, -0.62, 100)): o = ball(0.12, (x, y, z + 0.035), (1.2, 0.62, 0.18), leaf, 24); o.rotation_euler = (0, 0, math.radians(r))
    dumpling((0.40, -0.16, z - 0.07), 0.50, arms="cheer", mood="happy")
    ch = mat("chop", "#5a3df0", rough=0.25, coat=0.95); tip = GOLD()
    for dx, dy in ((0, 0), (0.13, 0.05)): capsule((-0.44 + dx, 0.46 + dy, z + 0.02), (-0.92 + dx, 0.86 + dy, 1.62), 0.036, ch); capsule((-0.905 + dx, 0.848 + dy, 1.585), (-0.93 + dx, 0.868 + dy, 1.645), 0.041, tip)


def pot_over():
    """the devil's in it: over it goes"""
    with Collect() as c:
        pot_body()
    group(c.objs, (0.32, 0.42, 1.02), (0, -128, -14), 0.86)
    def spill(k, z):
        def f(X, Y, Z):
            d = None
            for x, y, r in ((-0.10, 0.0, 0.56), (-0.66, -0.12, 0.42), (-0.36, -0.52, 0.36), (0.40, -0.44, 0.34), (0.70, 0.02, 0.30), (-1.08, -0.42, 0.17), (-0.02, -0.92, 0.15), (0.86, -0.58, 0.13)):
                q = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z * 3.4) ** 2) - r * k; d = q if d is None else smin(d, q, 0.13)
            return smax(d, 0.0 - Z, 0.03)
        return f
    sdf_mesh(spill(1.0, 0), (-1.4, -1.2, -0.02), (1.2, 0.8, 0.26), 190, mat("sp", "#ff2413", rough=0.07, coat=1, sss=0.12))
    pepper((-0.72, -0.30, 0.24), (0, 0, 30), 0.44); pepper((0.42, -0.62, 0.20), (0, 0, 200), 0.34)
    dumpling((-0.10, -0.62, 0.10), 0.50, rot=(0, -14, 0), arms="cheer", mood="dizzy")


# name: (what, pitch, how wide the frame, where it looks, drawn at, kept at)
SHOTS = dict(lid=(lid, 38, 2.62, 0.42, 480, 288), red=(red, 38, 2.62, 0.42, 480, 288), clear=(clear, 38, 2.62, 0.42, 480, 288), plain=(plain, 38, 2.62, 0.42, 480, 288), chili=(chili, 30, 2.62, 0.70, 560, 384),
             pot=(pot, 40, 3.05, 0.60, 900, 720), over=(pot_over, 32, 3.10, 0.72, 900, 720))

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or list(SHOTS):
        make, pitch, wide, z, big, small = SHOTS[name]; start = time.time()
        reset(); studio(); bounce(color="#8f86c8"); make(); camera(pitch, wide, (0, 0, z))
        png = f"{OUT}/orderup-{name}.png"; render(png, big // 2 if draft else big, 16 if draft else 48)
        if not draft: Image.open(png).convert("RGBA").resize((small, small), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
