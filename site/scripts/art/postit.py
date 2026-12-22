"""额头便利贴's own pictures (docs/ART.md): a figure for every deck of words, out of one blind-box family (each
with 骰子团子's face), and the paper: pads and single notes in the decks' colours.

    python postit.py animals food …    these decks' figures
    python postit.py decks             all of them
    python postit.py paper             the pads and the notes
    python postit.py --draft spicy     small and quick, into scripts/art/out only

They go to site/public/art/v1/postit/. One already live never changes in place (phones keep it a year): a
redrawn one goes in the next folder, and POSTIT_ART in src/party/postit/art.ts says which."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from models import *
from party import cake as cake_toy, grown, sd_path, small_heart, xmas as xmas_tree

OUT, ART = os.path.join(HERE, "out", "postit"), os.path.join(HERE, "../../public/art/v1/postit")
R = math.radians
glow = lambda name, col, e=0.4: mat("glow" + name, col, rough=0.25, coat=1, emit=e)
gloss = lambda name, col, rough=0.22: mat("gl" + name + col, col, rough=rough, coat=1.0, sss=0.1)
soft = lambda name, col, rough=0.5: mat("so" + name + col, col, rough=rough, coat=0.35, sss=0.22)
LIGHT = lambda: mat("lightink", "#fdf8ff", rough=0.25, coat=1, emit=0.35)


def sparks(spots, col="lemon"):
    for i, (x, z, r) in enumerate(spots): shape([(r * k * math.cos(R(a)), r * k * math.sin(R(a))) for a, k in ((0, 1), (45, 0.26), (90, 1), (135, 0.26), (180, 1), (225, 0.26), (270, 1), (315, 0.26))], 0.05, 0.016, (x, -0.1, z), (90, 0, 0), glow("sp" + col, col, 0.7))
def ears(col, inner, pts, k=1.0):
    """pointed ears: a cat's, a fox's"""
    for sx in (-1, 1):
        shape([(p[0] * sx * k, p[1] * k) for p in pts], 0.20, 0.07, (sx * 0.36, 0.02, 1.06), (90, 0, 0), soft("ear", col, 0.34)); shape([(p[0] * sx * k * 0.58, p[1] * k * 0.60) for p in pts], 0.05, 0.02, (sx * 0.355, -0.10, 1.10), (90, 0, 0), soft("ear2", inner, 0.4))
def leaf(loc, rot, k=1.0, col="#38c172"):
    o = sdf_mesh(lambda X, Y, Z: smax(sd_ell(X, Y, Z, (0.30, 0, 0), (0.33, 0.05, 0.15)), -X, 0.02), (-0.1, -0.12, -0.25), (0.7, 0.12, 0.25), 70, soft("leaf", col, 0.35), loc, rot); o.scale = (k,) * 3; return o


# ---------------------------------------------------------------- classics
def animals():
    """a fox"""
    f = "#ff8a3c"
    g = dumpling((0, 0, 0), 1.10, f, arms="none", pip=False)
    ears(f, "#ffd9c2", [(-0.23, 0), (0.02, 0.44), (0.21, 0)], 1.1)
    w = soft("muz", "#fff6ea", 0.4)
    for sx in (-1, 1): ball(0.30, (sx * 0.36, -0.36, 0.44), (1.0, 0.72, 0.92), w)
    ball(0.26, (0, -0.44, 0.36), (1.1, 0.66, 0.8), w)
    face(0, -0.575, 0.68, 1.08); ball(0.066, (0, -0.665, 0.565), (1.25, 0.8, 0.9), INK())
    sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, 0, 0, 0.10), (0.26, 0, 0.10, 0.20), (0.44, 0, 0.42, 0.25), (0.38, 0, 0.80, 0.11)], 0.1), (-0.3, -0.4, -0.3), (0.85, 0.4, 1.1), 90, soft("tail", f, 0.4), (0.50, 0.30, 0.14))
    ball(0.17, (0.885, 0.30, 0.96), (0.9, 0.9, 1.3), w)

def food():
    """a burger"""
    bun = soft("bun", "#f0a04b", 0.32); y = gloss("ch", "#ffc531")
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.80, 0), (0.90, 0.12), (0.88, 0.30), (0, 0.30)], 0.10), bun)
        pts = [((0.90 + 0.07 * math.sin(i * 0.9)) * math.cos(i * math.pi / 40), (0.90 + 0.07 * math.sin(i * 0.9)) * math.sin(i * math.pi / 40), 0.34 + 0.055 * math.sin(i * 1.3)) for i in range(80)]
        tube(pts, 0.075, soft("let", "#7ddb3f", 0.35), bez=True, cyclic=True, res=4)
        cyl(0.88, 0.05, (0, 0, 0.35), b=0.02, m=soft("let2", "#6ccb34", 0.4)); cyl(0.90, 0.20, (0, 0, 0.49), b=0.09, m=soft("pat", "#8a4a2b", 0.55))
        def slab(X, Y, Z):
            d = sd_box(X, Y, Z, (0, 0, 0.62), (0.80, 0.80, 0.035), 0.03)
            for a in (0, 90, 180, 270): x, yy = 0.86 * math.cos(R(a)), 0.86 * math.sin(R(a)); d = smin(d, sd_cap(X, Y, Z, (x * 0.93, yy * 0.93, 0.60), (x * 1.09, yy * 1.09, 0.36), 0.075, 0.055), 0.09)
            return d
        o = sdf_mesh(slab, (-1.1, -1.1, 0.2), (1.1, 1.1, 0.75), 120, y); o.rotation_euler = (0, 0, R(45 - 90 + 25))
        cyl(0.86, 0.10, (0, 0, 0.70), b=0.045, m=gloss("tom", "#ff4b3e"))
        lathe(round_profile([(0, 0.74), (0.90, 0.74), (0.95, 0.84), (0.90, 1.10), (0.66, 1.36), (0.30, 1.48), (0, 1.50)], 0.16), bun)
        for i in range(26):
            a = i * 2.39996; t = 0.10 + 0.72 * ((i + 0.5) / 26) ** 0.7; r = 0.86 * t; z = 1.50 - 0.50 * t ** 2.6
            if math.sin(a) < 0 and z < 1.28: continue
            ball(0.045, (r * math.cos(a), r * math.sin(a), z), (0.7, 0.7, 1.0), mat("ses", "#fff1cf", rough=0.4, coat=0.5), 16)
    group(c.objs, (0, 0, 0)); face(0, -0.94, 1.02, 0.90, mood="happy")

def act():
    """a clapperboard, mid-clap"""
    k = mat("board", "#2b2650", rough=0.28, coat=0.9, sss=0); w = W()
    with Collect() as c:
        box((1.66, 0.24, 1.06), (0, 0, 0.56), r=0.12, m=k, seg=10)
        def arm(z, rot):
            with Collect() as a:
                box((1.70, 0.24, 0.25), (0.85, 0, 0), r=0.055, m=k, seg=8)
                for i in range(5):
                    x = 0.17 + i * 0.35; shape([(x - 0.10, -0.122), (x + 0.06, -0.122), (x + 0.16, 0.122), (x, 0.122)], 0.262, 0.006, (0, 0, 0), (90, 0, 0), w)
            return group(a.objs, (-0.85, 0, z), (0, rot, 0))
        arm(1.20, 0); arm(1.36, -23); cyl(0.075, 0.30, (-0.80, 0, 1.27), (90, 0, 0), 0.02, gloss("pin", "#ffcf4a"))
        face(0, -0.128, 0.58, 1.02, mood="happy", ink=LIGHT(), cheek=mat("chk", "#ff6fa5", rough=0.5, coat=0.3))
    group(c.objs, (0, 0, 0), (0, 4, 0)); sparks([(1.02, 1.62, 0.13), (0.94, 1.30, 0.08), (-1.02, 1.42, 0.09)])

def people():
    """骰子团子 as a hero"""
    red = gloss("cape", "#ff3b56", 0.35); blue = gloss("suit", "#4c7dff", 0.28)
    n = 26; vs = []; fs = []
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n * 2 - 1, j / n; x = u * (0.50 + 0.62 * v) + 0.30 * v * v; vs.append((x, 0.52 + 0.20 * v + 0.07 * math.sin(u * 7 + v * 3) * v, 1.02 - 0.98 * v + 0.10 * v * v * (1 - u)))
    for i in range(n):
        for j in range(n): q = i * (n + 1) + j; fs.append((q, q + n + 1, q + n + 2, q + 1))
    me = bpy.data.meshes.new("cape"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("cape", me); bpy.context.collection.objects.link(o); smooth(o); give(o, red); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.05
    dumpling((0, 0, 0), 1.10, "#fbf8ff", arms="cheer", pip=False, mood="smile")
    def msk(X, Y, Z):
        d = smin(sd_ell(X, Y, Z, (-0.28, -0.52, 0.67), (0.26, 0.10, 0.18)), sd_ell(X, Y, Z, (0.28, -0.52, 0.67), (0.26, 0.10, 0.18)), 0.10)
        return d
    sdf_mesh(msk, (-0.7, -0.75, 0.4), (0.7, -0.3, 0.95), 100, blue)
    ink = INK()
    for sx in (-1, 1): ball(0.13, (sx * 0.28, -0.60, 0.67), (1, 0.30, 0.92), mat("ew", "white", rough=0.15, coat=1)); ball(0.075, (sx * 0.265, -0.632, 0.67), (1, 0.35, 1.1), ink); ball(0.026, (sx * 0.265 - 0.02, -0.66, 0.705), (1, 0.6, 1), mat("gli", "white", emit=0.6))
    shape(star(0.17, 0.08), 0.06, 0.022, (0, -0.575, 1.03), (82, 0, 0), glow("hero", "#ffd23f", 0.35))
    for sx in (-1, 1): ball(0.17, (sx * 0.29, -0.11, 0.075), (1, 1.25, 0.60), red)

def places():
    """the world, going places"""
    sea = gloss("sea", "#2fb7ff", 0.16); land = soft("land", "#57d977", 0.4)
    ball(0.80, (0, 0, 0.86), m=sea, seg=72)
    for th, ph, a, b, rot in ((-52, 34, 0.42, 0.24, 20), (-24, 58, 0.30, 0.16, 0), (46, 30, 0.40, 0.26, -30), (70, 2, 0.24, 0.34, 10), (-64, -22, 0.24, 0.36, 12), (22, 66, 0.20, 0.14, 0), (12, -52, 0.30, 0.13, 0), (120, 20, 0.5, 0.3, 0)):
        d = Vector((math.sin(R(th)) * math.cos(R(ph)), -math.cos(R(th)) * math.cos(R(ph)), math.sin(R(ph)))); o = ball(1, (0, 0, 0), (a, b, 0.10), land, 32); q = d.to_track_quat("Z", "Y"); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = q @ Euler((0, 0, R(rot))).to_quaternion(); o.location = Vector((0, 0, 0.86)) + d * 0.755
    face(0.02, -0.80, 0.84, 1.0)
    ring = gloss("ringg", "#ffcf4a"); pts = [(1.06 * math.cos(t), 0.52 * math.sin(t), 0.86 + 0.30 * math.cos(t)) for t in [i * math.pi / 30 for i in range(34, 78)]]
    tube(pts, 0.022, mat("trail", "#ffffff", rough=0.4, emit=0.5), bez=True, res=3)
    p = plane((0.98, -0.34, 1.34), (0, 0, 0), 0.30, "#ffffff", "coral"); p.rotation_euler = (R(8), R(-30), R(-62))

def things():
    """an alarm clock"""
    c1 = gloss("clk", "#ff5f8f", 0.2); g = gloss("bell", "#ffcf4a", 0.16)
    with Collect() as c:
        cyl(0.74, 0.44, (0, 0, 0.86), (90, 0, 0), 0.13, c1); cyl(0.60, 0.06, (0, -0.215, 0.86), (90, 0, 0), 0.02, mat("dial", "#fffaf0", rough=0.3, coat=0.8, sss=0.15)); torus(0.61, 0.045, (0, -0.225, 0.86), (90, 0, 0), W())
        for k in range(12): a = R(k * 30); box((0.030, 0.03, 0.085 if k % 3 == 0 else 0.05), (0.515 * math.sin(a), -0.25, 0.86 + 0.515 * math.cos(a)), (0, math.degrees(a), 0), 0.008, mat("tick", "#c9b8e8", rough=0.5), 3)
        for sx in (-1, 1):
            capsule((sx * 0.40, 0, 0.36), (sx * 0.58, -0.04, 0.05), 0.075, c1)
            with Collect() as b: lathe(round_profile([(0, 0.24), (0.20, 0.20), (0.32, 0.05), (0.34, 0), (0, 0)], 0.05), g); ball(0.055, (0, 0, 0.26), m=c1); capsule((0, 0, -0.18), (0, 0, 0.02), 0.035, W())
            group(b.objs, (sx * 0.47, 0, 1.52), (0, sx * 33, 0))
        capsule((0, 0, 1.58), (0, 0, 1.78), 0.036, W()); ball(0.085, (0, 0, 1.80), m=c1)
        face(0, -0.262, 0.84, 0.82, mood="wow")
    group(c.objs, (0, 0, 0), (0, -7, 0)); y = glow("ring", "#ffd23f", 0.6)
    for sx in (-1, 1):
        for a in (30, 58): d = Vector((sx * math.sin(R(a)), 0, math.cos(R(a)))); q = Vector((sx * 0.55, -0.1, 1.42)) + d * 0.52; capsule(q, q + d * 0.13, 0.028, y)

def movies():
    """popcorn"""
    with Collect() as c:
        n = 14
        for i in range(n):
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; vs = []; fs = []; m = 6
            for j in range(m + 1):
                a = a0 + (a1 - a0) * j / m; vs += [(0.56 * math.cos(a), 0.56 * math.sin(a), 0.0), (0.76 * math.cos(a), 0.76 * math.sin(a), 0.98)]
            for j in range(m): fs.append((2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1))
            me = bpy.data.meshes.new("st"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("st", me); bpy.context.collection.objects.link(o); smooth(o); give(o, gloss("ps%d" % (i % 2), "#ff4053" if i % 2 else "#fffaf4", 0.3)); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.05
        torus(0.765, 0.045, (0, 0, 0.98), m=W()); torus(0.565, 0.03, (0, 0, 0.02), m=gloss("pb", "#ff4053", 0.3)); cyl(0.70, 0.05, (0, 0, 0.90), b=0, m=soft("pin", "#f7dc8a"))
        rs = random.Random(5)
        def corn(p, s, col):
            m = soft("corn" + col, col, 0.5)
            for q in range(5): a = q * 1.257 + rs.random(); ball(0.092 * s, (p[0] + 0.085 * s * math.cos(a), p[1] + 0.085 * s * math.sin(a), p[2] + rs.uniform(-0.03, 0.05) * s), m=m, seg=20)
            ball(0.10 * s, (p[0], p[1], p[2] + 0.06 * s), m=m, seg=20)
        for i in range(34):
            t = math.sqrt((i + 0.5) / 34); a = i * 2.39996; corn((0.70 * t * math.cos(a), 0.70 * t * math.sin(a), 1.02 + 0.40 * (1 - t * t)), rs.uniform(1.15, 1.45), ("#fff6dc", "#ffe7a6", "#fffbf0")[i % 3])
        corn((-0.92, -0.2, 1.42), 1.2, "#fff6dc"); corn((0.88, -0.2, 1.62), 1.05, "#ffe7a6")
    group(c.objs, (0, 0, 0)); 
    cyl(0.36, 0.05, (0, -0.665, 0.50), (101.5, 0, 0), 0.02, W()); face(0, -0.70, 0.50, 0.74, mood="happy")

def office():
    """a mug on a Monday"""
    b = gloss("mug", "#4f8dff", 0.2)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.58, 0), (0.66, 0.08), (0.68, 1.06), (0.62, 1.10), (0.58, 1.04), (0.56, 0.30), (0, 0.24)], 0.05), b); cyl(0.575, 0.03, (0, 0, 0.93), b=0.005, m=mat("cof", "#5a3220", rough=0.12, coat=1, sss=0))
        tube([(0.64, 0, 0.84), (0.98, 0, 0.90), (1.06, 0, 0.56), (0.90, 0, 0.26), (0.62, 0, 0.28)], 0.085, b, bez=True)
        face(0, -0.665, 0.56, 1.02, mood="dizzy")
    group(c.objs, (-0.12, 0, 0)); st = mat("steam", "#ffffff", rough=0.6, coat=0, sss=0.3, alpha=0.82)
    for x, s in ((-0.36, 1), (-0.06, -1), (0.22, 1)): tube([(x, 0, 1.16), (x + 0.09 * s, 0, 1.32), (x - 0.05 * s, 0, 1.48), (x + 0.05 * s, 0, 1.66)], 0.045, st, bez=True, radii=[0.4, 1, 0.9, 0.25])
    box((0.42, 0.02, 0.40), (0.40, -0.60, 0.98), (-6, 8, 34), 0.006, soft("pn", "#ffe14a"), 2)

def childhood():
    """a tin robot"""
    t = gloss("tin", "#35d0c5", 0.18); r = gloss("tinr", "#ff5b6e", 0.2); y = gloss("tiny", "#ffcf4a", 0.18); m = mat("met", "#d9d6ee", rough=0.2, metal=0.7, coat=0.6, sss=0)
    with Collect() as c:
        box((1.10, 0.76, 0.80), (0, 0, 1.06), r=0.20, m=t, seg=12); box((0.90, 0.10, 0.56), (0, -0.36, 1.06), r=0.045, m=mat("scr", "#fffaf0", rough=0.3, coat=0.9), seg=8); face(0, -0.418, 1.08, 0.86)
        box((0.86, 0.60, 0.50), (0, 0, 0.42), r=0.13, m=r, seg=10); cyl(0.12, 0.05, (-0.17, -0.31, 0.45), (90, 0, 0), 0.02, y); 
        for i, col in enumerate(("lime", "cyan", "lemon")): ball(0.045, (0.10 + i * 0.12, -0.31, 0.50), (1, 0.6, 1), glow("bt%d" % i, col, 0.5), 20)
        box((0.30, 0.04, 0.06), (0.22, -0.31, 0.36), r=0.02, m=m, seg=4)
        for sx in (-1, 1):
            box((0.26, 0.40, 0.20), (sx * 0.24, -0.05, 0.10), r=0.07, m=t, seg=8); cyl(0.13, 0.12, (sx * 0.60, 0, 1.06), (0, 90, 0), 0.03, y); ball(0.10, (sx * 0.50, 0, 0.52), m=m, seg=24)
            tube([(sx * 0.50, 0, 0.52), (sx * 0.76, -0.08, 0.60 if sx > 0 else 0.40), (sx * 0.86, -0.16, 0.86 if sx > 0 else 0.22)], 0.06, m, bez=True); torus(0.095, 0.045, (sx * 0.875, -0.17, 0.97 if sx > 0 else 0.11), (90, 0, 0), y, 32)
        capsule((0, 0, 1.44), (0, 0, 1.66), 0.03, m); ball(0.085, (0, 0, 1.72), m=glow("ant", "#ff5b6e", 0.7))
    group(c.objs, (0, 0, 0), (0, 3, 0))


# ---------------------------------------------------------------- party
def spicy():
    """a chili in love"""
    r = gloss("chi", "#ff2f45", 0.12); g = soft("stm", "#2fb457", 0.3)
    with Collect() as c:
        sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(-0.02, 0, 1.22, 0.36), (0.02, 0, 0.86, 0.42), (0.02, 0, 0.50, 0.33), (-0.14, 0, 0.22, 0.17), (-0.40, 0, 0.09, 0.055), (-0.60, 0, 0.16, 0.012)], 0.16), (-0.8, -0.6, -0.15), (0.6, 0.6, 1.7), 130, r)
        sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (-0.02, 0, 1.50), (0.30, 0.30, 0.11)), sd_path(X, Y, Z, [(-0.02, 0, 1.52, 0.10), (0.03, 0, 1.70, 0.07), (0.17, 0, 1.84, 0.06)], 0.05), 0.08), (-0.45, -0.45, 1.3), (0.45, 0.45, 2.0), 90, g)
        for a in range(6): t = a * math.pi / 3 + 0.2; leaf((0.24 * math.cos(t), 0.24 * math.sin(t), 1.50), (0, 40, math.degrees(t)), 0.34, "#2fb457")
        face(0.02, -0.405, 0.92, 0.96, mood="happy", cheek=mat("chk2", "#ff9fb0", rough=0.5, coat=0.3))
    group(c.objs, (0.06, 0, 0), (0, 5, 0), 0.94); small_heart(0.20, (0.78, -0.2, 1.36), "#ff7fb0", (0, 14, 0)); small_heart(0.13, (0.98, -0.2, 0.96), "#ffb3cd", (0, 10, 0)); small_heart(0.12, (-0.74, -0.2, 1.52), "#ff9cc5", (0, -14, 0))

def good_times():
    cake_toy(); face(0, -0.765, 0.24, 0.72, mood="happy")

def funny():
    """a banana, half out of its skin and laughing"""
    y = gloss("ban", "#ffd02e", 0.26); cr = soft("flesh", "#fff4cf", 0.42)
    with Collect() as c:
        sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, 0, 0.50, 0.40), (0.01, 0, 1.00, 0.385), (0.05, 0, 1.38, 0.27), (0.10, 0, 1.60, 0.10)], 0.12), (-0.6, -0.6, 0.0), (0.7, 0.6, 1.8), 110, cr)
        lathe(round_profile([(0, 0.0), (0.16, 0.0), (0.32, 0.14), (0.44, 0.40), (0.445, 0.66), (0, 0.66)], 0.06), y); cyl(0.10, 0.10, (0, 0, 0.02), b=0.03, m=mat("tipb", "#7a5a1e", rough=0.5, coat=0.4))
        for a in (28, 152, 268):
            d = Vector((math.cos(R(a)), math.sin(R(a)), 0)); n = 18; vs = []; fs = []
            for i in range(n + 1):
                t = i / n; ang = t * 2.55; q = 0.44 + 0.40 * math.sin(min(ang, 1.57)) + (0.10 * (ang - 1.57) if ang > 1.57 else 0); z = 0.62 + 0.34 * math.sin(min(ang, 3.1)) - 0.46 * max(0, t - 0.55) * 1.6; w = 0.34 * (1 - t) ** 0.65 + 0.03
                for j in range(9): u = j / 8 * 2 - 1; s = Vector((-d.y, d.x, 0)); vs.append(tuple(d * (q - 0.10 * u * u * (1 - t)) + s * (w * u) + Vector((0, 0, z))))
            for i in range(n):
                for j in range(8): k = i * 9 + j; fs.append((k, k + 9, k + 10, k + 1))
            me = bpy.data.meshes.new("peel"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("peel", me); bpy.context.collection.objects.link(o); smooth(o); give(o, y); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.055; s.offset = 0
        face(0.02, -0.405, 1.06, 0.88, mood="happy")
    group(c.objs, (0, 0, 0), (0, -5, 0))
    t = mat("tear", "#37bdff", rough=0.06, coat=1.0, emit=0.2)
    for sx in (-1, 1): ball(0.055, (sx * 0.50 - 0.05, -0.42, 1.12), (0.8, 0.8, 1.25), t, 24)

def xmas():
    xmas_tree(); face(-0.12, -0.78, 0.50, 0.72, mood="happy")

def cny():
    """a red envelope"""
    r = gloss("env", "#f0263c", 0.28); g = mat("gd", "#ffc64a", rough=0.2, metal=0.55, coat=1, sss=0)
    with Collect() as c:
        box((1.16, 0.22, 1.52), (0, 0, 0.78), r=0.11, m=r, seg=10); shape([(-0.58, 0.02), (0.58, 0.02), (0.58, -0.14), (0.12, -0.40), (-0.12, -0.40), (-0.58, -0.14)], 0.05, 0.02, (0, -0.105, 1.48), (90, 0, 0), gloss("env2", "#ff4456", 0.26)); tube([(-0.57, -0.14, 1.34), (-0.12, -0.14, 1.08), (0.12, -0.14, 1.08), (0.57, -0.14, 1.34)], 0.016, g)
        cyl(0.215, 0.06, (0, -0.145, 1.08), (90, 0, 0), 0.02, g); text("福", 0.29, 0.012, (0, -0.182, 1.08), (90, 0, 0), r, CJK, 0.004)
        face(0, -0.118, 0.56, 0.96, mood="happy", ink=mat("inkr", "#4a0713", rough=0.3, coat=0.9), cheek=mat("chk3", "#ff8f9f", rough=0.5))
    group(c.objs, (-0.05, 0, 0.02), (0, -6, 0))
    ing = lambda X, Y, Z: smin(smax(sd_ell(X, Y, Z, (0, 0, 0.18), (0.36, 0.20, 0.17)), Z - 0.20 - 0.55 * X * X, 0.03), sd_ell(X, Y, Z, (0, 0, 0.21), (0.17, 0.14, 0.13)), 0.04)
    sdf_mesh(ing, (-0.5, -0.3, -0.05), (0.5, 0.3, 0.5), 90, g, (0.66, -0.34, 0.0), (0, 0, 14))
    for i in range(5): z = 1.26 - i * 0.19; capsule((-0.86 + 0.05 * (i % 2), -0.1, z), (-0.80 + 0.05 * (i % 2), -0.1, z - 0.13), 0.062, r); torus(0.063, 0.016, (-0.86 + 0.05 * (i % 2) + 0.01, -0.1, z + 0.01), (0, 14, 0), g, 24)
    tube([(-0.78, -0.1, 1.50), (-0.84, -0.1, 1.32), (-0.80, -0.1, 0.32)], 0.016, g, bez=True); sparks([(-0.80, 1.62, 0.12), (-0.98, 1.50, 0.07)], "amber")


# ---------------------------------------------------------------- the world
def china():
    """a dancing lion"""
    r = gloss("lion", "#ff3340", 0.24); g = mat("lg", "#ffc93a", rough=0.2, coat=1, metal=0.25); w = soft("fur", "#fffaf0", 0.7)
    with Collect() as c:
        box((1.36, 1.14, 1.12), (0, 0, 0.62), r=0.38, m=r, seg=14)
        for i in range(26): a = 2 * math.pi * i / 26; ball(0.105, (0.68 * math.cos(a), -0.30 + 0.05 * math.sin(a), 0.66 + 0.56 * math.sin(a)), (1, 0.8, 1), w, 20)
        for sx in (-1, 1):
            ball(0.20, (sx * 0.28, -0.56, 0.80), (1, 0.5, 1.05), mat("we", "white", rough=0.1, coat=1)); ball(0.115, (sx * 0.265, -0.655, 0.79), (1, 0.45, 1.1), INK()); ball(0.04, (sx * 0.265 - 0.035, -0.70, 0.835), (1, 0.6, 1), mat("gl4", "white", emit=0.6))
            tube([(sx * 0.10, -0.60, 1.05), (sx * 0.28, -0.60, 1.10), (sx * 0.47, -0.54, 1.03)], 0.050, w, bez=True)
            ball(0.15, (sx * 0.60, -0.10, 1.20), (1, 0.7, 0.85), r); ball(0.085, (sx * 0.62, -0.20, 1.21), m=w, seg=24)
            ball(0.075, (sx * 0.47, -0.575, 0.52), (1, 0.4, 0.7), mat("chk5", "#ff9cc5", rough=0.5))
        ball(0.15, (0, -0.60, 0.62), (1.15, 0.6, 0.8), g); capsule((0, -0.46, 1.16), (0, -0.52, 1.36), 0.055, g); ball(0.11, (0, -0.54, 1.44), m=glow("horn", "#4be38f", 0.25))
        shape([(0.30 * math.cos(R(t)), 0.20 * math.sin(R(t))) for t in range(180, 361, 10)], 0.12, 0.03, (0, -0.60, 0.44), (90, 0, 0), mat("mth", "#6d0f22", rough=0.4)); shape([(0.17 * math.cos(R(t)), 0.09 * math.sin(R(t))) for t in range(180, 361, 12)], 0.14, 0.02, (0, -0.60, 0.33), (90, 0, 0), mat("tng", "#ff7a9c", rough=0.3, coat=1))
        for i in range(7): x = -0.27 + i * 0.09; capsule((x, -0.60, 0.20), (x * 1.15, -0.64, 0.04 + 0.03 * abs(i - 3)), 0.040, w)
        for x, z, col in ((-0.30, 1.22, "#2ed3d9"), (0.30, 1.22, "#2ed3d9")): ball(0.09, (x, -0.42, z), m=gloss("pom", col), seg=24)
    group(c.objs, (0, 0, 0), (0, -4, 0))

def japan():
    """a lucky cat"""
    dumpling((0, 0, 0), 1.10, "#fffaf5", arms="none", pip=False, mood="happy")
    ears("#fffaf5", "#ff8fb0", [(-0.21, 0), (0.03, 0.36), (0.20, 0)], 1.05)
    w = soft("paw", "#fffaf5", 0.34)
    sdf_mesh(lambda X, Y, Z: smin(sd_cap(X, Y, Z, (0.60, -0.10, 0.62), (0.80, -0.16, 1.02), 0.12), sd_ell(X, Y, Z, (0.80, -0.20, 1.16), (0.16, 0.15, 0.17)), 0.06), (0.3, -0.5, 0.4), (1.1, 0.2, 1.45), 80, w)
    for a in (-30, 0, 30): ball(0.040, (0.80 + 0.085 * math.sin(R(a)), -0.335, 1.18 + 0.075 * math.cos(R(a))), (1, 0.5, 1), soft("pad", "#ff8fb0"), 16)
    ball(0.055, (0.80, -0.345, 1.11), (1.2, 0.5, 0.9), soft("pad", "#ff8fb0"), 16)
    red = gloss("col", "#ff3340"); pts = [(0.665 * math.copysign(abs(math.cos(t)) ** 0.62, math.cos(t)), 0.59 * math.copysign(abs(math.sin(t)) ** 0.62, math.sin(t)), 0.30) for t in [i * math.pi / 40 for i in range(80)]]; tube(pts, 0.052, red, bez=True, cyclic=True, res=3)
    g = mat("kob", "#ffc64a", rough=0.18, metal=0.55, coat=1, sss=0); ball(0.10, (0, -0.655, 0.24), m=g); box((0.09, 0.03, 0.02), (0, -0.745, 0.215), r=0.008, m=INK(), seg=3)
    with Collect() as c: shape([(0.23 * math.cos(R(t)), 0.33 * math.sin(R(t))) for t in range(0, 360, 10)], 0.07, 0.025, (0, 0, 0), (90, 0, 0), g); text("福", 0.30, 0.012, (0, -0.045, 0), (90, 0, 0), INK(), CJK, 0.003)
    group(c.objs, (-0.62, -0.50, 0.34), (-6, -12, -8))

def korea():
    """bibimbap"""
    k = mat("stone", "#3b3560", rough=0.35, coat=0.8, sss=0)
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.42, 0.0), (0.50, 0.08), (0.84, 0.46), (0.93, 0.86), (0.90, 0.92), (0.84, 0.88), (0.78, 0.70), (0, 0.66)], 0.05), k); cyl(0.80, 0.10, (0, 0, 0.78), b=0.03, m=soft("rice", "#fff7e8")); rs = random.Random(3)
        def heap(a0, a1, fn, n):
            for i in range(n):
                a = R(a0 + (a1 - a0) * rs.random()); r = 0.34 + 0.40 * rs.random(); fn((r * math.cos(a), r * math.sin(a), 0.86 + 0.10 * rs.random()), a)
        stick = lambda col, L=0.10, r=0.026: (lambda p, a: capsule(Vector(p) - Vector((math.cos(a + rs.uniform(-0.6, 0.6)), math.sin(a + rs.uniform(-0.6, 0.6)), rs.uniform(-0.3, 0.3))) * L, Vector(p) + Vector((math.cos(a), math.sin(a), rs.uniform(-0.2, 0.3))) * L, r, soft("st" + col, col, 0.35)))
        heap(200, 250, stick("#ff8a2a"), 22); heap(255, 305, stick("#58c93f", 0.09, 0.034), 20); heap(310, 360, stick("#fff3cf", 0.12, 0.020), 22); heap(0, 60, lambda p, a: ball(0.075, p, (1, 1, 0.8), soft("beef", "#8a4a2b"), 14), 20); heap(65, 130, stick("#b06ad6", 0.08, 0.03), 18); heap(135, 195, stick("#ffd84a", 0.10, 0.028), 20)
        sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (0, 0, 0.97), (0.36, 0.33, 0.06)), sd_ell(X, Y, Z, (0.15, -0.12, 0.96), (0.26, 0.22, 0.055)), 0.05), (-0.5, -0.5, 0.85), (0.6, 0.5, 1.1), 90, mat("eggw", "#ffffff", rough=0.2, coat=1, sss=0.3)); ball(0.17, (0.01, -0.02, 1.01), (1, 1, 0.62), gloss("yolk", "#ffb01f", 0.08))
        face(0, -0.80, 0.42, 0.92, ink=LIGHT(), cheek=mat("chk6", "#ff6fa5", rough=0.5)); 
    group(c.objs, (0, 0, 0.04), (13, 0, 0), 1.06); cs = gloss("chop", "#ff5b6e", 0.2)
    for d in (0, 0.09): capsule((0.50 + d, 0.10, 0.98), (1.02 + d * 0.5, 0.16, 1.70), 0.030, cs)

def southeast_asia():
    """a coconut by the beach"""
    sh = soft("coco", "#7ecb52", 0.34); fl = soft("cocf", "#fffaf0", 0.4)
    with Collect() as c:
        sdf_mesh(lambda X, Y, Z: smax(sd_ell(X, Y, Z, (0, 0, 0.66), (0.80, 0.78, 0.74)), Z - 1.20, 0.05), (-0.95, -0.95, -0.15), (0.95, 0.95, 1.4), 120, sh); cyl(0.50, 0.04, (0, 0, 1.205), b=0.015, m=fl); cyl(0.30, 0.05, (0, 0, 1.215), b=0.01, m=mat("milk", "#e9fbff", rough=0.08, coat=1, sss=0.2)); face(0, -0.765, 0.62, 1.02, mood="happy")
        s = gloss("strw", "#ff5fa2", 0.2); tube([(0.10, 0.04, 1.10), (0.22, 0.06, 1.62), (0.27, 0.05, 1.74), (0.52, 0.02, 1.84)], 0.045, s)
        with Collect() as u:
            n = 8
            for i in range(n):
                a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; me = bpy.data.meshes.new("u"); me.from_pydata([(0, 0, 0.16), (0.36 * math.cos(a0), 0.36 * math.sin(a0), 0), (0.36 * math.cos(a1), 0.36 * math.sin(a1), 0)], [], [(0, 1, 2)]); me.update(); o = bpy.data.objects.new("u", me); bpy.context.collection.objects.link(o); give(o, gloss("um%d" % (i % 2), "#ffcf4a" if i % 2 else "#ff7043", 0.35)); m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = 0.02
            capsule((0, 0, -0.55), (0, 0, 0.20), 0.018, soft("pick", "#f5dcae"))
        group(u.objs, (-0.36, -0.06, 1.62), (10, -26, 0))
        for k in range(5): a = k * 2 * math.pi / 5; ball(0.10, (0.47 + 0.11 * math.cos(a), -0.46, 1.10 + 0.11 * math.sin(a)), (1, 0.35, 1), soft("frg", "#fff4fa"), 20)
        ball(0.055, (0.47, -0.50, 1.10), m=gloss("frc", "#ffc531"), seg=20)
    group(c.objs, (0, 0, 0))

def india():
    """an elephant dressed for a festival"""
    e = "#b9b4ea"; m = soft("ele", e, 0.34)
    dumpling((0, 0, 0), 1.10, e, arms="none", pip=False, mood="smile")
    for sx in (-1, 1): sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z, (sx * 0.84, 0.05, 0.80), (0.32, 0.09, 0.40)), (sx * 0.84 - 0.45, -0.2, 0.25), (sx * 0.84 + 0.45, 0.3, 1.35), 80, m); ball(0.23, (sx * 0.86, -0.03, 0.78), (0.9, 0.14, 1.22), soft("ei", "#ffb3d0")); capsule((sx * 0.20, -0.56, 0.38), (sx * 0.24, -0.70, 0.31), 0.045, W())
    tube([(0, -0.52, 0.52), (0, -0.70, 0.34), (0.05, -0.82, 0.16), (0.20, -0.90, 0.15), (0.29, -0.90, 0.30)], 0.095, m, bez=True, radii=[1.25, 1.1, 0.95, 0.85, 0.72])
    p = gloss("drp", "#ff4f8b", 0.3); g = mat("ig", "#ffc64a", rough=0.2, metal=0.5, coat=1, sss=0)
    sdf_mesh(lambda X, Y, Z: smax(smax(sd_box(X, Y, Z, (0, 0, 0.64), (0.672, 0.60, 0.645), 0.40), -(Z - 0.98 - 0.0 * X), 0.02), Y + 0.0 - 0.7, 0.02), (-0.8, -0.75, 0.7), (0.8, 0.75, 1.45), 120, p)
    for i in range(15): a = i / 14; ball(0.042, (-0.60 + 1.2 * a, -0.575 + 0.12 * (2 * a - 1) ** 4, 0.985), m=g, seg=16)
    shape([(0.15, 0), (0, 0.19), (-0.15, 0), (0, -0.19)], 0.04, 0.014, (0, -0.600, 1.12), (76, 0, 0), g); ball(0.055, (0, -0.63, 1.115), m=glow("gem", "#2ed3d9", 0.3), seg=20)
    ball(0.10, (0, 0, 1.36), (1, 1, 0.8), g); ball(0.055, (0, 0, 1.47), m=p, seg=20)

def middle_east():
    """a lamp with someone in it"""
    g = mat("lamp", "#ffb92e", rough=0.16, metal=0.45, coat=1, sss=0)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.40, 0), (0.42, 0.06), (0.20, 0.16), (0.24, 0.24), (0.62, 0.40), (0.74, 0.60), (0.62, 0.82), (0.36, 0.92), (0, 0.94)], 0.08), g); lathe(round_profile([(0, 0.92), (0.33, 0.92), (0.30, 1.04), (0.12, 1.14), (0, 1.16)], 0.05), g); ball(0.075, (0, 0, 1.20), m=gloss("lj", "#ff4f8b"))
        tube([(-0.56, 0, 0.56), (-0.86, 0, 0.62), (-1.02, 0, 0.84), (-1.18, 0, 0.94)], 0.15, g, bez=True, radii=[1.3, 0.9, 0.62, 0.66]); tube([(0.60, 0, 0.74), (0.96, 0, 0.92), (1.12, 0, 0.62), (0.90, 0, 0.40), (0.64, 0, 0.46)], 0.062, g, bez=True)
        for i in range(9): a = R(-90 + (i - 4) * 21); ball(0.036, (0.655 * math.cos(a), 0.655 * math.sin(a), 0.80), m=gloss("lj2", "#2ed3d9" if i % 2 else "#ff4f8b"), seg=16)
        face(0, -0.72, 0.55, 0.80, mood="smile", ink=mat("inkb", "#3c1d08", rough=0.3, coat=0.9))
    group(c.objs, (0.08, 0, 0)); s = mat("smk", "#c7a2ff", rough=0.45, coat=0.6, sss=0.4, emit=0.12)
    sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(-1.10, 0, 1.00, 0.05), (-0.96, 0, 1.20, 0.10), (-0.60, 0, 1.36, 0.15), (-0.30, 0, 1.62, 0.22), (0.10, 0, 1.66, 0.17), (0.36, 0, 1.52, 0.10), (0.30, 0, 1.38, 0.05)], 0.12), (-1.3, -0.4, 0.8), (0.7, 0.4, 2.0), 120, s)
    sparks([(0.62, 1.66, 0.12), (0.80, 1.40, 0.07), (-0.86, 1.62, 0.08)])

def italy():
    """a slice of pizza"""
    ch = gloss("chz", "#ffc93a", 0.2); cr = soft("crst", "#e08a3a", 0.4)
    with Collect() as c:
        def body(X, Y, Z):
            hw = 0.06 + 0.60 * np.clip((Z - 0.02) / 1.18, 0, 1.2); d = np.maximum(np.abs(X) - hw, np.abs(Y) - 0.07); d = np.maximum(d, np.maximum(0.10 - Z, Z - 1.24)) * 0.86 - 0.05
            for x, l in ((-0.42, 0.20), (-0.20, 0.13), (0.30, 0.24), (0.12, 0.10)): z = 0.04 + (abs(x) - 0.06) * 1.95; d = smin(d, sd_cap(X, Y, Z, (x, -0.07, z + 0.10), (x, -0.09, z - l), 0.062, 0.050), 0.05)
            return d
        sdf_mesh(body, (-0.95, -0.35, -0.35), (0.95, 0.35, 1.5), 150, ch)
        tube([(-0.76, 0, 1.24), (-0.40, 0, 1.36), (0, 0, 1.40), (0.40, 0, 1.36), (0.76, 0, 1.24)], 0.165, cr, bez=True); pep = gloss("pep", "#e8384a", 0.3)
        for x, z, r in ((-0.42, 1.03, 0.155), (0.44, 0.98, 0.15), (0.03, 0.31, 0.13)): cyl(r, 0.05, (x, -0.135, z), (90, 0, 0), 0.02, pep)
        for x, z, a in ((0.04, 1.12, 20), (0.30, 0.55, -50), (-0.27, 0.52, 60)): leaf((x - 0.07, -0.15, z), (0, a, 0), 0.32, "#3fbf5b")
        face(0, -0.145, 0.76, 0.84, mood="happy")
    group(c.objs, (0, 0, 0.20), (-6, 7, 0), 0.98)

def france():
    """a croissant in a beret"""
    b = soft("crs", "#f0a347", 0.26); b2 = soft("crs2", "#e08c30", 0.30)
    with Collect() as c:
        n = 9
        for i in range(n):
            t = (i - (n - 1) / 2) / ((n - 1) / 2); a = t * 1.35; r = 0.72; k = 1 - 0.62 * abs(t) ** 1.6
            o = ball(1, (r * math.sin(a), -0.02 - 0.22 * abs(t) ** 2, 0.98 - r * math.cos(a) * -1 * 0.0 - 0.60 * (1 - math.cos(a)) * 1.0 + 0.0), (0.185, 0.46 * k, 0.46 * k), b if i % 2 else b2, 40); o.rotation_euler = (0, a * 0.95, 0)
        face(0, -0.47, 0.90, 0.92, mood="smile")
        k = gloss("ber", "#27306b", 0.42); sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (0.10, 0, 1.48), (0.52, 0.46, 0.15)), sd_ell(X, Y, Z, (0, 0, 1.38), (0.36, 0.34, 0.08)), 0.06), (-0.6, -0.6, 1.2), (0.8, 0.6, 1.8), 100, k); capsule((0.12, 0, 1.60), (0.15, 0, 1.70), 0.026, k)
    group(c.objs, (0, 0, -0.08), (0, 4, 0), 1.10)

def latin():
    """a taco"""
    s = soft("shell", "#ffc24a", 0.34)
    with Collect() as c:
        def shell(X, Y, Z):
            r = np.hypot(X / 1.02, Z - 0.02); fold = np.abs(np.abs(Y) - (0.12 + 0.16 * np.clip(Z, 0, 1))) - 0.030
            return np.maximum(np.maximum(r - 0.96, fold), -Z) * 0.8 - 0.022
        sdf_mesh(shell, (-1.15, -0.5, -0.1), (1.15, 0.5, 1.15), 150, s); cyl(0.14, 1.60, (0, 0, 0.08), (0, 90, 0), 0.05, s); rs = random.Random(8)
        for i in range(30):
            a = R(18 + 144 * i / 29); q = 0.94; p = (q * 1.02 * math.cos(a), rs.uniform(-0.10, 0.10), q * math.sin(a) + 0.03); k = i % 5
            if k in (0, 3): ball(0.12, p, (1.1, 0.9, 0.75), soft("ltc", "#7ddb3f"), 16)
            elif k == 1: box((0.13, 0.13, 0.13), p, (rs.uniform(0, 60), rs.uniform(0, 60), 0), 0.03, gloss("tmt", "#ff4b3e"), 4)
            elif k == 2: ball(0.11, p, (1, 1, 0.8), soft("mea", "#8a4a2b"), 14)
            else: capsule((p[0] - 0.07, p[1] - 0.05, p[2]), (p[0] + 0.07, p[1] + 0.03, p[2] + 0.06), 0.028, gloss("chd", "#ffdf5a"))
        face(0, -0.335, 0.46, 1.0, mood="happy")
    group(c.objs, (-0.06, 0, 0.02), (0, -4, 0))
    with Collect() as c: ball(0.23, (0, 0, 0.62), (1, 1, 1.18), gloss("mar", "#ff4f8b", 0.18)); torus(0.225, 0.028, (0, 0, 0.62), m=gloss("mar2", "#ffd23f")); torus(0.185, 0.022, (0, 0, 0.76), m=gloss("mar3", "#2ed3d9")); capsule((0, 0, 0.0), (0, 0, 0.42), 0.052, soft("marh", "#c97b3a"))
    group(c.objs, (0.82, -0.36, 0.12), (0, 24, 0))

def canada():
    """a beaver ready for the ice"""
    f = "#a8693f"; dumpling((0, 0, 0), 1.10, f, arms="none", pip=False, mood="smile")
    m = soft("muzz", "#e7b987", 0.4); sdf_mesh(lambda X, Y, Z: smin(sd_ell(X, Y, Z, (-0.14, -0.53, 0.47), (0.19, 0.12, 0.13)), sd_ell(X, Y, Z, (0.14, -0.53, 0.47), (0.19, 0.12, 0.13)), 0.05), (-0.45, -0.75, 0.25), (0.45, -0.35, 0.7), 80, m); ball(0.075, (0, -0.655, 0.565), (1.35, 0.7, 0.9), INK()); box((0.20, 0.07, 0.17), (0, -0.60, 0.30), r=0.03, m=W(), seg=5); box((0.012, 0.075, 0.15), (0, -0.605, 0.30), r=0.004, m=INK(), seg=2)
    for sx in (-1, 1): ball(0.14, (sx * 0.62, 0.02, 0.98), (0.8, 0.6, 1), soft("er", f, 0.34)); ball(0.16, (sx * 0.29, -0.13, 0.07), (1, 1.25, 0.60), soft("ft", "#7d4a29"))
    r = soft("toq", "#ff3344", 0.6); sdf_mesh(lambda X, Y, Z: smax(sd_box(X, Y, Z, (0, 0, 0.98), (0.60, 0.54, 0.46), 0.42), 1.10 - Z, 0.02), (-0.75, -0.7, 1.0), (0.75, 0.7, 1.6), 100, r)
    pts = [(0.60 * math.copysign(abs(math.cos(t)) ** 0.70, math.cos(t)), 0.535 * math.copysign(abs(math.sin(t)) ** 0.70, math.sin(t)), 1.12) for t in [i * math.pi / 40 for i in range(80)]]; tube(pts, 0.085, soft("toqw", "#fffaf5", 0.6), bez=True, cyclic=True, res=3); ball(0.15, (0, 0, 1.52), m=soft("pom", "#fffaf5", 0.8))
    t = sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z, (0, 0, 0), (0.24, 0.06, 0.38)), (-0.35, -0.15, -0.5), (0.35, 0.15, 0.5), 70, soft("tl", "#6b3f22"), (-0.76, 0.26, 0.40), (0, -38, 0))
    w = soft("stk", "#f2c078", 0.4); capsule((0.98, -0.30, 1.48), (0.62, -0.42, 0.20), 0.045, w); box((0.50, 0.07, 0.15), (0.80, -0.46, 0.10), (0, 8, 0), 0.03, w, 5); box((0.26, 0.085, 0.165), (0.90, -0.46, 0.086), (0, 8, 0), 0.03, INK(), 4); ball(0.12, (0.80, -0.34, 0.72), m=soft("pw", f, 0.34)); cyl(0.13, 0.07, (0.44, -0.72, 0.035), b=0.02, m=INK())

def vancouver():
    """a gull with somebody's fry, dressed for the rain"""
    w = "#fdfcff"; dumpling((0, 0, 0.10), 1.06, w, arms="none", pip=False, mood="smile"); gr = soft("wing", "#a9b4d6", 0.4)
    for sx in (-1, 1):
        sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(sx * 0.60, 0.02, 0.80, 0.13), (sx * 0.78, 0.06, 0.58, 0.16), (sx * 0.88, 0.14, 0.34, 0.06)], 0.08), (sx * 0.74 - 0.4, -0.3, 0.1), (sx * 0.74 + 0.4, 0.45, 1.1), 70, gr); ball(0.055, (sx * 0.885, 0.13, 0.31), m=INK(), seg=16)
        y = gloss("boot", "#ffcf2e", 0.2); cyl(0.135, 0.20, (sx * 0.27, -0.06, 0.13), b=0.04, m=y); ball(0.15, (sx * 0.27, -0.17, 0.07), (0.95, 1.3, 0.62), y)
    o = gloss("beak", "#ff9a2e", 0.2); sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, -0.50, 0.60, 0.13), (0, -0.72, 0.585, 0.085), (0, -0.88, 0.545, 0.03)], 0.06), (-0.3, -1.05, 0.35), (0.3, -0.35, 0.85), 80, o); sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, -0.50, 0.50, 0.09), (0, -0.72, 0.475, 0.045)], 0.05), (-0.3, -0.95, 0.35), (0.3, -0.35, 0.7), 60, o)
    box((0.86, 0.085, 0.095), (0.06, -0.70, 0.535), (0, -7, 6), 0.022, soft("fry", "#ffd35a", 0.35), 4)
    h = gloss("sou", "#ffcf2e", 0.24); sdf_mesh(lambda X, Y, Z: smin(smax(sd_ell(X, Y, Z, (0, 0.02, 1.16), (0.50, 0.46, 0.36)), 1.16 - Z, 0.02), sd_ell(X, Y, Z, (0, 0.06, 1.17), (0.80, 0.74, 0.055)), 0.05), (-0.95, -0.85, 1.0), (0.95, 0.95, 1.65), 120, h)
    d = mat("rain", "#58c4ff", rough=0.06, coat=1, emit=0.3)
    for x, z, s in ((-0.92, 1.52, 0.075), (0.94, 1.30, 0.065), (0.74, 1.72, 0.055), (-0.74, 1.78, 0.05), (-1.02, 1.10, 0.05)): sdf_mesh(lambda X, Y, Z: sd_path(X, Y, Z, [(0, 0, 0, s), (0, 0, s * 1.2, s * 0.62), (0, 0, s * 2.4, 0.006)], 0.03), (-0.15, -0.15, -0.15), (0.15, 0.15, 0.3), 40, d, (x, -0.1, z))


