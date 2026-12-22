"""
玩什么's stage: Vancouver as a toy, standing on the site's lazy Susan. Turning the table turns the
day: every picture is one moment, the table turned a little further, the sun a little lower, the
windows coming on (src/client/stage.ts shows the one for the hour). Drawn in Blender with the kit
两清's worlds are made with (tools/split/worlds/kit.py); shots.py takes the pictures.

North is away from us, as on a map: the North Shore's mountains behind, the inlet with the SeaBus,
Stanley Park and the Lions Gate Bridge on the left, downtown in the middle, False Creek with Science
World on the right, Kitsilano and Granville Island in front.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../split/worlds"))
import bmesh
import bpy
from mathutils import Vector

import kit
from kit import TOP, add, ball, box, cyl, group, lathe, lin, mat, mix, pine, poly, prism, ring, rock, tube

R = 1.86  # the plate the city stands on
W = TOP + 0.012  # the water
L = TOP + 0.05  # the land

# What shines at night, by when it comes on: name → [material, colour, how strong when it's on]
LIT = {}


def lit(name, color, base="#5f79b8", power=1.0, rough=0.18):
    """Glass by day, light by night: its strength is set for each picture (night())."""
    if name in LIT:
        return LIT[name][0]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(base), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = 0.5
    b.inputs["Emission Color"].default_value = (*lin(color), 1)
    b.inputs["Emission Strength"].default_value = 0
    LIT[name] = [m, color, power]
    return m


LAMPS = []


def lamp(loc, color, watts, size=0.12):
    o = kit.lamp(loc, color, watts, size)
    o.visible_glossy = False  # its light, not a ball of it in the water
    LAMPS.append((o, watts))
    return o


def quads(faces, m):
    bm = bmesh.new()
    for q in faces:
        bm.faces.new([bm.verts.new(p) for p in q])
    me = bpy.data.meshes.new("quads")
    bm.to_mesh(me), bm.free()
    return add(me, m, smooth=False)


WIN = {}


def window(kind, pts):
    WIN.setdefault(kind, []).append(pts)


def flush():
    for kind, qs in WIN.items():
        quads(qs, {
            "a": lambda: lit("win-a", "#ffc061", "#7fa3d8", 1.05),
            "b": lambda: lit("win-b", "#ffd894", "#8fb4e4", 1.0),
            "c": lambda: lit("win-c", "#8fd8ff", "#86aede", 0.95),
            "d": lambda: lit("win-d", "#ff9ec9", "#8aa9dc", 0.95),
            "e": lambda: mat("#7e9fd2", 0.16, coat=0.6),
        }[kind]())
    WIN.clear()


def tower(rnd, x, y, w, d, h, wall, rot=0, step=0.082, tall=0.05, wide=0.052, rise=0.082, on=0.66, top=None, base=L):
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    at = lambda px, py, z: (x + px * c - py * s, y + px * s + py * c, z)
    box((x, y, base), (w, d, h), mat(wall, 0.34, coat=0.45), bevel=0.016, rot=(0, 0, rot), seg=2)
    nz = int((h - 0.07) / rise)
    for k in range(nz):
        z = base + 0.06 + k * rise
        for side, span, off in (((0, -1), w, d / 2), ((1, 0), d, w / 2), ((-1, 0), d, w / 2)):
            n = max(2, int(span / step))
            for i in range(n):
                u = -span / 2 + span * (i + 0.5) / n
                e = off + 0.003
                f = (lambda a, b: at(a, -e, b)) if side == (0, -1) else (lambda a, b: at(e, a, b)) if side == (1, 0) else (lambda a, b: at(-e, -a, b))
                kind = rnd.choice("aabbbccd") if rnd.random() < on else "e"
                window(kind, [f(u - wide / 2, z), f(u + wide / 2, z), f(u + wide / 2, z + tall), f(u - wide / 2, z + tall)])
    if top == "mast":
        cyl((x, y, base + h), 0.010, 0.16, mat("#d9d7f2", 0.4), bevel=0, n=8)
        ball((x, y, base + h + 0.17), 0.018, lit("red", "#ff4d6d", "#ff8a9d", 1.3), n=10)
    elif top == "box":
        box((x, y, base + h), (w * 0.55, d * 0.55, 0.06), mat("#c9d2ea", 0.4), bevel=0.01, rot=(0, 0, rot))
    elif top == "garden":
        for i in range(4):
            a = i * 1.7
            ball((x + math.cos(a) * w * 0.24, y + math.sin(a) * d * 0.24, base + h + 0.02), 0.035, mat("#3f9a6b", 0.8), n=10)
    elif top == "slope":
        prism((x, y, base + h), w * 0.98, d * 0.98, 0.10, mat("#2fa58b", 0.4, coat=0.4), bevel=0.008, rot=(0, 0, rot))


def house(rnd, x, y, k=1.0, rot=0, wall=None, roof=None, z=L):
    wall = wall or rnd.choice(["#fff3dc", "#ffd9c7", "#d8ecff", "#ffe9a8", "#e6dcff"])
    roof = roof or rnd.choice(["#e4576b", "#5b6fd0", "#3f9a86", "#f0884a", "#8a5fd0"])
    g = group((x, y, z), (0, 0, rot), k)
    box((0, 0, 0), (0.13, 0.11, 0.075), mat(wall, 0.6), bevel=0.008, parent=g)
    prism((0, 0, 0.075), 0.16, 0.13, 0.062, mat(roof, 0.55), bevel=0.006, parent=g)
    for px in (-0.034, 0.034):
        box((px, -0.056, 0.026), (0.028, 0.004, 0.030), lit("home", "#ffc46b", "#8db2e6", 1.15), bevel=0.0, parent=g)


def tree(rnd, x, y, k=1.0, color="#3f9a6b", z=L):
    """A round street tree."""
    cyl((x, y, z), 0.010 * k, 0.06 * k, mat("#7a5647", 0.8), bevel=0, n=8)
    for i in range(3):
        a = i * 2.1 + rnd.random()
        ball((x + 0.022 * k * math.cos(a), y + 0.022 * k * math.sin(a), z + (0.085 + 0.012 * i) * k), (0.042 - 0.004 * i) * k, mat(mix(color, "mint", 0.08 * i), 0.85), n=14)


def rounded(points, r=0.12, n=6):
    """The corners of a closed outline rounded off."""
    out = []
    k = len(points)
    for i in range(k):
        a, b, c = Vector(points[i - 1]), Vector(points[i]), Vector(points[(i + 1) % k])
        p, q = b + (a - b).normalized() * min(r, (a - b).length * 0.48), b + (c - b).normalized() * min(r, (c - b).length * 0.48)
        for j in range(n + 1):
            t = j / n
            v = p.lerp(b, t).lerp(b.lerp(q, t), t)
            out.append((v.x, v.y))
    return out


def rounded_line(points, n=10):
    """An open line made smooth (Catmull-Rom)."""
    P = [Vector(p) for p in points]
    P = [2 * P[0] - P[1], *P, 2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1 : i + 3]
        for j in range(n):
            t = j / n
            v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
            out.append((v.x, v.y))
    out.append(tuple(P[-2]))
    return out


def arc(r, a0, a1, n=40):
    return [(r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def peak(x, y, r, h, seed, body="#5b63b8", snow="#fbfbff", line=0.52, squash=0.82):
    """A mountain of facets, ridge and gully by turns; its top white, the snow coming down the ridges in points. `line`: how far up the snow starts; over 1, none."""
    rnd = random.Random(seed)
    n = 16
    bm = bmesh.new()
    turn = rnd.random()
    ridge = [(1 if i % 2 else -1) * rnd.uniform(0.55, 1.35) for i in range(n)]
    lean = rnd.uniform(-0.10, 0.10) * r, rnd.uniform(-0.05, 0.05) * r

    def ring(ts):
        out = []
        for i, t in enumerate(ts):
            a = 2 * math.pi * (i + turn) / n
            k = r * (1 - t) ** 1.06 * (1 + 0.15 * ridge[i] * (1 - 0.35 * t)) * (1 + rnd.uniform(-0.035, 0.035))
            out.append(bm.verts.new((k * math.cos(a) + lean[0] * t, k * math.sin(a) * squash + lean[1] * t, h * t)))
        return out

    cut = [min(0.86, line - 0.15 * k if k > 0 else line - 0.09 * k) + rnd.uniform(-0.025, 0.025) for k in ridge] if line < 1 else [0.72] * n
    rows = [ring([0] * n), ring([c * 0.36 + rnd.uniform(-0.04, 0.04) for c in cut]), ring([c * 0.70 + rnd.uniform(-0.04, 0.04) for c in cut]), ring(cut), ring([c + (1 - c) * 0.52 for c in cut])]
    top = bm.verts.new((lean[0], lean[1], h))
    mats = [mat(body, 0.7), mat(snow, 0.55)]
    for j in range(len(rows)):
        white = 1 if line < 1 and j >= 3 else 0
        for i in range(n):
            a, b = rows[j][i], rows[j][(i + 1) % n]
            if j + 1 == len(rows):
                faces = [(a, b, top)]
            else:
                d, c = rows[j + 1][i], rows[j + 1][(i + 1) % n]
                faces = [(a, b, c), (a, c, d)] if ridge[i] > 0 else [(a, b, d), (b, c, d)]
            for f in faces:
                bm.faces.new(f).material_index = white
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("peak")
    bm.to_mesh(me), bm.free()
    return add(me, mats, (x, y, L - 0.02), smooth=False)


HOUR = 4.0  # degrees the table turns in an hour
NOON = 16.5  # the hour that faces us when it isn't turned
FONT = os.environ.get("UNBOUNDED", "/tmp/v3/unbounded-700.ttf")  # tools/suibian/src/client/fonts/unbounded.woff2 as a TTF (art/README.md)
RIM = 2.14


def table():
    """The lazy Susan: white lacquer, a line of brass, and the hours of the day round its edge."""
    cyl((0, 0, -0.10), RIM, 0.36, mat("#f6f2ff", 0.24, coat=0.8), bevel=0.060, n=240, seg=6)
    ring((0, 0, 0.262), 2.02, 0.012, mat("#ffc24a", 0.25, metal=0.85), n=240)
    cyl((0, 0, 0.20), R + 0.03, 0.15, mat("#ffffff", 0.25, coat=0.7), bevel=0.05, n=200, seg=5)
    ring((0, 0, 0.352), R + 0.004, 0.012, mat("#ffc24a", 0.25, metal=0.85), n=240)
    navy, brass = lit("dial", "#ffcf6b", "#2f2c6b", 1.15, 0.35), mat("#e8a93a", 0.3, metal=0.75)
    for h in range(4, 30):
        a = math.radians((h - NOON) * HOUR)
        x, y = math.sin(a), -math.cos(a)
        r = RIM + 0.001
        if h % 3 == 0:
            o = kit.text(str((h - 1) % 12 + 1), (r * x, r * y, 0.070), 0.165, navy, 0.004, (90, 0, math.degrees(a)), FONT, 0.0015)
        else:
            box((r * x, r * y, 0.045), (0.013, 0.010, 0.062), brass, bevel=0.003, rot=(0, 0, math.degrees(a)))


def hand():
    """The hand that shows the hour. It never moves."""
    root, kit.ROOT = kit.ROOT, None
    g = bpy.data.objects.new("hand", None)
    bpy.context.scene.collection.objects.link(g)
    poly(rounded([(-0.070, 0.085), (0.070, 0.085), (0.0, -0.055)], 0.024), 0.034, lit("hand", "#ffb82e", "#ff9d1e", 0.9, 0.3), (0, -RIM - 0.014, 0.225), (74, 0, 0), bevel=0.009, parent=g)
    kit.ROOT = root


def water():
    m = bpy.data.materials.new("sea")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin("#2f9fe0"), 1)
    b.inputs["Roughness"].default_value = 0.07
    b.inputs["Coat Weight"].default_value = 0.6
    noise, bump = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 9.0, 2.0
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.16, 0.05
    l.new(noise.outputs[0], bump.inputs["Height"]), l.new(bump.outputs[0], b.inputs["Normal"])
    cyl((0, 0, W - 0.05), R - 0.005, 0.05, m, bevel=0.0, n=200)
    return m


def lions_gate(a, b):
    """The green suspension bridge, its cables strung with lights."""
    a, b = Vector((*a, L + 0.10)), Vector((*b, L + 0.10))
    d = b - a
    ang = math.degrees(math.atan2(d.y, d.x))
    n = Vector((-d.y, d.x, 0)).normalized() * 0.028
    green = mat("#2f9d7d", 0.4, coat=0.4)
    mid = (a + b) / 2
    box((mid.x, mid.y, a.z), (d.length, 0.066, 0.014), green, bevel=0.004, rot=(0, 0, ang))
    T = [a.lerp(b, 0.24), a.lerp(b, 0.76)]
    for t in T:
        for s in (-1, 1):
            p = t + n * s
            box((p.x, p.y, W), (0.026, 0.020, 0.56), green, bevel=0.005, rot=(0, 0, ang))
        for z in (0.30, 0.46, 0.55):
            box((t.x, t.y, W + z), (0.020, 0.062, 0.022), green, bevel=0.004, rot=(0, 0, ang))
    top = W + 0.55
    bulb = lit("bridge", "#fff0c4", "#ffffff", 1.35)
    for s in (-1, 1):
        def cable(p, q, zp, zq, sag, k=13):
            pts = []
            for i in range(k):
                t = i / (k - 1)
                v = p.lerp(q, t) + n * s
                pts.append((v.x, v.y, zp + (zq - zp) * t - sag * 4 * t * (1 - t)))
            tube(pts, 0.0055, green)
            for i, v in enumerate(pts):
                if 0 < i < k - 1:
                    ball(v, 0.0105, bulb, n=8)
        cable(T[0], T[1], top, top, 0.34)
        cable(a, T[0], a.z + 0.02, top, 0.06, 8)
        cable(T[1], b, top, a.z + 0.02, 0.06, 8)


def canada_place(x, y, rot):
    """The pier with its five white sails."""
    g = group((x, y, 0), (0, 0, rot))
    box((0, 0, W - 0.02), (0.62, 0.20, 0.09), mat("#eef1ff", 0.45), bevel=0.012, parent=g)
    box((0, 0, W + 0.07), (0.58, 0.17, 0.030), lit("pier", "#ffdca0", "#9fc0ea", 0.95), bevel=0.004, parent=g)
    box((0, 0, W + 0.10), (0.60, 0.19, 0.014), mat("#ffffff", 0.4), bevel=0.005, parent=g)
    sail = lit("sail", "#d9e6ff", "#ffffff", 0.42, 0.5)
    for i in range(5):
        cx = -0.232 + i * 0.116
        bm = bmesh.new()
        n = 14
        rows = []
        for u in range(n + 1):
            a = u / n * 2 - 1
            row = []
            for v in range(7):
                t = v / 6
                z = 0.20 * (1 - abs(a) ** 1.5) * (1 - t) ** 1.0
                row.append(bm.verts.new((cx + (t - 0.5) * 0.118 + 0.018 * (1 - abs(a)), a * 0.105, W + 0.112 + max(z, 0.0) + 0.004)))
            rows.append(row)
        for p in range(n):
            for v in range(6):
                bm.faces.new((rows[p][v], rows[p + 1][v], rows[p + 1][v + 1], rows[p][v + 1]))
        me = bpy.data.meshes.new("sail")
        bm.to_mesh(me), bm.free()
        o = add(me, sail, parent=g)
        s = o.modifiers.new("s", "SOLIDIFY")
        s.thickness = 0.008
        cyl((cx - 0.052, 0, W + 0.11), 0.005, 0.24, mat("#c9d2ea", 0.3), bevel=0, n=8, parent=g)


def science_world(x, y):
    """The silver ball, a light at every corner of it."""
    cyl((x, y, W - 0.02), 0.255, 0.07, mat("#e8ecff", 0.5), bevel=0.012, n=40)
    lathe([(0.17, 0), (0.19, 0.05), (0.22, 0.09), (0.20, 0.11)], mat("#5f7fe0", 0.3, coat=0.5), (x, y, W + 0.05), n=30)
    r = 0.265
    c = (x, y, W + 0.33)
    def b(bm):
        bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    add(kit._bm("dome", b), mat("#dfe8ff", 0.16, metal=0.55, coat=0.6), c, smooth=False)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    dots = {"p": [], "c": [], "w": []}
    for i, v in enumerate(bm.verts):
        if v.co.z > -0.16:
            dots["pcw"[i % 3]].append(Vector(c) + v.co * 1.012)
    bm.free()
    for k, col in (("p", "#ff7ab8"), ("c", "#58e0ff"), ("w", "#ffe9b0")):
        for p in dots[k]:
            ball(p, 0.0105, lit("dome-" + k, col, "#ffffff", 1.4), n=6)
    return c


def bc_place(x, y):
    """The stadium: a white roof hung from a crown of masts, a ring of light that changes colour."""
    lathe([(0.30, 0), (0.335, 0.05), (0.345, 0.13), (0.325, 0.16)], mat("#dfe5fb", 0.4, coat=0.4), (x, y, L - 0.01), n=72)
    ring((x, y, L + 0.10), 0.343, 0.014, lit("ring", "#4be3ff", "#a9d4ff", 1.35), n=90)
    lathe([(0.325, 0.0), (0.24, 0.055), (0.13, 0.085), (0.0, 0.092)], mat("#ffffff", 0.45, coat=0.3), (x, y, L + 0.148), n=72)
    for i in range(18):
        a = 2 * math.pi * i / 18
        p = (x + 0.318 * math.cos(a), y + 0.318 * math.sin(a))
        q = (x + 0.352 * math.cos(a), y + 0.352 * math.sin(a), L + 0.29)
        tube([(p[0], p[1], L + 0.12), q], 0.0072, mat("#f3f5ff", 0.35), smooth=False)
        ball(q, 0.010, lit("mast", "#ffffff", "#ffffff", 1.2), n=8)


def harbour_centre(x, y):
    cyl((x, y, L), 0.062, 0.80, mat("#e9dcc6", 0.5), bevel=0.012, n=24)
    lathe([(0.05, 0), (0.135, 0.045), (0.150, 0.075), (0.150, 0.105), (0.110, 0.135), (0.05, 0.15)], mat("#f3efe6", 0.35, coat=0.5), (x, y, L + 0.78), n=40)
    ring((x, y, L + 0.868), 0.151, 0.011, lit("lookout", "#ffb84a", "#ffd9a0", 1.35), n=60)
    cyl((x, y, L + 0.92), 0.012, 0.24, mat("#d9d7f2", 0.4), bevel=0, n=8)
    ball((x, y, L + 1.17), 0.020, lit("red", "#ff4d6d", "#ff8a9d", 1.3), n=10)


def seabus():
    g = group((0, 0, W), (0, 0, 0))
    box((0, 0, 0), (0.21, 0.085, 0.030), mat("#2b5fc7", 0.35, coat=0.5), bevel=0.010, parent=g)
    box((0, 0, 0.030), (0.19, 0.075, 0.042), mat("#ffffff", 0.4), bevel=0.010, parent=g)
    box((0, -0.0385, 0.040), (0.165, 0.004, 0.020), lit("boat", "#ffd88a", "#7fa3d8", 1.2), bevel=0, parent=g)
    box((0, 0, 0.072), (0.10, 0.05, 0.018), mat("#ffc24a", 0.4), bevel=0.006, parent=g)
    return g


def skytrain(points):
    """The line on its columns, and a train on it: → a function that puts the train somewhere along it (0 to 1)."""
    con = mat("#dfe3f7", 0.5)
    tube([(x, y, L + 0.15) for x, y in rounded_line(points)], 0.016, con, smooth=False)
    for i, (x, y) in enumerate(points[1:-1]):
        cyl((x, y, W - 0.02), 0.012, 0.18, con, bevel=0, n=10)
    seg, tot = [], 0
    P = [Vector(p) for p in rounded_line(points)]
    for a, b in zip(P, P[1:]):
        seg.append((a, b, (b - a).length))
        tot += seg[-1][2]
    def place(s):
        s = max(0, min(tot - 1e-3, s))
        for a, b, l in seg:
            if s <= l:
                v = a.lerp(b, s / l)
                return v, math.degrees(math.atan2((b - a).y, (b - a).x))
            s -= l
    cars = []
    for k in range(4):
        g = group((0, 0, 0))
        cars.append(g)
        box((0, 0, 0), (0.10, 0.044, 0.046), mat("#ffffff", 0.35, coat=0.6), bevel=0.012, parent=g)
        for s in (-1, 1):
            box((0, s * 0.0222, 0.020), (0.078, 0.002, 0.016), lit("boat", "#ffd88a", "#7fa3d8", 1.2), bevel=0, parent=g)
        box((0, 0, 0.001), (0.101, 0.045, 0.010), mat("#2b5fc7", 0.4), bevel=0.003, parent=g)

    def run(at):
        for k, g in enumerate(cars):
            v, ang = place(at * (tot - 0.44) + 0.05 + k * 0.108)
            g.location, g.rotation_euler.z = (v.x, v.y, L + 0.168), math.radians(ang)
    return run


def station(x, y, rot):
    g = group((x, y, L), (0, 0, rot))
    box((0, 0, 0), (0.20, 0.13, 0.13), mat("#ffffff", 0.4, coat=0.4), bevel=0.012, parent=g)
    box((0, -0.0665, 0.030), (0.150, 0.004, 0.050), lit("home", "#ffc46b", "#8db2e6", 1.15), bevel=0, parent=g)
    for sy in (-1, 1):
        for sx in (-1, 1):
            cyl((sx * 0.085, sy * 0.055, 0.13), 0.006, 0.105, mat("#dfe3f7", 0.4), bevel=0, n=8, parent=g)
    box((0, 0, 0.232), (0.235, 0.160, 0.018), mat("#ffffff", 0.35, coat=0.6), bevel=0.008, parent=g)
    box((0, 0, 0.226), (0.222, 0.148, 0.010), mat("#2b5fc7", 0.35, coat=0.6), bevel=0.003, parent=g)


def gate(x, y, rot, k=1.0):
    """Chinatown's gate: red columns, green and gold roofs, the middle one higher."""
    g = group((x, y, L), (0, 0, rot), k)
    red, gold, tile = mat("#d8352f", 0.35, coat=0.5), mat("#ffc24a", 0.3, metal=0.5), mat("#1f9d77", 0.35, coat=0.6)
    for px, h in ((-0.185, 0.17), (-0.080, 0.235), (0.080, 0.235), (0.185, 0.17)):
        box((px, 0, 0), (0.034, 0.050, 0.022), mat("#ece7f8", 0.5), bevel=0.004, parent=g)
        cyl((px, 0, 0.020), 0.0125, h - 0.02, red, bevel=0, n=14, parent=g)
    for cx, w, z in ((-0.1325, 0.118, 0.140), (0.1325, 0.118, 0.140), (0.0, 0.172, 0.200)):
        box((cx, 0, z), (w, 0.020, 0.030), mat("#2f5fc4", 0.4, coat=0.4), bevel=0.003, parent=g)
        box((cx, -0.011, z + 0.006), (w * 0.62, 0.004, 0.018), lit("gate", "#ffd36b", "#ffc24a", 1.1), bevel=0.001, parent=g)
        roof = prism((cx, 0, z + 0.030), w * 1.30, 0.120, 0.046, tile, bevel=0.004, parent=g)
        box((cx, 0, z + 0.072), (w * 1.12, 0.014, 0.012), gold, bevel=0.003, parent=g)
        for sx in (-1, 1):
            tube([(cx + sx * w * 0.54, -0.056, z + 0.034), (cx + sx * w * 0.66, -0.066, z + 0.046), (cx + sx * w * 0.70, -0.070, z + 0.066)], 0.0065, gold, parent=g)
            ball((cx + sx * w * 0.44, -0.052, z + 0.012), 0.0135, lit("lantern", "#ff6a3d", "#e4452f", 1.35), scale=(1, 1, 1.15), n=12, parent=g)


