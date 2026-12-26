"""我从来没有's cards (docs/ART.md): each 分类 has a toy standing on its card. 辣, 恋爱, 派对 and 社死 borrow
the party's (fire, heart, popper, fail); these are the rest. Alone only (hero, thumb): they aren't games."""
from kit import *
from fonts import UNB
from models import INK, W, hand_glove, sd_box, sd_ell, sdf_mesh, smin
import numpy as np

LEAF = [(0, 1.0), (0.18, 0.66), (0.36, 0.74), (0.28, 0.28), (0.50, 0.50), (0.56, 0.38), (0.82, 0.42), (0.72, 0.16), (0.86, 0.08), (0.44, -0.26), (0.50, -0.42), (0.06, -0.36), (0.06, -0.80)]
LEAF += [(-x, y) for x, y in reversed(LEAF[1:])]


# 日常: 骰子团子 won't get up
def cozy():
    cap = mat("cap", "#6d6bff", rough=0.42, coat=0.35, sss=0.14); band = mat("band", "#ffffff", rough=0.6, coat=0.15, sss=0.3)
    with Collect() as c:
        dumpling((0, 0.04, 0.0), 1.06, arms="none", mood="blink", pip=False)
        # the nightcap: a soft cone that flops over, a woolly band, a pompom
        tube([(-0.06, 0.02, 1.16), (0.02, 0.0, 1.46), (0.30, -0.04, 1.66), (0.62, -0.08, 1.52), (0.78, -0.10, 1.22)], 0.44, cap, bez=True, radii=[1.0, 0.72, 0.46, 0.27, 0.13])
        for k in range(20):
            a = 2 * math.pi * k / 20; ball(0.105, (-0.06 + 0.50 * math.cos(a), 0.02 + 0.44 * math.sin(a), 1.17 + 0.02 * math.cos(a)), m=band, seg=24)
        ball(0.15, (0.80, -0.11, 1.10), m=band, seg=36)
        for x, z, r in ((0.20, 1.52, 0.055), (0.02, 1.36, 0.05), (0.52, 1.50, 0.045)): ball(r, (x, -0.30 + 0.12 * abs(x), z), (1, 0.4, 1), mat("dot", "lemon", rough=0.4, coat=0.5), 24)
        # what it's hugging
        def pillow(X, Y, Z):
            puff = 0.13 * np.clip(1 - (X / 0.60) ** 2, 0, 1) * np.clip(1 - (Z / 0.27) ** 2, 0, 1)
            return sd_box(X, Y, Z, (0, 0, 0), (0.60, 0.10, 0.25), 0.09) - puff
        p = sdf_mesh(pillow, (-0.8, -0.4, -0.45), (0.8, 0.4, 0.45), 130, mat("pillow", "#ff7db3", rough=0.45, coat=0.3, sss=0.2)); p.location = (0.02, -0.72, 0.21); p.rotation_euler = (math.radians(-16), math.radians(4), 0)
        skin = mat("skin2", "#fbf8ff", rough=0.34, coat=0.55, sss=0.22)
        tube([(0.60, -0.16, 0.50), (0.74, -0.62, 0.38), (0.40, -0.94, 0.27)], 0.092, skin, bez=True); tube([(-0.60, -0.16, 0.50), (-0.74, -0.62, 0.34), (-0.38, -0.94, 0.22)], 0.092, skin, bez=True)
    group([o for o in c.objs if o.parent is None], (-0.10, 0.10, 0), (0, -3, 7), 0.95)
    zz = mat("zz", "#ffffff", rough=0.2, coat=1, emit=0.35)
    for x, z, s, r in ((0.98, 1.62, 0.34, 10), (1.18, 1.98, 0.24, -8)): text("Z", s, 0.045, (x - 0.12, -0.2, z - 0.10), (82, r, 0), zz, UNB, b=0.014)


