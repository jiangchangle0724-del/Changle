"""The party's own toys (docs/ART.md): what 打碟's phones throw onto the TV, the moods its songs come in, two of
its sound boards. Alone only (hero, thumb): they aren't games, so no plate."""
from kit import *
from fonts import UNB
from models import INK, W, beer, hand_glove, note, sd_box, sd_cap, sd_ell, sdf_mesh, smax, smin
import numpy as np

def sd_path(X, Y, Z, pts, k=0.05):
    """a soft tapering tongue through (x, y, z, r) points"""
    d = None
    for a, b in zip(pts, pts[1:]):
        s = sd_cap(X, Y, Z, a[:3], b[:3], a[3], b[3]); d = s if d is None else smin(d, s, k)
    return d
def grown(fn, *a, **k):
    """run a toy that doesn't group itself, and group it"""
    with Collect() as c: fn(*a, **k)
    return group([o for o in c.objs if o.parent is None])
def stars(spots, emit=0.7):
    for i, (x, z, r, col) in enumerate(spots): shape(star(r, r * 0.48), 0.05, 0.016, (x, -0.06, z), (78, i * 23 % 40 - 20, 0), mat("st" + col, col, rough=0.25, coat=1, emit=emit))
def small_heart(k, loc, col, rot=(0, 0, 0)):
    def f(X, Y, Z): a = X * X + 2.25 * Y * Y + Z * Z - 1; return a * a * a - X * X * Z ** 3 - 0.1125 * Y * Y * Z ** 3
    o = sdf_mesh(f, (-1.3, -0.8, -1.2), (1.3, 0.8, 1.4), 120, mat("heart" + col, col, rough=0.14, coat=1.0, sss=0.12, emit=0.06)); o.scale = (k,) * 3; o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return o

# ---------------------------------------------------------------- thrown
FLAME = ([(0, 0, 0.50, 0.50), (0.02, 0, 0.86, 0.40), (0.14, 0, 1.22, 0.23), (0.10, 0, 1.50, 0.10), (-0.04, 0, 1.72, 0.015)],
         [(-0.26, 0, 0.46, 0.30), (-0.47, 0, 0.82, 0.17), (-0.50, 0, 1.08, 0.07), (-0.42, 0, 1.26, 0.012)],
         [(0.28, 0, 0.42, 0.28), (0.52, 0, 0.72, 0.14), (0.60, 0, 0.94, 0.055), (0.57, 0, 1.08, 0.01)])
def flame(k, y, z, col, emit=0.25, flat=1.35):
    m = mat("flm" + col, col, rough=0.2, coat=1.0, sss=0.1, emit=emit)
    def f(X, Y, Z):
        d = [sd_path(X, Y * flat, Z, p) for p in FLAME]; return smin(smin(d[0], d[1], 0.10), d[2], 0.10)
    o = sdf_mesh(f, (-0.9, -0.6, -0.1), (0.9, 0.6, 1.85), 130, m); o.scale = (k,) * 3; o.location = (0, y, z); return o
def fire():
    flame(1.04, 0.06, 0.0, "#ff3f3a", 0.30); flame(0.86, -0.17, 0.03, "#ff8a1c", 0.42); flame(0.70, -0.34, 0.05, "#ffd541", 0.50)
    face(0.0, -0.655, 0.46, 0.76, mood="happy")
def clap():
    a = hand_glove("#ffb82e"); a.scale = (0.80, 0.74, 0.80); a.location = (-0.36, 0.16, 0.02); a.rotation_euler = (math.radians(-8), math.radians(14), math.radians(16))
    b = hand_glove("#ff5fa2"); b.scale = (-0.80, 0.74, 0.80); b.location = (0.36, -0.20, -0.06); b.rotation_euler = (math.radians(-8), math.radians(-14), math.radians(-16))
    y = mat("spk", "lemon", rough=0.25, coat=1, emit=0.6)
    for a, L in ((-34, 0.20), (0, 0.26), (34, 0.20)):
        d = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); p = Vector((0, -0.1, 0.86)) + d * 0.86; capsule(p, p + d * L * 0.7, 0.036, y)
def heart():
    small_heart(0.70, (-0.05, 0, 0.72), "#ff3557", (0, -6, 0)); small_heart(0.19, (0.90, -0.20, 1.56), "#ff8fb4", (0, 14, 0)); small_heart(0.13, (-0.92, -0.20, 1.52), "#ffb3cd", (0, -16, 0))
def popper():
    cols = ["violet", "lemon"]; n = 7
    with Collect() as c:
        for i in range(n):
            a, b = i / n, (i + 1) / n; r = lambda t: 0.055 + 0.34 * t
            lathe([(0, a * 1.02), (r(a), a * 1.02), (r(b), b * 1.02), (0, b * 1.02)], mat("pp%d" % (i % 2), cols[i % 2], rough=0.24, coat=1), 96)
        ball(0.075, (0, 0, 0.0), m=mat("tip", "pink", rough=0.2, coat=1)); torus(0.395, 0.052, (0, 0, 1.02), m=mat("rim2", "pink", rough=0.2, coat=1)); lathe([(0, 0.98), (0.37, 0.98), (0.37, 1.0), (0, 1.0)], mat("in", "#4a2a86", rough=0.5))
    group(c.objs, (-0.78, 0.05, 0.10), (0, 42, 0))
    rs = random.Random(11); cc = ["pink", "aqua", "lemon", "lime", "orchid", "amber", "cyan"]; mouth = Vector((-0.10, 0, 0.86)); ax = Vector((math.sin(math.radians(42)), 0, math.cos(math.radians(42)))); sd = Vector((ax.z, 0, -ax.x))
    for i in range(24):
        t = 0.10 + 0.98 * ((i * 0.618) % 1); s = (rs.random() - 0.5) * (0.5 + 1.0 * t); p = mouth + ax * t + sd * s + Vector((0, (rs.random() - 0.7) * 0.5, 0)); m = mat("cf%d" % (i % 7), cc[i % 7], rough=0.25, coat=1, emit=0.35)
        if i % 4 == 0: shape(star(0.095, 0.045), 0.05, 0.016, p, (rs.uniform(50, 110), rs.uniform(-30, 30), rs.uniform(0, 70)), m)
        elif i % 4 == 1: ball(0.05, p, m=m, seg=20)
        else: box((0.12, 0.03, 0.075), p, (rs.uniform(0, 90), rs.uniform(0, 90), rs.uniform(0, 90)), 0.012, m, 3)
    for j, (s0, col) in enumerate(((-0.42, "aqua"), (0.05, "pink"), (0.46, "lemon"))):
        pts = []
        for i in range(34): t = 0.05 + i * 0.026; a = i * 0.62; w = 0.062; pts.append(mouth + ax * t + sd * (s0 * t * 1.5 + w * math.cos(a)) + Vector((0, -0.16 + w * math.sin(a), 0)))
        tube(pts, 0.021, mat("rb%d" % j, col, rough=0.25, coat=1, emit=0.25), bez=True, res=4)
