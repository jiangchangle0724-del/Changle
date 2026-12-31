"""Christmas (docs/ART.md, xmas): the lazy Susan laid for it, the greenery and lights along the top of every page, snow
on the edges of things, and what the big screen's room puts up. site/src/styles/xmas.css hangs it all.

    python xmas.py table garland snow        these; `all`: every one
    python xmas.py jar                       the wish page's jar on that table (wishjar.py; its stars' places first: draw.py's head says how); jar:scene: one of its three
    python xmas.py room room-dusk room-day   the big screen's room (tv_room.py), dressed; balls: what hangs before its window
    python xmas.py --draft table             half the size and quick, into scripts/art/out only

A minute or two each on two cores; the big screen's room (tv_room.py with `fest`) five."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image, ImageFilter
from kit import *

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/xmas/v1")
RED, PINE, SNOW, GOLD = "#d3122f", "#0e6b45", "#f6fbff", "#ffc24a"


# ---------------------------------------------------------------- greenery
def sprig(name, green, tips=None, n=64, L=0.17, r=0.0075, seed=1):
    """one twig of fir along +X, its needles all round it: a mesh to be used again and again"""
    rnd = random.Random(seed); vs, fs, mi = [], [], []
    def needle(p, d, l, w, k):
        d = d.normalized(); a = d.orthogonal().normalized(); b = d.cross(a); base = len(vs)
        rings = ((0.0, 0.55), (0.35, 1.0), (0.75, 0.75), (1.0, 0.12)); m = 5
        for t, s in rings:
            for i in range(m):
                q = 2 * math.pi * i / m; vs.append(p + d * (l * t) + (a * math.cos(q) + b * math.sin(q)) * (w * s))
        for j in range(len(rings) - 1):
            for i in range(m):
                x, y = base + j * m + i, base + j * m + (i + 1) % m
                fs.append((x, y, y + m, x + m)); mi.append(k if j < 2 or tips is None else 1)
        fs.append(tuple(base + (len(rings) - 1) * m + i for i in range(m))); mi.append(k if tips is None else 1)
    for i in range(n):
        t = i / n; q = i * 2.39996 + rnd.uniform(-0.3, 0.3); out = Vector((0, math.cos(q), math.sin(q)))
        lean = 0.75 + 0.55 * t; l = L * (0.80 + 0.3 * rnd.random()) * (1.0 - 0.35 * t)
        needle(Vector((t * 0.26, 0, 0)), Vector((lean, 0, 0)) + out, l, r, 0)
    needle(Vector((0.24, 0, 0)), Vector((1, 0, 0)), L * 0.7, r, 0)
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); me.materials.append(green)
    if tips: me.materials.append(tips)
    for p, k in zip(me.polygons, mi): p.material_index = k; p.use_smooth = True
    me.update(); return me


def greens(frost=True):
    """a few twigs in slightly different greens, some with snow on their tips"""
    a = mat("fir1", "#12834f", rough=0.42, coat=0.35, sss=0.05); b = mat("fir2", "#0b5f3d", rough=0.46, coat=0.3, sss=0.05); c = mat("fir3", "#2f9d5a", rough=0.42, coat=0.35, sss=0.05)
    w = mat("frost", "#eaf7ff", rough=0.6, coat=0.1, sss=0.2)
    return [sprig("s1", a, None, seed=1), sprig("s2", b, None, seed=2), sprig("s3", c, None, seed=3), sprig("s4", a, w if frost else None, seed=4), sprig("s5", b, w if frost else None, seed=5)]


def put(me, loc, along, spin, k=1.0):
    o = bpy.data.objects.new("sprig", me); bpy.context.collection.objects.link(o); o.location = loc
    q = Vector(along).to_track_quat("X", "Z"); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = q @ Euler((spin, 0, 0)).to_quaternion(); o.scale = (k,) * 3; return o


def rope(path, sprigs, count, k=1.0, fan=0.75, seed=3, lift=None):
    """greenery wound along a path (a function of 0..1 giving a point): twigs that lean out all round it, tips along it"""
    rnd = random.Random(seed)
    for i in range(count):
        t = (i + 0.5) / count; p, q = Vector(path(t)), Vector(path(min(1, t + 0.004))); d = (q - p).normalized() if t < 0.996 else (p - Vector(path(t - 0.004))).normalized()
        if rnd.random() < 0.5: d = -d
        a = d.orthogonal().normalized(); b = d.cross(a); w = rnd.uniform(0, 2 * math.pi); out = a * math.cos(w) + b * math.sin(w)
        if lift: out = lift(out)
        put(rnd.choice(sprigs), p + out * 0.015 * k, d + out * rnd.uniform(0.15, fan), rnd.uniform(0, 6.28), k * rnd.uniform(0.8, 1.15))


def bauble(loc, r, color, cap=True, up=(0, 0, 1), rough=0.09, metal=0.0):
    m = mat("bb" + color, color, rough=rough, coat=1.0, sss=0.0, metal=metal, spec=0.6); ball(r, loc, m=m, seg=40)
    if cap:
        u = Vector(up).normalized(); g = mat("bcap", "gold", rough=0.25, metal=0.9, coat=0.4, sss=0); o = cyl(r * 0.26, r * 0.30, tuple(Vector(loc) + u * r * 1.06), b=r * 0.05, m=g, v=24); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = u.to_track_quat("Z", "Y")


def bow(loc, k=1.0, color=RED, rot=(0, 0, 0)):
    """a velvet bow, facing -Y"""
    with Collect() as c:
        v = mat("bow", color, rough=0.45, coat=0.25, sss=0.05, spec=0.4); v.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = 0.6
        for s in (-1, 1):
            loop = [(0, 0, 0), (s * 0.20, -0.05, 0.13), (s * 0.40, -0.03, 0.10), (s * 0.42, 0.0, -0.05), (s * 0.24, 0.02, -0.08), (0, 0, 0)]
            ribbon(loop, 0.085, v)
            ribbon([(0, 0.01, 0), (s * 0.09, 0.0, -0.18), (s * 0.13, -0.02, -0.36), (s * 0.20, 0.0, -0.50)], 0.07, v)
        ball(0.075, (0, -0.045, 0.0), (1.05, 0.8, 0.95), v, 24)
    return group(c.objs, loc, rot, k)


def ribbon(pts, half, m, thick=0.012):
    """a flat band along a smooth line, its width across Y"""
    cu = bpy.data.curves.new("rib", "CURVE"); cu.dimensions = "3D"; cu.resolution_u = 16
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for p, q in zip(sp.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
    prof = bpy.data.curves.new("ribp", "CURVE"); prof.dimensions = "2D"; ps = prof.splines.new("POLY"); ring = rrect(thick * 2, half * 2, thick * 0.9, 3); ps.points.add(len(ring) - 1)
    for p, q in zip(ps.points, ring): p.co = (q[0], q[1], 0, 1)
    ps.use_cyclic_u = True; po = bpy.data.objects.new("ribp", prof); bpy.context.collection.objects.link(po); po.hide_render = True
    cu.bevel_mode = "OBJECT"; cu.bevel_object = po; cu.use_fill_caps = True; cu.twist_mode = "Z_UP"
    o = bpy.data.objects.new("rib", cu); bpy.context.collection.objects.link(o); cu.materials.append(m); return o


# ---------------------------------------------------------------- the table
def fir_disc(RD, green="#007f56"):
    """table.py's disc, in fir-green lacquer with a gold lip"""
    lac = mat("lacquer", green, rough=0.44, coat=1.0, sss=0, spec=0.35); lac.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.34
    side = mat("side", "#0a3a2a", rough=0.25, coat=1.0, sss=0); gold = mat("lip", "gold", rough=0.2, metal=0.9, coat=0.5, sss=0)
    lathe(round_profile([(0, -0.02), (RD - 0.03, -0.02), (RD - 0.03, 0.0), (0, 0.0)], 0.005), lac, 256)
    lathe(round_profile([(RD - 0.04, 0.0), (RD + 0.0, 0.03), (RD + 0.055, 0.0), (RD + 0.05, -0.06), (RD - 0.02, -0.07)], 0.02), gold, 256)
    lathe(round_profile([(RD + 0.03, -0.05), (RD + 0.05, -0.08), (RD + 0.01, -0.135), (RD - 0.2, -0.17), (0, -0.17), (0, -0.05)], 0.04), side, 256)
    return gold