# 海外: everything you own, one more sticker, and a plane
def abroad():
    shell = mat("shell", "#ff6a4d", rough=0.26, coat=0.95, sss=0.08); dark = mat("trim", "#3a2f7d", rough=0.32, coat=0.8); steel = mat("steel", "#e9e6ff", rough=0.22, coat=1.0, metal=0.25)
    with Collect() as c:
        box((1.24, 0.50, 1.18), (0, 0, 0.75), r=0.19, m=shell, seg=12)
        for x in (-0.44, 0.44): box((0.10, 0.535, 1.02), (x, 0, 0.75), r=0.045, m=mat("rib", "#ff8a6e", rough=0.28, coat=0.9), seg=5)
        shape(rrect(1.27, 1.21, 0.20), 0.05, 0.014, (0, 0.045, 0.75), (90, 0, 0), dark)
        tube([(-0.24, 0.02, 1.33), (-0.24, 0.02, 1.52), (-0.16, 0.02, 1.60), (0.16, 0.02, 1.60), (0.24, 0.02, 1.52), (0.24, 0.02, 1.33)], 0.045, dark)
        for x in (-0.45, 0.45):
            for y in (-0.13, 0.15): cyl(0.10, 0.10, (x, y, 0.09), (0, 90, 0), 0.03, dark)
        # stickers: a maple leaf, a heart of a star, a round one
        cyl(0.27, 0.030, (0.0, -0.268, 0.82), (90, 0, 0), 0.010, W())
        o = shape([(x * 0.205, y * 0.205) for x, y in LEAF], 0.03, 0.008, (0.0, -0.292, 0.815), (90, 0, 0), mat("leaf", "#e8213c", rough=0.3, coat=0.9))
        shape(star(0.115, 0.054), 0.030, 0.009, (0.26, -0.268, 0.43), (90, 14, 0), mat("sst", "lemon", rough=0.25, coat=1))
        shape(rrect(0.30, 0.17, 0.05), 0.026, 0.008, (-0.22, -0.268, 0.41), (90, -9, 0), mat("tag", "aqua", rough=0.3, coat=0.9)); capsule((-0.30, -0.288, 0.415), (-0.14, -0.288, 0.44), 0.014, W())
    group([o for o in c.objs if o.parent is None], (-0.20, 0.06, 0.0), (0, -5, 9), 0.98)
    with Collect() as c:
        body = mat("fus", "#fbfaff", rough=0.2, coat=1.0, sss=0.1); wing = mat("wing", "#5b6cff", rough=0.24, coat=1.0)
        ball(0.17, (0, 0, 0), (2.5, 1, 1), body); ball(0.12, (0.22, 0, 0.055), (1.1, 0.9, 0.8), mat("cock", "#24204a", rough=0.08, coat=1.0))
        for s in (-1, 1): box((0.23, 0.56, 0.045), (-0.03, s * 0.34, -0.01), (0, 0, s * -20), 0.022, wing, 5)
        box((0.15, 0.40, 0.035), (-0.37, 0, 0.04), r=0.016, m=wing, seg=4); shape([(-0.10, 0), (0.09, 0), (-0.02, 0.21), (-0.13, 0.21)], 0.04, 0.012, (-0.36, 0, 0.09), (90, 0, 0), wing)
        for x in (-0.10, 0.0, 0.10): ball(0.024, (x, -0.165, 0.045), (1, 0.4, 1), wing, 16)
    group(c.objs, (0.80, -0.30, 1.62), (22, -24, 16), 0.96)
    puff = mat("puff", "#ffffff", rough=0.6, coat=0.1, sss=0.3, emit=0.15)
    for x, z, r in ((0.34, 1.36, 0.085), (0.44, 1.30, 0.06), (0.17, 1.24, 0.06), (0.03, 1.15, 0.04)): ball(r, (x, -0.34, z + 0.02), m=puff, seg=24)