def cheers():
    l = grown(beer); l.scale = (-0.80, 0.80, 0.80); l.location = (-0.47, 0.06, 0.06); l.rotation_euler = (0, math.radians(13), math.radians(6))
    r = grown(beer); r.scale = (0.80, 0.80, 0.80); r.location = (0.47, -0.10, 0.02); r.rotation_euler = (0, math.radians(-13), math.radians(-6))
    f = mat("drop", "#ffc44d", rough=0.1, coat=1, emit=0.5); w = mat("dropw", "#fffaf0", rough=0.4, coat=0.4, sss=0.3)
    for i, (x, z, s) in enumerate(((0.0, 1.62, 0.075), (-0.22, 1.50, 0.05), (0.24, 1.48, 0.055), (0.10, 1.84, 0.042), (-0.12, 1.80, 0.034), (0.40, 1.72, 0.036), (-0.42, 1.70, 0.036))): ball(s, (x, -0.1, z), (1, 1, 1.25), w if i % 2 else f, 24)
def laugh():
    d = dumpling((0, 0.02, 0.02), 1.26, arms="none", mood="happy"); d.rotation_euler = (math.radians(-5), math.radians(-9), 0)
    t = mat("tear", "#37bdff", rough=0.06, coat=1.0, sss=0.05, emit=0.18)
    for s in (-1, 1):
        o = sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, 0, 0, 0.135), (0.05, 0, 0.12, 0.09), (0.13, 0, 0.27, 0.012)], 0.05), (-0.3, -0.25, -0.25), (0.35, 0.25, 0.4), 70, t)
        o.scale = (-s * 1.0, 1.0, 1.0); o.location = (s * 0.66 - 0.12, -0.60, 0.72 if s < 0 else 0.60)
