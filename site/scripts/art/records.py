"""猜歌名's record sleeves: one toy for each record in the crate (docs/ART.md). The page paints the sleeve itself.
Units as in models.py: about 2 wide and 1.6 tall, standing on z = 0, facing -Y.

    python records.py [--draft] [ktv ...]      these records, or all of them
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from models import *


def M(name, color, **k): return mat(name, color, **{**dict(rough=0.24, coat=0.95, sss=0.1), **k})
def GOLD(): return mat("gold", "#ffcf5c", rough=0.2, metal=0.72, coat=0.7, sss=0)
def STEEL(): return mat("steel", "#eef0ff", rough=0.14, metal=0.95, coat=0.5, sss=0)
def glow(color, k=2.0): return mat("glow" + color, color, rough=0.2, coat=0.4, sss=0, emit=k)


def mic(loc=(0, 0, 0), rot=(0, 0, 0), k=1.0, col="pink", grille="gold"):
    """a hand microphone, its head up"""
    with Collect() as c:
        body = M("mb", col); g = mat("gr", grille, rough=0.26, metal=0.85, coat=0.4, sss=0)
        lathe(round_profile([(0, 0), (0.085, 0), (0.10, 0.05), (0.15, 0.86), (0.165, 0.92), (0, 0.93)], 0.03), body, 64)
        torus(0.168, 0.030, (0, 0, 0.94), m=GOLD(), seg=64)
        ball(0.235, (0, 0, 1.12), (1, 1, 1.02), g, 48)
        # the mesh of the head: rings both ways
        for i in range(-4, 5):
            z = i * 0.046; r = math.sqrt(max(0.0, 0.238 ** 2 - z * z)); torus(r, 0.0075, (0, 0, 1.12 + z), m=g, seg=56)
        for i in range(9): torus(0.238, 0.0075, (0, 0, 1.12), (90, 0, 20 * i), m=g, seg=56)
        torus(0.243, 0.022, (0, 0, 1.10), m=GOLD(), seg=64)
        cyl(0.030, 0.03, (0, -0.125, 0.62), (90, 0, 0), b=0.008, m=W())
    return group(c.objs, loc, rot, k)


def heart(R=0.6, d=0.34, m=None, loc=(0, 0, 0), rot=(0, 0, 0), k=1.0):
    """a fat balloon heart, facing -Y (Taubin's heart, `d` deep)"""
    def f(X, Y, Z):
        x, y, z = X / (R * 0.88), Y / (d * 1.25), (Z / R - 0.04) * 1.12; q = x * x + 2.25 * y * y + z * z - 1; return np.clip(q ** 3 - x * x * z ** 3 - 0.1125 * y * y * z ** 3, -0.5, 0.5)
    o = sdf_mesh(f, (-1.25 * R, -1.1 * d, -1.1 * R), (1.25 * R, 1.1 * d, 1.25 * R), 130, m or M("ht", "rose")); return group([o], loc, rot, k)


# ------------------------------------------------------------------ the toys
def hits():
    with Collect() as c:
        dumpling((0, 0, 0), 1.10, arms="none", mood="happy"); skin = mat("skin", "#fbf8ff", rough=0.34, coat=0.55, sss=0.22)
        tube([(-0.60, 0, 0.72), (-0.90, -0.02, 0.96), (-0.94, -0.02, 1.30)], 0.094, skin, bez=True); tube([(0.60, -0.02, 0.66), (0.86, -0.22, 0.52), (0.72, -0.54, 0.50)], 0.094, skin, bez=True)
        mic((0.98, -0.62, 0.02), (8, -26, 0), 0.80, "violet")
    group([o for o in c.objs if o.parent is None], (-0.12, 0.05, 0), (0, -5, 4))
    for x, z, r, c in ((-1.0, 1.36, 0.05, "aqua"), (1.12, 1.42, 0.042, "pink"), (-1.05, 0.55, 0.036, "lemon")): ball(r, (x, -0.2, z), m=M("sp" + c, c))

def ktv():
    mic((0.14, -0.05, 0.10), (4, 24, 0), 1.24, "pink")
    shape(star(0.34, 0.165), 0.12, 0.045, (-0.62, 0.02, 1.22), (90, 0, -8), GOLD()); shape(star(0.17, 0.08), 0.08, 0.03, (0.86, -0.1, 0.52), (90, 0, 12), GOLD())
    for i, (x, z) in enumerate(((-0.78, 0.42), (-0.52, 0.22), (0.62, 1.52))): ball(0.055 - 0.008 * i, (x, -0.25, z), m=M(f"kb{i}", ["aqua", "violet", "lemon"][i]))

def boombox():
    with Collect() as c:
        box((1.78, 0.52, 0.98), (0, 0, 0.62), r=0.15, m=M("bb", "tangerine"))
        box((1.62, 0.06, 0.82), (0, -0.255, 0.62), r=0.12, m=M("bbf", "#3a1f5c"))
        for s in (-1, 1):
            cyl(0.30, 0.10, (s * 0.50, -0.29, 0.55), (90, 0, 0), b=0.02, m=M("ring", "#ffd9b8")); cyl(0.245, 0.12, (s * 0.50, -0.295, 0.55), (90, 0, 0), b=0.02, m=INK())
            ball(0.125, (s * 0.50, -0.34, 0.55), (1, 0.5, 1), M("cone", "aqua")); torus(0.19, 0.012, (s * 0.50, -0.357, 0.55), (90, 0, 0), m=M("cr", "aqua"), seg=56)
        box((0.34, 0.08, 0.24), (0, -0.29, 0.50), r=0.04, m=M("deck", "#ffd9b8")); 
        for s in (-1, 1): torus(0.045, 0.014, (s * 0.075, -0.338, 0.50), (90, 0, 0), m=INK(), seg=24)
        for i in range(5): box((0.085, 0.07, 0.05), (-0.24 + 0.12 * i, -0.285, 0.90), r=0.015, m=M(f"k{i}", ["pink", "lemon", "mint", "cyan", "violet"][i]))
        tube([(-0.72, 0, 1.05), (-0.72, 0, 1.34), (-0.60, 0, 1.44), (0.60, 0, 1.44), (0.72, 0, 1.34), (0.72, 0, 1.05)], 0.055, M("hd", "#ffd9b8"))
        for s in (-1, 1): box((0.18, 0.3, 0.08), (s * 0.6, 0, 0.09), r=0.03, m=INK())
    group(c.objs, (0, 0, 0), (0, 0, 10))
    n = note("aqua", 0.30); n.location = (0.96, -0.3, 1.30); n.rotation_euler = (0, math.radians(14), math.radians(12))

def cassette():
    with Collect() as c:
        box((1.72, 0.26, 1.10), (0, 0, 0.72), r=0.10, m=M("cs", "lemon"))
        box((1.44, 0.05, 0.66), (0, -0.125, 0.80), r=0.06, m=W())
        box((1.44, 0.055, 0.13), (0, -0.128, 1.03), r=0.03, m=M("s1", "coral")); box((1.44, 0.055, 0.07), (0, -0.128, 0.925), r=0.02, m=M("s2", "tangerine"))
        box((0.92, 0.07, 0.30), (0, -0.13, 0.70), r=0.10, m=M("win", "#3a1f5c"))
        for s in (-1, 1):
            cyl(0.115, 0.09, (s * 0.28, -0.135, 0.70), (90, 0, 0), b=0.01, m=W())
            for i in range(6): a = math.radians(60 * i + 12); box((0.03, 0.05, 0.05), (s * 0.28 + 0.07 * math.cos(a), -0.19, 0.70 + 0.07 * math.sin(a)), (0, -math.degrees(a), 0), r=0.008, m=INK(), seg=3)
        shape([(-0.52, 0), (0.52, 0), (0.44, 0.26), (-0.44, 0.26)], 0.30, 0.03, (0, 0, 0.18), (90, 0, 0), M("ft", "honey"))
        for x in (-0.28, 0.28): cyl(0.05, 0.32, (x, 0, 0.30), (90, 0, 0), b=0.01, m=INK(), v=32)
        for x in (-0.76, 0.76):
            for z in (0.27, 1.17): cyl(0.035, 0.28, (x, 0, z), (90, 0, 0), b=0.006, m=M("scr", "#c9a600"), v=24)
    group(c.objs, (0, 0, 0.02), (-6, 0, -12))
    # a loop of tape getting away
    t = tube([(0.38, -0.02, 0.18), (0.72, -0.22, 0.06), (1.02, -0.34, 0.20), (0.96, -0.36, 0.46), (0.72, -0.34, 0.36), (0.86, -0.38, 0.12), (1.20, -0.42, 0.05)], 0.018, M("tape", "#5b3a2a"), bez=True)

def neon():
    """a street sign of the kind that hung over Hong Kong: neon tube, bulbs and an arrow"""
    with Collect() as c:
        box((1.06, 0.22, 1.30), (0.16, 0, 0.98), r=0.16, m=M("sg", "#d11f45")); box((0.90, 0.05, 1.14), (0.16, -0.10, 0.98), r=0.12, m=M("sgi", "#3a0d33"))
        tube([(0.16 + x, -0.135, 0.98 + y) for x, y in rrect(0.94, 1.18, 0.13, 6)], 0.020, glow("#35e0ff", 3.0), cyclic=True)
        n = glow("#ff8ad8", 3.0)
        for x, z in ((-0.06, 0.72), (0.36, 0.82)): tube([(x + 0.105 * math.cos(a), -0.15, z + 0.075 * math.sin(a) + 0.03 * math.cos(a)) for a in [i * math.pi / 12 for i in range(24)]], 0.026, n, cyclic=True)
        tube([(0.045, -0.15, 0.75), (0.045, -0.15, 1.28), (0.465, -0.15, 1.38), (0.465, -0.15, 0.85)], 0.026, n); tube([(0.045, -0.15, 1.13), (0.465, -0.15, 1.23)], 0.026, n)
        tube([(0.17 + (0.075 if i % 2 == 0 else 0.032) * math.cos(math.radians(90 + 36 * i)), -0.15, 1.40 + (0.0 if i else 0.0) + (0.075 if i % 2 == 0 else 0.032) * math.sin(math.radians(90 + 36 * i))) for i in range(10)], 0.010, glow("#ffe36b", 3.0), cyclic=True)
        arrow = [(-0.40, 1.66), (-0.74, 1.66), (-0.74, 0.62), (-0.96, 0.62), (-0.57, 0.12), (-0.18, 0.62), (-0.40, 0.62)]
        shape(arrow, 0.16, 0.05, (0, 0.02, 0), (90, 0, 0), M("arw", "amber")); shape([(-0.57 + (x + 0.57) * 0.72, 0.90 + (z - 0.90) * 0.88) for x, z in arrow], 0.02, 0.006, (0, -0.066, 0), (90, 0, 0), M("ari", "#a12a12"))
        for i in range(9): ball(0.046, (-0.57, -0.09, 1.50 - 0.135 * i), m=glow("#fff0b8", 3.2), seg=20)
        for x in (-0.22, 0.54): tube([(x, 0, 1.62), (x, 0.02, 1.84)], 0.028, STEEL())
        tube([(-0.62, 0.02, 1.86), (0.86, 0.02, 1.86)], 0.044, STEEL())
    group(c.objs, (0.02, 0, -0.06), (0, 0, 14), 0.95)

def radio():
    with Collect() as c:
        box((1.74, 0.62, 1.06), (0, 0, 0.62), r=0.26, m=mat("wood", "#c4672f", rough=0.32, coat=0.95, sss=0.05)); box((1.50, 0.08, 0.84), (0, -0.29, 0.62), r=0.19, m=M("fr", "cream"))
        for i in range(9): box((0.028, 0.03, 0.60), (-0.60 + 0.075 * i, -0.345, 0.62), r=0.012, m=M("slat", "#d79a4e"), seg=4)
        cyl(0.245, 0.07, (0.42, -0.345, 0.70), (90, 0, 0), b=0.02, m=GOLD()); cyl(0.205, 0.075, (0.42, -0.355, 0.70), (90, 0, 0), b=0.01, m=glow("#ffedc2", 0.7))
        for i in range(11): a = math.radians(-120 + 24 * i); box((0.014, 0.02, 0.045), (0.42 + 0.165 * math.sin(a), -0.40, 0.70 + 0.165 * math.cos(a)), (0, math.degrees(a), 0), r=0.004, m=INK(), seg=2)
        tube([(0.42, -0.405, 0.70), (0.51, -0.405, 0.82)], 0.013, M("hand", "stop" if "stop" in GEL else "red"))
        for x in (0.27, 0.57): cyl(0.065, 0.10, (x, -0.36, 0.34), (90, 0, 0), b=0.015, m=GOLD())
        for x in (-0.62, 0.62): cyl(0.055, 0.12, (x, 0, 0.05), b=0.01, m=GOLD())
    group(c.objs, (0, 0, 0), (0, 0, -9))
    tube([(-0.62, 0.12, 1.12), (-0.98, 0.16, 1.70)], 0.016, STEEL()); ball(0.035, (-0.98, 0.16, 1.70), m=GOLD())
    n = note("amber", 0.32); n.location = (0.80, -0.22, 1.32); n.rotation_euler = (0, math.radians(12), math.radians(-10))

def player():
    """the little music player of the 2000s, its white earphones"""
    with Collect() as c:
        box((0.92, 0.20, 1.44), (0, 0, 0.78), r=0.16, m=M("pl", "cyan")); box((0.70, 0.04, 0.50), (0, -0.095, 1.12), r=0.05, m=INK()); box((0.64, 0.045, 0.44), (0, -0.097, 1.12), r=0.03, m=glow("#bfeaff", 0.55))
        cyl(0.285, 0.05, (0, -0.095, 0.46), (90, 0, 0), b=0.015, m=W()); cyl(0.105, 0.065, (0, -0.10, 0.46), (90, 0, 0), b=0.012, m=M("mid", "cyan"))
        ink = mat("ii", "#1a4d78", rough=0.4, coat=0.2, sss=0)
        for i, h in enumerate((0.10, 0.20, 0.30, 0.18, 0.26, 0.12)): box((0.055, 0.02, h), (-0.22 + 0.088 * i, -0.125, 0.96 + h / 2), r=0.01, m=ink, seg=3)
        shape([(-0.03, 0.045), (-0.03, -0.045), (0.05, 0)], 0.01, 0.003, (0.0, -0.137, 0.46), (90, 0, 0), W())
    group(c.objs, (0, 0, 0.02), (-7, 5, 12))
    wh = W()
    tube([(0.06, 0.02, 1.52), (0.16, 0.0, 1.76), (0.62, -0.12, 1.70), (0.86, -0.28, 1.20), (0.80, -0.40, 0.70), (1.02, -0.44, 0.34)], 0.022, wh, bez=True)
    tube([(0.74, -0.24, 1.44), (0.98, -0.26, 1.34), (1.06, -0.34, 1.00), (1.12, -0.36, 0.86)], 0.020, wh, bez=True)
    for p, r in (((1.03, -0.46, 0.27), 20), ((1.13, -0.38, 0.78), -14)):
        with Collect() as e: ball(0.105, (0, 0, 0), (1, 0.8, 1), wh); capsule((0, 0.02, -0.02), (0, 0.03, -0.24), 0.040, wh); ball(0.055, (0, -0.075, 0), (1, 0.5, 1), INK())
        group(e.objs, p, (0, r, 0))

def viral():
    with Collect() as c:
        box((0.94, 0.14, 1.66), (0, 0, 0.88), r=0.17, m=M("ph", "ink")); box((0.82, 0.04, 1.54), (0, -0.062, 0.88), r=0.13, m=mat("scr", "aqua", rough=0.2, coat=1, sss=0, emit=0.35))
        shape([(-0.13, 0.20), (-0.13, -0.20), (0.21, 0)], 0.07, 0.028, (0.0, -0.13, 0.90), (90, 0, 0), W())
        box((0.22, 0.03, 0.045), (0, -0.085, 1.55), r=0.02, m=INK())
    group(c.objs, (-0.12, 0.05, 0), (-6, -4, -12))
    heart(0.34, 0.20, M("h1", "pink"), (0.72, -0.30, 0.92), (0, 14, -8)); heart(0.21, 0.13, M("h2", "coral"), (0.92, -0.28, 1.38), (0, -12, 4)); heart(0.14, 0.09, M("h3", "rose"), (0.62, -0.30, 1.62), (0, 8, 0))
    n = note("violet", 0.30); n.location = (-0.92, -0.25, 1.22); n.rotation_euler = (0, math.radians(-12), math.radians(10))

def love():
    heart(0.80, 0.50, mat("hb", "#ff5f95", rough=0.14, coat=1.0, sss=0.12), (-0.08, 0.05, 0.92), (0, -7, 6))
    heart(0.34, 0.22, mat("hs", "#ff9cc5", rough=0.14, coat=1.0, sss=0.12), (0.78, -0.36, 0.44), (0, 13, -8))
    ball(0.05, (-0.92, -0.2, 0.46), m=M("l1", "white")); ball(0.036, (0.92, -0.2, 1.36), m=M("l2", "lemon"))

def lightstick():
    """a concert light stick: a star in a clear globe"""
    def one(loc, rot, k, col, inner):
        with Collect() as c:
            lathe(round_profile([(0, 0), (0.10, 0), (0.115, 0.06), (0.10, 0.50), (0.15, 0.62), (0.17, 0.72), (0, 0.73)], 0.03), W(), 64)
            torus(0.158, 0.028, (0, 0, 0.70), m=M("lr", col), seg=64); box((0.075, 0.03, 0.12), (0, -0.108, 0.30), r=0.02, m=M("lb", col))
            g = mat("globe", col, rough=0.05, coat=1.0, sss=0, trans=0.92, ior=1.12, alpha=0.62); ball(0.40, (0, 0, 1.08), (1, 1, 1), g)
            shape(star(0.24, 0.125), 0.13, 0.05, (0, 0, 1.08), (90, 0, 0), glow(inner, 3.0))
        return group(c.objs, loc, rot, k)
    one((-0.38, 0.05, 0.02), (0, -17, 0), 1.10, "orchid", "#ffd6ff"); one((0.52, -0.25, 0.0), (0, 20, 0), 0.92, "aqua", "#d6fbff")
    for x, z, r, c in ((0.08, 1.72, 0.045, "lemon"), (-1.02, 0.62, 0.04, "pink"), (1.12, 0.52, 0.04, "violet")): ball(r, (x, -0.2, z), m=M("s" + c, c))

def catphones():
    """cat-eared headphones, and petals"""
    with Collect() as c:
        pk = M("cp", "#ff8fc0"); wh = W()
        tube([(0.80 * math.cos(math.radians(a)), 0, 0.62 + 0.88 * math.sin(math.radians(a))) for a in range(0, 181, 9)], 0.085, pk)
        tube([(0.70 * math.cos(math.radians(a)), 0, 0.62 + 0.78 * math.sin(math.radians(a))) for a in range(25, 156, 9)], 0.050, wh)
        for s in (-1, 1):
            cyl(0.33, 0.20, (s * 0.80, 0, 0.58), (0, 90, 0), b=0.07, m=pk); cyl(0.30, 0.14, (s * 0.68, 0, 0.58), (0, 90, 0), b=0.05, m=M("pad", "#5b2d6e")); cyl(0.17, 0.05, (s * 0.905, 0, 0.58), (0, 90, 0), b=0.015, m=glow("#ffd1e6", 1.2))
            a = math.radians(90 - s * 31); x, z = 0.88 * math.cos(a), 0.62 + 0.95 * math.sin(a)
            shape([(-0.21, -0.12), (0.21, -0.12), (0.0, 0.30)], 0.15, 0.055, (x, 0, z), (90, 0, 0), pk).rotation_euler[1] = math.radians(s * 27)
            shape([(-0.11, -0.05), (0.11, -0.05), (0.0, 0.17)], 0.17, 0.03, (x, -0.012, z), (90, 0, 0), M("in", "pink")).rotation_euler[1] = math.radians(s * 27)
    group(c.objs, (0, 0.05, 0.02), (-4, 0, -14))
    pt = M("petal", "#ffd1e4")
    for x, y, z, r, k in ((-0.98, -0.5, 1.30, 20, 1.0), (0.98, -0.4, 1.46, -30, 0.8), (0.22, -0.6, 0.30, 50, 1.1), (-0.30, -0.65, 0.62, -20, 0.7), (1.05, -0.5, 0.20, 10, 0.9)):
        shape([(0, -0.12), (0.085, 0.0), (0.06, 0.10), (0.0, 0.065), (-0.06, 0.10), (-0.085, 0.0)], 0.02, 0.008, (x, y, z), (72, r, r), pt, bez=True).scale = (k,) * 3

def clapper():
    with Collect() as c:
        box((1.44, 0.14, 0.92), (0, 0, 0.50), r=0.07, m=M("cl", "ink"))
        for i in range(2): box((1.16, 0.03, 0.022), (0, -0.075, 0.62 - 0.24 * i), r=0.008, m=W(), seg=3)
        shape([(-0.09, 0.13), (-0.09, -0.13), (0.14, 0)], 0.05, 0.018, (0.40, -0.09, 0.28), (90, 0, 0), M("pl", "amber"))
        def bar(z, rot):
            with Collect() as b:
                box((1.44, 0.15, 0.20), (0.72, 0, 0), r=0.05, m=W())
                for i in range(4): shape([(0.12 + 0.36 * i, -0.095), (0.30 + 0.36 * i, -0.095), (0.38 + 0.36 * i, 0.095), (0.20 + 0.36 * i, 0.095)], 0.165, 0.008, (0, 0, 0), (90, 0, 0), INK())
            return group(b.objs, (-0.72, 0, z), (0, rot, 0))
        bar(1.05, 0); bar(1.26, -20)
    group(c.objs, (-0.16, 0.12, 0), (0, 0, 12))
    # popcorn
    with Collect() as p:
        lathe([(0, 0), (0.25, 0), (0.345, 0.66), (0.325, 0.66), (0.24, 0.03), (0, 0.03)], M("bk", "red"), 96)
        for i in range(8): a = math.radians(45 * i + 10); shape([(-0.055, 0.0), (0.055, 0.0), (0.075, 0.64), (-0.075, 0.64)], 0.012, 0.004, (0.252 * math.cos(a), 0.252 * math.sin(a), 0.012), (90, 0, 45 * i + 100), W()).rotation_euler[0] = math.radians(90 - 8.2)
        random.seed(4); corn = M("corn", "#fff0c4", rough=0.5, coat=0.3, sss=0.3)
        for i in range(26): a, r = random.random() * 6.283, 0.27 * math.sqrt(random.random()); ball(0.075 + 0.03 * random.random(), (r * math.cos(a), r * math.sin(a), 0.70 + 0.20 * (1 - r / 0.3) + 0.04 * random.random()), (1, 1, 0.85), corn, 20)
    group(p.objs, (0.70, -0.44, 0), (0, 5, 0), 1.0)

def duck():
    y = M("dk", "lemon")
    with Collect() as c:
        def f(X, Y, Z):
            body = sd_ell(X, Y, Z, (0, 0.08, 0.40), (0.56, 0.66, 0.40)); tail = sd_cap(X, Y, Z, (0, 0.55, 0.50), (0, 0.84, 0.80), 0.20, 0.05); head = sd_ell(X, Y, Z, (0, -0.26, 1.02), (0.42, 0.40, 0.40)); return smin(smin(body, tail, 0.16), head, 0.12)
        sdf_mesh(f, (-0.8, -0.9, -0.05), (0.8, 1.05, 1.6), 130, y)
        for s in (-1, 1): sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z, (0, 0, 0), (0.13, 0.32, 0.20)), (-0.3, -0.5, -0.4), (0.3, 0.5, 0.4), 60, y, (s * 0.52, 0.14, 0.48), (0, s * 10, s * -8)); ball(0.062, (s * 0.17, -0.625, 1.10), (1, 0.5, 1.2), INK()); ball(0.020, (s * 0.17 - 0.02, -0.655, 1.135), m=W()); ball(0.08, (s * 0.29, -0.565, 0.98), (1.1, 0.4, 0.7), M("ck", "#ff9b6b", rough=0.5))
        sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (0, 0, 0.022), (0.17, 0.15, 0.045)), sd_ell(X, Y, Z, (0, 0.01, -0.03), (0.13, 0.12, 0.035)), 0.02), (-0.3, -0.3, -0.2), (0.3, 0.3, 0.2), 70, M("bk", "tangerine"), (0, -0.68, 0.98))
        tube([(0, -0.26, 1.40), (-0.02, -0.24, 1.52), (0.06, -0.20, 1.56)], 0.035, y, bez=True)
    group(c.objs, (-0.10, 0.10, 0), (0, 0, 24), 1.04)
    n = note("lime", 0.34); n.location = (0.86, -0.30, 1.16); n.rotation_euler = (0, math.radians(12), math.radians(-10))
    ball(0.13, (-0.92, -0.35, 1.34), m=mat("bub", "aqua", rough=0.05, coat=1, sss=0, trans=0.9, ior=1.1, alpha=0.6)); ball(0.08, (-0.74, -0.35, 1.62), m=mat("bub2", "rose", rough=0.05, coat=1, sss=0, trans=0.9, ior=1.1, alpha=0.6))

