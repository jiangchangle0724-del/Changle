"""New Year's Eve in Chinatown: the gate over Pender Street with its lanterns lit, what /cny stands in front of
(season/CnyStreet.tsx), and what is lit and thrown there.

    python cny.py street            public/art/v1/cny/street.webp (2160 x 1080; the sky is left out)
    python cny.py cracker packet    one firecracker from four sides, a red envelope from four
    python cny.py open              the envelope somebody caught, open, with the card half out of it (the page writes on both)
    python cny.py --draft street    small and quick, into scripts/art/out only

The gate is the toys' own, not a survey of the one on Pender Street: three bays, red columns on stone, painted beams,
glazed roofs whose corners turn up. One unit is about 80 centimetres."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
from kit import *
from fonts import CJK, SERIF, UNB
import tv_city as city

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/cny")
draft = "--draft" in sys.argv
rnd = random.Random(2027)
W, H = 2160, 1080
WIDE = 27.0            # units across the picture, where the gate stands
EYE = (0, -19.0, 1.55)
GROUND = 0.135         # the road under the gate is this far up the picture

RED, DEEP, GOLD, JADE, SEA = "#e3203c", "#9c1230", "#ffc24a", "#17a07c", "#1d4fc0"


# ---------------------------------------------------------------- kit's shapes, for a street with thousands of them:
# kit's go through bpy.ops, which looks at everything there is each time it adds one more
UNIT = {}


def put(me, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), m=None):
    o = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(o)
    o.location = loc; o.scale = scale; o.rotation_euler = [math.radians(a) for a in rot]
    if not me.materials: me.materials.append(None)
    if m: o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = m
    return o


def even(me): me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.update(); return me


def box(size, loc=(0, 0, 0), rot=(0, 0, 0), r=0.05, m=None, seg=3):
    x, y, z = (v / 2 for v in size)
    me = bpy.data.meshes.new("box")
    me.from_pydata([(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)], [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o = put(even(me), loc, rot=rot, m=m)
    b = o.modifiers.new("b", "BEVEL"); b.width = min(r, min(size) * 0.49); b.segments = seg; b.limit_method = "NONE"
    o.modifiers.new("n", "WEIGHTED_NORMAL").keep_sharp = True
    return o


def ball(r, loc=(0, 0, 0), scale=(1, 1, 1), m=None, seg=20):
    if ("ball", seg) not in UNIT:
        n = seg // 2; vs = [(0, 0, 1)] + [(math.sin(math.pi * j / n) * math.cos(2 * math.pi * i / seg), math.sin(math.pi * j / n) * math.sin(2 * math.pi * i / seg), math.cos(math.pi * j / n)) for j in range(1, n) for i in range(seg)] + [(0, 0, -1)]
        at = lambda j, i: 1 + (j - 1) * seg + i % seg
        fs = [(0, at(1, i), at(1, i + 1)) for i in range(seg)] + [(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1)) for j in range(1, n - 1) for i in range(seg)] + [(at(n - 1, i), len(vs) - 1, at(n - 1, i + 1)) for i in range(seg)]
        me = bpy.data.meshes.new("ball"); me.from_pydata(vs, [], fs); UNIT["ball", seg] = even(me)
    return put(UNIT["ball", seg], loc, [r * k for k in scale], m=m)


def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), b=0.03, m=None, v=40, r2=None):
    r2 = r if r2 is None else r2; e = min(b, h * 0.45, r * 0.5)
    out = [(0, -h / 2), (r - e, -h / 2), (r, -h / 2 + e), (r2, h / 2 - e), (r2 - min(e, r2 * 0.6), h / 2), (0, h / 2)]
    vs = [(p * math.cos(2 * math.pi * i / v), p * math.sin(2 * math.pi * i / v), z) for p, z in out for i in range(v)]
    me = bpy.data.meshes.new("cyl"); me.from_pydata(vs, [], [(j * v + i, j * v + (i + 1) % v, (j + 1) * v + (i + 1) % v, (j + 1) * v + i) for j in range(len(out) - 1) for i in range(v)])
    o = put(even(me), loc, rot=rot, m=m); o.modifiers.new("w", "WELD").merge_threshold = 0.0005; o.modifiers.new("n", "WEIGHTED_NORMAL"); return o


def torus(R, r, loc=(0, 0, 0), rot=(0, 0, 0), m=None, seg=48):
    k = 10; me = bpy.data.meshes.new("torus")
    me.from_pydata([((R + r * math.cos(2 * math.pi * j / k)) * math.cos(2 * math.pi * i / seg), (R + r * math.cos(2 * math.pi * j / k)) * math.sin(2 * math.pi * i / seg), r * math.sin(2 * math.pi * j / k)) for i in range(seg) for j in range(k)], [], [(i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + (j + 1) % k, i * k + (j + 1) % k) for i in range(seg) for j in range(k)])
    return put(even(me), loc, rot=rot, m=m)


def tube(pts, r, m=None, bez=False, res=8, caps=True):
    cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = res; cu.use_fill_caps = True
    if bez:
        sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
        for p, q in zip(sp.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
    else:
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for p, q in zip(sp.points, pts): p.co = (*q, 1)
    if m: cu.materials.append(m)
    o = bpy.data.objects.new("tube", cu); bpy.context.collection.objects.link(o)
    if caps: ball(r, pts[0], m=m, seg=12); ball(r, pts[-1], m=m, seg=12)
    return o


def cam(px):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    o.location = EYE; o.rotation_euler = (math.radians(90), 0, 0)
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * -EYE[1] / WIDE; c.clip_end = 300
    # a view camera: it looks straight ahead, so nothing leans, and the picture is slid up
    tall = WIDE * H / W
    c.shift_y = (tall * (0.5 - GROUND) - EYE[2]) / WIDE
    s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * H / W); s.render.resolution_percentage = 100


def zh(s, em, depth, loc, m, b=0.004):
    """Chinese, by how large a letter is (Noto's own box is nearly three times that)"""
    return text(s, em * 2.78, depth, loc, (90, 0, 0), m=m, face=CJK, b=b)


def glow(name, color, k): return mat(name, color, rough=0.35, coat=0.3, sss=0, emit=k)


# ---------------------------------------------------------------- the gate
def roof(cx, y0, z0, w, d, h, lift, tile, trim, ribs):
    """a glazed roof: hollow slopes, the four corners turned up, a round tile over every gutter"""
    def at(u, v, side, up=0.0):
        x = cx + u * w / 2 * (0.80 + 0.20 * v)
        return (x, y0 + side * d / 2 * v, z0 + h * (1 - v) ** 1.55 + lift * abs(u) ** 4.5 * v ** 1.4 + up)
    nu, nv = 64, 16
    for side in (-1, 1):
        me = bpy.data.meshes.new("roof"); vs = [at(-1 + 2 * i / nu, j / nv, side) for j in range(nv + 1) for i in range(nu + 1)]
        fs = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
        me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("roof", me); bpy.context.collection.objects.link(o); smooth(o); give(o, tile)
        t = o.modifiers.new("s", "SOLIDIFY"); t.thickness = 0.07; t.offset = 0
        if side == 1: continue
        for i in range(ribs):
            u = -0.985 + 1.97 * i / (ribs - 1)
            pts = [at(u, v, side, 0.05) for v in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0)]
            tube(pts, w / ribs * 0.29, tile, bez=True, res=6)
            e = pts[-1]; cyl(w / ribs * 0.33, 0.05, (e[0], e[1] - 0.02, e[2]), (90, 0, 0), b=0.01, m=trim, v=20)
        tube([at(-1 + 2 * i / 24, 1.0, side, -0.05) for i in range(25)], 0.045, trim, bez=True, res=4)
    # the ridge, and the two tails that turn up at its ends
    tube([(cx + w * 0.40 * (-1 + 2 * i / 12), y0, z0 + h + 0.07 + lift * 0.34 * abs(-1 + 2 * i / 12) ** 3.4) for i in range(13)], 0.10, trim, bez=True, res=6)
    for s in (-1, 1):
        x = cx + s * w * 0.40; z = z0 + h + 0.07 + lift * 0.34
        tube([(x, y0, z), (x + s * 0.10, y0, z + 0.24), (x - s * 0.02, y0, z + 0.42), (x - s * 0.16, y0, z + 0.40)], 0.075, trim, bez=True, res=8)