def petal(ang, wide, R0, h, z0, open_=0.0, curl=0.06, m=None, n=16, th=0.035):
    vs = []; fs = []
    for i in range(n + 1):
        for j in range(n + 1):
            a, b = -1 + 2 * i / n, -1 + 2 * j / n; sx, sy = a * math.sqrt(1 - b * b / 2), b * math.sqrt(1 - a * a / 2); t = 0.5 + 0.5 * sy
            r = R0 * (0.22 + 0.78 * (1 - (1 - t) ** 2.4)) + open_ * t ** 2 + curl * max(0, t - 0.72) ** 1.5 * 6; g = ang + wide * sx
            vs.append((r * math.cos(g), r * math.sin(g), z0 + h * t - curl * 5 * max(0, t - 0.86) ** 1.6))
    for i in range(n):
        for j in range(n): k = i * (n + 1) + j; fs.append((k, k + n + 1, k + n + 2, k + 1))
    me = bpy.data.meshes.new("petal"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("petal", me); bpy.context.collection.objects.link(o)
    s = o.modifiers.new("t", "SOLIDIFY"); s.thickness = th; s.offset = 0; u = o.modifiers.new("u", "SUBSURF"); u.levels = u.render_levels = 1; smooth(o); give(o, m); return o
def rose():
    red = mat("petal", "#ff2d4f", rough=0.30, coat=0.7, sss=0.22, emit=0.05); deep = mat("petal2", "#e0173c", rough=0.32, coat=0.6, sss=0.2); g = mat("stem", "#28b463", rough=0.32, coat=0.7, sss=0.1)
    with Collect() as c:
        ball(0.17, (0, 0, 0.26), (1, 1, 1.5), deep)
        for k in range(3): petal(k * 2.1 + 0.3, 1.25, 0.17, 0.50, 0.06, -0.03, 0.02, deep)
        for k in range(4): petal(k * 1.571 + 0.9, 1.15, 0.29, 0.50, 0.0, 0.0, 0.05, red)
        for k in range(5): petal(k * 1.257 + 0.2, 0.98, 0.42, 0.47, -0.06, 0.06, 0.09, red)
        for k in range(5): petal(k * 1.257 + 0.83, 0.95, 0.52, 0.36, -0.10, 0.16, 0.12, red)
        for k in range(5): a = k * 1.257; o = petal(a, 0.34, 0.30, 0.26, -0.20, 0.16, 0.04, g)
        ball(0.15, (0, 0, -0.14), (1, 1, 0.8), g)
    group(c.objs, (0.16, -0.06, 1.18), (34, 12, 0), 0.94)
    tube([(0.13, 0.03, 1.04), (0.03, 0.06, 0.74), (-0.08, 0.05, 0.40), (-0.24, 0.0, 0.08)], 0.052, g, bez=True)
    for x, z, r in ((0.0, 0.58, 30), (-0.10, 0.40, -152)):
        L = lambda X, Y, Z: smax(sd_ell(X, Y, Z, (0.30, 0, 0), (0.33, 0.045, 0.15)), -0.001 * X, 0.01)
        sdf_mesh(L, (-0.1, -0.12, -0.25), (0.7, 0.12, 0.25), 80, g, (x, 0.02, z), (12, -r, 0))
def cold():
    ice = mat("icecube", "#58c4ff", rough=0.10, coat=1.0, sss=0.22, trans=0.10, ior=1.31, emit=0.10); snow = mat("snow", "#ffffff", rough=0.55, coat=0.25, sss=0.35)
    with Collect() as c:
        box((1.34, 1.10, 1.24), (0, 0, 0.66), r=0.24, m=ice, seg=12)
        def cap(X, Y, Z):
            d = sd_box(X, Y, Z, (0, 0, 1.30), (0.70, 0.58, 0.13), 0.12)
            for x, l, r in ((-0.52, 0.34, 0.095), (-0.27, 0.16, 0.10), (-0.02, 0.22, 0.10), (0.24, 0.13, 0.10), (0.50, 0.40, 0.095)): d = smin(d, sd_cap(X, Y, Z, (x, -0.52, 1.28), (x, -0.55, 1.24 - l), r, r * 0.72), 0.06)
            return smin(d, sd_ell(X, Y, Z, (0.05, 0.05, 1.42), (0.42, 0.36, 0.17)), 0.12)
        sdf_mesh(cap, (-0.95, -0.85, 0.65), (0.95, 0.8, 1.75), 130, snow)
        ink = INK(); face(0, -0.56, 0.68, 1.06, mood="squeeze", ink=ink)
        box((0.40, 0.05, 0.17), (0, -0.575, 0.50), r=0.05, m=ink, seg=5); box((0.34, 0.05, 0.10), (0, -0.590, 0.50), r=0.03, m=W(), seg=4)
        for x in (-0.085, 0, 0.085): capsule((x, -0.618, 0.465), (x, -0.618, 0.535), 0.008, ink)
    group(c.objs, (0, 0, 0), (0, 4, -4))
    for x, z, r in ((-0.98, 1.36, 0.13), (0.98, 1.46, 0.10), (-1.04, 0.62, 0.08)):
        for k in range(3): a = math.radians(k * 60 + 15); d = Vector((math.cos(a), 0, math.sin(a))) * r; capsule(Vector((x, -0.1, z)) - d, Vector((x, -0.1, z)) + d, 0.02, mat("flake", "#e9f7ff", rough=0.3, coat=1, emit=0.5))

# ---------------------------------------------------------------- moods
def xmas():
    g = mat("tree", "#16b86a", rough=0.34, coat=0.7, sss=0.12); snow = mat("snow", "#ffffff", rough=0.5, coat=0.3, sss=0.3); cols = ["#ff4757", "lemon", "cyan", "orchid", "amber"]
    with Collect() as c:
        cyl(0.13, 0.24, (0, 0, 0.12), b=0.03, m=mat("trunk", "#a8653a", rough=0.5, coat=0.3)); tiers = [(0.74, 0.24, 0.86), (0.58, 0.64, 1.20), (0.40, 1.02, 1.56)]
        for i, (R, z0, z1) in enumerate(tiers):
            lathe(round_profile([(0, z0 + 0.03), (R * 0.90, z0), (R, z0 + 0.06), (0.05, z1), (0, z1)], 0.05), g)
            for k in range(12): a = 2 * math.pi * k / 12 + i * 0.26; ball(0.085 - 0.012 * i, (R * 0.93 * math.cos(a), R * 0.93 * math.sin(a), z0 + 0.075), (1, 1, 0.72), snow, 20)
        for k in range(17): t = k / 17; a = 0.4 + k * 2.39996; z = 0.42 + 0.92 * t; i = 0 if z < 0.72 else 1 if z < 1.08 else 2; R, z0, z1 = tiers[i]; r = 0.05 + (R - 0.05) * max(0, (z1 - z) / (z1 - z0 - 0.06)); ball(0.060, (r * math.cos(a), r * math.sin(a), z), m=mat("orn%d" % (k % 5), cols[k % 5], rough=0.12, coat=1, emit=0.25), seg=24)
        shape(star(0.20, 0.095), 0.09, 0.035, (0, 0, 1.68), (90, 0, 0), mat("top", "#ffd23f", rough=0.18, coat=1, emit=0.55))
    group(c.objs, (-0.12, 0.10, 0), (0, 0, 0), 0.98)
    with Collect() as c:
        box((0.50, 0.50, 0.40), (0, 0, 0.20), r=0.05, m=mat("gift", "#ff4757", rough=0.25, coat=1)); y = mat("rib", "#ffd23f", rough=0.22, coat=1); box((0.10, 0.515, 0.415), (0, 0, 0.20), r=0.02, m=y, seg=3); box((0.515, 0.10, 0.415), (0, 0, 0.20), r=0.02, m=y, seg=3)
        for s in (-1, 1): torus(0.105, 0.032, (s * 0.10, 0, 0.47), (90, s * 28, 0), y)
        ball(0.055, (0, 0, 0.43), m=y)
    group(c.objs, (0.70, -0.46, 0), (0, 0, 22))
def cake():
    base = mat("ck", "#ffe3b8", rough=0.45, coat=0.3, sss=0.25); pink = mat("ic", "#ff7eb0", rough=0.18, coat=1.0, sss=0.2); w = mat("cream", "#fffdf8", rough=0.35, coat=0.6, sss=0.3); cols = ["cyan", "lemon", "violet"]
    with Collect() as c:
        cyl(0.92, 0.05, (0, 0, 0.03), b=0.02, m=mat("pl", "#efeaff", rough=0.15, coat=1))
        for R, z, h, m, drops in ((0.74, 0.06, 0.46, base, 15), (0.48, 0.58, 0.36, w, 11)):
            cyl(R, h, (0, 0, z + h / 2), b=0.07, m=m)
            def icing(X, Y, Z, R=R, zt=z + h, n=drops):
                r = np.hypot(X, Y); q = np.maximum(r - (R - 0.03), np.abs(Z - zt) - 0.035); d = np.minimum(q, 0) + np.hypot(np.maximum(r - (R - 0.03), 0), np.maximum(np.abs(Z - zt) - 0.035, 0)) - 0.045
                for k in range(n): a = 2 * math.pi * k / n + 0.12; l = (0.10, 0.20, 0.13, 0.25)[k * 7 % 4]; x, y = (R + 0.012) * math.cos(a), (R + 0.012) * math.sin(a); d = smin(d, sd_cap(X, Y, Z, (x, y, zt), (x, y, zt - l), 0.062, 0.058), 0.045)
                return d
            sdf_mesh(icing, (-R - 0.15, -R - 0.15, z + h - 0.36), (R + 0.15, R + 0.15, z + h + 0.12), 130, pink if m is base else mat("ic2", "#8c86ff", rough=0.18, coat=1.0, sss=0.18))
        for k in range(8): a = 2 * math.pi * k / 8 + 0.35; ball(0.075, (0.61 * math.cos(a), 0.61 * math.sin(a), 0.62), (1, 1, 0.95), mat("berry", "#ff3b56", rough=0.15, coat=1, sss=0.1), 28)
        for k, (x, y) in enumerate(((-0.22, -0.02), (0.0, 0.16), (0.22, -0.02))):
            cyl(0.042, 0.34, (x, y, 1.12), b=0.012, m=mat("cd%d" % k, cols[k], rough=0.25, coat=1));
            for j in range(3): torus(0.043, 0.010, (x, y, 1.02 + j * 0.095), (14, 0, 0), W(), 32)
            sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, 0, 0, 0.055), (0, 0, 0.07, 0.042), (0.01, 0, 0.17, 0.006)], 0.03), (-0.1, -0.1, -0.1), (0.1, 0.1, 0.22), 50, mat("flame", "#ffc93a", rough=0.3, coat=0.4, emit=2.2), (x, y, 1.38))
    group(c.objs, (0, 0.02, 0))