def santa():
    """骰子团子 in a red hat, singing under the snow"""
    dumpling((-0.04, 0.04, 0), 1.04, arms="cheer", mood="happy")
    with Collect() as c:
        red = M("rd", "red", rough=0.55, coat=0.2, sss=0.1); wh = M("fl", "#ffffff", rough=0.8, coat=0.0, sss=0.3)
        pts = [(0, 0, 0), (0.02, 0, 0.24), (0.20, -0.02, 0.46), (0.50, -0.04, 0.44)]; tube(pts, 0.30, red, bez=True, radii=[1.55, 1.05, 0.55, 0.16])
        torus(0.45, 0.115, (0, 0, 0.0), m=wh, seg=80); ball(0.135, (0.58, -0.05, 0.40), m=wh)
    group(c.objs, (-0.04, 0.0, 1.17), (-8, -6, 0), 0.98)
    random.seed(7)
    for i in range(16): ball(0.022 + 0.022 * random.random(), (random.uniform(-1.15, 1.15), random.uniform(-0.9, -0.4), random.uniform(0.2, 1.9)), m=glow("#ffffff", 0.7), seg=12)
    for s, x in ((1, 0.98), (-1, -1.0)): cyl(0.10, 0.07, (x, -0.35, 0.13), b=0.02, m=GOLD()); ball(0.13, (x, -0.35, 0.13), m=M(f"or{s}", "green" if s > 0 else "red"))