# 职场校园: the screen has had enough
def desk():
    lid = mat("lid", "#8a83ff", rough=0.26, coat=0.95, sss=0.06); key = mat("key", "#f6f4ff", rough=0.35, coat=0.6, sss=0.12); scr = mat("scr", "#15122f", rough=0.10, coat=1.0)
    with Collect() as c:
        box((1.66, 1.10, 0.10), (0, -0.10, 0.06), r=0.05, m=lid, seg=8)
        for j in range(3):
            for i in range(8): box((0.145, 0.135, 0.05), (-0.62 + i * 0.177, 0.18 - j * 0.175, 0.125), r=0.022, m=key, seg=3)
        box((0.46, 0.24, 0.02), (0, -0.44, 0.113), r=0.009, m=mat("pad", "#a7a1ff", rough=0.3, coat=0.8), seg=3)
        with Collect() as s:
            box((1.66, 0.10, 1.14), (0, 0, 0.57), r=0.048, m=lid, seg=8); box((1.50, 0.03, 0.98), (0, -0.050, 0.575), r=0.014, m=scr, seg=5)
            g = mat("glow", "#7af7ff", rough=0.3, coat=0.2, emit=2.6)
            face(0, -0.075, 0.62, 1.18, mood="dizzy", ink=g, cheek=mat("blush", "#ff6fae", rough=0.5, emit=0.9))
            for x, z in ((-0.62, 0.98), (-0.55, 0.98), (-0.48, 0.98)): ball(0.018, (x, -0.070, z), (1, 0.4, 1), g, 16)
        group(s.objs, (0, 0.44, 0.09), (-13, 0, 0))
        # a drop of sweat on the corner of the lid
        o = sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (0, 0, 0), (0.10, 0.075, 0.10)), sd_ell(X, Y, Z, (0.02, 0, 0.11), (0.035, 0.03, 0.08)), 0.07), (-0.2, -0.2, -0.2), (0.2, 0.2, 0.3), 70, mat("sweat", "#48c6ff", rough=0.06, coat=1.0, emit=0.2)); o.location = (0.78, 0.36, 1.36); o.rotation_euler = (0, math.radians(16), 0)
    group([o for o in c.objs if o.parent is None], (-0.16, 0.10, 0.0), (0, 0, 14), 0.98)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.17, 0), (0.205, 0.05), (0.215, 0.40), (0.185, 0.40), (0.175, 0.08), (0, 0.08)], 0.02), mat("mug", "#ffffff", rough=0.2, coat=1.0, sss=0.12)); cyl(0.183, 0.02, (0, 0, 0.345), b=0.004, m=mat("brew", "#5a2f1c", rough=0.12, coat=1.0))
        torus(0.115, 0.036, (0.245, 0, 0.21), (90, 0, 0), mat("mug", "#ffffff", rough=0.2, coat=1.0, sss=0.12))
        lathe([(0.2125, 0.13), (0.219, 0.135), (0.2215, 0.25), (0.215, 0.255)], mat("mband", "pink", rough=0.25, coat=1))
        st = mat("steam", "#ffffff", rough=0.7, coat=0, sss=0.2, emit=0.25)
        for x, h in ((-0.06, 0.0), (0.07, 0.07)): tube([(x, 0, 0.46 + h), (x + 0.045, 0, 0.56 + h), (x - 0.035, 0, 0.66 + h), (x + 0.02, 0, 0.76 + h)], 0.026, st, bez=True, radii=[0.5, 1, 0.9, 0.3])
    group(c.objs, (0.84, -0.66, 0.0), (0, 0, -18), 0.98)