def one_mic(col="violet", ring="pink", grille="#eceaff"):
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.125, 0), (0.135, 0.05), (0.205, 0.98), (0.235, 1.06), (0.235, 1.12), (0, 1.12)], 0.03), mat("mh" + col, col, rough=0.22, coat=1)); torus(0.262, 0.062, (0, 0, 1.17), m=mat("mr" + ring, ring, rough=0.2, coat=1))
        s = mat("mg", grille, rough=0.26, metal=0.55, coat=0.6, sss=0); ball(0.335, (0, 0, 1.42), (1, 1, 1.02), mat("mgi", "#7f78b8", rough=0.5, metal=0.3)); R = 0.342
        for k in range(1, 9): z = -R + 2 * R * k / 9; torus(math.sqrt(R * R - z * z), 0.0135, (0, 0, 1.42 + z * 1.02), m=s, seg=64)
        for k in range(9): torus(R, 0.0135, (0, 0, 1.42), (90, 0, 20 * k), s, 72)
        torus(R + 0.004, 0.034, (0, 0, 1.42), m=s); box((0.09, 0.05, 0.17), (0, -0.175, 0.74), (6, 0, 0), 0.02, W(), 4)
    return group(c.objs)
def mic():
    m = one_mic(); m.scale = (0.98,) * 3; m.location = (-0.52, 0.04, 0.02); m.rotation_euler = (0, math.radians(31), 0)
    n = note("lemon", 0.40); n.location = (-0.64, -0.10, 1.12); n.rotation_euler = (0, math.radians(-10), math.radians(6)); ball(0.05, (0.92, -0.2, 0.62), m=mat("sp", "aqua", rough=0.2, coat=1)); ball(0.036, (-0.98, -0.2, 0.86), m=mat("sp2", "pink", rough=0.2, coat=1))
def duet():
    for s, col, ring in ((-1, "#4aa8ff", "lemon"), (1, "#ff5fa2", "lemon")): m = one_mic(col, ring); m.scale = (0.84,) * 3; m.location = (-s * 0.40, 0.10 * s, 0.02); m.rotation_euler = (0, math.radians(s * 27), 0)
    small_heart(0.20, (0, -0.30, 1.72), "#ff3557")
def speaker():
    b = mat("spb", "#ff9a2e", rough=0.24, coat=1.0, sss=0.08); ink = INK(); dk = mat("cone", "#2c2466", rough=0.4, coat=0.5)
    with Collect() as c:
        box((1.12, 0.78, 1.52), (0, 0, 0.80), r=0.16, m=b, seg=10)
        for z, R, col in ((0.54, 0.40, "#ff4fb0"), (1.17, 0.235, "aqua")):
            cyl(R + 0.03, 0.06, (0, -0.385, z), (90, 0, 0), 0.02, ink); lathe(round_profile([(0, 0.02), (R * 0.34, 0.03), (R * 0.92, 0.13), (R * 0.98, 0.13), (R * 0.98, 0.05), (0, 0.0)], 0.02), dk, loc=(0, 0, 0)).matrix_world = Matrix.Translation((0, -0.335, z)) @ Matrix.Rotation(math.radians(90), 4, "X")
            torus(R, 0.045, (0, -0.42, z), (90, 0, 0), mat("ring" + col, col, rough=0.25, coat=1, emit=0.85)); ball(R * 0.36, (0, -0.42, z), (1, 0.55, 1), mat("dust" + col, col, rough=0.2, coat=1, emit=0.25))
        for s in (-1, 1): box((0.17, 0.44, 0.10), (s * 0.34, 0, 0.03), r=0.04, m=ink, seg=4)
        tube([(-0.30, 0, 1.54), (-0.28, 0, 1.72), (0.28, 0, 1.72), (0.30, 0, 1.54)], 0.055, mat("hdl", "periwinkle", rough=0.2, coat=1), bez=True)
    group(c.objs, (0, 0, 0.02), (0, 0, -10), 0.94)
    y = mat("wave", "lemon", rough=0.25, coat=1, emit=0.6)
    for s in (-1, 1):
        for R, w in ((0.20, 30), (0.38, 34)): tube([(s * (0.62 + R * math.cos(math.radians(a))), -0.12, 0.86 + R * 1.15 * math.sin(math.radians(a))) for a in range(-w, w + 1, 8)], 0.036, y)
def guitar():
    b = mat("gt", "#31b9ff", rough=0.14, coat=1.0, sss=0.1); neck = mat("nk", "#ffd9a3", rough=0.35, coat=0.6); ink = INK(); me = mat("chr", "#f0efff", rough=0.12, metal=0.7, coat=0.6, sss=0)
    def f(X, Y, Z):
        d = smin(sd_ell(X, Y * 1.0, Z, (0, 0, 0.36), (0.52, 0.5, 0.38)), sd_ell(X, Y, Z, (0, 0, 0.88), (0.36, 0.5, 0.26)), 0.16)
        d = smin(d, sd_cap(X, Y, Z, (-0.26, 0, 0.95), (-0.40, 0, 1.24), 0.12, 0.06), 0.08); d = smin(d, sd_cap(X, Y, Z, (0.26, 0, 0.95), (0.33, 0, 1.12), 0.12, 0.07), 0.08); return smax(d, np.abs(Y) - 0.085, 0.07)
    with Collect() as c:
        sdf_mesh(f, (-0.7, -0.2, -0.1), (0.7, 0.2, 1.4), 140, b)
        shape([(-0.24, 0.52), (0.18, 0.60), (0.26, 0.86), (0.12, 1.02), (-0.16, 1.02), (-0.26, 0.86)], 0.024, 0.01, (0, -0.095, 0), (90, 0, 0), W())
        box((0.135, 0.09, 1.02), (0, -0.09, 1.42), r=0.03, m=neck, seg=4)
        for k in range(7): box((0.137, 0.012, 0.014), (0, -0.140, 1.10 + 0.115 * k), r=0.004, m=me, seg=2)
        shape([(-0.10, 0), (0.10, 0), (0.17, 0.30), (0.04, 0.38), (-0.12, 0.30)], 0.09, 0.03, (0, -0.07, 1.90), (90, 0, 0), b)
        for k in range(3): ball(0.038, (-0.17, -0.07, 1.98 + 0.085 * k), m=me, seg=20); ball(0.038, (0.19, -0.07, 1.98 + 0.085 * k), m=me, seg=20)
        for z in (0.56, 0.80): box((0.27, 0.05, 0.085), (0, -0.12, z), r=0.02, m=ink, seg=4)
        box((0.25, 0.05, 0.06), (0, -0.115, 0.32), r=0.02, m=me, seg=4)
        for k in range(4): x = -0.045 + 0.03 * k; capsule((x, -0.152, 0.33), (x * 0.9, -0.150, 1.92), 0.0055, me)
        for x, z in ((0.27, 0.36), (0.34, 0.22)): cyl(0.05, 0.05, (x, -0.12, z), (90, 0, 0), 0.015, mat("knb", "lemon", rough=0.2, coat=1))
    group(c.objs, (-0.50, 0.02, 0.06), (0, 34, 0), 0.86)
    stars([(-0.72, 1.36, 0.12, "pink"), (0.86, 0.62, 0.10, "lemon")])