def nonla():
    """骰子团子 under a cone hat, a lotus beside it"""
    dumpling((-0.10, 0.05, 0), 1.06, arms="wave", mood="smile")
    lathe([(0.0, 0.52), (0.05, 0.49), (0.86, 0.02), (0.88, 0.0), (0.84, -0.005), (0.0, 0.40)], mat("straw", "#f7dfa0", rough=0.55, coat=0.35, sss=0.12), 160, (-0.10, 0.02, 1.10)).rotation_euler = (math.radians(-9), math.radians(-7), 0)
    with Collect() as h:
        for i in range(1, 7): torus(0.86 * i / 7, 0.006, (0, 0, 0.51 - 0.49 * i / 7), m=mat("rg", "#d9b25f", rough=0.6, coat=0.1), seg=80)
    group(h.objs, (-0.10, 0.02, 1.10), (-9, -7, 0))
    with Collect() as c:
        for ring, (n, tilt, k, col) in enumerate(((8, 62, 1.0, "#ff8fc0"), (6, 36, 0.88, "#ffb3d6"), (4, 16, 0.72, "#ffd6ea"))):
            for i in range(n):
                p = sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z, (0, 0, 0.17), (0.095, 0.03, 0.18)), (-0.15, -0.08, -0.02), (0.15, 0.08, 0.38), 40, M(f"p{ring}", col, sss=0.3)); a = 360 / n * i + ring * 20
                p.rotation_mode = "XYZ"; p.rotation_euler = (Matrix.Rotation(math.radians(a), 4, "Z") @ Matrix.Rotation(math.radians(tilt), 4, "X")).to_euler(); p.scale = (k * 1.25,) * 3
        ball(0.07, (0, 0, 0.08), m=M("ctr", "lemon"))
        lathe([(0, -0.02), (0.44, -0.03), (0.46, -0.01), (0, 0.01)], M("leaf", "jade"), 96)
    group(c.objs, (0.80, -0.48, 0.06), (0, 0, 0), 1.0)