# 特辣: 骰子团子 with horns on, up to no good, and a chili to go with it
def imp():
    from party import small_heart
    red = mat("imp", "#ff2f4e", rough=0.30, coat=0.7, sss=0.18); horn = mat("horn", "#2a1038", rough=0.16, coat=1.0); ink = INK()
    with Collect() as c:
        box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=red, seg=14)
        for s in (-1, 1):
            ball(0.15, (s * 0.26, -0.10, 0.06), (1, 1.25, 0.55), red)
            tube([(s * 0.31, -0.06, 1.02), (s * 0.50, -0.08, 1.24), (s * 0.40, -0.10, 1.50)], 0.135, horn, bez=True, radii=[1.0, 0.66, 0.06])
        # one eye open, the other one winking; half a smile with a tooth in it
        ball(0.090, (0.25, -0.50, 0.63), (1, 0.45, 1.18), ink); ball(0.032, (0.222, -0.538, 0.672), (1, 0.6, 1), mat("glint", "white", rough=0.1, emit=0.6))
        tube([(-0.345, -0.51, 0.60), (-0.25, -0.515, 0.67), (-0.155, -0.51, 0.60)], 0.026, ink, bez=True)
        for s, a, b in ((1, 0.80, 0.735), (-1, 0.795, 0.75)): tube([(s * 0.36, -0.50, a), (s * 0.15, -0.525, b)], 0.022, ink)
        tube([(-0.13, -0.512, 0.44), (0.02, -0.520, 0.385), (0.17, -0.510, 0.50)], 0.024, ink, bez=True)
        shape([(-0.045, 0.01), (0.045, 0.01), (0.004, -0.085)], 0.04, 0.010, (0.095, -0.548, 0.418), (90, 22, 0), mat("fang", "#ffffff", rough=0.2, coat=1))
        for s in (-1, 1): ball(0.10, (s * 0.43, -0.485, 0.45), (1.15, 0.28, 0.66), mat("blush2", "#ff8fb4", rough=0.5, coat=0.2))
        # the tail, with a heart for its point
        tube([(0.28, 0.46, 0.20), (0.96, 0.44, 0.02), (1.16, 0.30, 0.60), (0.90, 0.24, 0.98)], 0.062, red, bez=True, radii=[1.0, 0.95, 0.85, 0.75])
        small_heart(0.17, (0.87, 0.20, 1.12), "#ff2f4e", (0, -14, 0))
        # one hand on its hip, the other holds the chili up
        tube([(0.55, -0.05, 0.56), (0.78, -0.12, 0.40), (0.60, -0.30, 0.30)], 0.085, red, bez=True)
        tube([(-0.55, -0.02, 0.62), (-0.82, -0.12, 0.72), (-0.86, -0.22, 0.98)], 0.085, red, bez=True)
        chili = mat("chili", "#ff7a1a", rough=0.12, coat=1.0, sss=0.12); stem = mat("stem", "#35c46a", rough=0.3, coat=0.8)
        with Collect() as k:
            tube([(0, 0, 0.62), (0.03, 0, 0.36), (-0.02, 0, 0.10), (-0.20, 0, -0.10)], 0.135, chili, bez=True, radii=[1.0, 0.98, 0.62, 0.05])
            ball(0.135, (0, 0, 0.62), (1, 1, 0.62), chili, 32); ball(0.12, (0, 0, 0.68), (1.05, 1.05, 0.42), stem, 32)
            tube([(0, 0, 0.70), (0.03, 0, 0.82), (0.11, 0, 0.90)], 0.034, stem, bez=True)
        group(k.objs, (-0.86, -0.34, 0.80), (0, -16, 0), 1.05)
    group([o for o in c.objs if o.parent is None], (0.0, 0.08, 0), (0, -4, 6), 0.96)