def aquabus(x, y, rot):
    """The little ferry in its rainbow."""
    g = group((x, y, W - 0.004), (0, 0, rot))
    lathe([(0.0, 0.0), (0.040, 0.004), (0.050, 0.030), (0.046, 0.032)], mat("#2b3f8f", 0.35, coat=0.6), n=28, scale=(1.7, 0.95, 1), parent=g)
    for i, c in enumerate(("#ff4d5e", "#ff9d1e", "#ffd83d", "#3fc77a", "#31a8ff", "#8a5fe0")):
        box((-0.050 + i * 0.020, 0, 0.032), (0.0205, 0.068, 0.034), mat(c, 0.4, coat=0.5), bevel=0.002, parent=g)
    box((0, 0, 0.066), (0.128, 0.076, 0.010), mat("#ffffff", 0.4), bevel=0.004, parent=g)
    for sy in (-1, 1):
        box((0, sy * 0.0345, 0.046), (0.100, 0.003, 0.014), lit("boat", "#ffd88a", "#7fa3d8", 1.2), bevel=0, parent=g)


def steam_clock(x, y):
    """Gastown's clock and its steam."""
    g = group((x, y, L))
    iron = mat("#5c4a3a", 0.35, metal=0.5, coat=0.4)
    box((0, 0, 0), (0.050, 0.050, 0.030), iron, bevel=0.005, parent=g)
    box((0, 0, 0.030), (0.032, 0.032, 0.110), iron, bevel=0.004, parent=g)
    box((0, 0, 0.138), (0.056, 0.056, 0.056), iron, bevel=0.007, parent=g)
    cyl((0, -0.0285, 0.166), 0.0215, 0.003, lit("clock", "#fff2c9", "#fffaf0", 1.2), bevel=0, n=24, rot=(90, 0, 0), parent=g)
    prism((0, 0, 0.194), 0.064, 0.064, 0.026, mat("#3f9a86", 0.4, coat=0.4), bevel=0.003, parent=g)
    for i, (dx, r) in enumerate(((0.0, 0.016), (0.010, 0.021), (-0.004, 0.026))):
        ball((dx, 0, 0.236 + i * 0.030), r, mat("#ffffff", 0.9, sss=0.3, alpha=0.75), n=14, parent=g)