def piano():
    with Collect() as c:
        blk = M("pn", "ink"); wh = W()
        out = [(-0.80, -0.55), (0.80, -0.55), (0.80, 0.10), (0.62, 0.42), (0.30, 0.50), (0.05, 0.72), (-0.30, 1.05), (-0.66, 1.02), (-0.80, 0.75)]
        shape(out, 0.24, 0.05, (0, 0, 0.72), m=blk)
        lid = shape(out, 0.05, 0.02, (0, 0, 0), m=blk); lid.parent = None; e = group([lid], (-0.80, 0, 0.90), (0, -38, 0)); lid.location = (0.80, 0, 0)
        shape([(x * 0.86, y * 0.86 + 0.05) for x, y in out], 0.03, 0.01, (0, 0, 0.842), m=GOLD()); tube([(0.52, 0.20, 0.84), (0.34, 0.16, 1.62)], 0.022, GOLD())
        box((1.50, 0.26, 0.05), (0, -0.62, 0.66), r=0.015, m=wh)
        for i in range(13): box((0.004, 0.25, 0.052), (-0.69 + 0.115 * i, -0.62, 0.667), r=0.001, m=INK(), seg=1)
        for i in range(13):
            if i % 7 in (0, 1, 3, 4, 5): box((0.062, 0.15, 0.05), (-0.632 + 0.115 * i, -0.575, 0.705), r=0.012, m=INK(), seg=3)
        for x, y in ((-0.62, -0.34), (0.62, -0.34), (-0.40, 0.80)): lathe(round_profile([(0, 0), (0.07, 0), (0.05, 0.12), (0.085, 0.60), (0, 0.60)], 0.02), blk, 40, (x, y, 0.0)); ball(0.05, (x, y, 0.02), m=GOLD())
        box((0.62, 0.30, 0.10), (0, -1.10, 0.42), r=0.05, m=M("st", "red")); [cyl(0.028, 0.40, (x, y, 0.20), b=0, m=blk, v=20) for x in (-0.24, 0.24) for y in (-1.2, -1.0)]
    group(c.objs, (0.04, 0.10, 0), (0, 0, 24), 0.98)