def taxi():
    r = mat("tx", "#f0283c", rough=0.14, coat=1.0, sss=0.06); s = mat("roof", "#e9ecff", rough=0.16, coat=1.0, metal=0.15); gl = mat("win", "#2a2f66", rough=0.06, coat=1.0, sss=0); ink = INK(); w = W(); me = mat("bmp", "#d9dcf6", rough=0.15, metal=0.6, coat=0.6, sss=0)
    with Collect() as c:
        body = lambda X, Y, Z: smin(sd_box(X, Y, Z, (0, 0, 0.44), (0.98, 0.44, 0.235), 0.17), sd_box(X, Y, Z, (0.05, 0, 0.62), (0.90, 0.42, 0.10), 0.09), 0.06)
        sdf_mesh(body, (-1.1, -0.6, 0.1), (1.1, 0.6, 0.85), 150, r)
        def cab(X, Y, Z):
            k = np.clip((Z - 0.66) / 0.46, 0, 1); return sd_box(X / (1 - 0.20 * k), Y / (1 - 0.10 * k), Z, (0.05, 0, 0.86), (0.62, 0.385, 0.27), 0.13)
        sdf_mesh(cab, (-0.75, -0.55, 0.5), (0.85, 0.55, 1.25), 130, s)
        for x0, x1, t0, t1 in ((-0.44, -0.01, -0.36, -0.01), (0.09, 0.56, 0.09, 0.47)): shape([(x0, 0), (x1, 0), (t1, 0.27), (t0, 0.27)], 0.03, 0.012, (0, -0.388, 0.735), (84, 0, 0), gl)
        up = Vector((0.24, 0, 0.97)).normalized(); side = Vector((0, -1, 0)); out = side.cross(up); g0 = shape([(-0.31, 0), (0.31, 0), (0.26, 0.29), (-0.26, 0.29)], 0.03, 0.012, m=gl)
        g0.matrix_world = Matrix.Translation((-0.552, 0, 0.735)) @ Matrix((side, up, out)).transposed().to_4x4()
        for x in (-0.60, 0.62):
            for y in (-0.41, 0.41): cyl(0.215, 0.15, (x, y, 0.215), (90, 0, 0), 0.05, ink); cyl(0.115, 0.16, (x, y, 0.215), (90, 0, 0), 0.02, me)
        for y in (-0.27, 0.27): ball(0.095, (-0.955, y, 0.50), (0.45, 1, 1), mat("lamp", "#fff2b8", rough=0.1, coat=1, emit=1.0))
        box((0.10, 0.80, 0.09), (-0.985, 0, 0.30), r=0.04, m=me, seg=5); box((0.06, 0.30, 0.10), (-0.985, 0, 0.47), r=0.02, m=ink, seg=4)
        box((0.40, 0.20, 0.15), (0.03, 0, 1.19), r=0.045, m=mat("sign", "#fffbe0", rough=0.3, coat=0.8, emit=0.7), seg=5); text("TAXI", 0.105, 0.006, (0.03, -0.106, 1.19), (90, 0, 0), mat("tt", "#e5203a", rough=0.4), UNB, b=0.002)
        box((0.09, 0.02, 0.03), (0.02, -0.455, 0.64), r=0.008, m=me, seg=3); box((0.09, 0.02, 0.03), (0.52, -0.455, 0.64), r=0.008, m=me, seg=3)
    group(c.objs, (0.02, 0, 0.18), (0, 0, 27), 1.0)
def lightstick():
    w = mat("lsh", "#fdf9ff", rough=0.2, coat=1.0, sss=0.15); p = mat("lsp", "#ff5fc0", rough=0.18, coat=1.0, emit=0.15)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.125, 0), (0.15, 0.06), (0.125, 0.52), (0.20, 0.72), (0.29, 0.80), (0.29, 0.86), (0, 0.86)], 0.04), w); torus(0.29, 0.05, (0, 0, 0.86), m=p); torus(0.137, 0.026, (0, 0, 0.12), m=p); ball(0.045, (0, -0.135, 0.42), (1, 0.5, 1), p, 20)
        ball(0.47, (0, 0, 1.24), m=mat("globe", "#ffc9ef", rough=0.03, coat=1.0, sss=0, alpha=0.30, emit=0.25))
        shape(star(0.28, 0.14), 0.14, 0.055, (0, -0.02, 1.24), (90, 0, 0), mat("lst", "#ff62c8", rough=0.25, coat=1, emit=1.5))
        for k in range(9): a = k * 2.4; rr = 0.30 + 0.06 * (k % 3); ball(0.022, (rr * math.cos(a), rr * math.sin(a) * 0.8, 1.24 + 0.24 * math.sin(k * 1.7)), m=mat("glt", "#fff3a8", rough=0.2, emit=2.0), seg=12)
    group(c.objs, (-0.20, 0, 0.0), (0, 13, 0), 0.98)
    stars([(-0.66, 1.52, 0.11, "lemon"), (0.72, 0.86, 0.10, "aqua"), (-0.60, 0.72, 0.075, "pink")])