def beam(cx, z, w, h, color, trim, y=-0.03, d=0.42, panels=0, cols=()):
    box((w, d, h), (cx, y, z), r=0.05, m=color)
    for s in (-1, 1): box((w, 0.03, 0.045), (cx, y - d / 2 - 0.008, z + s * (h / 2 - 0.035)), r=0.01, m=trim)
    for i in range(panels):
        x = cx - w / 2 + w * (i + 0.5) / panels; pw = w / panels * 0.76
        box((pw, 0.04, h * 0.52), (x, y - d / 2 - 0.012, z), r=0.019, m=cols[i % len(cols)])
        for k in (-0.30, 0, 0.30): ball(0.052 if k == 0 else 0.032, (x + pw * k, y - d / 2 - 0.035, z), (1, 0.35, 1), trim, 16)


def gate():
    red = mat("lacquer", RED, rough=0.22, coat=1.0, sss=0.03); gold = mat("gilt", GOLD, rough=0.24, metal=0.75, coat=0.6, sss=0, emit=0.06)
    tile = mat("glaze", JADE, rough=0.14, coat=1.0, sss=0.02); stone = mat("stone", "#b9b2d8", rough=0.6, coat=0.15)
    sea, leaf, sky = mat("sea", SEA, rough=0.3, coat=0.8), mat("leaf", "#1fae79", rough=0.3, coat=0.8), mat("sky", "#48b6e8", rough=0.3, coat=0.8)
    cols = [(-4.75, 3.55), (-2.35, 4.75), (2.35, 4.75), (4.75, 3.55)]
    for x, h in cols:
        for y in (0.0, 1.7):
            r = 0.27 if h > 4 else 0.235
            cyl(r, h, (x, y, 0.55 + h / 2), m=red, b=0.03)
            box((0.86, 0.86, 0.42), (x, y, 0.21), r=0.10, m=stone); cyl(r * 1.42, 0.24, (x, y, 0.54), b=0.09, m=stone)
            for z in (0.74, 0.55 + h - 0.10): torus(r + 0.012, 0.035, (x, y, z), m=gold)
    # over the middle bay
    beam(0, 4.10, 4.9, 0.40, sea, gold, panels=5, cols=(leaf, red, sky, red, leaf)); beam(0, 5.12, 5.1, 0.42, leaf, gold, panels=7, cols=(sea, red, sky, red))
    box((4.5, 0.20, 0.66), (0, 0.06, 4.61), r=0.02, m=mat("board", DEEP, rough=0.4, coat=0.6))
    # what the board says, as on the red papers round every door that night
    box((2.62, 0.14, 0.86), (0, -0.22, 4.62), r=0.05, m=gold); box((2.46, 0.10, 0.70), (0, -0.27, 4.62), r=0.03, m=mat("plaque", "#12205c", rough=0.25, coat=1.0))
    zh("恭賀新禧", 0.54, 0.018, (0, -0.335, 4.62), mat("letters", "#ffcf66", rough=0.25, metal=0.4, coat=0.8, emit=0.9), b=0.006)
    # over the two side bays
    for s in (-1, 1):
        beam(s * 3.55, 3.02, 2.5, 0.34, sea, gold, panels=3, cols=(leaf, red, sky)); beam(s * 3.55, 3.86, 2.7, 0.36, leaf, gold, panels=3, cols=(sea, red, sky))
        box((2.2, 0.16, 0.50), (s * 3.55, 0.06, 3.45), r=0.02, m=mat("board2", DEEP, rough=0.4, coat=0.6))
        for k in (-0.62, 0, 0.62): box((0.44, 0.05, 0.34), (s * 3.55 + k, -0.05, 3.45), r=0.02, m=gold)
    # the brackets that carry the eaves: blue and green in turn, a gilt block on each
    def brackets(cx, z, w, n):
        for i in range(n):
            x = cx - w / 2 + w * i / (n - 1); m = sea if i % 2 else leaf
            for k, (a, dz) in enumerate(((0.16, 0.0), (0.26, 0.13), (0.36, 0.26))): box((a, 0.36 + 0.22 * k, 0.11), (x, -0.05 - 0.10 * k, z + dz), r=0.02, m=m)
            ball(0.05, (x, -0.46, z + 0.26), m=gold, seg=14)
    brackets(0, 5.44, 4.8, 9); brackets(-3.62, 4.14, 2.5, 5); brackets(3.62, 4.14, 2.5, 5)
    roof(-3.95, 0.75, 4.52, 3.9, 2.9, 0.82, 0.46, tile, gold, 17); roof(3.95, 0.75, 4.52, 3.9, 2.9, 0.82, 0.46, tile, gold, 17)
    roof(0, 0.75, 5.84, 6.4, 3.4, 1.05, 0.62, tile, gold, 27)
    # a pearl with its flame at the very top
    ball(0.17, (0, 0.75, 7.10), m=glow("pearl", "#ffe2a0", 3.0)); torus(0.20, 0.03, (0, 0.75, 6.96), m=gold)