def globe():
    with Collect() as c:
        ball(0.70, (0, 0, 0.86), m=M("sea", "blue")); land = M("land", "green")
        random.seed(12)
        for a, b, w, h in ((-34, 34, 0.46, 0.30), (34, 30, 0.40, 0.26), (2, 58, 0.36, 0.13), (-58, -18, 0.20, 0.34), (58, -24, 0.26, 0.24), (-12, -44, 0.30, 0.12), (-70, 26, 0.2, 0.2), (72, 14, 0.2, 0.2)):
            p = Vector((math.sin(math.radians(a)) * math.cos(math.radians(b)), -math.cos(math.radians(a)) * math.cos(math.radians(b)), math.sin(math.radians(b)))) * 0.655
            o = ball(0.5, (p.x, p.y, 0.86 + p.z), (w, h, 0.18), land, 40); o.rotation_euler = p.to_track_quat("Z", "Y").to_euler()
        face(0, -0.690, 0.80, 0.82, mood="happy")
    group(c.objs, (0, 0, 0), (0, 0, 0))
    with Collect() as h:
        pk = M("hp", "pink"); tube([(0.78 * math.cos(math.radians(a)), 0, 0.90 + 0.80 * math.sin(math.radians(a))) for a in range(0, 181, 9)], 0.075, pk)
        for s in (-1, 1): cyl(0.27, 0.20, (s * 0.80, -0.02, 0.84), (0, 90, 0), b=0.06, m=pk); cyl(0.24, 0.10, (s * 0.69, -0.02, 0.84), (0, 90, 0), b=0.04, m=W())
    n = note("lemon", 0.30); n.location = (1.02, -0.3, 1.46); n.rotation_euler = (0, math.radians(12), 0)

