"""
The ten kinds of things to do, as toys: made with the site's own kit (site/scripts/art/kit.py), so they
stand next to its games' toys as one set. python toys.py [names…] [--draft] [--out DIR]
"""
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "../../../site/scripts/art"))
import types  # noqa: E402

sys.modules["fonts"] = types.SimpleNamespace(CJK="", SERIF="", UNB="")  # no lettering on these toys: the site's fonts aren't needed
from kit import *  # noqa: E402, F403
from models import note, np, sdf_mesh  # noqa: E402

GOLD = lambda: mat("gold", "gold", rough=0.2, metal=0.85, coat=0.5, sss=0)
WHITE = lambda: mat("white", "white", rough=0.25, coat=0.9)
INK = lambda: mat("inky", "ink", rough=0.25, coat=1.0, sss=0)


def concerts():
    with Collect() as c:
        ball(0.355, (0, 0, 1.02), m=mat("core", "#5b4bd0", rough=0.5, coat=0))
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.385, location=(0, 0, 1.02), segments=26, ring_count=15)
        o = bpy.context.object
        give(o, mat("mesh", "#eef0ff", rough=0.14, metal=0.75, coat=0.6, sss=0))
        w = o.modifiers.new("w", "WIREFRAME")
        w.thickness, w.use_even_offset = 0.040, False
        torus(0.355, 0.052, (0, 0, 0.90), m=GOLD())
        lathe(round_profile([(0, 0.92), (0.300, 0.92), (0.315, 0.78), (0.215, 0.62), (0.155, -0.36), (0.125, -0.42), (0, -0.42)], 0.06), mat("grip", "#ff4f8b", rough=0.18, coat=1.0))
        torus(0.185, 0.022, (0, 0, 0.18), m=GOLD())
        ball(0.055, (0, -0.205, 0.42), (1, 0.5, 1), WHITE())
    group(c.objs, (0.20, 0, 0.46), (0, -30, 0))
    with Collect() as c:
        note("amber", 0.50)
    group(c.objs, (0.66, -0.12, 0.18), (0, 10, 0))
    with Collect() as c:
        note("cyan", 0.36)
    group(c.objs, (-0.80, 0.0, 0.34), (0, -12, 0))


def shows():
    red, trim = mat("velvet", "#ff3b53", rough=0.42, coat=0.35, sss=0.1), GOLD()
    box((1.72, 0.74, 0.17), (0, 0, 0.085), r=0.07, m=mat("floor", "#ffcf8a", rough=0.25, coat=0.9))
    box((1.44, 0.06, 1.18), (0, 0.26, 0.76), r=0.02, m=mat("back", "#3b2c8f", rough=0.6, coat=0.2))
    for s in (-1, 1):
        box((0.17, 0.30, 1.36), (s * 0.77, 0.10, 0.83), r=0.05, m=mat("pillar", "#fff3dc", rough=0.22, coat=0.9))
        ball(0.105, (s * 0.77, 0.06, 1.58), m=trim)
        for i in range(6):
            t = i / 5
            top, low = s * (0.66 - 0.60 * t), s * (0.70 - 0.20 * t)
            tube([(top, 0.10 - 0.025 * i, 1.42), (s * (0.67 - 0.42 * t), 0.08 - 0.025 * i, 1.02), (low, 0.06 - 0.02 * i, 0.62), (s * (0.71 - 0.26 * t), 0.04 - 0.02 * i, 0.20)], 0.078, red, bez=True)
        torus(0.115, 0.030, (s * 0.61, 0.0, 0.62), (0, 0, 0), trim).scale = (1.25, 1.1, 1)
    box((1.74, 0.34, 0.20), (0, 0.08, 1.50), r=0.07, m=mat("pillar2", "#fff3dc", rough=0.22, coat=0.9))
    for i in range(5):
        ball(0.185, (-0.62 + 0.31 * i, -0.06, 1.38), (0.94, 0.42, 0.86), red)
    shape(star(0.21, 0.10), 0.09, 0.03, (0, -0.10, 1.66), (90, 0, 0), trim)
    shape(star(0.255, 0.128), 0.13, 0.045, (0, -0.16, 0.45), (90, 0, 0), mat("lead", "amber", rough=0.2, coat=1.0, emit=0.35))
    for s in (-1, 1):
        ball(0.045, (s * 0.07, -0.235, 0.46), (0.8, 0.5, 1.1), INK())