# 自己出题: a pencil halfway through a card
def pencil():
    with Collect() as c:
        shape(rrect(1.16, 1.42, 0.17), 0.075, 0.03, (0, 0, 0.06), (0, 0, 0), W()); ln = mat("ln", "#ff5fa2", rough=0.35, coat=0.6)
        tube([(-0.36, 0.38, 0.115), (-0.20, 0.46, 0.115), (-0.04, 0.34, 0.115), (0.12, 0.46, 0.115), (0.30, 0.36, 0.115)], 0.030, ln, bez=True)
        tube([(-0.36, 0.10, 0.115), (-0.18, 0.17, 0.115), (0.0, 0.05, 0.115), (0.10, 0.11, 0.115)], 0.030, ln, bez=True)
    group(c.objs, (-0.12, 0.10, 0.62), (52, 0, 10), 0.96)
    with Collect() as c:
        y = mat("py", "#ffc02e", rough=0.22, coat=1.0); cyl(0.165, 1.16, (0, 0, 0.86), b=0.012, m=y, v=6); [setattr(p, "use_smooth", False) for p in bpy.context.object.data.polygons]
        lathe([(0, 0), (0.045, 0.085), (0.165, 0.30), (0.10, 0.31), (0, 0.31)], mat("wood", "#ffdfb0", rough=0.5, coat=0.3, sss=0.15)); lathe([(0, -0.002), (0.047, 0.086), (0.0, 0.09)], INK())
        cyl(0.172, 0.13, (0, 0, 1.49), b=0.02, m=mat("ferr", "#dcd9ff", rough=0.2, coat=1.0, metal=0.4)); cyl(0.165, 0.20, (0, 0, 1.63), b=0.07, m=mat("rub", "#ff6f9f", rough=0.45, coat=0.3, sss=0.15))
    group(c.objs, (0.06, -0.52, 0.58), (-12, 38, 0), 0.98)


# AI 出题: it has already seen tonight's table
def oracle():
    gold = mat("gold", "#ffc24a", rough=0.18, coat=1.0, metal=0.55); lens = mat("orb", "#8f7bff", rough=0.03, coat=1.0, sss=0.05, trans=0.55, ior=1.32, emit=0.30)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.56, 0), (0.60, 0.07), (0.50, 0.14), (0.36, 0.22), (0.40, 0.33), (0.50, 0.42), (0.44, 0.45), (0, 0.45)], 0.03), gold)
        for k in range(6): a = 2 * math.pi * k / 6 - math.pi / 2; ball(0.055, (0.485 * math.cos(a), 0.485 * math.sin(a), 0.115), m=mat("gem%d" % (k % 3), ("pink", "aqua", "lime")[k % 3], rough=0.08, coat=1.0, emit=0.4), seg=24)
        ball(0.66, (0, 0, 1.02), m=lens, seg=72)
        # what turns inside it
        for q, col, tilt in ((0.44, "pink", 18), (0.36, "aqua", -26), (0.27, "lemon", 52)):
            pts = [(q * math.cos(t) * (0.55 + 0.45 * t / 5.4), 0.10 * math.sin(2 * t), q * math.sin(t) * 0.72 * (0.55 + 0.45 * t / 5.4)) for t in [i * 0.3 for i in range(19)]]
            with Collect() as t: tube(pts, 0.034, mat("sw" + col, col, rough=0.3, coat=0.2, emit=2.0), bez=True, res=6)
            group(t.objs, (0, 0, 1.02), (0, tilt, 0))
        shape(star(0.16, 0.055, 4), 0.05, 0.016, (0, -0.30, 1.04), (90, 0, 0), mat("in4", "white", rough=0.2, coat=0.4, emit=3.0))
    group([o for o in c.objs if o.parent is None], (0, 0, 0), (0, 0, 0), 0.98)
    for x, z, r, col in ((-0.92, 1.56, 0.17, "lemon"), (0.90, 1.70, 0.13, "aqua"), (0.98, 0.82, 0.09, "pink"), (-0.98, 0.72, 0.08, "lime")): shape(star(r, r * 0.34, 4), 0.05, 0.016, (x, -0.1, z), (84, 0, 0), mat("sk" + col, col, rough=0.2, coat=1, emit=0.8))


# 数到三: the glove counts it down, big, in the middle of the screen (the small ones are props.py's)
def count(up):
    g = hand_glove("mint", {3: (0, 4), 2: (0, 1, 4), 1: (0, 1, 2, 4)}[up]); g.scale = (1.28, 1.10, 1.28); g.rotation_euler = (math.radians(-10), math.radians(-5), math.radians(8)); g.location = (-0.04, 0, -0.18)


CARDS = {n: (f, "mint") for n, f in dict(cozy=cozy, abroad=abroad, desk=desk, imp=imp, pencil=pencil, oracle=oracle, **{f"count-{n}": (lambda n=n: count(n)) for n in (1, 2, 3)}).items()}