def edging(RD, twigs, n):
    """fir round the disc's edge, under the lip, with glass balls and small lights in it, `n` of them; gives where the lights are"""
    g = greens(); R = RD + 0.045
    rope(lambda t: (R * math.sin(2 * math.pi * t), -R * math.cos(2 * math.pi * t), -0.085), g, twigs, 0.44, fan=0.72, seed=11, lift=lambda o: Vector((o.x, o.y, max(-0.55, min(o.z, 0.25)))))
    cols = ["#e01a35", "#ffc24a", "#e01a35", "#f4f6ff", "#ffc24a"]
    bulb = mat("bulb", "#ffc46a", rough=0.3, coat=0.6, sss=0, emit=3.2); lit = []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n; r = R + 0.050 + 0.010 * math.sin(i * 2.4); z = -0.075 - 0.018 * (i % 3)
        p = (r * math.sin(a), -r * math.cos(a), z)
        if i % 2: lit.append((p, ball(0.017, p, m=bulb, seg=16)))
        else: bauble(p, 0.040 if i % 4 else 0.034, cols[(i // 2) % 5], cap=False, metal=0.35 if cols[(i // 2) % 5] == "#ffc24a" else 0)
    return lit


def table_top(png, px, samples):
    """table.py's disc in fir-green lacquer, greenery and lights hung round its edge; the same eye, the same frame"""
    import table as T
    RD = T.RD; s = reset(); room("#0a1d18", "#96967c")
    studio(rimA="#ff4a3a", rimB="#ffcf86", key=58, rim=120)
    light("AREA", (0, 3.4, 4.6), (0, 0.2, 0), 34, "#ffe9c4", 4.5, 2.2)
    light("AREA", (0, -5.2, 0.5), (0, -1.4, -0.1), 60, "#fff0d8", 5.0, 1.0)      # on the greenery at the front
    gold = fir_disc(RD)
    # the step the mascot stands on: a round box, wrapped
    red = mat("wrap", "#c41230", rough=0.3, coat=1, sss=0.05); lathe(round_profile([(0, 0), (0.30, 0), (0.305, 0.03), (0.295, 0.085), (0, 0.09)], 0.02), red, 128)
    torus(0.300, 0.017, (0, 0, 0.066), m=gold)
    edging(RD, 330 if px > 700 else 170, 44)
    P, W, H = 2.8, 3.64, 2.72      # (table.py's eye and middle, a wider picture: room for what hangs round the edge)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(35); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * P; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * P / W; mid = 0.46
    c.shift_y = -mid / W; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * H / W); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- the wish jar (wishjar.py), on the same table
#: its table, a little smaller than the everyday one's 1.30: what hangs round the edge stays on a phone's screen
JAR_TABLE = 1.25


def swirled(rows, mats, arms, twist, steps):
    """a surface given as rows of points, each a function of an angle, in stripes that wind round it: `twist` says how
    far each row is turned, and the mesh turns with it, so a stripe has a clean edge"""
    me = bpy.data.meshes.new("swirl"); vs, fs, mi = [], [], []; n = len(rows)
    for s in range(steps):
        for j, row in enumerate(rows): vs.append(tuple(row(2 * math.pi * s / steps + twist[j])))
    for s in range(steps):
        t = (s + 1) % steps
        for j in range(n - 1): fs.append((s * n + j, t * n + j, t * n + j + 1, s * n + j + 1)); mi.append(int(s * arms * 2 / steps) % 2)
    me.from_pydata(vs, [], fs)
    for m in mats: me.materials.append(m)
    for p, k in zip(me.polygons, mi): p.material_index = k; p.use_smooth = True
    me.update(); o = bpy.data.objects.new("swirl", me); bpy.context.collection.objects.link(o)
    w = o.modifiers.new("weld", "WELD"); w.merge_threshold = 0.0004; return o


def sugar(): return mat("sugar", "#fff3ec", rough=0.2, coat=1, sss=0.12), mat("syrup", RED, rough=0.18, coat=1, sss=0.05)


def mint(loc, rot):
    """the jar's lid, as a peppermint (wishjar.lid's outline)"""
    import wishjar as W
    with Collect() as c:
        line = [(max(r, 0.0002), z) for r, z in round_profile([(0, 0.20), (0.16, 0.199), (0.32, 0.194), (0.46, 0.185), (0.515, 0.13), (0.515, 0.03), (0.47, 0.0), (0, 0.0)], 0.05)]
        swirled([(lambda a, r=r, z=z: (r * math.cos(a), r * math.sin(a), z)) for r, z in line], sugar(), 7, [1.5 * (1 - min(1, r / 0.5)) if z > 0.1 else 0 for r, z in line], 7 * 2 * 20)
        torus(0.515, 0.014, (0, 0, 0.045), m=mat("lidg", "gold", rough=0.2, metal=0.85, coat=0.5, sss=0))
        o = W.paper_star(0.22, 0.12, mat("lids", "#ffd93b", rough=0.22, coat=1, emit=0.12)); o.location = (0, 0, 0.195)
    return group(c.objs, loc, rot)


def cane(loc, rot, k=1.0, r=0.034):
    """a candy cane, lying down"""
    path = [Vector((0, -0.25 + 0.36 * i / 24, 0)) for i in range(25)] + [Vector((0.095 - 0.095 * math.cos(math.radians(q)), 0.11 + 0.095 * math.sin(math.radians(q)), 0)) for q in range(9, 200, 9)]
    far, along = 0.0, []
    for i, p in enumerate(path): far += (p - path[i - 1]).length if i else 0; along.append(far)
    rows, twist = [], []
    def ring(p, d, w): side = Vector((d.y, -d.x, 0)); return lambda a: p + side * (w * math.cos(a)) + Vector((0, 0, w * math.sin(a)))
    for i, p in enumerate(path):
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        if i == 0:      # (round ends)
            for q in (88, 65, 40, 18): rows.append(ring(p - d * r * math.sin(math.radians(q)), d, r * math.cos(math.radians(q)))); twist.append(0)
        rows.append(ring(p, d, r)); twist.append(along[i] * 26)
        if i == len(path) - 1:
            for q in (18, 40, 65, 88): rows.append(ring(p + d * r * math.sin(math.radians(q)), d, r * math.cos(math.radians(q)))); twist.append(along[i] * 26)
    with Collect() as c: swirled(rows, sugar(), 2, twist, 48)
    return group(c.objs, loc, rot, k)


def flakes(r, n, size, gold, but=(), w=0.0042):
    """gold snowflakes let into the lacquer, `n` places on a ring, `but` those where something lies"""
    for i in set(range(n)) - set(but):
        a = 2 * math.pi * (i + 0.5) / n; mid = Vector((r * math.sin(a), -r * math.cos(a), 0.0015))
        for j in range(6):
            b = a + math.pi / 3 * j; d = Vector((math.sin(b), -math.cos(b), 0)); capsule(tuple(mid), tuple(mid + d * size), w, gold)
            for at, l in ((0.45, 0.34), (0.74, 0.24)):
                for q in (-1, 1): e = b + q * math.radians(56); capsule(tuple(mid + d * size * at), tuple(mid + d * size * at + Vector((math.sin(e), -math.cos(e), 0)) * size * l), w * 0.85, gold)


def necktie(front):
    """a red velvet ribbon round the jar's neck, the half of it that is behind the stars or the half before them, with its bow"""
    import wishjar as W
    v = mat("velvet", RED, rough=0.45, coat=0.25, sss=0.05, spec=0.4); v.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = 0.6
    a = 0.44 + W.WALL + 0.004
    W.half(round_profile([(a, 1.200), (a + 0.016, 1.200), (a + 0.016, 1.285), (a, 1.285)], 0.006), v, front)
    if not front: return
    bow((0, -a - 0.045, 1.245), 0.66, RED)
    ball(0.050, (0, -a - 0.112, 1.240), m=mat("bell", "gold", rough=0.16, metal=0.9, coat=0.6, sss=0), seg=40)


def jar_table(px):
    """the wish jar's table, and what lies on it round the jar; gives its lights"""
    import wishjar as W
    gold = fir_disc(JAR_TABLE, "#00694a"); lit = edging(JAR_TABLE, 290 if px > 700 else 160, 38)
    torus(0.79, 0.005, (0, 0, 0.002), m=gold); torus(1.115, 0.0045, (0, 0, 0.002), m=gold); flakes(0.952, 11, 0.105, gold, but=(0, 10))
    for i in range(44):
        a = 2 * math.pi * (i + 0.5) / 44; ball(0.0105 if i % 4 else 0.0155, (1.165 * math.cos(a), 1.165 * math.sin(a), 0.005), (1, 1, 0.7), mat("dot" + str(i % 4), "#ffd27a", rough=0.3, coat=0.4, emit=2.2), 14)
    lamp = light("POINT", (0, 0, 0.42), (0, 0, 0), 8, "#ffe0a8"); lamp.data.shadow_soft_size = 0.42; lamp.visible_glossy = False; lamp.visible_transmission = False
    mint((-0.78, 0.26, 0.02), (0, 3, 24))
    cane((-0.37, -0.86, 0.039), (0, 0, 62), 1.15)
    bauble((0.27, -0.95, 0.078), 0.078, "#ffc24a", up=(0.75, -0.35, 0.45), metal=0.45); bauble((0.49, -0.85, 0.092), 0.092, "#e01a35", up=(-0.35, 0.5, 0.75))
    return lit


def aglow(png, lit, far=0.085, much=0.62):
    """the lights nothing stands in front of, each in a glow of its own (light added, as in bloom)"""
    from bpy_extras.object_utils import world_to_camera_view as seen
    s = bpy.context.scene; deps = bpy.context.evaluated_depsgraph_get(); eye = s.camera.matrix_world.translation
    im = Image.open(png).convert("RGBA"); a = np.asarray(im).astype(np.float32) / 255; w, h = im.size; Y, X = np.mgrid[0:h, 0:w]; warm = np.array(srgb("#ffcf86")[:3]) ** (1 / 2.2)
    black, al = a[..., :3] * a[..., 3:], a[..., 3]
    for p, o in lit:
        d = (Vector(p) - eye).normalized(); hit = s.ray_cast(deps, eye, d)
        if not hit[0] or hit[4].name != o.name: continue
        q = seen(s, s.camera, Vector(p)); r = np.hypot(X - q.x * w, Y - (1 - q.y) * h) / (far * w / 3.74); g = (much * np.clip(1 - r, 0, 1) ** 2.4)[..., None] * warm
        black = 1 - (1 - black) * (1 - g); al = np.maximum(al, g.max(-1))
    keep = np.where(al[..., None] > 1e-4, black / np.maximum(al[..., None], 1e-4), 0); Image.fromarray((np.dstack([np.clip(keep, 0, 1), al]) * 255).round().astype("uint8"), "RGBA").save(png)


def wish_jar(part, png, px, samples):
    """`scene`, `front`, `pile`: what each of them is, wishjar.py says"""
    import json, wishjar as W
    reset(); room("#0a1d18", "#96967c"); studio(rimA="#ff4a3a", rimB="#ffcf86", key=165, rim=250); W.strips(); lit = []
    light("AREA", (0, 3.6, 4.4), (0, 0.2, 0), 36, "#ffe9c4", 4.5, 2.2); light("AREA", (0, -5.2, 0.5), (0, -1.2, -0.1), 55, "#fff0d8", 5.0, 1.0)
    if part != "front": lit = jar_table(px); necktie(False); W.half(W.walls(), W.glass(), False)
    f = W.half(W.walls(), W.glass("glassf"), True); f.visible_camera = part != "scene"
    if part != "scene": necktie(True)
    if part == "pile": W.heap(json.load(open(f"{OUT}/wishpile.json")))
    W.eye(px); W.shoot(png, samples)
    if lit: aglow(png, lit)


# ---------------------------------------------------------------- the garland along the top of the page
UNIT, SAG, TALL = 4.0, 0.62, 1.52        # one swag is this wide, hangs this far; the picture is this high

def swag(t):
    x = (t - 0.5) * UNIT; k = math.cosh(1) - 1
    return (x, 0, -SAG * (1 - (math.cosh(2 * x / UNIT) - 1) / k))

LAMPS = [0.055, 0.135, 0.215, 0.295, 0.375, 0.455, 0.545, 0.625, 0.705, 0.785, 0.865, 0.945]
LAMP_COLORS = ["#ffd27a", "#ff5a4a", "#ffd27a", "#5fe39a"]

def garland(png, part, px, samples):
    """`green`: the fir, the baubles and the bows, bulbs unlit; `a`, `b`: every other bulb, lit, on nothing"""
    s = reset(); dark = part != "green"
    if dark: s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    else:
        light("AREA", (-2.5, -5.0, 4.5), (0, 0, -0.4), 330, "#fff1dd", 3.0); light("AREA", (3.5, -4.0, 1.0), (0, 0, -0.4), 90, "#cfe0ff", 3.0)
        light("AREA", (0, 2.4, 3.2), (0, 0, -0.3), 260, "#ffd9a0", 6.0, 1.5)
    g = None if dark else greens()
    for u in (-1, 0, 1):
        off = Vector((u * UNIT, 0, 0))
        if not dark:
            rope(lambda t: Vector(swag(t)) + off, g, 150, 1.0, fan=0.85, seed=7)
            for i, (t, dz, r, col) in enumerate(((0.17, -0.27, 0.115, "#e01a35"), (0.33, -0.30, 0.095, "#ffc24a"), (0.50, -0.31, 0.135, "#e01a35"), (0.67, -0.30, 0.095, "#f4f6ff"), (0.83, -0.27, 0.115, "#ffc24a"))):
                p = Vector(swag(t)) + off + Vector((0, -0.14, dz)); bauble(tuple(p), r, col, metal=0.35 if col == "#ffc24a" else 0)
                capsule(tuple(p + Vector((0, 0.02, r * 1.2))), tuple(Vector(swag(t)) + off), 0.006, mat("wire", "#0b3a28", rough=0.6, coat=0, sss=0))
            bow((off.x - UNIT / 2, -0.24, -0.02), 1.0); bow((off.x + UNIT / 2, -0.24, -0.02), 1.0) if u == 1 else None
        for i, t in enumerate(LAMPS):
            p = Vector(swag(t)) + off + Vector((0, -0.23, 0.10 if i % 2 else -0.13)); lit = dark and (i % 2 == 0) == (part == "a")
            if dark and not lit: continue
            col = LAMP_COLORS[i % 4]; ball(0.047, tuple(p), (1, 1, 1.25), mat("l%d%d" % (u, i), col, rough=0.2, coat=1, sss=0, emit=1.6 if lit else 0.25), 20)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); o.location = (0, -12, 0.30 - TALL / 2); o.rotation_euler = (math.radians(90), 0, 0)
    c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = UNIT; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * TALL / UNIT); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def snow_strip(png, px, samples):
    """a run of snow lying on an edge, seen from the front: soft heaps, a few drips. The middle third repeats (the page
    stretches it: border-image in skin/xmas.css), the ends thin out"""
    s = reset(); room("#5a7ea8", "#ffffff")
    light("AREA", (-2.0, -5.0, 4.0), (0, 0, 0), 300, "#ffffff", 3.0); light("AREA", (3.0, -4.0, -1.5), (0, 0, 0), 60, "#8fc4ff", 3.0); light("AREA", (0, 1.5, 4.0), (0, 0, 0), 160, "#ffffff", 6.0, 1.0)
    w = mat("snow", SNOW, rough=0.62, coat=0.12, sss=0.35, spec=0.3); per = 2.0
    def heap(x):            # the top, one period of it the same as the next
        return 0.135 + 0.040 * math.sin(2 * math.pi * x / per) + 0.028 * math.sin(4 * math.pi * x / per + 1.1) + 0.018 * math.sin(6 * math.pi * x / per + 2.3)
    drips = ((-0.80, 0.10, 0.125), (-0.47, 0.03, 0.10), (-0.14, 0.15, 0.135), (0.24, 0.03, 0.105), (0.56, 0.11, 0.13), (0.86, 0.02, 0.09))
    n = 420; X = 3.0
    from skimage import measure
    dx = 0.0125; gx = np.arange(-X - 0.1, X + 0.1, dx); gy = np.arange(-0.24, 0.24, dx); gz = np.arange(-0.40, 0.36, dx)
    A, B, C = np.meshgrid(gx, gy, gz, indexing="ij"); top = np.vectorize(heap)(gx)[:, None, None]
    end = np.clip((X - np.abs(gx)) / 0.55, 0, 1)[:, None, None]; end = np.sqrt(np.maximum(1e-4, 1 - (1 - end) ** 2)); top = top * end
    d = np.sqrt((B / 0.13) ** 2 + ((C - 0.02) / np.maximum(0.03, np.where(C > 0.02, top, 0.055 * end + 0.01))) ** 2) - 1; d = d * 0.06
    d = np.where(np.abs(A) > X, 1.0, d)
    for u in (-2, -1, 0, 1, 2):
        for x, l, r in drips:
            q = x + u * per
            if abs(q) > X - 0.35: continue
            z = np.clip(C, -l, 0.02); e = np.sqrt((A - q) ** 2 + (B + 0.05) ** 2 + (C - z) ** 2) - r * (0.72 + 0.28 * np.clip((z + l) / (l + 0.02), 0, 1))
            h = np.clip(0.5 + 0.5 * (e - d) / 0.09, 0, 1); d = e * (1 - h) + d * h - 0.09 * h * (1 - h)
    v, f, _, _ = measure.marching_cubes(d, 0, spacing=(dx,) * 3); v += np.array([gx[0], gy[0], gz[0]])
    me = bpy.data.meshes.new("snow"); me.from_pydata([tuple(p) for p in v.tolist()], [], [tuple(t[::-1]) for t in f.tolist()]); me.update(); o = bpy.data.objects.new("snow", me); bpy.context.collection.objects.link(o); smooth(o); give(o, w)
    c = bpy.data.cameras.new("c"); q = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(q); q.location = (0, -10, 0); q.rotation_euler = (math.radians(90), 0, 0); c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 6.0; s.camera = q
    s.render.resolution_x = px; s.render.resolution_y = round(px * 0.72 / 6.0); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def inlay():
    """what turns on the table's top (inlay.py's, seen from straight above, 1 unit = R): gold rings, a snowflake
    round the hub and one between every two dishes"""
    RD = 1.42; P = lambda r, a: f"{r*math.sin(a):.4f},{-r*math.cos(a):.4f}"
    g = ['<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1.42"><stop offset="0" stop-color="#fff0c4"/><stop offset=".45" stop-color="#ffd27a"/><stop offset="1" stop-color="#ffbf55"/></radialGradient></defs>']
    ring = lambda r, w, o=1: g.append(f'<circle r="{r}" fill="none" stroke="url(#g)" stroke-width="{w}" opacity="{o}"/>')
    ring(1.225, .012); ring(1.195, .004, .8); ring(.345, .007)
    for i in range(70): a = 2 * math.pi * i / 70; g.append(f'<circle cx="{1.168*math.sin(a):.4f}" cy="{-1.168*math.cos(a):.4f}" r="{.0085 if i % 5 else .015}" fill="url(#g)" opacity=".9"/>')
    def flake(x, y, r, w, turn=0.0, arms=6, twigs=((.42, .30), (.66, .24), (.86, .12)), heart=True):
        out = []
        for k in range(arms):
            a = turn + 2 * math.pi * k / arms; ux, uy = math.sin(a), -math.cos(a); out.append(f"M{x:.4f} {y:.4f}L{x+ux*r:.4f} {y+uy*r:.4f}")
            for at, l in twigs:
                for sgn in (-1, 1):
                    b = a + sgn * math.radians(56); out.append(f"M{x+ux*r*at:.4f} {y+uy*r*at:.4f}L{x+ux*r*at+math.sin(b)*r*l:.4f} {y+uy*r*at-math.cos(b)*r*l:.4f}")
        g.append(f'<path d="{"".join(out)}" fill="none" stroke="url(#g)" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')
        for k in range(arms): a = turn + 2 * math.pi * k / arms; g.append(f'<circle cx="{x+math.sin(a)*r*1.07:.4f}" cy="{y-math.cos(a)*r*1.07:.4f}" r="{w*1.25:.4f}" fill="url(#g)"/>')
    # the large one lies round the hub: only its arms show, past the step the mascot stands on
    for k in range(14):
        a = 2 * math.pi * k / 14; big = k % 2 == 0; end = .82 if big else .60
        g.append(f'<path d="M{P(.37, a)}L{P(end, a)}" stroke="url(#g)" stroke-width="{.012 if big else .007}" stroke-linecap="round"/>')
        for at, l in (((.47, .10), (.58, .13), (.69, .09)) if big else ((.46, .055), (.53, .05))):
            for sgn in (-1, 1):
                b = a + sgn * math.radians(52); x, y = at * math.sin(a), -at * math.cos(a); g.append(f'<path d="M{x:.4f} {y:.4f}L{x+math.sin(b)*l:.4f} {y-math.cos(b)*l:.4f}" stroke="url(#g)" stroke-width="{.010 if big else .006}" stroke-linecap="round"/>')
        g.append(f'<circle cx="{(end+.025)*math.sin(a):.4f}" cy="{-(end+.025)*math.cos(a):.4f}" r="{.016 if big else .010}" fill="url(#g)"/>')
    for i in range(7):
        a = 2 * math.pi * (i + .5) / 7; flake(1.02 * math.sin(a), -1.02 * math.cos(a), .115, .0085, a)
    for i in range(14):
        a = 2 * math.pi * (i + .5) / 14; r = .90 if i % 2 else .885; g.append(f'<circle cx="{r*math.sin(a):.4f}" cy="{-r*math.cos(a):.4f}" r=".009" fill="url(#g)" opacity=".85"/>')
    os.makedirs(ART, exist_ok=True)
    with open(f"{ART}/inlay.svg", "w") as f: f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-RD} {-RD} {2*RD} {2*RD}" width="852" height="852">' + "".join(g) + "</svg>")