# ---------------------------------------------------------------- lanterns
MADE = {}


def lantern(x, y, z, k=1.0, lit=2.6, tassel=True):
    """red silk on its ribs, gilt at both ends, a lamp inside (one is made, the rest are copies of it)"""
    if tassel not in MADE:
        with Collect() as c:
            silk = mat("silk", "#d3122a", rough=0.42, coat=0.35, sss=0.0, emit=0.0); e = silk.node_tree.nodes["Principled BSDF"]; e.inputs["Emission Color"].default_value = srgb("#ff1a1f"); e.inputs["Emission Strength"].default_value = lit * 0.30; gold = mat("cap", GOLD, rough=0.3, metal=0.7, coat=0.5, sss=0, emit=0.12)
            ball(0.36, (0, 0, 0), (1, 1, 0.84), silk, 40); ball(0.20, (0, -0.185, -0.02), (1, 0.9, 0.78), glow("heart", "#ff5a24", lit * 0.34), 24)
            for i in range(12):
                a = math.pi * i / 6; u, v = math.cos(a), math.sin(a)
                tube([(0.368 * math.sin(t) * u, 0.368 * math.sin(t) * v, 0.31 * math.cos(t)) for t in (0.35, 0.8, 1.2, 1.57, 1.94, 2.34, 2.79)], 0.008, gold, bez=True, res=3, caps=False)
            for s in (-1, 1): cyl(0.15, 0.09, (0, 0, s * 0.31), b=0.02, m=gold, v=28)
            if tassel: cyl(0.045, 0.07, (0, 0, -0.40), b=0.01, m=gold, v=16); cyl(0.05, 0.34, (0, 0, -0.60), b=0.01, m=glow("fringe", "#ff4a3c", 0.5), v=14, r2=0.03)
        MADE[tassel] = c.objs
        for o in c.objs: o.location.z -= 500          # (out of sight)
    for o in MADE[tassel]:
        n = o.copy(); bpy.context.collection.objects.link(n)
        n.location = (x + o.location.x * k, y + o.location.y * k, z + (o.location.z + 500) * k); n.scale = [v * k for v in o.scale]