def market(rnd, x, y, rot=0):
    """Granville Island: sheds in colours, the sign, awnings, and lights strung between."""
    g = group((x, y, L), (0, 0, rot))
    for i, (px, py, w, d, h, wall, roof) in enumerate(((-0.24, 0.05, 0.22, 0.17, 0.10, "#ff6b5e", "#e6e9fb"), (0.02, 0.07, 0.24, 0.18, 0.12, "#ffcf4a", "#e6e9fb"), (0.27, 0.05, 0.20, 0.16, 0.095, "#3fc7b4", "#e6e9fb"))):
        box((px, py, 0), (w, d, h), mat(wall, 0.5, coat=0.3), bevel=0.010, parent=g)
        prism((px, py, h), w * 1.06, d * 1.06, 0.065, mat(roof, 0.4, coat=0.4), bevel=0.008, rot=(0, 0, 90) if i == 1 else (0, 0, 0), parent=g)
        for k in range(3):
            box((px - w * 0.28 + k * w * 0.28, py - d / 2 - 0.002, 0.018), (0.042, 0.004, 0.052), lit("home", "#ffc46b", "#8db2e6", 1.15), bevel=0, parent=g)
        for k in range(5):
            box((px - w * 0.4 + k * w * 0.2, py - d / 2 - 0.026, h * 0.62), (w * 0.2, 0.055, 0.010), mat("#ffffff" if k % 2 else wall, 0.6), bevel=0.003, rot=(-24, 0, 0), parent=g)
    pts = [(-0.36, -0.10, 0.17), (-0.18, -0.12, 0.135), (0.0, -0.10, 0.17), (0.18, -0.12, 0.135), (0.36, -0.10, 0.17)]
    tube(pts, 0.0035, mat("#4b4a7a", 0.6), parent=g)
    for i in range(13):
        t = i / 12
        px = -0.36 + 0.72 * t
        pz = 0.17 - 0.030 * abs(math.sin(t * 2 * math.pi))
        ball((px, -0.11, pz - 0.012), 0.0125, lit("string-" + "abc"[i % 3], ("#ffd06b", "#ff7ab8", "#5fe0ff")[i % 3], ("#ffd06b", "#ff9cc5", "#8fdcff")[i % 3], 1.4), n=10, parent=g)
    for px in (-0.36, 0.0, 0.36):
        cyl((px, -0.10, 0), 0.007, 0.18, mat("#4b4a7a", 0.6), bevel=0, n=8, parent=g)