def tape():
    b = mat("tp", "#ffb13d", rough=0.24, coat=1.0, sss=0.08); ink = INK(); w = W()
    with Collect() as c:
        box((1.62, 0.28, 1.04), (0, 0, 0.56), r=0.10, m=b, seg=8); shape(rrect(1.36, 0.66, 0.07), 0.03, 0.012, (0, -0.142, 0.66), (90, 0, 0), w)
        for z, col in ((0.90, "#ff5a6e"), (0.835, "#ff8c42"), (0.77, "#2ed3d9")): box((1.36 if z < 0.9 else 1.30, 0.012, 0.045), (0, -0.160, z), r=0.005, m=mat("sr" + col, col, rough=0.35, coat=0.6), seg=2)
        shape(rrect(0.92, 0.30, 0.15), 0.03, 0.012, (0, -0.158, 0.55), (90, 0, 0), ink)
        for s in (-1, 1):
            cyl(0.125, 0.03, (s * 0.30, -0.172, 0.55), (90, 0, 0), 0.01, w); cyl(0.07, 0.03, (s * 0.30, -0.184, 0.55), (90, 0, 0), 0.008, ink)
            for k in range(6): a = math.radians(60 * k + 12); box((0.026, 0.02, 0.045), (s * 0.30 + 0.078 * math.cos(a), -0.192, 0.55 + 0.078 * math.sin(a)), (0, 90 - math.degrees(a) + 0, 0), 0.006, w, 2)
        shape([(-0.46, 0), (0.46, 0), (0.38, 0.17), (-0.38, 0.17)], 0.05, 0.016, (0, -0.150, 0.075), (90, 0, 0), mat("tp2", "#ff8f1f", rough=0.24, coat=1))
        for s in (-1, 1): ball(0.026, (s * 0.20, -0.176, 0.15), (1, 0.5, 1), ink, 16); ball(0.032, (s * 0.72, -0.140, 0.16), (1, 0.5, 1), mat("scr", "#fff2d8", rough=0.2, metal=0.5), 16)
        tube([(0.72, -0.02, 0.06), (0.98, -0.10, 0.10), (1.02, -0.16, 0.42), (0.92, -0.16, 0.70), (1.06, -0.12, 0.92), (1.00, -0.10, 1.14)], 0.026, mat("film", "#6b4a8f", rough=0.3, coat=0.9), bez=True)
    group(c.objs, (-0.10, 0.02, 0.12), (-8, -7, 0), 0.98)
def crate():
    """the DJ's crate: records in their sleeves, one half out, and a star for the pick"""
    b = mat("crt", "#7a5cff", rough=0.24, coat=1.0, sss=0.08); b2 = mat("crt2", "#5a3fe0", rough=0.3, coat=0.9); ink = INK()
    cols = ["#ff4fb0", "#ffb13d", "#2ed3d9", "#ff6a4d", "#9be15d"]
    with Collect() as c:
        for i, col in enumerate(cols):  # the sleeves, front to back, each a little higher
            y = -0.20 + i * 0.13; x = (-0.05, 0.06, -0.03, 0.05, 0.0)[i]; h = 0.98 + i * 0.075
            box((1.02, 0.055, 1.04), (x, y, h), (-7, 0, (-3, 2, -2, 3, 0)[i]), 0.02, mat("slv%d" % i, col, rough=0.3, coat=0.9, sss=0.06), 4)
        with Collect() as r:  # the one picked: its vinyl half out of the sleeve
            cyl(0.47, 0.035, (0, 0, 0), (90, 0, 0), 0.012, ink); torus(0.36, 0.006, (0, -0.020, 0), (90, 0, 0), mat("grv", "#4a4466", rough=0.25, coat=1)); torus(0.27, 0.006, (0, -0.020, 0), (90, 0, 0), mat("grv", "#4a4466", rough=0.25, coat=1))
            cyl(0.17, 0.045, (0, -0.002, 0), (90, 0, 0), 0.01, mat("lbl", "#ffd541", rough=0.2, coat=1, emit=0.25)); ball(0.032, (0, -0.030, 0), (1, 0.6, 1), INK(), 16)
        group(r.objs, (0.06, -0.082, 1.66), (-7, 0, -3))
        for z, m in ((0.20, b), (0.50, b2), (0.80, b)):  # the slats
            box((1.40, 0.10, 0.22), (0, -0.42, z), r=0.045, m=m, seg=6); box((1.40, 0.10, 0.22), (0, 0.46, z), r=0.045, m=m, seg=6)
            for sx in (-1, 1): box((0.10, 0.94, 0.22), (sx * 0.67, 0.02, z), r=0.045, m=m, seg=6)
        for sx in (-1, 1):
            for sy in (-0.42, 0.46): box((0.17, 0.17, 0.92), (sx * 0.65, sy, 0.50), r=0.05, m=b, seg=6)
        shape(star(0.21, 0.105), 0.06, 0.022, (0, -0.50, 0.50), (90, 0, 0), mat("crs", "lemon", rough=0.22, coat=1, emit=0.45))
        box((1.26, 0.86, 0.06), (0, 0.02, 0.07), r=0.02, m=b2, seg=3)
    group(c.objs, (0, 0, 0.0), (0, 0, -14), 0.92)
    stars([(-0.78, 1.62, 0.13, "lemon"), (0.92, 1.36, 0.10, "aqua"), (-0.56, 1.94, 0.07, "pink")])
def family():
    for x, y, k, col, arms in ((-0.52, 0.26, 0.94, "#7cc4ff", "none"), (0.56, 0.20, 0.82, "#ff9ec6", "none"), (0.06, -0.66, 0.46, "#ffe05c", "none")): dumpling((x, y, 0), k, tint=col, arms=arms, mood="happy")
    small_heart(0.14, (0.06, -0.1, 1.46), "#ff3557")

def gift():
    r = mat("gift", "#ff4f8b", rough=0.22, coat=1.0, sss=0.06); y = mat("rib", "#ffd23f", rough=0.18, coat=1)
    with Collect() as c:
        box((1.16, 1.00, 0.82), (0, 0, 0.42), r=0.08, m=r, seg=8); box((1.28, 1.12, 0.26), (0, 0, 0.90), r=0.08, m=mat("lid", "#ff6fa3", rough=0.2, coat=1.0, sss=0.06), seg=8)
        for z, h, k in ((0.42, 0.835, 1.0), (0.90, 0.275, 1.105)): box((0.20, 1.014 * k * 1.0, h), (0, 0, z), r=0.03, m=y, seg=4); box((1.174 * k, 0.20, h), (0, 0, z), r=0.03, m=y, seg=4)
        loop = lambda X, Y, Z: smax(np.abs(sd_ell(X, Y * 1.6, Z, (0.33, 0, 0.17), (0.33, 0.40, 0.23))) - 0.045, np.abs(Y) - 0.13, 0.05)
        for s in (-1, 1): o = sdf_mesh(loop, (-0.1, -0.3, -0.15), (0.75, 0.3, 0.5), 90, y, (0, 0, 1.02)); o.scale = (s, 1, 1)
        ball(0.115, (0, 0, 1.12), (1, 0.9, 0.9), y)
    group(c.objs, (0, 0.04, 0.02), (0, 0, 20), 1.0)