def garland(a, b, sag, n, k, y_=None):
    """lanterns on a line between two hooks, hanging as it hangs"""
    line = mat("line", "#3a1430", rough=0.6, coat=0.1)
    at = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t))
    tube([at(i / 24) for i in range(25)], 0.012, line)
    for i in range(n):
        p = at((i + 0.5) / n); lantern(p[0], p[1], p[2] - 0.38 * k, k, tassel=k > 0.6)


# ---------------------------------------------------------------- the street
def house(x, y, w, h, wall, trim, seed, sign=None, awning="#e3203c", floors=3):
    """one of Pender Street's narrow old houses: a shop, its balconies, a cornice"""
    r = random.Random(seed)
    m = mat(f"wall{seed}", wall, rough=0.7, coat=0.1); t = mat(f"trim{seed}", trim, rough=0.45, coat=0.4); dark = mat("inside", "#1a0f2c", rough=0.6, coat=0)
    box((w, 1.6, h), (x, y + 0.8, h / 2), r=0.04, m=m)
    box((w + 0.24, 0.40, 0.20), (x, y - 0.06, h - 0.04), r=0.04, m=t); box((w + 0.10, 0.22, 0.12), (x, y - 0.03, h - 0.26), r=0.03, m=t)
    n = max(2, round(w / 1.15)); base = 2.0; fh = (h - base - 0.45) / floors
    warm = [glow(f"win{i}", c, k) for i, (c, k) in enumerate((("#ff9a3c", 0.95), ("#ffb45c", 0.80), ("#ff8330", 0.85), ("#7a9cff", 0.45)))]
    for f in range(floors):
        z = base + fh * (f + 0.5)
        box((w * 0.94, 0.10, 0.10), (x, y - 0.04, z - fh * 0.44), r=0.02, m=t)
        for i in range(n):
            wx = x - w / 2 + w * (i + 0.5) / n; ww = w / n * 0.62; wh = fh * 0.62
            box((ww + 0.12, 0.10, wh + 0.12), (wx, y - 0.01, z), r=0.03, m=t)
            box((ww, 0.10, wh), (wx, y - 0.04, z), r=0.02, m=r.choice(warm) if r.random() < 0.72 else dark)
            box((0.04, 0.05, wh), (wx, y - 0.10, z), r=0.008, m=t); box((ww, 0.05, 0.035), (wx, y - 0.10, z + wh * 0.12), r=0.008, m=t)
    # the shop: its light on the pavement
    box((w * 0.86, 0.10, 1.28), (x, y - 0.02, 0.74), r=0.03, m=glow(f"shop{seed}", "#ffa04a", 1.05)); box((w * 0.92, 0.14, 0.12), (x, y - 0.05, 0.10), r=0.02, m=t)
    for i in range(1, n + 1): box((0.07, 0.09, 1.28), (x - w * 0.43 + w * 0.86 * i / (n + 1), y - 0.09, 0.74), r=0.01, m=t)
    shop(x, y, w, seed, r)
    a = mat(f"awning{seed}", awning, rough=0.5, coat=0.3); b = mat("stripe", "#fff1dc", rough=0.5, coat=0.3); k = max(5, round(w / 0.42))
    for i in range(k):
        bx = x - w * 0.47 + w * 0.94 * (i + 0.5) / k; o = box((w * 0.94 / k, 0.80, 0.05), (bx, y - 0.34, 1.56), (-24, 0, 0), r=0.02, m=a if i % 2 else b)
    if sign: sign(x, y - 0.12)