def rink(x, y):
    """A small rink with people going round, and a tree with lights."""
    cyl((x, y, L - 0.004), 0.205, 0.022, mat("#ffffff", 0.5), bevel=0.008, n=60)
    cyl((x, y, L + 0.006), 0.178, 0.016, mat("#cfeeff", 0.06, coat=0.9), bevel=0.0, n=60)
    skaters = []
    for i, col in enumerate(("#ff5fa2", "#ffb82e", "#7c5cff", "#22c3a6")):
        g = group((x, y, L + 0.022))
        lathe([(0.012, 0), (0.017, 0.02), (0.013, 0.044), (0.004, 0.05)], mat(col, 0.5), (0.10 + 0.024 * (i % 2), 0, 0), n=14, parent=g)
        ball((0.10 + 0.024 * (i % 2), 0, 0.058), 0.0125, mat("#ffe2cc", 0.6), n=12, parent=g)
        skaters.append((g, i * 95))
    return skaters


def lit_tree(rnd, x, y, h=0.36):
    pine((x, y, L), h, "#1f8a63", seed=4)
    for i in range(26):
        t = (i + 0.5) / 26
        a = i * 2.4
        r = h * 0.29 * (1 - t) + 0.008
        ball((x + r * math.cos(a), y + r * math.sin(a), L + h * (0.18 + 0.78 * t)), 0.0115, lit("string-" + "abc"[i % 3], ("#ffd06b", "#ff7ab8", "#5fe0ff")[i % 3], ("#ffd06b", "#ff9cc5", "#8fdcff")[i % 3], 1.4), n=8)
    ball((x, y, L + h * 1.02), 0.024, lit("star", "#ffe27a", "#ffd23f", 1.4), n=12)