def camera_toy():
    b = mat("cam", "#7fd8ff", rough=0.2, coat=1.0, sss=0.1); w = W(); ink = INK()
    with Collect() as c:
        box((1.50, 0.56, 0.96), (0, 0, 0.62), r=0.20, m=b, seg=12); box((1.505, 0.565, 0.30), (0, 0, 0.98), r=0.15, m=w, seg=8); box((0.52, 0.40, 0.18), (0.02, 0, 1.14), r=0.07, m=w, seg=6)
        cyl(0.40, 0.16, (0.02, -0.33, 0.58), (90, 0, 0), 0.05, w); cyl(0.32, 0.20, (0.02, -0.36, 0.58), (90, 0, 0), 0.05, mat("lensr", "#ff5fa2", rough=0.2, coat=1)); cyl(0.24, 0.22, (0.02, -0.37, 0.58), (90, 0, 0), 0.05, ink); ball(0.19, (0.02, -0.45, 0.58), (1, 0.45, 1), mat("lens", "#4a43c9", rough=0.03, coat=1, sss=0, emit=0.12)); ball(0.045, (-0.05, -0.545, 0.66), (1, 0.4, 1), mat("gl", "white", rough=0.1, emit=1.0), 20)
        box((0.24, 0.04, 0.13), (0.54, -0.285, 0.98), r=0.03, m=mat("fls", "#fff3b8", rough=0.2, coat=1, emit=0.9), seg=4); cyl(0.095, 0.10, (-0.50, 0, 1.16), b=0.03, m=mat("btn", "#ff4757", rough=0.2, coat=1)); ball(0.045, (-0.56, -0.285, 0.98), (1, 0.5, 1), mat("dot", "#ff4757", rough=0.2, emit=0.6), 20)
    group(c.objs, (0, 0.05, 0.02), (0, -5, -12), 1.0)
    stars([(0.94, 1.52, 0.12, "lemon"), (-0.94, 1.40, 0.08, "pink")])

# ---------------------------------------------------------------- the sound board
def megaphone():
    p = mat("mp", "#ff4f8b", rough=0.2, coat=1.0, sss=0.08); w = W(); y = mat("mpy", "lemon", rough=0.22, coat=1, emit=0.5)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.20, 0), (0.24, 0.06), (0.24, 0.30), (0.20, 0.36), (0, 0.36)], 0.04), w); lathe(round_profile([(0, 0.34), (0.19, 0.34), (0.26, 0.60), (0.40, 0.90), (0.60, 1.10), (0.62, 1.14), (0.56, 1.14), (0.36, 0.92), (0.20, 0.66), (0, 0.60)], 0.03), p); torus(0.60, 0.052, (0, 0, 1.13), m=w); lathe([(0, 0.70), (0.24, 0.72), (0.52, 1.06), (0.53, 1.08), (0, 0.76)], mat("mpi", "#8a1f58", rough=0.4)); ball(0.13, (0, 0, 0.86), m=y)
    g = group(c.objs, (0.62, 0.22, 0.86)); g.rotation_euler = (Matrix.Rotation(math.radians(24), 4, "Z") @ Matrix.Rotation(math.radians(-80), 4, "Y")).to_euler()
    tube([(0.42, 0.10, 0.74), (0.46, 0.05, 0.34), (0.40, 0.04, 0.16)], 0.085, w, bez=True)
    for R in (0.24, 0.44): tube([(-0.62 - R * math.cos(math.radians(a)), -0.42, 0.98 + R * 1.2 * math.sin(math.radians(a))) for a in range(-36, 37, 8)], 0.038, y)
def rocket():
    w = mat("rkw", "#fbf9ff", rough=0.18, coat=1.0, sss=0.12); r = mat("rkr", "#ff4757", rough=0.18, coat=1.0)
    with Collect() as c:
        lathe(round_profile([(0, 0.20), (0.24, 0.20), (0.36, 0.52), (0.37, 0.80), (0.30, 1.14), (0, 1.14)], 0.05), w); lathe(round_profile([(0, 1.12), (0.305, 1.12), (0.22, 1.36), (0.09, 1.56), (0, 1.60)], 0.04), r); torus(0.305, 0.03, (0, 0, 1.13), m=mat("rky", "amber", rough=0.2, coat=1))
        cyl(0.155, 0.08, (0, -0.33, 0.82), (90, 0, 0), 0.03, mat("rkp", "#7b5cff", rough=0.2, coat=1)); cyl(0.115, 0.09, (0, -0.335, 0.82), (90, 0, 0), 0.03, mat("rkg", "#5ad3ff", rough=0.05, coat=1, emit=0.35)); cyl(0.21, 0.10, (0, 0, 0.17), b=0.03, m=mat("rkn", "#5a4fb0", rough=0.3, coat=0.8))
        for k in range(3):
            a = math.radians(-90 + 120 * k + 60); f = sdf_mesh(lambda X, Y, Z: smax(sd_path(X, Y, Z, [(0.30, 0, 0.52, 0.10), (0.56, 0, 0.24, 0.10), (0.60, 0, 0.02, 0.04)], 0.08), np.abs(Y) - 0.055, 0.03), (0.1, -0.15, -0.1), (0.8, 0.15, 0.7), 80, r); f.rotation_euler = (0, 0, a)
        for q, col, e in ((1.0, "#ff6a2a", 0.7), (0.66, "#ffd23f", 1.4)): o = sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, 0, 0, 0.17), (0, 0, -0.20, 0.13), (0, 0, -0.46, 0.015)], 0.06), (-0.3, -0.3, -0.6), (0.3, 0.3, 0.3), 80, mat("rf" + col, col, rough=0.3, emit=e)); o.scale = (q,) * 3; o.location = (0, -0.06 if q < 1 else 0, 0.10)
    group(c.objs, (-0.34, 0.04, 0.30), (0, 30, 0), 0.92)
    stars([(-0.62, 1.44, 0.12, "lemon"), (0.84, 0.66, 0.11, "aqua"), (-0.92, 0.86, 0.07, "pink"), (0.20, 1.84, 0.06, "lime")])