def nightlife():
    import random as R

    R.seed(4)
    with Collect() as c:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.56, location=(0, 0, 0), segments=28, ring_count=17)
        o = bpy.context.object
        ms = [mat("m%d" % i, col, rough=0.14, metal=0.55, coat=0.9, sss=0, emit=e) for i, (col, e) in enumerate([("#efe6ff", 0.06), ("#ff7ac0", 0.28), ("#ffffff", 0.2), ("#a07bff", 0.22), ("#58d6ff", 0.25)])]
        for m in ms:
            o.data.materials.append(m)
        for p in o.data.polygons:
            p.use_smooth = False
            p.material_index = R.choice([0, 0, 1, 2, 2, 3, 4])
        o.modifiers.new("s", "EDGE_SPLIT").split_angle = 0
        o.modifiers.new("e", "SOLIDIFY").thickness = 0.03
        ball(0.532, m=mat("core", "#5a3aa0", rough=0.5, metal=0.4))
        cyl(0.10, 0.10, (0, 0, 0.60), b=0.02, m=GOLD())
        torus(0.055, 0.018, (0, 0, 0.70), (90, 0, 0), GOLD())
    group(c.objs, (-0.30, 0.22, 1.10), (0, 8, 0))
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.27, 0), (0.27, 0.025), (0.04, 0.06), (0.030, 0.44), (0.46, 0.92), (0.435, 0.92), (0.0, 0.47)], 0.02), mat("glass", "#f2f7ff", rough=0.04, coat=1, sss=0, alpha=0.30))
        lathe([(0, 0.485), (0.345, 0.845), (0, 0.85)], mat("drink", "#ff4f9a", rough=0.08, coat=1, sss=0.1, emit=0.35))
        cyl(0.17, 0.045, (0.34, -0.06, 0.96), (90, 0, 0), 0.015, mat("lime", "lime", rough=0.3, coat=0.9))
        cyl(0.125, 0.055, (0.34, -0.06, 0.96), (90, 0, 0), 0.01, mat("limein", "#f3ffd0", rough=0.35, coat=0.8, sss=0.2))
        capsule((-0.22, -0.02, 0.62), (-0.42, 0.02, 1.14), 0.020, mat("stick", "honey", rough=0.3))
        ball(0.095, (-0.22, -0.02, 0.86), m=mat("cherry", "#ff2f4d", rough=0.12, coat=1.0))
    group(c.objs, (0.42, -0.34, 0.02))
    for x, z, k, col in ((0.42, 1.52, 0.15, "lemon"), (0.72, 1.24, 0.09, "white"), (-0.94, 0.52, 0.11, "cyan")):
        shape(star(k, k * 0.36, 4), 0.05, 0.015, (x, -0.1, z), (80, 0, 0), mat("sp" + col, col, rough=0.2, coat=1, emit=0.8))