def orca(x, y, rot=0, k=1.0):
    """A whale coming up for a look."""
    g = group((x, y, W - 0.02), (0, 0, rot), k)
    black, white = mat("#1d2340", 0.18, coat=0.9), mat("#ffffff", 0.3, coat=0.6)
    body = [(0.0, 0.0), (0.045, 0.02), (0.075, 0.09), (0.080, 0.17), (0.066, 0.25), (0.036, 0.31), (0.0, 0.335)]
    lathe(body, black, (0, 0, 0), (0, 34, 0), n=28, parent=g)
    lathe([(r * 0.86, z) for r, z in body], white, (0.018, -0.004, 0.0), (0, 38, 0), n=24, scale=(0.95, 0.92, 0.96), parent=g)
    for sy in (-1, 1):
        ball((0.176, sy * 0.056, 0.215), 0.016, white, (1.5, 0.5, 0.9), n=12, rot=(0, 30, 0), parent=g)
        ball((0.192, sy * 0.050, 0.200), 0.0055, mat("#0e0c22", 0.2), n=8, parent=g)
        poly([(0, 0), (0.05, 0.015), (0.11, 0.085), (0.075, 0.10), (0.0, 0.05)], 0.010, black, (0.075, sy * 0.055, 0.10), (0, 40, 0 if sy > 0 else 0), bevel=0.003, parent=g).scale = (1, sy, 1)
    poly([(0, 0), (0.075, 0), (0.020, 0.105)], 0.012, black, (0.020, 0.006, 0.165), (90, -34, 0), bevel=0.003, parent=g)
    for r, z in ((0.115, 0.022), (0.165, 0.018)):
        ring((0.02, 0, z), r, 0.006, white, n=48, rn=8, scale=(1, 0.86, 1), parent=g)