def shock():
    d = dumpling((0, 0.02, 0.0), 1.06, tint="#b58cff", arms="cheer", mood="wow"); y = mat("bolt", "#ffd93b", rough=0.18, coat=1, emit=0.6)
    for s in (-1, 1): shape([(0.02, 0.34), (-0.15, -0.03), (-0.02, -0.03), (-0.09, -0.36), (0.16, 0.06), (0.03, 0.06), (0.13, 0.34)], 0.09, 0.03, (s * 0.94 - 0.02, -0.02, 1.62 if s < 0 else 1.52), (90, 0, 0), y).rotation_euler = (math.radians(90), math.radians(s * 16), 0)
def sd_star(X, Z, r, rf):
    """a flat five-pointed star, point up: r to the points, rf how fat (0 to 1)"""
    k1, k2 = (0.809016994, -0.587785252), (-0.809016994, -0.587785252); x, z = np.abs(X), Z
    for k in (k1, k2): d = 2 * np.maximum(x * k[0] + z * k[1], 0); x, z = x - d * k[0], z - d * k[1]
    x = np.abs(x); z = z - r; bx, bz = rf * 0.587785252, rf * 0.809016994 - 1; h = np.clip((x * bx + z * bz) / (bx * bx + bz * bz), 0, r)
    return np.sqrt((x - bx * h) ** 2 + (z - bz * h) ** 2) * np.sign(z * bx - x * bz)
def star_singer():
    """歌手: a star with its shades on, on a little stage of its own, singing"""
    gold = mat("sgold", "#ffc21f", rough=0.16, coat=1.0, sss=0.10, emit=0.10); ink = mat("shade", "#15122b", rough=0.05, coat=1.0, sss=0); w = W()
    cyl(0.92, 0.17, (0, 0.06, 0.085), b=0.05, m=mat("stg", "violet", rough=0.2, coat=1)); torus(0.90, 0.045, (0, 0.06, 0.175), m=mat("stgr", "pink", rough=0.2, coat=1, emit=0.15))
    for i in range(9): a = math.radians(196 + i * 18.5); ball(0.052, (0.925 * math.cos(a), 0.06 + 0.925 * math.sin(a), 0.085), m=mat("bulb", "lemon", rough=0.25, coat=1, emit=1.1), seg=20)
    with Collect() as c:
        def f(X, Y, Z): d, e = sd_star(X, Z, 0.80, 0.52), np.abs(Y) - 0.10; return np.minimum(np.maximum(d, e), 0) + np.sqrt(np.maximum(d, 0) ** 2 + np.maximum(e, 0) ** 2) - 0.17
        sdf_mesh(f, (-1.1, -0.4, -1.05), (1.1, 0.4, 1.15), 150, gold)
        face(0.0, -0.275, -0.06, 0.74, mood="smile")
        for s in (-1, 1): shape(rrect(0.36, 0.22, 0.085), 0.08, 0.03, (s * 0.205, -0.31, 0.055), (90, 0, 0), ink); capsule((s * 0.19 - 0.08, -0.36, 0.085), (s * 0.19 + 0.01, -0.36, 0.115), 0.013, mat("shg", "white", rough=0.1, emit=0.9))
        capsule((-0.06, -0.33, 0.10), (0.06, -0.33, 0.10), 0.026, ink)
    group(c.objs, (-0.10, 0.10, 1.02), (0, 7, 0), 0.98)
    m = one_mic("#ff5fa2", "lemon"); m.scale = (0.58,) * 3; m.location = (0.78, -0.42, 0.20); m.rotation_euler = (math.radians(6), math.radians(-34), 0)
def fail():
    d = dumpling((0, 0.02, 0.0), 1.12, tint="#7fb8ff", arms="none", mood="dizzy"); d.rotation_euler = (0, math.radians(9), 0)
    for k, col in enumerate(("lemon", "amber", "lemon", "pink", "lemon")): a = 2 * math.pi * k / 5 + 0.5; shape(star(0.12, 0.056), 0.06, 0.02, (0.20 + 0.62 * math.cos(a), 0.62 * math.sin(a) * 0.8, 1.56 + 0.06 * math.sin(a)), (76, 0, k * 17), mat("ds" + col, col, rough=0.2, coat=1, emit=0.5))
def taunt():
    ink = mat("shade", "#15122b", rough=0.05, coat=1.0, sss=0)
    with Collect() as c:
        dumpling((0, 0.02, 0.0), 1.16, tint="#ffcf4a", arms="point", mood="smile")
        for s in (-1, 1): shape(rrect(0.50, 0.27, 0.10), 0.10, 0.035, (s * 0.29, -0.62, 0.76), (90, 0, 0), ink); capsule((s * 0.26 - 0.10, -0.685, 0.80), (s * 0.26 + 0.02, -0.685, 0.84), 0.016, mat("shg", "white", rough=0.1, emit=0.9))
        capsule((-0.08, -0.64, 0.82), (0.08, -0.64, 0.82), 0.032, ink)
    group([o for o in c.objs if o.parent is None], (-0.06, 0, 0), (0, -5, 0))
def rude():
    m = mat("rb", "#ff4757", rough=0.2, coat=1.0, sss=0.1); w = W()
    f = lambda X, Y, Z: smin(sd_box(X, Y, Z, (0, 0, 0.96), (0.94, 0.24, 0.52), 0.235), sd_cap(X, Y, Z, (-0.36, 0, 0.52), (-0.60, -0.02, 0.10), 0.18, 0.03), 0.10)
    with Collect() as c:
        sdf_mesh(f, (-1.1, -0.45, -0.05), (1.1, 0.45, 1.65), 140, m); text("#@?!", 0.50, 0.03, (0, -0.265, 0.96), (90, 0, 0), w, UNB, b=0.012)
    group(c.objs, (0.02, 0.05, 0), (-8, -4, 6), 0.98)

PARTY = {n: (f, "pink") for n, f in dict(fire=fire, clap=clap, heart=heart, popper=popper, cheers=cheers, laugh=laugh, rose=rose, cold=cold,
                                         xmas=xmas, cake=cake, mic=mic, duet=duet, speaker=speaker, guitar=guitar, taxi=taxi, lightstick=lightstick, tape=tape, family=family,
                                         megaphone=megaphone, rocket=rocket, shock=shock, fail=fail, taunt=taunt, rude=rude, gift=gift, camera=camera_toy, crate=crate, star=star_singer).items()}