# ---------------------------------------------------------------- the big screen's room
def tree(loc, tall, wide, px, seed=21):
    """a fir by the window, dressed: lights, glass balls, beads wound round it, a star"""
    rnd = random.Random(seed); g = greens(); x0, y0, z0 = loc; n = 1500 if px > 1500 else 700
    cyl(0.07, tall * 0.5, (x0, y0, z0 + tall * 0.25), b=0.01, m=mat("trunk", "#5a3a22", rough=0.7, coat=0.1), v=24)
    at = lambda t: wide * (1 - t) ** 0.92 * (0.86 + 0.14 * math.cos(t * 7 * 2 * math.pi)) + 0.02      # tiers of branches
    for i in range(n):
        t = 1 - math.sqrt(1 - (i + rnd.random()) / n * 0.985); a = i * 2.39996 + rnd.uniform(-0.2, 0.2); r = at(t); out = Vector((math.cos(a), math.sin(a), 0)); z = z0 + tall * (0.12 + 0.86 * t); depth = rnd.uniform(0.45, 0.95)
        put(rnd.choice(g), Vector((x0, y0, z)) + out * r * depth, out + Vector((0, 0, rnd.uniform(-0.45, 0.10))), rnd.uniform(0, 6.28), 0.95 * rnd.uniform(0.75, 1.15) * (1 - 0.45 * t))
    cols = ["#e01a35", "#ffc24a", "#e01a35", "#f4f6ff", "#ffc24a", "#2aa66a"]
    for i in range(84):
        t = 1 - math.sqrt(1 - (i + 0.5) / 84 * 0.95); a = i * 2.39996 * 1.7; r = at(t) + 0.05; c = cols[i % 6]; bauble((x0 + r * math.cos(a), y0 + r * math.sin(a), z0 + tall * (0.10 + 0.84 * t)), 0.062 * (1 - 0.4 * t) * (1.2 if i % 4 == 0 else 0.9), c, cap=False, metal=0.4 if c == "#ffc24a" else 0)
    lamp = mat("tlamp", "#ffc46a", rough=0.3, coat=0.4, sss=0, emit=11)
    for i in range(190):
        t = 1 - math.sqrt(1 - (i + 0.5) / 190 * 0.97); a = i * 2.39996; r = at(t) + 0.045; ball(0.0205, (x0 + r * math.cos(a), y0 + r * math.sin(a), z0 + tall * (0.10 + 0.86 * t)), m=lamp, seg=12)
    gold = mat("beads", "gold", rough=0.2, metal=0.9, coat=0.5, sss=0)
    tube([(x0 + (at(t) + 0.05) * math.cos(t * 5.5 * 2 * math.pi), y0 + (at(t) + 0.05) * math.sin(t * 5.5 * 2 * math.pi), z0 + tall * (0.11 + 0.83 * t)) for t in [k / 260 for k in range(250)]], 0.012, gold)
    shape(star(0.21, 0.095), 0.07, 0.03, (x0, y0 - 0.05, z0 + tall * 1.0), (90, 0, 0), mat("star", "#ffc022", rough=0.18, coat=1, emit=1.5))