def musicbox():
    with Collect() as c:
        box((1.36, 1.00, 0.46), (0, 0, 0.30), r=0.09, m=M("mb", "periwinkle")); box((1.44, 1.08, 0.08), (0, 0, 0.09), r=0.035, m=GOLD()); box((1.44, 1.08, 0.06), (0, 0, 0.53), r=0.028, m=GOLD())
        for x in (-0.40, 0, 0.40): shape(star(0.085, 0.04), 0.03, 0.01, (x, -0.51, 0.31), (90, 0, 0), GOLD())
        lid = box((1.40, 0.10, 0.90), (0, 0.50, 0.96), (-14, 0, 0), r=0.045, m=M("ld", "periwinkle")); box((1.20, 0.04, 0.70), (0, 0.435, 0.965), (-14, 0, 0), r=0.03, m=mat("mir", "#dfe6ff", rough=0.03, metal=0.9, coat=1, sss=0))
        cyl(0.36, 0.05, (0, -0.02, 0.57), b=0.015, m=W()); torus(0.36, 0.014, (0, -0.02, 0.59), m=GOLD())
        tube([(0.70, 0, 0.30), (0.90, 0, 0.30), (0.90, 0, 0.12), (1.04, 0, 0.12)], 0.030, GOLD()); ball(0.075, (1.07, 0, 0.12), m=M("kn", "pink"))
    group(c.objs, (0, 0.10, 0), (0, 0, 14))
    dumpling((0.0, 0.02, 0.62), 0.50, arms="cheer", mood="blink", rot=(0, 0, 8))
    # a little skirt
    lathe([(0.20, 0.10), (0.36, 0.0), (0.44, -0.02), (0.42, 0.015), (0.24, 0.13)], M("tu", "rose", rough=0.6, coat=0.1, sss=0.4), 96, (0.0, 0.02, 0.80))
    for x, z, c in ((-0.92, 1.42, "pink"), (0.96, 1.52, "aqua")): n = note(c, 0.24); n.location = (x, -0.25, z); n.rotation_euler = (0, math.radians(12 if x > 0 else -12), 0)