def food():
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.315, 0.0), (0.440, 1.06), (0.415, 1.06), (0.295, 0.04), (0, 0.04)], 0.05), mat("cup", "#eaf4ff", rough=0.05, coat=1, sss=0, alpha=0.22))
        lathe(round_profile([(0, 0.05), (0.288, 0.05), (0.392, 0.90), (0, 0.90)], 0.05), mat("tea", "#e9ad72", rough=0.18, coat=0.9, sss=0.25, emit=0.08))
        rs = random.Random(2)
        for i in range(26):
            a, z = i * 2.4, 0.115 + 0.062 * (i // 7) + rs.uniform(0, 0.02)
            ball(0.066, ((0.262 + 0.030 * (z - 0.1)) * math.cos(a) * 1.06, (0.262 + 0.030 * (z - 0.1)) * math.sin(a) * 1.06, z), m=mat("pearl", "#3a1c1f", rough=0.12, coat=1.0, sss=0), seg=20)
        torus(0.435, 0.036, (0, 0, 1.06), m=WHITE())
        lathe([(0.43 * math.cos(math.radians(a)), 1.07 + 0.34 * math.sin(math.radians(a))) for a in range(0, 91, 9)], mat("dome", "#ffffff", rough=0.04, coat=1, sss=0, alpha=0.24))
        for i in range(8):
            a = i * 0.785
            ball(0.15, (0.20 * math.cos(a), 0.20 * math.sin(a), 0.98 + 0.03 * (i % 2)), (1, 1, 0.8), mat("cream", "#fffaf0", rough=0.5, coat=0.3, sss=0.3), 24)
        ball(0.19, (0, 0, 1.12), (1, 1, 0.8), mat("cream2", "#fffaf0", rough=0.5, coat=0.3, sss=0.3), 24)
        capsule((-0.05, 0.02, 0.40), (0.25, 0.10, 1.80), 0.064, mat("straw", "#ff4f8b", rough=0.18, coat=1.0))
        # a smile on the cup
        for s in (-1, 1):
            ball(0.050, (s * 0.135, -0.366, 0.60), (0.9, 0.4, 1.15), INK())
            ball(0.060, (s * 0.225, -0.325, 0.51), (1.1, 0.3, 0.65), mat("ck", "#ff8fb4", rough=0.5, coat=0.2))
        tube([(0.062 * math.cos(math.radians(a)), -0.372, 0.545 + 0.05 * math.sin(math.radians(a))) for a in range(200, 341, 14)], 0.014, INK())
    group(c.objs, (0.16, 0.06, 0.0), (0, 6, 0))
    with Collect() as c:
        bun = mat("bun", "#fff7ea", rough=0.45, coat=0.35, sss=0.35)
        ball(0.30, (0, 0, 0.20), (1, 1, 0.74), bun)
        for i in range(11):
            a = 2 * math.pi * i / 11
            tube([(0.225 * math.cos(a), 0.225 * math.sin(a), 0.325), (0.115 * math.cos(a + 0.35), 0.115 * math.sin(a + 0.35), 0.415), (0.02 * math.cos(a + 0.8), 0.02 * math.sin(a + 0.8), 0.435)], 0.036, bun, bez=True)
        cyl(0.40, 0.085, (0, 0, 0.0), b=0.03, m=mat("steam", "#e2a55c", rough=0.4, coat=0.6))
    group(c.objs, (-0.62, -0.42, 0.05))


def outdoors():
    cyl(1.00, 0.16, (0, 0, 0.08), b=0.07, m=mat("grass", "#5fd07a", rough=0.35, coat=0.7))
    blue, snow = mat("rock", "#6d7bf0", rough=0.3, coat=0.8), mat("snow", "#ffffff", rough=0.4, coat=0.5, sss=0.2)
    for x, y, r, h in ((-0.20, 0.30, 0.66, 1.62), (0.42, 0.42, 0.46, 1.08)):
        lathe([(r * (1 - t) ** 0.85 + 0.045 * t, 0.14 + (h - 0.14) * t) for t in [i / 24 for i in range(24)]] + [(0.05, h), (0, h + 0.03)], blue, loc=(x, y, 0))
        me = [(0.0, h + 0.060)]
        k0 = 0.56
        with Collect() as c:
            lathe([(r * (1 - t) ** 0.85 + 0.045 * t + 0.022, 0.14 + (h - 0.14) * t) for t in [k0 + (1 - k0) * i / 14 for i in range(14)]] + [(0.055, h + 0.03), (0, h + 0.055)], snow)
            for i in range(9):
                a = 2 * math.pi * i / 9
                rr = r * (1 - k0) ** 0.85 + 0.03
                ball(0.115 * (r / 0.6), (rr * math.cos(a), rr * math.sin(a), 0.14 + (h - 0.14) * k0 - 0.02 * (i % 2)), (1, 1, 1.25 if i % 2 else 0.8), snow, 24)
        group(c.objs, (x, y, 0))
    green = mat("pine", "#16b886", rough=0.35, coat=0.7)
    for x, y, k in ((0.72, -0.12, 1.0), (-0.80, -0.04, 0.8)):
        cyl(0.055 * k, 0.2 * k, (x, y, 0.22 * k), b=0.01, m=mat("trunk", "#a8623c", rough=0.5))
        for i in range(3):
            cyl((0.27 - 0.055 * i) * k, 0.34 * k, (x, y, (0.42 + 0.20 * i) * k + 0.04), b=0.035, m=green, r2=0.035 * k)
    tent, inside = mat("tent", "amber", rough=0.3, coat=0.8), mat("inside", "#5a2d14", rough=0.6, coat=0.2)
    with Collect() as c:
        shape([(-0.42, 0), (0.42, 0), (0, 0.60)], 0.62, 0.035, (0, 0, 0), (90, 0, 0), tent)
        shape([(-0.17, 0.0), (0.17, 0.0), (0, 0.40)], 0.02, 0.006, (0, -0.318, 0.015), (90, 0, 0), inside)
        for s in (-1, 1):
            capsule((s * 0.0, -0.33, 0.60), (s * 0.11, -0.33, 0.70), 0.020, mat("pole", "#fff3dc", rough=0.3))
    group(c.objs, (0.02, -0.44, 0.17), (0, 0, 18))
    ball(0.16, (0.80, 0.30, 1.52), m=mat("sun", "lemon", rough=0.25, coat=0.9, emit=0.55))


def arts():
    wood = mat("wood", "#ffc98a", rough=0.24, coat=0.95, sss=0.1)
    with Collect() as c:
        n = 60
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            r = 0.86 + 0.07 * math.cos(2 * a + 0.5) - 0.24 * math.exp(-(((a - 5.30) / 0.30) ** 2))
            pts.append((r * math.cos(a) * 1.05, r * math.sin(a) * 0.86))
        hole = [(0.36 + 0.13 * math.cos(-t), -0.32 + 0.105 * math.sin(-t)) for t in [2 * math.pi * i / 24 for i in range(24)]]
        shape(pts, 0.13, 0.045, m=wood, holes=[hole])
        for i, (col, a, r, k) in enumerate((("#ff4f6d", 2.75, 0.60, 1.0), ("amber", 2.15, 0.60, 1.1), ("lemon", 1.55, 0.56, 0.95), ("mint", 0.98, 0.60, 1.05), ("cyan", 0.42, 0.62, 1.1), ("violet", -0.12, 0.58, 0.95), ("white", 3.45, 0.58, 0.85))):
            x, y = r * math.cos(a) * 1.02, r * math.sin(a) * 0.84
            p = mat("paint%d" % i, col, rough=0.12, coat=1.0, sss=0.1)
            ball(0.150 * k, (x, y, 0.075), (1.05, 0.95, 0.45), p, 32)
            ball(0.075 * k, (x + 0.05 * k, y + 0.03 * k, 0.125), (1, 1, 0.55), p, 24)
    g = group(c.objs, (-0.06, 0.10, 0.80))
    g.rotation_euler = (Matrix.Rotation(math.radians(58), 4, "X") @ Matrix.Rotation(math.radians(-14), 4, "Z")).to_euler()
    with Collect() as c:
        lathe(round_profile([(0, -0.95), (0.030, -0.95), (0.062, -0.30), (0.070, 0.0), (0.052, 0.20), (0, 0.20)], 0.03), mat("handle", "violet", rough=0.18, coat=1.0))
        lathe(round_profile([(0, 0.18), (0.062, 0.18), (0.074, 0.42), (0, 0.42)], 0.012), GOLD())
        lathe([(0, 0.40), (0.074, 0.42), (0.115, 0.56), (0.092, 0.72), (0.035, 0.86), (0, 0.90)], mat("hair", "#ff4f8b", rough=0.3, coat=0.8))
    group(c.objs, (0.52, -0.52, 0.94), (12, 38, 0), 0.98)


def festivals():
    post = mat("post", "violet", rough=0.25, coat=0.95)
    R0, z0 = 0.70, 1.06
    with Collect() as c:
        for dy in (-0.06, 0.06):
            torus(R0, 0.036, (0, dy, 0), (90, 0, 0), mat("rim%d" % (dy > 0), "#ff4f8b", rough=0.18, coat=1.0))
            for i in range(8):
                a = 2 * math.pi * (i + 0.5) / 8
                capsule((0, dy, 0), (R0 * math.cos(a), dy, R0 * math.sin(a)), 0.016, WHITE())
        for i, col in enumerate(("amber", "jade", "cyan", "coral", "violet", "lemon", "mint", "rose")):
            a = 2 * math.pi * (i + 0.5) / 8
            x, z = R0 * math.cos(a), R0 * math.sin(a)
            capsule((x, -0.19, z), (x, 0.19, z), 0.022, GOLD())
            box((0.285, 0.30, 0.215), (x, 0, z - 0.165), r=0.085, m=mat("cab" + col, col, rough=0.2, coat=1.0))
            box((0.325, 0.34, 0.055), (x, 0, z - 0.045), r=0.025, m=WHITE())
        cyl(0.125, 0.34, (0, 0, 0), (90, 0, 0), 0.04, GOLD())
        shape(star(0.095, 0.045), 0.03, 0.01, (0, -0.185, 0), (90, 0, 0), WHITE())
        for i in range(16):
            a = 2 * math.pi * i / 16
            ball(0.030, (R0 * math.cos(a), -0.145, R0 * math.sin(a)), m=mat("bulb", "#fff1b8", rough=0.2, coat=1, emit=1.1), seg=16)
    group(c.objs, (0, 0, z0), (0, 6, 0))
    for y in (-0.24, 0.24):
        for s in (-1, 1):
            capsule((s * 0.03, y, z0), (s * 0.50, y * 1.25, 0.08), 0.045, post)
    box((1.46, 0.86, 0.13), (0, 0, 0.065), r=0.06, m=mat("base", "#8c86ff", rough=0.25, coat=0.95))


def family():
    fur, light_, ink = mat("fur", "#d98a4e", rough=0.42, coat=0.4, sss=0.12), mat("muzzle", "#ffe3bd", rough=0.45, coat=0.4, sss=0.2), INK()
    with Collect() as c:
        ball(0.43, (0, 0.02, 0.44), (1, 0.90, 1.02), fur)
        ball(0.30, (0, -0.17, 0.44), (0.95, 0.72, 1.0), light_)
        ball(0.445, (0, 0, 1.08), (1.08, 0.95, 0.95), fur)
        for s in (-1, 1):
            ball(0.165, (s * 0.355, 0.03, 1.42), (1, 0.62, 1), fur)
            ball(0.100, (s * 0.355, -0.055, 1.42), (1, 0.45, 1), light_)
            ball(0.185, (s * 0.30, -0.30, 0.13), (0.92, 1.18, 0.86), fur)
            ball(0.105, (s * 0.31, -0.505, 0.135), (1, 0.32, 1), light_)
            ball(0.052, (s * 0.165, -0.405, 1.13), (0.95, 0.5, 1.15), ink)
            ball(0.018, (s * 0.165 - 0.015, -0.434, 1.152), m=mat("gl", "white", rough=0.1, emit=0.6), seg=12)
            ball(0.075, (s * 0.285, -0.345, 1.00), (1.1, 0.35, 0.7), mat("chk", "#ff8f8f", rough=0.5, coat=0.2))
        ball(0.185, (0, -0.345, 0.985), (1.12, 0.72, 0.82), light_)
        ball(0.062, (0, -0.478, 1.045), (1.25, 0.6, 0.85), ink)
        tube([(0.055 * math.cos(math.radians(a)), -0.482, 0.965 + 0.045 * math.sin(math.radians(a))) for a in range(200, 341, 14)], 0.012, ink)
        tube([(-0.36, -0.06, 0.66), (-0.52, -0.20, 0.52), (-0.46, -0.34, 0.42)], 0.105, fur, bez=True)
        tube([(0.36, -0.06, 0.66), (0.60, -0.12, 0.74), (0.68, -0.18, 0.92)], 0.105, fur, bez=True)
        for s in (-1, 1):
            shape([(0, 0), (s * 0.20, 0.10), (s * 0.20, -0.10)][:: s], 0.07, 0.025, (0, -0.375, 0.735), (90, 0, 0), mat("bow", "#ff4f6d", rough=0.25, coat=0.9))
        ball(0.050, (0, -0.395, 0.735), m=mat("bow2", "#ff4f6d", rough=0.25, coat=0.9))
    group(c.objs, (-0.20, 0, 0.0))
    tube([(0.49, -0.20, 0.94), (0.60, -0.16, 1.10), (0.62, -0.10, 1.24)], 0.010, WHITE(), bez=True)
    ball(0.29, (0.64, -0.04, 1.52), (1, 1, 1.12), mat("balloon", "cyan", rough=0.10, coat=1.0, sss=0.1))
    cyl(0.055, 0.06, (0.63, -0.05, 1.20), b=0.012, m=mat("knot", "cyan", rough=0.2, coat=1.0), r2=0.02)


def social():
    dumpling((-0.46, 0.06, 0), 0.74, rot=(0, 5, 10), arms="wave", mood="happy")
    dumpling((0.48, -0.04, 0), 0.74, rot=(0, -5, -10), arms="none", mood="smile", tint="#ffc2da", pip=False, look=(-1.0, 0.3))
    heart("#ff3f70", (0.02, -0.06, 1.44), 0.34)


def heart(color, loc, k):
    def f(X, Y, Z):
        x, y, z = X / k, Y / (k * 0.86), (Z + 0.10 * k) / k
        return ((x * x + 2.25 * y * y + z * z - 1) ** 3 - x * x * z**3 - 0.1125 * y * y * z**3).clip(-1, 1)

    o = sdf_mesh(f, (-1.4 * k, -0.9 * k, -1.3 * k), (1.4 * k, 0.9 * k, 1.5 * k), 90, mat("heart" + color, color, rough=0.14, coat=1.0, sss=0.12))
    o.location = loc
    return o


def career():
    skin, dark = mat("case", "#ff9a4a", rough=0.26, coat=0.95), mat("seam", "#b8561c", rough=0.35, coat=0.6)
    with Collect() as c:
        box((1.42, 0.46, 0.98), (0, 0, 0.52), r=0.15, m=skin)
        box((1.436, 0.478, 0.045), (0, 0, 0.66), r=0.018, m=dark)
        tube([(-0.26, 0, 0.99), (-0.25, 0, 1.20), (0.25, 0, 1.20), (0.26, 0, 0.99)], 0.052, dark, bez=False)
        for s in (-1, 1):
            box((0.17, 0.06, 0.20), (s * 0.40, -0.235, 0.655), r=0.028, m=GOLD())
            ball(0.030, (s * 0.40, -0.275, 0.63), (1, 0.6, 1), dark)
        shape(star(0.125, 0.06), 0.04, 0.014, (0, -0.245, 0.36), (90, 0, 0), GOLD())
    group(c.objs, (-0.06, 0, 0), (0, 0, 14))
    up = mat("up", "mint", rough=0.18, coat=1.0)
    tube([(-0.10, -0.30, 1.30), (0.16, -0.30, 1.52), (0.32, -0.30, 1.40), (0.62, -0.30, 1.70)], 0.062, up)
    shape([(0.19, 0.0), (-0.12, 0.17), (-0.12, -0.17)], 0.13, 0.04, (0.70, -0.30, 1.78), (90, -45, 0), up)


def soften(points, r, n=7):
    """The corners of an outline rounded off."""
    out = []
    for i in range(len(points)):
        p, q, s_ = (Vector(points[j % len(points)]) for j in (i - 1, i, i + 1))
        a, b = q + (p - q).normalized() * min(r, (p - q).length * 0.48), q + (s_ - q).normalized() * min(r, (s_ - q).length * 0.48)
        out += [tuple(a.lerp(q, j / n).lerp(q.lerp(b, j / n), j / n)) for j in range(n + 1)]
    return out


def star_():
    with Collect() as c:
        shape(soften(star(0.90, 0.54), 0.30), 0.40, 0.13, m=mat("body", "amber", rough=0.18, coat=1.0, sss=0.15))
        for s in (-1, 1):
            ball(0.086, (s * 0.20, 0.04, 0.200), (0.9, 1.2, 0.45), INK())
            ball(0.027, (s * 0.20 - 0.022, 0.080, 0.236), m=mat("gl", "white", rough=0.1, emit=0.6), seg=12)
            ball(0.095, (s * 0.335, -0.115, 0.190), (1.1, 0.65, 0.3), mat("chk", "#ff7f5c", rough=0.5, coat=0.2))
        tube([(0.095 * math.cos(math.radians(a)), -0.075 + 0.075 * math.sin(math.radians(a)), 0.210) for a in range(200, 341, 14)], 0.021, INK())
    group(c.objs, (0, 0, 0.86), (84, -8, 0))


def free():
    paper, ribbon = mat("paper", "mint", rough=0.22, coat=0.95), mat("ribbon", "#ff3f70", rough=0.18, coat=1.0)
    with Collect() as c:
        box((1.12, 1.12, 0.80), (0, 0, 0.42), r=0.08, m=paper)
        box((1.24, 1.24, 0.26), (0, 0, 0.90), r=0.08, m=mat("lid", "#7ff0b2", rough=0.2, coat=1.0))
        for a in (0, 90):
            box((0.21, 1.145, 0.81), (0, 0, 0.42), (0, 0, a), r=0.02, m=ribbon)
            box((0.21, 1.265, 0.275), (0, 0, 0.90), (0, 0, a), r=0.03, m=ribbon)
        for s in (-1, 1):
            t = torus(0.205, 0.066, (s * 0.245, 0, 1.20), (90, 0, 0), ribbon)
            t.scale = (1.15, 1.0, 1.9)
            t.rotation_euler = (math.radians(90), math.radians(s * 24), 0)
        ball(0.105, (0, 0, 1.10), m=ribbon)
    group(c.objs, (0, 0, 0), (0, 0, 28))


TOYS = dict(concerts=concerts, shows=shows, nightlife=nightlife, food=food, outdoors=outdoors, arts=arts, festivals=festivals, family=family, social=social, career=career, all=star_, free=free)


def main():
    args = sys.argv[1:]
    draft = "--draft" in args
    out = args[args.index("--out") + 1] if "--out" in args else "/tmp/v3/toys"
    os.makedirs(out, exist_ok=True)
    names = [a for a in args if a in TOYS] or list(TOYS)
    for name in names:
        start = time.time()
        reset()
        studio()
        with Collect() as c:
            TOYS[name]()
        group([o for o in c.objs if o.parent is None])
        bounce()
        light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0)
        camera(20, 2.45, (0, 0, 0.84))
        render(os.path.join(out, name + ".png"), 300 if draft else 640, 16 if draft else 48)
        print("TOY", name, f"{time.time() - start:.0f}s", flush=True)


if __name__ == "__main__":
    main()