def shop(x, y, w, seed, r):
    """what is in the window, dark against its light: ducks on their hooks, or oranges and jars on shelves"""
    d = mat("shade", "#4a1420", rough=0.5, coat=0.3); o = mat("orange", "#ff8a1e", rough=0.4, coat=0.5, emit=0.25); j = mat("jar", "#b8323a", rough=0.3, coat=0.8); g = mat("counter", "#5a2436", rough=0.5, coat=0.3)
    f = y - 0.13; n = max(4, round(w * 0.86 / 0.36)); at = lambda i: x - w * 0.43 + w * 0.86 * (i + 0.5) / n
    box((w * 0.86, 0.08, 0.34), (x, f, 0.28), r=0.02, m=g)
    if seed % 2 == 0:
        tube([(x - w * 0.42, f, 1.30), (x + w * 0.42, f, 1.30)], 0.014, d)
        for i in range(n):
            k = r.uniform(0.85, 1.05); ball(0.10 * k, (at(i), f, 0.90), (0.85, 0.6, 1.5), d, 16); tube([(at(i), f, 1.28), (at(i) + 0.03, f, 1.12), (at(i), f, 1.0)], 0.022, d, bez=True, res=4)
    else:
        for z in (0.45, 0.86):
            box((w * 0.86, 0.10, 0.03), (x, f, z), r=0.01, m=d)
            for i in range(n):
                if r.random() < 0.55:
                    for a, b in ((-0.08, 0), (0.08, 0), (0, 0.11)): ball(0.075, (at(i) + a, f, z + 0.09 + b), m=o, seg=14)
                else: cyl(0.085, 0.24, (at(i), f, z + 0.14), b=0.03, m=j, v=18)


def neon(s, x, y, z, color, size=0.46, tall=True, back="#1a1040", k=4.2):
    """a sign down the front of a house, its letters in tubes of light"""
    n = len(s); hgt = n * size * 1.18 + 0.24
    if tall:
        box((size * 1.42, 0.16, hgt), (x, y - 0.24, z), r=0.07, m=mat("back" + color, back, rough=0.4, coat=0.6))
        for sx in (-1, 1): box((0.035, 0.05, hgt - 0.14), (x + sx * size * 0.62, y - 0.34, z), r=0.015, m=glow("edge" + color, color, k * 0.7))
        for i, c in enumerate(s): zh(c, size * 0.94, 0.012, (x, y - 0.345, z + hgt / 2 - 0.12 - size * 1.18 * (i + 0.5)), glow("tube" + color, color, k))
    else:
        w = n * size * 1.12 + 0.3
        box((w, 0.16, size * 1.5), (x, y - 0.24, z), r=0.07, m=mat("back" + color, back, rough=0.4, coat=0.6))
        zh(s, size, 0.012, (x, y - 0.345, z), glow("tube" + color, color, k))


def bowl_sign(x, y, z, k=1.0):
    """a bowl of noodles in neon, steaming"""
    p, a, g = glow("nb", "#ff5fa2", 4.0), glow("na", "#ffc24a", 4.0), glow("nc", "#3fe0e6", 3.6)
    box((1.7 * k, 0.14, 1.7 * k), (x, y - 0.22, z), r=0.06, m=mat("backb", "#170f38", rough=0.4, coat=0.6))
    f = y - 0.33
    tube([(x + 0.60 * k * math.cos(t), f, z - 0.02 * k + 0.56 * k * math.sin(t)) for t in np.linspace(math.pi, 2 * math.pi, 14)], 0.030 * k, p); tube([(x - 0.66 * k, f, z), (x + 0.66 * k, f, z)], 0.030 * k, p)
    tube([(x - 0.24 * k, f, z - 0.62 * k), (x + 0.24 * k, f, z - 0.62 * k)], 0.030 * k, p)
    for d in (-0.30, 0, 0.30): tube([(x + d * k, f, z + 0.12 * k), (x + (d + 0.09) * k, f, z + 0.27 * k), (x + (d - 0.05) * k, f, z + 0.42 * k), (x + (d + 0.05) * k, f, z + 0.58 * k)], 0.022 * k, g, bez=True, res=6)
    tube([(x + 0.10 * k, f, z + 0.05 * k), (x + 0.72 * k, f, z + 0.60 * k)], 0.022 * k, a); tube([(x + 0.22 * k, f, z + 0.03 * k), (x + 0.80 * k, f, z + 0.50 * k)], 0.022 * k, a)