def speaker():
    with Collect() as c:
        box((0.98, 0.72, 1.42), (0, 0, 0.74), r=0.17, m=M("sp", "#4a3d8f")); box((0.86, 0.05, 1.28), (0, -0.345, 0.74), r=0.13, m=M("spf", "ink"))
        for z, r, col in ((0.48, 0.31, "mint"), (1.12, 0.17, "mint")):
            torus(r, 0.030, (0, -0.375, z), (90, 0, 0), m=M("sr", col), seg=80); cyl(r * 0.93, 0.04, (0, -0.365, z), (90, 0, 0), b=0.01, m=M("sc", "#2c2552")); ball(r * 0.42, (0, -0.385, z), (1, 0.5, 1), M("sb", col))
        ball(0.028, (0.32, -0.375, 1.30), m=glow("#7dffb0", 3), seg=16)
    group(c.objs, (-0.22, 0.10, 0), (0, 0, -13))
    # the lead, and its plug
    tube([(0.24, 0.30, 0.20), (0.66, 0.10, 0.05), (0.98, -0.20, 0.05), (0.80, -0.55, 0.05), (0.46, -0.62, 0.07), (0.62, -0.68, 0.36), (0.80, -0.60, 0.60)], 0.030, W(), bez=True)
    with Collect() as p: capsule((0, 0, 0), (0, 0, 0.26), 0.075, W()); cyl(0.034, 0.26, (0, 0, 0.46), b=0.01, m=GOLD(), v=32); cyl(0.036, 0.018, (0, 0, 0.44), b=0.0, m=INK(), v=32); ball(0.036, (0, 0, 0.59), m=GOLD(), seg=20)
    group(p.objs, (0.82, -0.60, 0.62), (0, 14, 0), 1.0)

def spotlight():
    """歌手专场: a star on the stage, the light on it"""
    lathe(round_profile([(0, 0), (0.92, 0), (0.94, 0.05), (0.90, 0.15), (0, 0.16)], 0.03), M("stg", "#5a2fb0"), 128); torus(0.915, 0.020, (0, 0, 0.13), m=GOLD(), seg=128)
    shape(star(0.66, 0.325), 0.26, 0.10, (0, 0.05, 0.86), (90, 0, 0), mat("bst", "amber", rough=0.16, metal=0.35, coat=1.0, sss=0.05)); face(0, -0.115, 0.83, 0.66, mood="happy")
    mic((0.60, -0.42, 0.15), (4, 16, 0), 0.66, "violet")
    for i in range(12): a = math.radians(180 + 180 * i / 11); ball(0.036, (0.93 * math.cos(a), 0.93 * math.sin(a), 0.075), m=glow("#fff0c0", 2.6), seg=16)