def sailboat(x, y, rot, sail="#ffffff", hull="#e4576b", k=1.0):
    g = group((x, y, W), (0, 0, rot), k)
    lathe([(0.0, 0.0), (0.028, 0.004), (0.040, 0.026), (0.036, 0.028)], mat(hull, 0.35, coat=0.6), n=24, scale=(2.0, 0.9, 1), parent=g)
    cyl((0.004, 0, 0.02), 0.0045, 0.22, mat("#f3f5ff", 0.4), bevel=0, n=8, parent=g)
    poly([(0.012, 0.0), (0.078, 0.0), (0.012, 0.185)], 0.005, mat(sail, 0.5), (0, 0.002, 0.045), (90, 0, 0), bevel=0.001, parent=g)
    poly([(-0.006, 0.0), (-0.052, 0.0), (-0.006, 0.150)], 0.005, mat("#ffcf4a", 0.5), (0, 0.002, 0.045), (90, 0, 0), bevel=0.001, parent=g)


def big_w(x, y, z):
    """The red W over the old department store."""
    m = mat("#dfe3f7", 0.5)
    for sx in (-1, 1):
        tube([(x + sx * 0.030, y, z), (x, y, z + 0.13)], 0.005, m, smooth=False)
    red = lit("w", "#ff4d5e", "#ff4d5e", 1.35)
    pts = [(-0.052, 0.10), (-0.028, 0.0), (0.0, 0.066), (0.028, 0.0), (0.052, 0.10)]
    tube([(x + a, y - 0.006, z + 0.125 + b) for a, b in pts], 0.0115, red, smooth=False)


def plane(x, y, z):
    """A small seaplane on its floats, waiting by the pier."""
    g = group((x, y, z), (0, 0, 200), 1.0)
    y1, r = mat("#ffcf2e", 0.3, coat=0.7), mat("#e4576b", 0.35, coat=0.6)
    lathe([(0.0, 0.0), (0.018, 0.008), (0.024, 0.05), (0.020, 0.11), (0.008, 0.17), (0.0, 0.175)], y1, (-0.08, 0, 0.055), (0, 90, 0), n=18, parent=g)
    box((-0.028, 0, 0.076), (0.044, 0.25, 0.008), y1, bevel=0.003, parent=g)
    box((0.084, 0, 0.060), (0.026, 0.085, 0.006), r, bevel=0.002, parent=g)
    box((0.086, 0, 0.062), (0.030, 0.006, 0.040), r, bevel=0.002, parent=g)
    for sy in (-1, 1):
        lathe([(0.0, 0.0), (0.009, 0.01), (0.010, 0.09), (0.0, 0.105)], mat("#ffffff", 0.35), (-0.075, sy * 0.036, 0.008), (0, 90, 0), n=12, parent=g)
        cyl((-0.03, sy * 0.034, 0.012), 0.0035, 0.045, mat("#c9d2ea", 0.4), bevel=0, n=6, parent=g)