def dressed(px):
    """what Christmas puts in the room: the tree in the corner by the window, greenery along the back of the booth"""
    import tv_room as R
    def more():
        tree((-2.14, 1.62, R.FLOOR), 2.40, 0.80, px)
        g = greens(); a0, a1, rad = R.A0 + 1, R.A1 - 1, 2.262
        at = lambda t: (rad * math.sin(math.radians(a0 + (a1 - a0) * t)), R.SEAT_Y + rad * math.cos(math.radians(a0 + (a1 - a0) * t)), 0.385 + 0.012 * math.sin(t * 60))
        rope(at, g, 620 if px > 1500 else 330, 0.50, fan=0.8, seed=5, lift=lambda o: Vector((o.x, o.y, max(o.z, -0.35))))
        cols = ["#e01a35", "#ffc24a", "#f4f6ff", "#e01a35", "#ffc24a"]; lamp = mat("blamp", "#ffc46a", rough=0.3, coat=0.4, sss=0, emit=11)
        for i in range(64):
            t = (i + 0.5) / 64; p = Vector(at(t)); inward = (Vector((0, R.SEAT_Y, 0.385)) - p).normalized(); q = p + inward * 0.07 + Vector((0, 0, 0.02 - 0.045 * (i % 2)))
            if i % 2: ball(0.023, tuple(q), m=lamp, seg=12)
            else: bauble(tuple(q), 0.046, cols[(i // 2) % 5], cap=False, metal=0.4 if cols[(i // 2) % 5] == "#ffc24a" else 0)
        for t in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0):
            p = Vector(at(t)); a = a0 + (a1 - a0) * t; bow(tuple(p + (Vector((0, R.SEAT_Y, 0.385)) - p).normalized() * 0.12 + Vector((0, 0, 0.03))), 0.46, "#e2a83c", rot=(0, 0, -a))
    return more


def tv_room_fest(hour, draft):
    import tv_room as R
    from tv import city_with_sky
    end = "" if hour == "night" else f"-{hour}"; city = f"{OUT}/tv-city{end}.png"
    if not os.path.exists(city): Image.open(os.path.join(HERE, f"../../public/art/v1/tv/city-{hour}.webp")).convert("RGBA").save(city)      # (drawn before: tv.py)
    seen = f"{OUT}/xmas-seen-{hour}.png"; city_with_sky(hour).save(seen); px = 1080 if draft else 2160
    R.CLOTH.update(velvet=("#8c0f2a", "#ff8f9c"), curtain=("#0c4a34", "#9fe0bd"), rug="#0e3d2c", planks=("#43241a", "#361c14", "#170b08"))
    R.draw_room(f"{OUT}/xmas-room{end}.png", seen, px, 20 if draft else 34, hour, more=dressed(px))


def pack_room(hour, feast="xmas", floor=0.84):
    """as tv.py packs the everyday one: the velvet up a stop for a TV in a lit room, then the lamps' glow"""
    end = "" if hour == "night" else f"-{hour}"; im = Image.open(f"{OUT}/{feast}-room{end}.png").convert("RGBA")
    if im.width != 2160: im = im.resize((2160, 1220), Image.LANCZOS)
    r, g, b, a = im.split(); lift = [round(255 * min(1, (v / 255) ** 0.80 * (1.16 - 0.16 * v / 255))) for v in range(256)]; im = Image.merge("RGBA", (r.point(lift), g.point(lift), b.point(lift), a))
    im = bloom(im, 6, 20, (0.75, 0.42), floor); im.save(os.path.join(ART, f"room{end}.webp"), "WEBP", quality=82, alpha_quality=90, method=6); print("  ", f"room{end}", os.path.getsize(os.path.join(ART, f"room{end}.webp")) // 1024, "KB")


def ball_on_ribbon(png, color, px, samples):
    """a glass ball hung in front of the window, where a lantern hangs the rest of the year (tv_props.py: the same frame)"""
    s = reset(); room("#1a1030", "#ffd9a0"); studio(rimA="#ff5a4a", rimB="#ffd27a", key=330, rim=240)
    m = mat("glass", color, rough=0.07, coat=1.0, sss=0, spec=0.7, metal=0.25); ball(0.80, (0, 0, 0.02), m=m, seg=96); gold = mat("cap", "gold", rough=0.22, metal=0.9, coat=0.4, sss=0)
    cyl(0.20, 0.17, (0, 0, 0.88), b=0.03, m=gold, v=64); torus(0.075, 0.020, (0, 0, 1.03), (90, 0, 0), gold, 48); capsule((0, 0, 1.08), (0, 0, 3.4), 0.010, gold)
    for k in range(3): torus(0.803 * math.cos(math.radians(-14 + 14 * k)), 0.014, (0, 0, 0.02 + 0.803 * math.sin(math.radians(-14 + 14 * k))), m=gold, seg=128)
    for i in range(18):
        a = 2 * math.pi * i / 18; ball(0.024, (0.80 * math.cos(math.radians(7)) * math.cos(a), 0.80 * math.cos(math.radians(7)) * math.sin(a), 0.02 + 0.80 * math.sin(math.radians(7 if i % 2 else -7))), m=gold, seg=12)
    bow((0, -0.16, 1.06), 0.72, color=RED if color != "#c4122c" else "#e7b24a")
    camera(-6, 2.0, (0, 0, -0.10)); s.render.resolution_x, s.render.resolution_y = px, round(px * 1.75); c = s.camera.data; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 2.0
    s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def room(low, high):
    """what glossy things reflect"""
    for n in bpy.context.scene.world.node_tree.nodes:
        if n.type == "VALTORGB": n.color_ramp.elements[0].color = srgb(low); n.color_ramp.elements[1].color = srgb(high)


def bloom(im, near=5, far=16, k=(0.9, 0.55), floor=0.72):
    """lit things glow: what is brighter than `floor` spills over what's round it (and past the edge of the greenery)"""
    a = np.asarray(im.convert("RGBA")).astype(np.float32) / 255; rgb, al = a[..., :3] * a[..., 3:], a[..., 3]
    lum = rgb.max(-1); hot = np.clip((lum - floor) / (1 - floor), 0, 1)[..., None] * rgb; warm = np.maximum(hot, 0)
    out = rgb.copy()
    for rad, amt in ((near, k[0]), (far, k[1])):
        g = np.stack([np.asarray(Image.fromarray((warm[..., i] * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(rad * im.width / 1200))).astype(np.float32) / 255 for i in range(3)], -1)
        out = 1 - (1 - np.clip(out, 0, 1)) * (1 - np.clip(g * amt * 2.2, 0, 1)); al = np.maximum(al, np.clip(g.max(-1) * amt * 2.2, 0, 1))
    al = np.maximum(al, out.max(-1)); keep = np.where(al[..., None] > 1e-4, out / np.maximum(al[..., None], 1e-4), 0)
    return Image.fromarray((np.dstack([np.clip(keep, 0, 1), al]) * 255).round().astype("uint8"), "RGBA")


def lamps(png):
    """the lit bulbs alone: a hot middle in a glow of their own color"""
    im = Image.open(png).convert("RGBA"); a = np.asarray(im).astype(np.float32) / 255; w = im.width / 1200
    solid = a[..., :3] * a[..., 3:]; out = np.zeros_like(solid)
    for rad, amt in ((3, 1.0), (9, 1.5), (26, 1.9)):
        g = np.stack([np.asarray(Image.fromarray((solid[..., i] * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(rad * w))).astype(np.float32) / 255 for i in range(3)], -1); out = 1 - (1 - out) * (1 - np.clip(g * amt, 0, 1))
    core = np.asarray(Image.fromarray((a[..., 3] * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2.2 * w))).astype(np.float32)[..., None] / 255
    out = np.clip(out + np.clip(core * 1.5 - 0.70, 0, 1) * 0.5, 0, 1); al = out.max(-1)
    return Image.fromarray((np.dstack([np.where(al[..., None] > 1e-3, out / np.maximum(al[..., None], 1e-3), 0), al]) * 255).round().astype("uint8"), "RGBA")


def webp(im, name, width, quality=80, alpha=84):
    im = im.convert("RGBA")
    if im.width != width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    path = os.path.join(ART, name + ".webp"); os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, "WEBP", quality=quality, alpha_quality=alpha, method=6); print("  ", name, im.size, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    if "all" in names: names = ["table", "jar", "inlay", "garland", "snow", "balls", "room", "room-dusk", "room-day"]
    os.makedirs(OUT, exist_ok=True); half = 2 if draft else 1; q = 24 if draft else 56
    for name in names:
        t0 = time.time()
        if name == "table":
            png = f"{OUT}/xmas-table.png"; table_top(png, 1456 // half, q)
            if not draft: webp(bloom(Image.open(png)), "table", 1296, 68, 86)
        elif name == "garland":
            for part in ("green", "a", "b"): garland(f"{OUT}/xmas-garland-{part}.png", part, 1200 // half, q if part == "green" else 12)
            if not draft: webp(Image.open(f"{OUT}/xmas-garland-green.png"), "garland", 800, 82); webp(lamps(f"{OUT}/xmas-garland-a.png"), "lights-a", 800, 78); webp(lamps(f"{OUT}/xmas-garland-b.png"), "lights-b", 800, 78)
        elif name == "snow":
            png = f"{OUT}/xmas-snow.png"; snow_strip(png, 1800 // half, q)
            if not draft: webp(Image.open(png), "snow", 900, 86, 90)
        elif name == "inlay": inlay()
        elif name.startswith("jar"):
            for part in [name[4:]] if name[4:] else ["scene", "front", "pile"]:
                png = f"{OUT}/xmas-jar-{part}.png"; wish_jar(part, png, 1296 // half, q * 2)
                if not draft: webp(Image.open(png), f"jar/{part}", 1296, 80)
        elif name.startswith("room"): hour = name[5:] or "night"; tv_room_fest(hour, draft); pack_room(hour) if not draft else None
        elif name == "balls":
            for k, col in (("red", "#c4122c"), ("gold", "#e9a92c"), ("green", "#0c7a4c")): png = f"{OUT}/xmas-ball-{k}.png"; ball_on_ribbon(png, col, 420 // half, q); webp(Image.open(png), f"ball-{k}", 420, 82, 88) if not draft else None
        print("drew", name, round(time.time() - t0), "s", flush=True)