def mixer():
    with Collect() as c:
        box((1.66, 1.10, 0.24), (0, 0, 0.16), r=0.09, m=M("mx", "#1d6b52")); box((1.52, 0.96, 0.03), (0, 0, 0.285), r=0.02, m=M("mxf", "#123f33"))
        for i, (x, y, col) in enumerate(((-0.54, 0.12, "mint"), (-0.18, -0.16, "lemon"), (0.18, 0.06, "pink"), (0.54, -0.22, "aqua"))):
            box((0.045, 0.62, 0.02), (x, -0.10, 0.302), r=0.01, m=INK(), seg=3); box((0.21, 0.15, 0.13), (x, y - 0.10, 0.36), r=0.045, m=M(f"fd{i}", col)); box((0.19, 0.018, 0.012), (x, y - 0.10, 0.427), r=0.004, m=W(), seg=2)
            cyl(0.082, 0.11, (x, 0.35, 0.35), b=0.02, m=W()); box((0.018, 0.07, 0.02), (x, 0.385, 0.408), r=0.006, m=M(f"kn{i}", col), seg=2)
        for i in range(6): ball(0.030, (0.76, -0.30 + 0.115 * i, 0.305), m=glow(["#4be38f", "#4be38f", "#4be38f", "#ffd23f", "#ffd23f", "#ff4d6d"][i], 2.2), seg=16)
    group(c.objs, (0, 0.05, 0.26), (34, 0, 10), 1.10)
    n = note("mint", 0.36); n.location = (0.84, -0.30, 1.30); n.rotation_euler = (0, math.radians(12), math.radians(-6))

def daily():
    """today's record: a tear-off page with the sun on it, a record behind"""
    with Collect() as v: vinyl((0, 0, 0), 0.74, "coral")
    group(v.objs, (0.34, 0.26, 0.80), (90, 0, 0))
    with Collect() as c:
        box((1.16, 0.16, 1.26), (0, 0, 0.70), r=0.10, m=W()); box((1.16, 0.18, 0.32), (0, 0, 1.18), r=0.09, m=M("hd", "coral"))
        for x in (-0.30, 0.30): cyl(0.045, 0.24, (x, -0.02, 1.36), b=0.02, m=GOLD(), v=32)
        cyl(0.225, 0.07, (0, -0.075, 0.58), (90, 0, 0), b=0.03, m=M("sun", "amber"))
        for i in range(10): a = math.radians(36 * i); capsule((0.30 * math.cos(a), -0.085, 0.58 + 0.30 * math.sin(a)), (0.37 * math.cos(a), -0.085, 0.58 + 0.37 * math.sin(a)), 0.026, M("ray", "amber"))
        face(0, -0.115, 0.60, 0.46, mood="happy")
    group(c.objs, (-0.22, -0.14, 0), (-5, 0, -8))


def ours():
    """one of each of theirs: three of them hold up one record, a stretch of its groove in the colour of each"""
    R, cz, y = 0.66, 0.70, -0.50; before = set(bpy.context.scene.objects)
    def one(loc, rot, k, col, mood, hands, look=(0, 0)):
        m = mat("sk" + col, col, rough=0.32, coat=0.6, sss=0.16)
        with Collect() as c: box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=m, seg=14); face(0, -0.50, 0.64, 1.16, mood=mood, look=look)
        group(c.objs, loc, rot, k)
        # their hands, over the record's edge
        for a in hands: a = math.radians(a); ball(0.098, (R * math.cos(a), y - 0.03, cz + R * math.sin(a)), (1, 1.1, 1), m)
    one((0.0, 0.10, 1.10), (0, 0, 0), 0.74, "#ff5fa2", "happy", (72, 108))
    one((-0.86, -0.02, 0.44), (0, -7, 0), 0.74, "#31b9ff", "smile", (177, 213), look=(1.0, 0.5))
    one((0.86, -0.02, 0.44), (0, 7, 0), 0.74, "#ffb82e", "happy", (3, -33))
    with Collect() as v:
        vinyl((0, 0, 0), R, "white")
        for i, col in enumerate(("#ff5fa2", "#ffb82e", "#31b9ff")):
            a0 = math.radians(90 + 54 - 120 * i); n = 28
            tube([(0.485 * math.cos(a0 - math.radians(108) * t / n), 0.485 * math.sin(a0 - math.radians(108) * t / n), 0.030) for t in range(n + 1)], 0.050, mat("gr" + col, col, rough=0.2, coat=1, sss=0.05))
        heart(0.17, 0.05, M("lbh", "rose"), (0, -0.01, 0.075), (-90, 0, 0))
    group(v.objs, (0, y, cz), (91, 0, 0))
    group([o for o in bpy.context.scene.objects if o not in before and o.parent is None], (0, 0, 0.04), (0, 0, 0), 0.87)


RECORDS = dict(hits=hits, ktv=ktv, en=boombox, throwback=cassette, canto=neon, gold=radio, y2k=player, viral=viral, love=love, kpop=lightstick, jpop=catphones, screen=clapper, kids=duck,
               xmas=santa, vpop=nonla, classic=piano, world=globe, box=musicbox, own=speaker, singer=spotlight, mix=mixer, daily=daily, ours=ours)


def draw(name, draft=False):
    png = f"{HERE}/out/record-{name}.png"
    reset(); studio()
    with Collect() as c: RECORDS[name]()
    # nothing under it to throw light back up: a table nobody sees, and a soft lamp in front
    group([o for o in c.objs if o.parent is None]); bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0); camera(20, 2.7, (0, 0, 0.84))
    render(png, 360 if draft else 720, 20 if draft else 40)
    if draft: return
    from PIL import Image
    im = Image.open(png).convert("RGBA")
    for folder, size, quality in (("record", 480, 76), ("label", 200, 74)):
        im.resize((size, size), Image.LANCZOS).save(f"{HERE}/../../public/art/v1/{folder}/{name}.webp", "WEBP", quality=quality, alpha_quality=82, method=6)


if __name__ == "__main__":
    args = sys.argv[1:]
    os.makedirs(f"{HERE}/out", exist_ok=True)
    for name in [a for a in args if a in RECORDS] or RECORDS:
        t = time.time(); draw(name, "--draft" in args); print("drew", name, round(time.time() - t), "s", flush=True)