MOVES = {}


def build(season="winter"):
    LIT.clear(), WIN.clear(), LAMPS.clear(), MOVES.clear()
    rnd = random.Random(7)
    table()
    hand()
    water()
    grass, park, sand, plaza, path = mat("#7ccf6a", 0.85), mat("#48ab70", 0.85), mat("#ffdf9e", 0.85), mat("#ded9f2", 0.6), mat("#ffe9cf", 0.7)
    # ---- the land
    north = [*arc(R - 0.03, -4, 160, 60), *[(x, y) for x, y in ((-1.52, 0.80), (-1.16, 1.02), (-0.62, 1.10), (0.0, 1.08), (0.62, 1.10), (1.20, 0.92), (1.56, 0.52))]]
    poly(north, 0.075, grass, (0, 0, W - 0.03), bevel=0.018)
    west = [*arc(R - 0.03, 158, 184, 16), *[(-1.52, 0.02), (-1.44, 0.30), (-1.50, 0.62)]]
    poly(west, 0.075, grass, (0, 0, W - 0.03), bevel=0.018)
    peninsula = rounded([(-1.08, 0.24), (-0.98, 0.56), (-0.62, 0.68), (-0.36, 0.50), (0.10, 0.60), (0.62, 0.52), (0.98, 0.24), (0.98, -0.04), (0.66, -0.02), (0.78, -0.36), (0.62, -0.58), (0.10, -0.54), (-0.36, -0.34), (-0.66, -0.10), (-0.94, -0.02)], 0.16)
    poly(peninsula, 0.075, plaza, (0, 0, W - 0.03), bevel=0.016)
    poly(rounded([(-1.05, 0.24), (-0.95, 0.53), (-0.62, 0.64), (-0.48, 0.42), (-0.56, 0.12), (-0.72, 0.00), (-0.94, 0.02)], 0.14), 0.02, park, (0, 0, W + 0.044), bevel=0.006)
    south = [*arc(R - 0.03, 200, 344, 60), *[(x, y) for x, y in ((1.50, -0.66), (1.16, -0.82), (0.66, -0.88), (0.18, -0.80), (-0.30, -0.72), (-0.82, -0.74), (-1.22, -0.62), (-1.54, -0.56))]]
    poly(south, 0.075, grass, (0, 0, W - 0.03), bevel=0.018)
    poly(rounded([(-1.62, -0.62), (-1.30, -0.62), (-0.98, -0.74), (-0.84, -0.90), (-0.98, -1.06), (-1.28, -1.02), (-1.52, -0.82)], 0.12), 0.012, sand, (0, 0, W + 0.043), bevel=0.004)
    poly(rounded([(-0.70, -0.78), (0.10, -0.84), (0.78, -0.90), (0.86, -1.24), (0.40, -1.36), (-0.40, -1.38), (-0.78, -1.22)], 0.16), 0.010, plaza, (0, 0, W + 0.043), bevel=0.004)
    # the seawall: a walk round the front, where 团子 keeps to the hour while the table turns
    poly([*arc(1.755, 199, 341, 80), *arc(1.475, 341, 199, 80)], 0.012, path, (0, 0, W + 0.046), bevel=0.004)
    for i in range(48):
        a = math.radians(201 + 138 * i / 47)
        box((1.615 * math.cos(a), 1.615 * math.sin(a), W + 0.056), (0.050, 0.010, 0.004), mat("#f0b978", 0.7), bevel=0.0015, rot=(0, 0, math.degrees(a) + 90))
    # ---- the mountains: Cypress, Hollyburn, the Lions, Grouse, Seymour; low hills at the ends
    for i, (x, y, r, h, seed, line) in enumerate((
        (-1.40, 0.98, 0.42, 0.36, 3, 0.74), (-1.04, 1.34, 0.56, 0.64, 5, 0.58), (-0.58, 1.50, 0.50, 0.84, 8, 0.50),
        (-0.19, 1.58, 0.40, 1.04, 11, 0.42), (0.14, 1.60, 0.40, 0.96, 14, 0.44), (0.58, 1.48, 0.58, 0.82, 21, 0.50),
        (1.08, 1.28, 0.54, 0.62, 25, 0.60), (1.44, 0.86, 0.42, 0.36, 31, 0.76), (-1.66, 0.40, 0.17, 0.17, 41, 1.2), (1.66, 0.44, 0.22, 0.18, 43, 1.2))):
        peak(x, y, r, h, seed, mix("#5a67c2", "#4a55a8", (i % 3) / 2), line=line)
    # Grouse at night: the lamps of the ski runs, standing on the snow
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for i in range(11):
        t = i / 10
        x, y = 0.50 + 0.15 * math.sin(t * 5.2) * (1 - 0.5 * t), 0.98 + 0.44 * t
        hit, at, *_ = bpy.context.scene.ray_cast(deps, Vector((x, y, 3)), Vector((0, 0, -1)))
        if hit:
            ball((at.x, at.y - 0.008, at.z + 0.010), 0.0105, lit("slope", "#fff6d8", "#8e97dd", 1.4), n=8)
    # the forest and the houses at their feet
    for i in range(70):
        a = math.radians(rnd.uniform(6, 158))
        r = rnd.uniform(1.16, 1.50)
        x, y = r * math.cos(a), r * math.sin(a)
        if y > 0.94 or abs(x) > 1.12:
            pine((x, y, L), rnd.uniform(0.12, 0.19), "#2b8a6c" if i % 3 else "#3b9d6a", seed=i)
    for x, y, rot in ((-0.46, 1.17, 8), (-0.26, 1.15, -6), (-0.04, 1.14, 4), (0.20, 1.15, 10), (0.44, 1.16, -8), (0.70, 1.13, 6), (0.92, 1.08, 14)):
        house(rnd, x, y, 0.92, rot)
    for x, y in ((-1.62, 0.18), (-1.70, 0.24), (-1.60, 0.52)):
        pine((x, y, L), 0.16, "#2b8a6c", seed=int(abs(x) * 100))
    # ---- Stanley Park and the bridge over to the west shore
    for i in range(44):
        a, r = rnd.uniform(0, 2 * math.pi), math.sqrt(rnd.random())
        x, y = -0.76 + 0.25 * r * math.cos(a), 0.33 + 0.24 * r * math.sin(a)
        pine((x, y, L + 0.012), rnd.uniform(0.15, 0.27), "#1f8a63" if i % 4 else "#2fa06a", seed=100 + i)
    lions_gate((-0.98, 0.40), (-1.60, 0.33))
    for k, (x, col) in enumerate(((-0.62, "#e4576b"), (-0.545, "#2fa58b"))):
        for j in range(4):
            cyl((x, 0.005 - 0.05 * k, L + 0.046 * j), 0.018, 0.046, mat([col, "#ffcf4a", "#ffffff", "#2b3f8f"][j], 0.5), bevel=0.006, n=14)
        box((x, 0.005 - 0.05 * k, L + 0.142), (0.085, 0.012, 0.022), mat("#2b3f8f", 0.5), bevel=0.005)
    # ---- downtown: glass and white, higher in the middle
    P = ["#dfeafc", "#bcd6f6", "#9fc4ef", "#d5e2f8", "#8fb8ea", "#eef2fd", "#b3cff4"]
    towers = ((-0.40, 0.24, 0.16, 0.15, 0.50, 14, "garden"), (-0.27, 0.38, 0.16, 0.16, 0.70, 10, "mast"), (-0.20, 0.12, 0.17, 0.15, 0.56, 14, None), (-0.08, 0.30, 0.17, 0.16, 0.90, 6, "slope"),
              (0.03, 0.06, 0.16, 0.16, 0.72, 10, "garden"), (0.10, 0.42, 0.17, 0.15, 0.78, 0, "mast"), (0.22, 0.16, 0.16, 0.15, 0.84, 8, "box"),
              (0.46, 0.10, 0.15, 0.14, 0.54, 8, "garden"), (-0.28, -0.08, 0.15, 0.14, 0.40, 18, "garden"), (-0.06, -0.16, 0.15, 0.14, 0.46, 12, "box"),
              (0.13, -0.18, 0.13, 0.13, 0.36, 8, "garden"), (-0.46, 0.02, 0.13, 0.13, 0.32, 22, "box"))
    for i, (x, y, w, d, h, rot, top) in enumerate(towers):
        tower(rnd, x, y, w, d, h, P[i % len(P)], rot, top=top)
    big_w(-0.20, 0.12, L + 0.56)
    harbour_centre(0.35, 0.37)
    canada_place(0.92, 0.44, 24)
    plane(1.22, 0.20, W)
    bc_place(0.42, -0.30)
    science_world(1.16, -0.46)
    line = [(-0.90, 0.06), (-0.64, -0.16), (-0.34, -0.28), (-0.06, -0.38), (0.12, -0.60), (0.40, -0.74), (0.72, -0.80), (1.06, -0.86), (1.36, -0.78), (1.60, -0.62)]
    MOVES["train"] = skytrain(line)
    station(1.60, -0.62, 40)
    gate(0.82, 0.05, 8, 1.34)
    aquabus(0.02, -0.665, 6)
    steam_clock(-0.545, -0.155)
    for x, y in ((-0.40, -0.20), (-0.16, -0.30), (0.66, 0.20), (0.62, 0.34)):
        tree(rnd, x, y, 1.0)
    # ---- on the water
    orca(-1.10, -0.26, 200, 1.0)
    sailboat(-1.34, -0.10, 24, k=1.15)
    sailboat(-0.84, -0.46, -18, "#ffffff", "#5b6fd0", 1.0)
    # ---- the south side: Kits, the market, the rink
    for x, y, rot in ((-1.34, -0.92, -34), (-1.16, -1.16, -28), (-0.94, -1.34, -20), (1.30, -1.02, 34), (1.10, -1.22, 26)):
        house(rnd, x, y, 1.15, rot)
    for x, y in ((-1.44, -0.80), (-1.08, -1.02), (-0.80, -1.16), (-0.74, -1.40), (1.20, -0.90), (1.44, -0.84), (0.94, -1.34), (0.88, -1.02), (-0.62, -0.84)):
        tree(rnd, x, y, 1.25)
    for x, y, rot in ((-1.36, -0.70, 20), (-1.16, -0.78, 8), (-0.98, -0.90, -30)):
        cyl((x, y, L + 0.012), 0.016, 0.13, mat("#a8745a", 0.8), bevel=0.004, n=12, rot=(0, 90, rot))
    market(rnd, -0.36, -1.02, 4)
    MOVES["skaters"] = rink(0.30, -1.12)
    lit_tree(rnd, 0.64, -1.10, 0.38)
    MOVES["bus"] = seabus()
    flush()
    # lamps inside it, for the night: what the windows and the bulbs throw on things round them
    for loc, col, w, s in (((0.0, -0.10, 0.80), "#ffb45e", 4.0, 0.25), ((0.42, -0.70, 0.62), "#5fe0ff", 2.6, 0.2), ((-0.36, -1.22, 0.60), "#ffb45e", 2.6, 0.15), ((0.30, -1.20, 0.64), "#bfe6ff", 1.6, 0.12), ((0.66, -1.20, 0.62), "#ff9ac8", 1.4, 0.1), ((1.16, -0.80, 0.72), "#ff8fd0", 2.4, 0.2), ((0.92, 0.32, 0.80), "#dfe8ff", 2.0, 0.2), ((-1.28, 0.24, 0.66), "#ffe6b0", 1.6, 0.15), ((0.30, 1.04, 0.56), "#ffb45e", 2.0, 0.2), ((-0.40, 1.04, 0.56), "#ffb45e", 1.6, 0.2)):
        lamp(loc, col, w, s)
    return kit.ROOT