def street():
    s = bpy.context.scene
    # the road, wet: every lantern is in it twice
    bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 40, 0)); road = bpy.context.object
    m = bpy.data.materials.new("road"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb("#1c1536"); b.inputs["Roughness"].default_value = 0.20; b.inputs["Coat Weight"].default_value = 0.5
    noi = nt.nodes.new("ShaderNodeTexNoise"); noi.inputs["Scale"].default_value = 95; noi.inputs["Detail"].default_value = 3; tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Generated"], noi.inputs["Vector"])
    rr = nt.nodes.new("ShaderNodeMapRange"); rr.inputs[3].default_value = 0.10; rr.inputs[4].default_value = 0.42; nt.links.new(noi.outputs[0], rr.inputs[0]); nt.links.new(rr.outputs[0], b.inputs["Roughness"])
    bmp = nt.nodes.new("ShaderNodeBump"); bmp.inputs["Strength"].default_value = 0.12; bmp.inputs["Distance"].default_value = 0.05; nt.links.new(noi.outputs[0], bmp.inputs["Height"]); nt.links.new(bmp.outputs[0], b.inputs["Normal"])
    give(road, m)
    kerb = mat("kerb", "#6b6296", rough=0.6, coat=0.2)
    for sx in (-1, 1): box((12, 60, 0.16), (sx * 11.6, 29, 0.05), r=0.05, m=kerb)
    # the houses either side, nearest first
    house(-8.0, 1.9, 3.7, 7.0, "#8c2b3a", "#e9b7a0", 1, awning="#17a07c"); house(-11.9, 1.5, 3.9, 8.4, "#2b6b66", "#f1d9a8", 2, awning="#e3203c"); house(-15.6, 1.9, 3.4, 6.4, "#7a4a9a", "#e9c7f0", 3, awning="#ffb82e")
    house(8.0, 1.9, 3.7, 7.7, "#b0622a", "#ffe1b0", 4, awning="#e3203c"); house(11.9, 1.5, 3.9, 6.6, "#5a3a86", "#e6c8ff", 5, awning="#17a07c"); house(15.6, 1.9, 3.4, 8.2, "#9a2f46", "#f6c3a8", 6, awning="#1d4fc0")
    neon("茶樓", -6.75, 1.55, 4.2, "#ff5fa2", 0.62); bowl_sign(-9.2, 1.75, 5.1, 0.86); neon("燒臘", -12.9, 1.15, 5.3, "#3fe0e6", 0.66); neon("酒家", 6.75, 1.55, 4.5, "#3fe0e6", 0.62); neon("餅家", 12.9, 1.15, 4.5, "#ffc24a", 0.62); neon("新年快樂", 9.4, 1.55, 6.5, "#ff5fa2", 0.44, tall=False)
    # down the street, through the gate: more houses, more lanterns, the towers of downtown
    for i, (x, h, c) in enumerate(((-7.6, 5.4, "#4a2f6e"), (7.6, 5.0, "#6e2f4a"), (-8.6, 6.6, "#2f4a6e"), (8.6, 6.2, "#4a2f6e"))): house(x + (0.6 if x > 0 else -0.6), 9 + 6.5 * (i // 2), 5.2, h, c, "#d8a0a8", 20 + i, floors=2)
    for i, (x, w, h) in enumerate(((-5.2, 3.0, 11), (-1.6, 2.6, 15), (1.7, 2.8, 12.5), (5.0, 3.2, 9.5), (-9.5, 3.4, 12), (9.8, 3.0, 13.5), (13.8, 3.2, 10), (-14.2, 3.6, 10.5))):
        city.tower(x, 44 + 3 * (i % 3), w, 2.4, h, city.glass(city.windows(f"dt{i}", 0.34, 0.6, seed=70 + i), "#221b58", 0.75), cell=(0.20, 0.26))
    for row, y in enumerate((4.6, 8.4, 13.0, 19.0, 27.0)): garland((-6.2, y, 5.2 + 0.1 * row), (6.2, y, 5.2 + 0.1 * row), 0.75, 8, 0.74)


def lights():
    # the lanterns' red on everything, a cool moon behind, warm lamps at the foot of the gate
    light("AREA", (0, -9.5, 9.0), (0, 0, 3.6), 400, "#ffd2b0", 6.0, 3.0)
    light("AREA", (-7.5, -5.5, 5.0), (-1.5, 0, 3.4), 230, "#ff4a66", 3.2); light("AREA", (7.5, -5.5, 5.0), (1.5, 0, 3.4), 230, "#ff7a3a", 3.2)
    light("AREA", (0, 9, 12), (0, 0, 5.4), 900, "#8fb0ff", 7.0, 3.0)
    for x in (-3.55, 0, 3.55): light("AREA", (x, -1.8, 0.18), (x, 0.0, 5.0), 110, "#ffb45a", 0.8)
    for x in (-10.5, 10.5): light("AREA", (x, -6.5, 7.5), (x, 2.0, 3.6), 250, "#ff9aa8", 5.0)


def draw_street():
    png = f"{OUT}/cny-street.png"; s = reset(); UNIT.clear(); MADE.clear()
    s.view_settings.exposure = 0.10
    gate(); street(); lights()
    # big ones in the gate, and lines of them out to the houses on both sides
    lantern(0, -0.1, 3.18, 1.30); lantern(-3.55, -0.1, 2.24, 1.05); lantern(3.55, -0.1, 2.24, 1.05)
    garland((-5.4, -0.6, 4.7), (-14.8, 0.4, 6.4), 1.15, 7, 0.86); garland((5.4, -0.6, 4.7), (14.8, 0.4, 6.4), 1.15, 7, 0.86)
    cam(1200 if draft else W); s.cycles.samples = 16 if draft else 64; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.04; s.cycles.max_bounces = 6
    s.render.filepath = png; bpy.ops.render.render(write_still=True)
    if not draft: Image.open(png).convert("RGBA").save(f"{ART}/street.webp", "WEBP", quality=80, alpha_quality=80, method=6)


# ---------------------------------------------------------------- what is lit, and what is thrown
def one(png, make, frames, wide, tall, ortho, px):
    """`frames` turns of a small thing, side by side"""
    strip = Image.new("RGBA", (wide * frames, tall))
    for i in range(frames):
        s = reset(); UNIT.clear(); studio("amber", "pink", 420, 300); light("AREA", (0.4, -5.0, 1.0), (0, 0, 0), 90, "#ffffff", 3.0)
        make(i)
        c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); o.location = (0, -8, 0); o.rotation_euler = (math.radians(90), 0, 0)
        c.type = "ORTHO"; c.sensor_fit = "VERTICAL"; c.ortho_scale = ortho; s.camera = o
        s.render.resolution_x = wide * px; s.render.resolution_y = tall * px; s.render.resolution_percentage = 100; s.cycles.samples = 24 if draft else 64
        s.render.filepath = png; bpy.ops.render.render(write_still=True)
        strip.paste(Image.open(png).convert("RGBA").resize((wide, tall), Image.LANCZOS), (wide * i, 0))
    strip.save(png)
    return strip


def draw_cracker():
    """one firecracker, hanging from its fuse, from four sides"""
    def make(i):
        paper = mat("paper", "#d8142c", rough=0.55, coat=0.15); gold = mat("gilt", GOLD, rough=0.28, metal=0.7, coat=0.6, sss=0, emit=0.10); clay = mat("clay", "#e9d3b0", rough=0.8, coat=0)
        turn = i * 37
        with Collect() as c:
            cyl(0.40, 1.62, (0, 0, -0.12), b=0.05, m=paper, v=56)
            for z in (0.56, -0.80): cyl(0.415, 0.17, (0, 0, z), b=0.02, m=gold, v=56)
            for k in range(3): cyl(0.408, 0.018, (0, 0, 0.30 - 0.42 * k), b=0.004, m=mat("line", "#a50d20", rough=0.6, coat=0), v=56)
            cyl(0.33, 0.06, (0, 0, -0.945), b=0.02, m=clay, v=40)
            zh("喜", 0.52, 0.004, (0, -0.408, -0.12), gold, b=0.002)
            tube([(0, 0, 0.66), (0.03, 0.02, 0.84), (-0.02, 0, 1.02)], 0.035, mat("fuse", "#f0dcb4", rough=0.9, coat=0), bez=True)
        group([o for o in c.objs if o.parent is None], rot=(0, (-4, 5, -7, 3)[i], (0, turn, -turn, 2 * turn)[i]))
    one(f"{OUT}/cny-cracker.png", make, 4, 72, 144, 2.3, 3).save(f"{ART}/cracker.webp", "WEBP", quality=86, alpha_quality=90, method=6)


def draw_packet():
    """a red envelope coming down, four ways up"""
    def make(i):
        paper = mat("paper", "#e0192f", rough=0.42, coat=0.35); gold = mat("gilt", GOLD, rough=0.22, metal=0.75, coat=0.7, sss=0, emit=0.14); dark = mat("fold", "#b30f24", rough=0.45, coat=0.3)
        with Collect() as c:
            box((1.16, 0.10, 1.72), (0, 0, 0), r=0.05, m=paper)
            f = shape([(-0.56, 0.84), (0.56, 0.84), (0.56, 0.52), (0.0, 0.22), (-0.56, 0.52)], 0.03, 0.010, (0, -0.062, 0), (90, 0, 0), dark)
            tube([(-0.56, -0.085, 0.52), (0.0, -0.085, 0.22), (0.56, -0.085, 0.52)], 0.016, gold)
            cyl(0.30, 0.05, (0, -0.075, -0.06), (90, 0, 0), b=0.02, m=gold, v=48); zh("福", 0.40, 0.006, (0, -0.112, -0.06), mat("ink", "#c1142a", rough=0.4, coat=0.4), b=0.003)
            for x in (-0.44, 0.44):
                for z in (-0.72, ): ball(0.035, (x, -0.062, z), (1, 0.4, 1), gold, 14)
            tube([(-0.47, -0.06, -0.76), (0.47, -0.06, -0.76)], 0.010, gold)
        group([o for o in c.objs if o.parent is None], rot=((0, 0, 8), (14, -16, -38), (-10, 22, 62), (24, 6, 196))[i])
    one(f"{OUT}/cny-packet.png", make, 4, 112, 144, 2.2, 3).save(f"{ART}/packet.webp", "WEBP", quality=84, alpha_quality=90, method=6)


def draw_open():
    """the envelope, open: a cream card for the wish, the red pocket for what to do at the table. 600 x 660 is 6 x 6.6 units; .cny-slip in season/cny.css knows where both are"""
    k = 0.3; top = 3.05; up = top - 3.3   # (so that the middle of the picture is at 0)
    def arc(x0, z0, x1, z1, dip, n=14): return [(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n + dip * math.sin(math.pi * i / n)) for i in range(n + 1)]
    def corner(cx, cz, r, a0, n=6): return [(cx + r * math.cos(math.radians(a0 + 90 * i / n)), cz + r * math.sin(math.radians(a0 + 90 * i / n))) for i in range(n + 1)]
    def flat(pts, depth, bevel, y, m): return shape([(x * k, (z - up) * k) for x, z in pts], depth * k, bevel * k, (0, y * k, 0), (90, 0, 0), m)
    def line(pts, y, r, m): tube([(x * k, y * k, (z - up) * k) for x, z in pts], r * k, m)
    def make(i):
        # (matt, so that what the page writes on them can be read)
        paper = mat("paper", "#d2142a", rough=0.66, coat=0.08); gold = mat("gilt", GOLD, rough=0.22, metal=0.75, coat=0.7, sss=0, emit=0.14); inner = mat("inner", "#a80d22", rough=0.6, coat=0.1); cream = mat("cream", "#fff3da", rough=0.85, coat=0, sss=0, emit=0.16)
        w, low, lip = 2.7, -3.3, 0.22
        # the flap, up behind the card, and the back of the pocket
        flat(arc(-w, lip, w, lip, 0) + [(w, 0.5)] + arc(1.95, 1.72, -1.95, 1.72, 0.16) + [(-w, 0.5)], 0.06, 0.03, 0.34, inner)
        line([(w, 0.42), (w - 0.02, 0.52)] + arc(1.95, 1.72, -1.95, 1.72, 0.16) + [(-w + 0.02, 0.52), (-w, 0.42)], 0.25, 0.032, gold)
        # the card
        cw, ch = 2.42, 2.9
        rim = lambda e: corner(cw - 0.2 - e, ch - 0.2 - e, 0.2, 0) + corner(-cw + 0.2 + e, ch - 0.2 - e, 0.2, 90)
        flat(rim(0) + [(-cw, -1.2), (cw, -1.2)], 0.08, 0.02, 0.12, cream)
        line([(cw - 0.14, -0.6)] + rim(0.14) + [(-cw + 0.14, -0.6)], 0.0, 0.022, gold)
        # the pocket: its lip dips in the middle, its corners are round, its edge is gilt
        front = corner(w - 0.24, low + 0.24, 0.24, 270) + [(w, lip)] + arc(w, lip, -w, lip, -0.42)[1:-1] + [(-w, lip)] + corner(-w + 0.24, low + 0.24, 0.24, 180)
        flat(front, 0.16, 0.05, -0.12, paper)
        line(arc(w, lip, -w, lip, -0.42), -0.31, 0.036, gold)
        line([(w - 0.17, -0.35)] + [(x, z) for x, z in reversed(corner(w - 0.4, low + 0.4, 0.23, 270))] + list(reversed(corner(-w + 0.4, low + 0.4, 0.23, 180))) + [(-w + 0.17, -0.35)], -0.30, 0.018, gold)
        # the seal
        cyl(0.50 * k, 0.12 * k, (0, -0.36 * k, (-0.16 - up) * k), (90, 0, 0), b=0.03 * k, m=gold, v=64); torus(0.42 * k, 0.018 * k, (0, -0.43 * k, (-0.16 - up) * k), (90, 0, 0), m=gold)
        zh("福", 0.62 * k, 0.006, (0, -0.44 * k, (-0.16 - up) * k), mat("ink", "#c1142a", rough=0.4, coat=0.4), b=0.003)
    one(f"{OUT}/cny-open.png", make, 1, 600, 660, 6.6 * k, 1 if draft else 2).save(f"{OUT if draft else ART}/open.webp", "WEBP", quality=88, alpha_quality=92, method=6)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in [a for a in sys.argv[1:] if not a.startswith("--")] or ["street"]:
        t = time.time(); {"street": draw_street, "cracker": draw_cracker, "packet": draw_packet, "open": draw_open}[name](); print("drew", name, round(time.time() - t), "s", flush=True)