# ---------------------------------------------------------------- a bit of everything, and your own
def mix():
    """a capsule machine"""
    r = gloss("gch", "#ff4f6d", 0.18); cols = ["#f5df3b", "#31b9ff", "#4be38f", "#ff8c42", "#b072ff", "#ff9cc5"]
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.62, 0), (0.66, 0.08), (0.58, 0.16), (0.58, 0.64), (0.68, 0.72), (0.66, 0.80), (0, 0.80)], 0.05), r)
        rs = random.Random(2)
        for i in range(30):
            z = 0.92 + 0.13 * (i // 9); a = i * 2.39996; q = (0.50, 0.50, 0.42, 0.30)[min(3, i // 9)]; ball(0.135, (q * math.cos(a), q * math.sin(a), z), m=gloss("cap%d" % (i % 6), cols[i % 6], 0.12), seg=28)
        ball(0.66, (0, 0, 1.18), (1, 1, 0.80), mat("dome", "#dff4ff", rough=0.02, coat=1, sss=0, trans=0.96, ior=1.08, alpha=0.30), 64)
        lathe(round_profile([(0, 1.66), (0.34, 1.66), (0.36, 1.72), (0.16, 1.80), (0, 1.80)], 0.03), r); ball(0.08, (0, 0, 1.84), m=gloss("knb", "#ffcf4a"))
        face(0, -0.585, 0.46, 0.80, mood="wow", ink=mat("inkm", "#3a0716", rough=0.3, coat=0.9)); 
        cyl(0.10, 0.06, (0.0, -0.60, 0.13), (90, 0, 0), 0.02, W()); box((0.15, 0.05, 0.045), (0, -0.64, 0.13), (0, 25, 0), 0.015, gloss("knb2", "#ffcf4a"), 4)
    group(c.objs, (0, 0, 0)); 
    for x, y, col, a in ((0.80, -0.42, "#4be38f", 30), (-0.82, -0.36, "#b072ff", -20)):
        ball(0.155, (x, y, 0.155), m=gloss("half" + col, col, 0.12), seg=32); torus(0.155, 0.014, (x, y, 0.155), (a, 20, 0), W(), 40)

def own():
    """the pen that writes your own"""
    b = gloss("pen", "#7b5cff", 0.18); w = W()
    with Collect() as c:
        cyl(0.36, 0.98, (0, 0, 0.92), b=0.07, m=b); cyl(0.372, 0.10, (0, 0, 0.47), b=0.03, m=gloss("penr", "#ffcf4a")); lathe(round_profile([(0, 0.44), (0.30, 0.44), (0.26, 0.24), (0.15, 0.18), (0, 0.18)], 0.03), w); sdf_mesh(lambda X, Y, Z: smax(sd_ell(X, Y, Z, (0, 0, 0.14), (0.125, 0.125, 0.17)), -(Z - 0.02 - 0.30 * X), 0.02), (-0.2, -0.2, -0.1), (0.2, 0.2, 0.35), 60, INK())
        lathe(round_profile([(0, 1.40), (0.36, 1.40), (0.36, 1.50), (0.30, 1.60), (0, 1.60)], 0.05), gloss("pend", "#5a3be0")); face(0, -0.372, 0.98, 0.82, mood="happy", ink=LIGHT())
    group(c.objs, (0.20, 0.0, 0.0), (0, 21, 0), 1.0)
    tube([(-0.96, -0.2, 0.10), (-0.70, -0.24, 0.22), (-0.62, -0.2, 0.06), (-0.40, -0.24, 0.16), (-0.30, -0.2, 0.04), (0.10, -0.2, 0.05)], 0.036, INK(), bez=True); sparks([(-0.62, 1.34, 0.15), (-0.86, 1.02, 0.09), (-0.40, 1.62, 0.08)])


DECKS = dict(animals=animals, food=food, act=act, people=people, places=places, things=things, movies=movies, office=office, childhood=childhood,
             spicy=spicy, **{"good-times": good_times}, funny=funny, xmas=xmas, cny=cny,
             china=china, japan=japan, korea=korea, **{"southeast-asia": southeast_asia}, india=india, **{"middle-east": middle_east}, italy=italy, france=france, latin=latin, canada=canada, vancouver=vancouver,
             mix=mix, own=own)

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    if "decks" in names: names = [*DECKS, *(n for n in names if n != "decks")]
    px, samples = (300, 18) if draft else (720, 44)
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in names:
        start = time.time(); reset(); studio(key=560)
        with Collect() as c: DECKS[name]()
        group([o for o in c.objs if o.parent is None]); bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 150, "#ffffff", 4.0); camera(16, 2.42, (0, 0, 0.88))
        png = f"{OUT}/deck-{name}.png"; render(png, px, samples)
        if not draft:
            im = Image.open(png).convert("RGBA").resize((480, 480), Image.LANCZOS); im.save(f"{ART}/deck-{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
