"""The Lunar New Year (docs/ART.md, cny): red lacquer and gold paper-cuts on the lazy Susan, tangerines, plum blossom and
small lanterns round it, a flowering branch with lanterns along the top of every page, petals on the edges of things, what
the big screen's room puts up. site/src/styles/cny.css hangs it all. (cny.py draws the street /cny stands in.)

    python spring.py table inlay garland petals drift hat fu dock lantern     these; `all`: every one
    python spring.py jar                       the wish page's jar on that table (as xmas.py's); jar:scene: one of its three
    python spring.py room room-dusk room-day   the big screen's room (tv_room.py), dressed
    python spring.py --draft table             half the size and quick, into scripts/art/out only

The brush the red paper is written with is Ma Shan Zheng (OFL): docs/ART.md says how out/ma-shan-zheng.ttf is made."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
import xmas as X
from newyear import gone, foil, pressed, floor_of, look_at_table
from kit import *
from xmas import swag, UNIT, TALL, bloom, webp, room, OUT

ART = X.ART = os.path.join(HERE, "../../public/art/cny/v1")
BRUSH = os.path.join(OUT, "ma-shan-zheng.ttf")
RED, GOLDEN, BARK = "#d81e1c", "#ffc552", "#5b2a22"


# ---------------------------------------------------------------- what it is made of
def mesh(name, vs, fs, mats, mi=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs)
    for m in mats: me.materials.append(m)
    if mi: me.polygons.foreach_set("material_index", mi)
    me.polygons.foreach_set("use_smooth", [True] * len(fs)); me.update(); return me


def put(me, loc, k=1.0, up=(0, 0, 1), spin=0.0):
    """one more of them, its own Z along `up`, turned about it"""
    o = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector(up).normalized().to_track_quat("Z", "Y") @ Euler((0, 0, spin)).to_quaternion(); o.scale = (k,) * 3; return o


def spun(prof, steps=48, ribs=0, deep=0.0):
    """a (radius, z) outline round Z, drawn in at every rib"""
    vs, fs = [], []; n = len(prof)
    for s in range(steps): a = 2 * math.pi * s / steps; k = 1 - deep * abs(math.cos(ribs * a / 2)) ** 8 if ribs else 1; vs += [(r * k * math.cos(a), r * k * math.sin(a), z) for r, z in prof]
    for s in range(steps): t = (s + 1) % steps; fs += [(s * n + i, t * n + i, t * n + i + 1, s * n + i + 1) for i in range(n - 1)]
    return vs, fs


def compound(name, parts):
    """several ((points, faces), material) as one mesh"""
    vs, fs, mats, mi = [], [], [], []
    for (v, f), m in parts:
        b = len(vs); vs += v; fs += [tuple(i + b for i in q) for q in f]
        if m not in mats: mats.append(m)
        mi += [mats.index(m)] * len(f)
    return mesh(name, vs, fs, mats, mi)


def ramped(m, socket, stops, by="Object", blend=0.45):
    """a color that goes by how far from the thing's middle (Object), or by how squarely it faces the eye (Facing)"""
    nt = m.node_tree; r = nt.nodes.new("ShaderNodeValToRGB"); el = r.color_ramp.elements
    while len(el) < len(stops): el.new(0.5)
    for e, (at, c) in zip(el, stops): e.position = at; e.color = srgb(c)
    if by == "Facing": w = nt.nodes.new("ShaderNodeLayerWeight"); w.inputs[0].default_value = blend; nt.links.new(w.outputs["Facing"], r.inputs[0])
    else: tc = nt.nodes.new("ShaderNodeTexCoord"); w = nt.nodes.new("ShaderNodeVectorMath"); w.operation = "LENGTH"; nt.links.new(tc.outputs["Object"], w.inputs[0]); nt.links.new(w.outputs["Value"], r.inputs[0])
    nt.links.new(r.outputs[0], m.node_tree.nodes["Principled BSDF"].inputs[socket]); return m


def blossom(name, inner, outer, cup=0.34, lift=0.30, seed=1, stamens=13, emit=0.0):
    """plum blossom, as wide as 2: five round petals, a yellow heart, its threads"""
    rnd = random.Random(seed); vs, fs, mi = [], [], []; nu, nv = 8, 8
    pet = ramped(mat(name, outer, rough=0.52, coat=0.10, sss=0.10, emit=emit), "Base Color", ((0.10, inner), (0.72, outer))); heart = mat(name + "h", "#ffd34a", rough=0.5, coat=0.2, sss=0); thread = mat(name + "t", "#fff1c4", rough=0.6, coat=0, sss=0)
    for k in range(5):
        q = 2 * math.pi * k / 5 + rnd.uniform(-0.07, 0.07); c, s = math.cos(q), math.sin(q); b = len(vs); size = rnd.uniform(0.92, 1.03); lean = rnd.uniform(-0.10, 0.10)
        for i in range(nu + 1):
            u = i / nu; w = 0.52 * max(0.02, 1 - abs((u - 0.60) / (0.60 if u < 0.60 else 0.40)) ** 2.4) ** 0.5
            for j in range(nv + 1): v = (2 * j / nv - 1) * w; x, y = (0.06 + 0.94 * u) * size, v * size; vs.append((x * c - y * s, x * s + y * c, cup * 2 * v * v + lift * u * u + lean * v + 0.020 * (k % 2)))
        for i in range(nu):
            for j in range(nv): p = b + i * (nv + 1) + j; fs.append((p, p + nv + 1, p + nv + 2, p + 1)); mi.append(0)
    def add(part, m): b = len(vs); vs.extend(part[0]); fs.extend(tuple(i + b for i in f) for f in part[1]); mi.extend([m] * len(part[1]))
    add(spun([(0.0001, 0.13), (0.07, 0.125), (0.12, 0.08), (0.13, 0.02)][::-1], 14), 1)
    for k in range(stamens):
        q = 2 * math.pi * k / stamens + rnd.uniform(-0.14, 0.14); r, h = rnd.uniform(0.28, 0.45), rnd.uniform(0.24, 0.36); a, b_ = Vector((0.07 * math.cos(q), 0.07 * math.sin(q), 0.08)), Vector((r * math.cos(q), r * math.sin(q), h)); side = Vector((-math.sin(q), math.cos(q), 0)) * 0.013; up = Vector((0, 0, 0.018))
        add(([a - side, a + side, a + up, b_ - side, b_ + side, b_ + up], [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)]), 2)
        d = 0.040; add(([b_ + Vector(p) * d for p in ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)]), 1)
    return mesh(name, vs, fs, [pet, heart, thread], mi)


def blooms(emit=0.0, k=1.0):
    """blush, white, a deep one, blush again; `k`: darker, for a lamp close by"""
    c = lambda h: "#" + "".join(f"{round(int(h[i:i+2], 16) * (1 - (1 - k) * (0.55 if i == 1 else 1))):02x}" for i in (1, 3, 5))
    return [blossom("blush", c("#ff5f86"), c("#ffb3c4"), seed=1, emit=emit), blossom("white", c("#ff9ab0"), c("#fff0ee"), seed=2, emit=emit), blossom("deep", c("#c4123c"), c("#ff4f72"), seed=3, emit=emit), blossom("blush2", c("#ff7a98"), c("#ffc9d3"), cup=0.42, lift=0.42, seed=4, emit=emit)]


def bud(name="bud", color="#ff5f80"):
    return compound(name, [(spun([(0.0001, -0.5), (0.28, -0.40), (0.42, 0.0), (0.30, 0.38), (0.0001, 0.52)], 18), mat(name, color, rough=0.5, coat=0.15, sss=0.1)), (spun([(0.0001, -0.60), (0.26, -0.50), (0.34, -0.22), (0.22, -0.26)], 12), mat(name + "c", "#7a1f2c", rough=0.6, coat=0.1, sss=0))])


def leaf(name="leaf", color="#1f8a46", W=0.44, fold=0.34, droop=0.34):
    """lies along +X, one long, folded along its middle"""
    nu, nv = 12, 6; vs, fs = [], []
    for i in range(nu + 1):
        u = i / nu; w = W / 2 * max(0.0, math.sin(math.pi * min(1, u ** 0.82))) ** 0.85
        for j in range(nv + 1): t = 2 * j / nv - 1; vs.append((u, t * w, fold * abs(t * w) + 0.20 * u - droop * u * u + 0.010 * math.sin(u * 26) * abs(t)))
    for i in range(nu):
        for j in range(nv): p = i * (nv + 1) + j; fs.append((p, p + nv + 1, p + nv + 2, p + 1))
    return mesh(name, vs, fs, [mat(name, color, rough=0.32, coat=0.5, sss=0.03)])


def orange(name="peel", color="#ff8410"):
    """a tangerine: one round, its shoulders higher than its middle, pores in its skin"""
    m = mat(name, color, rough=0.36, coat=0.40, sss=0.08); nt = m.node_tree; n, b, tc = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump"), nt.nodes.new("ShaderNodeTexCoord")
    n.inputs["Scale"].default_value = 26; b.inputs["Strength"].default_value = 0.16; b.inputs["Distance"].default_value = 0.02; nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); nt.links.new(n.outputs[0], b.inputs["Height"]); nt.links.new(b.outputs[0], nt.nodes["Principled BSDF"].inputs["Normal"])
    prof = [(max(0.0001, math.sin(t) ** 0.93), 0.87 * math.cos(t) - 0.15 * math.exp(-(t / 0.34) ** 2) + 0.07 * math.exp(-((math.pi - t) / 0.30) ** 2)) for t in np.linspace(math.pi, 0, 34)]
    return compound(name, [(spun(prof, 44), m), (spun([(0.10, 0.70), (0.13, 0.735), (0.05, 0.76), (0.035, 0.86), (0.0001, 0.87)], 10), mat(name + "s", "#4d7a35", rough=0.6, coat=0.1, sss=0))])


def silk(name, lit, hot="#ffa03c"):
    """a lantern's skin, brighter where one looks straight at the lamp inside"""
    m = mat(name, RED, rough=0.42, coat=0.35, sss=0); m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = lit
    return ramped(m, "Emission Color", ((0.0, hot), (0.34, "#ff4312"), (0.85, "#b50d10")), "Facing", 0.40)


def lantern(name, lit=0.5, ribs=16, steps=96, tall=0.78, fringe=True, bare=False, hot="#ffa03c"):
    """a red one: a body as wide as 2, gilt round both its mouths, a fringe; `bare`: the body alone"""
    g = foil(name + "g", GOLDEN, 0.24); body = [(max(0.30, math.sin(t) ** 0.78), tall * math.cos(t) / math.cos(0.30)) for t in np.linspace(math.pi - 0.30, 0.30, 30)]
    mouth = lambda s: [(r, s * tall + z) for r, z in ((0.0001, -0.03), (0.34, -0.03), (0.385, 0.0), (0.385, 0.10), (0.34, 0.13), (0.0001, 0.13))]
    if bare: return compound(name, [(spun(body, steps, ribs, 0.055), silk(name, lit, hot))])
    parts = [(spun(body, steps, ribs, 0.055), silk(name, lit, hot)), (spun(mouth(1), 40), g), (spun([(r, -z) for r, z in mouth(1)][::-1], 40), g)]
    if fringe: parts += [(spun([(0.0001, -tall - 0.30), (0.09, -tall - 0.27), (0.09, -tall - 0.13), (0.0001, -tall - 0.13)], 20), g), (spun([(0.0001, -tall - 1.00), (0.19, -tall - 1.00), (0.15, -tall - 0.62), (0.08, -tall - 0.29), (0.0001, -tall - 0.29)], 40, 20, 0.30), mat(name + "f", "#ffbe48", rough=0.6, coat=0.1, sss=0, emit=0.10))]
    return compound(name, parts)


def field(f, lo, hi, dx, name, m):
    """a surface where a function of x, y, z is nought"""
    from skimage import measure
    ax = [np.arange(a, b, dx) for a, b in zip(lo, hi)]; v, fs, _, _ = measure.marching_cubes(f(*np.meshgrid(*ax, indexing="ij")), 0, spacing=(dx,) * 3)
    return mesh(name, (v + np.array(lo)).tolist(), [tuple(t) for t in fs[:, ::-1].tolist()], [m])


def ingot(name="ingot", rough=0.20):
    """元宝: a little boat of gold with a round heap in it, 2 long"""
    def soft(a, b, k): h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)                   # (the larger of two, its edge rounded)
    def f(x, y, z):
        hull = (np.sqrt((x / 1.0) ** 2 + (y / (0.50 - 0.10 * x * x)) ** 2 + ((z - 0.42) / 0.78) ** 2) - 1) * 0.50; top = z - (0.06 + 0.48 * x * x - 0.10 * (y / 0.5) ** 2); boat = soft(hull, top, 0.10)
        heap = np.sqrt((x / 0.44) ** 2 + (y / 0.36) ** 2 + ((z - 0.06) / 0.36) ** 2) * 0.36 - 0.36; h = np.clip(0.5 + 0.5 * (heap - boat) / 0.06, 0, 1); return heap + (boat - heap) * h - 0.06 * h * (1 - h)
    return field(f, (-1.12, -0.62, -0.48), (1.12, 0.62, 0.72), 0.034, name, foil(name, "#ffbe3f", rough))


def cracker(name="crack"):
    """a firecracker standing on its end, 1 high"""
    return compound(name, [(spun([(0.0001, -0.5), (0.17, -0.5), (0.19, -0.48), (0.19, 0.48), (0.17, 0.5), (0.0001, 0.5)], 20), mat(name, "#dd1a22", rough=0.45, coat=0.3, sss=0)), (spun([(0.198, -0.44), (0.205, -0.42), (0.205, -0.31), (0.198, -0.29)], 20), foil(name + "g", GOLDEN, 0.25)), (spun([(0.198, 0.29), (0.205, 0.31), (0.205, 0.42), (0.198, 0.44)], 20), foil(name + "h", GOLDEN, 0.25))])


def string_of(at, rows, k, me, twine, seed=1, turn=0.0):
    """firecrackers tied in twos all the way down a string"""
    rnd = random.Random(seed); x, y, z = at; tube([(x, y, z + k * 0.6), (x, y, z - rows * k * 0.52)], k * 0.035, twine)
    for i in range(rows):
        for s in (-1, 1):
            a = turn + (i % 2) * 1.1; dx, dy = s * math.cos(a), s * math.sin(a); lean = rnd.uniform(0.42, 0.60); put(me, (x + dx * k * 0.24, y + dy * k * 0.24 - 0.02, z - i * k * 0.52 - k * 0.28), k, (-dx * lean, -dy * lean, 1))


def leafgold(name="leafgold", emit=0.16):
    """gold as ink and paper wear it: it stays gold where it faces the dark"""
    return mat(name, "#ffc85e", rough=0.34, metal=0.42, coat=0.4, sss=0, emit=emit)


def zh(s, em, depth, loc, m, b=0.004, face=BRUSH, turn=0.0, rot=(90, 0, 0)):
    """a character standing up, facing -Y, its ink in the middle of `loc`"""
    o = text(s, em, depth, (0, 0, 0), rot, m, face, b); bpy.context.view_layer.update(); box_ = [Vector(c) for c in o.bound_box]; mid = sum(box_, Vector()) / 8; o.data.offset_x -= mid.x; o.data.offset_y -= mid.y; o.location = loc
    if turn: o.rotation_euler[1] = math.radians(turn)
    return o


# ---------------------------------------------------------------- the table
def red_disc(RD):
    """table.py's disc, in red lacquer with a gold lip"""
    lac = mat("lacquer", "#a50d1b", rough=0.40, coat=1.0, sss=0, spec=0.35); lac.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.30
    side = mat("side", "#3c060d", rough=0.2, coat=1.0, sss=0); gold = foil("lip", "#ffc65c", 0.18)
    lathe(round_profile([(0, -0.02), (RD - 0.03, -0.02), (RD - 0.03, 0.0), (0, 0.0)], 0.005), lac, 256)
    lathe(round_profile([(RD - 0.04, 0.0), (RD + 0.0, 0.03), (RD + 0.055, 0.0), (RD + 0.05, -0.06), (RD - 0.02, -0.07)], 0.02), gold, 256)
    lathe(round_profile([(RD + 0.03, -0.05), (RD + 0.05, -0.08), (RD + 0.01, -0.135), (RD - 0.2, -0.17), (0, -0.17), (0, -0.05)], 0.04), side, 256)
    return gold


ROUND = ["orange", "orange", "lamp", "orange", "gold", "orange", "orange", "bloom", "orange", "lamp", "orange", "orange", "bloom", "orange", "gold"]


def fruit_round(RD, n, clear, k=1.0):
    """tangerines with their leaves, blossoms, little lanterns and ingots pressed together under the lip (as newyear.py's balloons); gives where the lamps are"""
    R = RD + 0.052; rnd = random.Random(4); fruit = [orange(), orange("peel2", "#ff9c1c")]; leaves = [leaf(), leaf("leaf2", "#3aa655", droop=0.5)]; bl = blooms(0.05); lamp = lantern("small", 0.75, 14, 56); gold = ingot(); buds = bud(); lit = []
    def at(t): a = 2 * math.pi * t; o = np.array([math.sin(a), -math.cos(a), 0.0]); return o * R + np.array([0, 0, -0.112]), o * 0.066, np.array([0, 0, 0.056])
    for i, (p, r) in enumerate(pressed(n, at, [0.044, 0.052, 0.060, 0.070, 0.078], 7)):
        r *= k; what = ROUND[i % len(ROUND)]; far = math.hypot(p.x, p.y); top = 0.010 if far - r > RD + 0.045 else -0.030; p.z = min(p.z, top - r)      # (none looks over the lip, none hangs out of the picture)
        while clear(p.y, p.z, r) < 0.035 and p.z < top - r: p.z += 0.004
        while clear(p.y, p.z, r) < 0.035 and r > 0.02: r *= 0.95; p.y *= 0.997; p.z = min(p.z, top - r)
        out = Vector((p.x, p.y, 0)).normalized(); across = Vector((-out.y, out.x, 0)); up = out * rnd.uniform(0.35, 1.0) + across * rnd.uniform(-0.5, 0.5) + Vector((0, 0, 1))
        if what == "lamp": o = put(lamp, tuple(p + Vector((0, 0, r * 0.10))), r * 1.04, out * 0.42 + Vector((0, 0, 1))); lit.append((tuple(p + out * r), o)); continue
        if what == "gold": put(gold, tuple(p + out * r * 0.15), r * 1.32, out * 0.62 + Vector((0, 0, 1)), rnd.uniform(-0.4, 0.4) + math.atan2(out.y, out.x) + math.pi / 2); continue
        if what == "bloom": put(rnd.choice(bl), tuple(p + out * r * 0.55), r * 1.22, out + Vector((0, 0, 0.45)) + across * rnd.uniform(-0.3, 0.3), rnd.uniform(0, 6.28)); continue
        put(fruit[i % 2], tuple(p), r * 1.02, up, rnd.uniform(0, 6.28))
        if i % 2 == 0 and math.cos(2 * math.pi * i / n) < 2:
            u = up.normalized(); foot = p + u * r * 0.78
            for s in (-1, 1) if i % 4 == 0 else (1,):
                d = (across * s + out * 0.5 + u * 0.25).normalized(); o = put(leaves[i // 2 % 2], tuple(foot), r * rnd.uniform(1.15, 1.45)); o.rotation_quaternion = Matrix((d, u.cross(d).normalized(), d.cross(u.cross(d)).normalized())).transposed().to_quaternion()
    # blossom and buds in the gaps, facing out
    for i in range(54):
        a = 2 * math.pi * (i + 0.5) / 54 + 0.02 * math.sin(i * 3.1); o = Vector((math.sin(a), -math.cos(a), 0)); r = (0.040 + 0.010 * (i % 3)) * k; q = o * (R + 0.082 + 0.010 * math.sin(i * 2.4)) + Vector((0, 0, -0.050 - 0.036 * (i % 3) * (1 if math.cos(a) < 0.8 else 0.4)))
        if clear(q.y, q.z, r) < 0.035: continue
        if i % 5 == 4: put(buds, tuple(q), r * 0.9, o + Vector((0, 0, 0.8)))
        else: put(bl[i % 4], tuple(q), r, o + Vector((0.25 * math.sin(i * 1.7), 0, 0.45 + 0.25 * math.cos(i * 2.3))), i * 1.3)
    return lit


def drum(gold):
    """the step the mascot stands on: red between two gold hoops, a row of studs round it, as on a drum"""
    lathe(round_profile([(0, 0), (0.292, 0), (0.294, 0.088), (0, 0.09)], 0.008), mat("drum", "#c5141f", rough=0.22, coat=1, sss=0), 128)
    torus(0.297, 0.013, (0, 0, 0.083), m=gold); torus(0.302, 0.011, (0, 0, 0.007), m=gold)
    for i in range(32): a = 2 * math.pi * (i + 0.5) / 32; ball(0.0125, (0.297 * math.cos(a), 0.297 * math.sin(a), 0.045), m=gold, seg=14)


def lit_room(key=62, rim=130, low="#3a1218", high="#e6cdb0"):
    """what is reflected in lacquer and gold, a warm lamp to the left and a rose one to the right"""
    room(low, high); studio(rimA="#ffc06a", rimB="#ff8fa0", key=key, rim=rim)


def table_top(png, px, samples):
    import table as T
    RD = T.RD; s = reset(); lit_room(rim=92)
    light("AREA", (0, 3.4, 4.6), (0, 0.2, 0), 40, "#ffe9c4", 4.5, 2.2); light("AREA", (0, -5.2, 0.5), (0, -1.4, -0.1), 78, "#fff3e0", 5.0, 1.0)
    for x in (-3.4, -1.2, 1.2, 3.4): light("AREA", (x, -3.6, 2.6), (0, -1.2, -0.1), 8, "#ffffff", 0.5)
    gold = red_disc(RD); drum(gold); fruit_round(RD, 190 if px > 700 else 150, floor_of(2.8, 35, -1.82)); look_at_table(s, px, png, samples)


def papercut(fr=0.565, size=0.335, n=7, dishes=True):
    """what lies on the table's top (inlay.py's, seen from straight above, 1 unit = R), cut out of gold paper: a fret round
    the rim, a sprig of plum blossom between every two dishes, carp swimming round the hub (鱼, fish, sounds like 余: some
    left over, every year). What is cut away is a hole: the lacquer shows through. The wish jar stands on the hub's rings:
    round it the carp are larger, and there are no dishes"""
    RD = 1.42; rnd = random.Random(21); g = ['<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1.42"><stop offset="0" stop-color="#ffeebc"/><stop offset=".45" stop-color="#ffd482"/><stop offset="1" stop-color="#ffbd55"/></radialGradient></defs>']
    P = lambda r, a: f"{r*math.sin(a):.4f},{-r*math.cos(a):.4f}"
    ring = lambda r, w, o=1: g.append(f'<circle r="{r}" fill="none" stroke="url(#g)" stroke-width="{w}" opacity="{o}"/>')
    # gold leaf, a few flakes of it
    for i in range(120):
        r = 0.40 + 0.72 * rnd.random() ** 0.8; a = rnd.uniform(0, 2 * math.pi)
        if 0.44 < r < 0.68: continue
        g.append(f'<circle cx="{r*math.sin(a):.3f}" cy="{-r*math.cos(a):.3f}" r="{rnd.choice((.003, .004, .006))}" fill="url(#g)" opacity="{rnd.uniform(.35, .9):.2f}"/>')
    # the rim: a fret between two rings
    ring(1.228, .012); ring(1.112, .006); m = 52; r0, r1 = 1.133, 1.206; d = []
    for i in range(m):
        at = lambda x, y: P(r0 + (r1 - r0) * y, 2 * math.pi * (i + x) / m); d.append("M" + "L".join(at(*q) for q in ((.90, 0), (.10, 0), (.10, 1), (.86, 1), (.86, .30), (.38, .30), (.38, .66), (.60, .66))))
    g.append(f'<path d="{"".join(d)}" fill="none" stroke="url(#g)" stroke-width=".0112" stroke-linejoin="round" stroke-linecap="round"/>')
    # the hub: two rings, a bead between every two scallops
    if dishes:
        ring(.362, .009); ring(.690, .008); k = 28; d = []
        for i in range(k): a0, a1 = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k; d.append(f"M{P(.372, a0)}Q{P(.452, (a0 + a1) / 2)} {P(.372, a1)}")
        g.append(f'<path d="{"".join(d)}" fill="none" stroke="url(#g)" stroke-width=".007" stroke-linecap="round"/>' + "".join(f'<circle cx="{.436*math.sin(2*math.pi*i/k):.4f}" cy="{-.436*math.cos(2*math.pi*i/k):.4f}" r=".0085" fill="url(#g)"/>' for i in range(k)))
    # carp: one is drawn swimming to the right, 1 long, and bent round the ring
    def bent(path, mid, a, size, r):
        """a path of M, C, Q and Z in the fish's own numbers, laid along the ring"""
        out, xy = [], []
        for tok in path.replace(",", " ").split():
            if tok in "MCQZL": out.append(tok)
            else:
                xy.append(float(tok))
                if len(xy) == 2: out.append(P(r + xy[1] * size, a + xy[0] * size / mid)); xy = []
        return " ".join(out)
    body = "M .50 .00 C .44 .13 .26 .21 .04 .175 C -.10 .15 -.20 .085 -.27 .045 C -.33 .13 -.42 .20 -.52 .215 C -.46 .13 -.44 .06 -.445 .005 C -.45 -.06 -.47 -.13 -.53 -.205 C -.42 -.185 -.33 -.12 -.27 -.045 C -.18 -.12 -.06 -.165 .08 -.165 C .28 -.165 .43 -.10 .50 .00 Z"
    cuts = "M .345 .050 C .345 .070 .375 .070 .375 .050 C .375 .030 .345 .030 .345 .050 Z M .270 .145 C .215 .060 .215 -.060 .270 -.135 C .238 -.055 .238 .060 .270 .145 Z " + " ".join(f"M {x:.3f} {y+.042:.3f} C {x-.062:.3f} {y+.030:.3f} {x-.062:.3f} {y-.030:.3f} {x:.3f} {y-.042:.3f} C {x-.034:.3f} {y-.022:.3f} {x-.034:.3f} {y+.022:.3f} {x:.3f} {y+.042:.3f} Z" for x, y in ((.165, .07), (.165, -.05), (.085, .105), (.085, .01), (.085, -.085), (.005, .06), (.005, -.045), (-.075, .085), (-.075, .005), (-.075, -.075), (-.150, .03), (-.150, -.035))) + " " + " ".join(f"M {x0} {y0} L {x1} {y1} L {x2} {y2} Z" for x0, y0, x1, y1, x2, y2 in ((-.325, .035, -.455, .145, -.350, .025), (-.325, -.035, -.460, -.140, -.350, -.022), (-.330, .010, -.420, .040, -.330, -.004)))
    fins = "M .18 .215 C .10 .315 -.05 .30 -.13 .195 C -.03 .225 .08 .235 .18 .215 Z M .16 -.195 C .12 -.29 .02 -.31 -.06 -.285 C .01 -.25 .06 -.22 .09 -.19 Z M .56 .055 C .60 .075 .62 .055 .60 .035 C .615 .06 .59 .065 .56 .055 Z"
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n; w = " ".join(bent(p, fr, a, size, fr + .007) for p in (body, cuts, fins)); g.append(f'<path d="{w}" fill="url(#g)" fill-rule="evenodd"/>')
        for da, dr, s in ((.385, .045, .0085), (.40, -.030, .006), (.42, .010, .0045)): da *= size / .335 * .565 / fr; g.append(f'<circle cx="{(fr+dr)*math.sin(a+da):.4f}" cy="{-(fr+dr)*math.cos(a+da):.4f}" r="{s}" fill="none" stroke="url(#g)" stroke-width=".0038"/>')
    # plum blossom between the dishes: a twig from the rim side in, one flower open, one from behind, buds
    def flower(x, y, k, turn, petals=5):
        d = []
        for i in range(petals):
            b = turn + 2 * math.pi * i / 5; u = lambda f, s: f"{x+k*(f*math.cos(b)-s*math.sin(b)):.4f},{y+k*(f*math.sin(b)+s*math.cos(b)):.4f}"
            d.append(f"M{u(.20, 0)}C{u(.34, -.50)} {u(1.02, -.56)} {u(1.0, 0)}C{u(1.02, .56)} {u(.34, .50)} {u(.20, 0)}Z")                                  # a round petal
            d.append(f"M{u(.42, 0)}C{u(.52, -.085)} {u(.70, -.085)} {u(.80, 0)}C{u(.70, .085)} {u(.52, .085)} {u(.42, 0)}Z")                              # the slit cut in it
        g.append(f'<path d="{"".join(d)}" fill="url(#g)" fill-rule="evenodd"/><circle cx="{x:.4f}" cy="{y:.4f}" r="{k*.13:.4f}" fill="url(#g)"/>')
    for i in range(7 if dishes else 0):
        a = 2 * math.pi * (i + .5) / 7; c, s = math.cos(a), math.sin(a); L = lambda u, v: (v * s + u * c, -v * c + u * s)      # (u along the ring, v out from the hub)
        q = lambda *p: ",".join(f"{t:.4f}" for t in L(*p))
        g.append(f'<path d="M{q(.075, 1.085)}C{q(.02, 1.04)} {q(-.055, .99)} {q(-.045, .90)}C{q(-.038, .84)} {q(.01, .80)} {q(.018, .745)}M{q(-.048, .95)}C{q(-.08, .955)} {q(-.10, .985)} {q(-.112, 1.015)}M{q(-.030, .855)}C{q(-.055, .845)} {q(-.075, .825)} {q(-.080, .800)}" fill="none" stroke="url(#g)" stroke-width=".0105" stroke-linecap="round"/>')
        flower(*L(.012, .945), .088, a + .3); flower(*L(-.020, .806), .046, a - .5)
        for u, v, r in ((-.115, 1.028, .0175), (-.083, .790, .0135), (.020, .733, .0125), (.088, 1.070, .0150)): x, y = L(u, v); g.append(f'<circle cx="{x:.4f}" cy="{y:.4f}" r="{r}" fill="url(#g)"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-RD} {-RD} {2*RD} {2*RD}" width="852" height="852">' + "".join(g) + "</svg>"


def inlay():
    os.makedirs(ART, exist_ok=True)
    with open(f"{ART}/inlay.svg", "w") as f: f.write(papercut())
    print("  ", "inlay", os.path.getsize(f"{ART}/inlay.svg") // 1024, "KB")


# ---------------------------------------------------------------- a flowering branch along the top of the page
#: where the lanterns hang on a swag, how far down, how large; every other one is lit by turns
HUNG = ((0.135, 0.40, 0.175), (0.315, 0.30, 0.225), (0.500, 0.33, 0.265), (0.685, 0.30, 0.225), (0.865, 0.40, 0.175))
#: (it hangs less far than Christmas's greenery: what hangs from it needs the room)
bough = lambda t: (swag(t)[0], 0, swag(t)[2] * 0.66)      # noqa: E731


def alight(png):
    """the lit lanterns alone, as they are, each in the light it throws round it"""
    from PIL import ImageFilter
    im = Image.open(png).convert("RGBA"); a = np.asarray(im).astype(np.float32) / 255; w = im.width / 1200; solid = a[..., :3] * a[..., 3:]; halo = np.zeros_like(solid)
    for rad, amt in ((7, 0.55), (20, 0.75), (46, 0.70)): halo += amt * np.stack([np.asarray(Image.fromarray((solid[..., i] * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(rad * w))).astype(np.float32) / 255 for i in range(3)], -1)
    halo = 1 - np.exp(-halo * np.array([1.0, 0.82, 0.62])); out = np.clip(1 - (1 - solid) * (1 - halo * (1 - 0.72 * a[..., 3:])), 0, 1); al = np.maximum(a[..., 3], out.max(-1))
    return Image.fromarray((np.dstack([np.where(al[..., None] > 1e-3, out / np.maximum(al[..., None], 1e-3), 0), al]) * 255).round().clip(0, 255).astype("uint8"), "RGBA")


def garland(png, part, px, samples):
    """`green` (the name the first one's leaves gave it): the branch in flower, its lanterns unlit; `a`, `b`: every other lantern, lit, on nothing"""
    s = reset(); dark = part != "green"
    if dark: s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    else:
        room("#4a2328", "#ffe9d2"); light("AREA", (-2.5, -5.0, 4.5), (0, 0, -0.4), 320, "#fff1dd", 2.4); light("AREA", (3.5, -4.0, 1.0), (0, 0, -0.4), 110, "#ffd9dc", 2.4)
        light("AREA", (0, 2.4, 3.2), (0, 0, -0.3), 220, "#ffcf98", 6.0, 1.5); light("AREA", (0.6, -6.0, -1.6), (0, 0, -0.4), 50, "#ffc9d6", 3.0)
    lamp = lantern("lamp", 1.15 if dark else 0.10, 16, 96, tall=0.80, fringe=not dark, bare=dark)
    if not dark: thread = mat("thread", "#e0b45a", rough=0.5, coat=0.2, sss=0); bark = mat("bark", BARK, rough=0.72, coat=0.12, sss=0); bl = blooms(0.04); buds = bud(); crack = cracker(); rnd = random.Random(6)
    wave = lambda t: Vector((bough(t)[0], 0.02 * math.sin(t * 31), bough(t)[2] + 0.022 * math.sin(t * 23 + 1) + 0.014 * math.sin(t * 51)))
    if not dark:      # (one swag's worth of flowers, the same on every one: the picture repeats)
        def at(t): e = abs(2 * t - 1); return np.array(wave(t)) + np.array([0, -0.13, 0.02]), np.array([0, 0.085, 0]), np.array([0, 0, 0.13 + 0.12 * e ** 3])
        on = [(p, r, rnd.choice((0, 1, 0, 3, 1, 2)), Vector((rnd.uniform(-0.7, 0.7), -1.2, rnd.uniform(-0.4, 0.7))), rnd.uniform(0, 6.28)) for p, r in pressed(54, at, [0.085, 0.100, 0.120, 0.135], 9, wrap=UNIT, squash=0.80, k=lambda t: 0.94 + 0.34 * abs(2 * t - 1) ** 2)]
        twigs = [((i + 0.5) / 19 + rnd.uniform(-0.02, 0.02), 1 if i % 3 else -1, rnd.uniform(0.18, 0.36), rnd.uniform(-0.9, 0.9)) for i in range(19)]
    for u in (-1, 0, 1):
        off = Vector((u * UNIT, 0, 0))
        if not dark:
            tube([tuple(wave(i / 40) + off) for i in range(41)], 0.036, bark, radii=[1.0 + 0.14 * math.sin(i * 1.9) + 0.6 * abs(i / 20 - 1) ** 3 for i in range(41)], bez=True, res=4)
            for p, r, k, up, spin in on: put(bl[k], (p.x + off.x, p.y, min(p.z, 0.275 - r)), r, up, spin)      # (none out of the top of the picture)
            for t, side, long, lean in twigs:
                p = wave(t) + off; q = p + Vector((lean * long, -0.05, side * long * 0.62)); m = p.lerp(q, 0.5) + Vector((0.03, 0, side * 0.03)); tube([tuple(p), tuple(m), tuple(q)], 0.013, bark, bez=True, res=4)
                for f, d in ((0.62, 0.036), (1.0, 0.048)): c = p.lerp(q, f); put(buds, tuple(c + Vector((0.028 * (1 if f < 1 else 0), -0.03, 0.02 * side))), d, (lean * 0.6 + 0.2, -0.3, side))
        for i, (t, down, r) in enumerate(HUNG):
            lit = (i % 2 == 0) == (part == "a")
            if dark and not lit: continue
            p = Vector(bough(t)) + off + Vector((0, -0.36, -down)); put(lamp, tuple(p), r, spin=0.2 * i)
            if not dark: capsule(tuple(p + Vector((0, 0, r * 0.88))), tuple(wave(t) + off), 0.0065, thread)
    if not dark:
        for k in (-1, 1):      # where two of them meet: a string of firecrackers
            x = k * UNIT / 2; string_of((x, -0.30, -0.12), 7, 0.245, crack, thread, seed=5); put(bl[2], (x, -0.62, 0.0), 0.23, (0.05, -1, 0.12), 0.3); put(bl[1], (x - 0.27, -0.42, 0.10), 0.165, (-0.25, -1, 0.3), 1.0); put(bl[0], (x + 0.27, -0.42, 0.07), 0.17, (0.3, -1, 0.2), 2.0)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); o.location = (0, -12, 0.30 - TALL / 2); o.rotation_euler = (math.radians(90), 0, 0)
    c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = UNIT; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * TALL / UNIT); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- petals lying on an edge
def fallen(name, inner, outer, cup=0.5, fine=8, emit=0.06):
    """a petal by itself, 1 across, its middle where it lies"""
    nu = nv = fine; vs, fs = [], []
    for i in range(nu + 1):
        u = i / nu if fine < 12 else 0.5 - 0.5 * math.cos(math.pi * i / nu); w = 0.50 * max(0.02 if fine < 12 else 0.0004, 1 - abs((u - 0.60) / (0.60 if u < 0.60 else 0.40)) ** 2.4) ** 0.5
        for j in range(nv + 1): v = (2 * j / nv - 1) * w; vs.append((u - 0.55, v, cup * v * v + 0.30 * (u - 0.5) ** 2))
    for i in range(nu):
        for j in range(nv): p = i * (nv + 1) + j; fs.append((p, p + nv + 1, p + nv + 2, p + 1))
    return mesh(name, vs, fs, [ramped(mat(name, outer, rough=0.5, coat=0.12, sss=0.12, emit=emit), "Base Color", ((0.10, outer), (0.62, inner)))])


def petal_strip(png, px, samples):
    """petals that have come down on an edge, seen from the front, a whole flower here and there, flecks of gold. The middle
    third repeats (the page stretches it as it does Christmas's snow, xmas.snow_strip: the same frame), the ends thin out"""
    s = reset(); room("#6a4048", "#fff0e4")
    light("AREA", (-2.0, -5.0, 4.0), (0, 0, 0), 300, "#ffffff", 2.0); light("AREA", (3.0, -4.0, -1.5), (0, 0, 0), 80, "#ffd9e0", 3.0); light("AREA", (0, 1.5, 4.0), (0, 0, 0), 170, "#ffe9c4", 6.0, 1.0)
    ps = [fallen("p1", "#ff7d99", "#ffc2ce"), fallen("p2", "#ffb0be", "#fff0ee", 0.35), fallen("p3", "#d81f48", "#ff6a86", 0.65)]; bl = blooms(0.06); fleck = mesh("fleck", [(-0.5, -0.4, 0), (0.45, -0.5, 0), (0.5, 0.42, 0), (-0.38, 0.5, 0)], [(0, 1, 2, 3)], [mat("fleck", "#ffc24a", rough=0.25, metal=0.4, coat=1, sss=0, emit=0.25)])
    per, X0 = 2.0, 3.0; rnd = random.Random(12)
    top = lambda x: 0.100 + 0.036 * math.sin(2 * math.pi * x / per) + 0.026 * math.sin(4 * math.pi * x / per + 1.1) + 0.016 * math.sin(6 * math.pi * x / per + 2.3)
    for i in range(190):
        x = rnd.uniform(-per / 2, per / 2); over = i % 13 == 0; flower = i % 14 == 5; h = rnd.uniform(-0.14, 0.01) if over else 0.03 + top(x) * rnd.random() ** 1.1 * (1.3 if i % 9 == 0 else 1); y = -0.17 if over else -0.20 + 0.05 * rnd.random() if flower else rnd.uniform(-0.13, 0.13); thin = rnd.random(); e = (rnd.gauss(0.55, 0.45), rnd.gauss(0, 0.45), rnd.uniform(0, 6.28)) if i % 4 else (rnd.uniform(0, 6.28), rnd.uniform(0, 6.28), rnd.uniform(0, 6.28)); what = rnd.choices(range(4), (46, 26, 16, 12))[0]
        for u in (-1, 0, 1):
            q = x + u * per; end = min(1, (X0 - 0.12 - abs(q)) / 0.75)
            if end <= 0 or thin > end ** 0.8 or (h - 0.03) > 0.16 * end + 0.02: continue
            if flower:
                if end > 0.6: put(bl[i % 4], (q, y, 0.045 + 0.35 * top(x)), 0.098 + 0.02 * thin, (0.5 * math.sin(i), -1, 0.55), i)
                continue
            o = bpy.data.objects.new("bit", ps[what] if what < 3 else fleck); bpy.context.collection.objects.link(o); o.location = (q, y, h); o.rotation_euler = e; o.scale = ((0.165 if what < 3 else 0.065) * (0.85 + 0.35 * thin),) * 3
    c = bpy.data.cameras.new("c"); q = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(q); q.location = (0, -10, 0); q.rotation_euler = (math.radians(90), 0, 0); c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 6.0; s.camera = q
    s.render.resolution_x = px; s.render.resolution_y = round(px * 0.72 / 6.0); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def drift(png, px, samples):
    """six petals side by side, a color and a way of lying each: what falls down the page (season/Petals.tsx turns them)"""
    reset(); room("#6a4048", "#fff0e4"); studio(rimA="#ffd0a0", rimB="#ffb0c0", key=260, rim=110); light("AREA", (0, -5.0, -2.0), (0, 0, 0), 60, "#ffe4e4", 3.0)
    for i, (inner, outer, cup, e) in enumerate((("#ff7d99", "#ffc2ce", 0.55, (74, 12, 20)), ("#ffb0be", "#fff0ee", 0.45, (62, -18, 140)), ("#d81f48", "#ff6a86", 0.60, (80, 20, 250)), ("#ff7d99", "#ffc2ce", 0.75, (40, 8, 70)), ("#ffb0be", "#fff0ee", 0.70, (98, 26, 200)), ("#ff93a9", "#ffd4dc", 0.40, (88, -8, 320)))):
        o = bpy.data.objects.new("petal", fallen(f"d{i}", inner, outer, cup, 30, 0.22)); bpy.context.collection.objects.link(o); o.location = ((i - 2.5) * 1.2, 0, 0); o.rotation_euler = [math.radians(a) for a in e]
    shoot(png, px, 7.2, 1.2, samples)


# ---------------------------------------------------------------- small things a page puts somewhere
def shoot(png, px, wide, tall, samples, at=(0, 0, 0), pitch=0):
    s = bpy.context.scene; camera(pitch, wide, at); s.camera.data.sensor_fit = "HORIZONTAL"; s.camera.data.ortho_scale = wide
    s.render.resolution_x, s.render.resolution_y = px, round(px * tall / wide); s.render.resolution_percentage = 100; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def cap(png, px, samples):
    """a red satin cap with a gold knob, for the site's name to wear"""
    reset(); room("#5a2f26", "#ffeed8"); studio(rimA="#ffc06a", rimB="#ff9fb0", key=360, rim=200); g = leafgold("cgold", 0.12)
    satin = mat("satin", "#e0201f", rough=0.32, coat=0.7, sss=0); band = mat("band", "#7d0b14", rough=0.4, coat=0.5, sss=0)
    dome = [(0.98 * math.cos(t) ** 0.80, 0.98 * math.sin(t)) for t in np.linspace(0.0, math.pi / 2 - 0.02, 26)] + [(0.0001, 0.98)]
    o = bpy.data.objects.new("dome", compound("dome", [(spun(dome, 144, 6, 0.045), satin)])); bpy.context.collection.objects.link(o); o.location = (0, 0, 0.14); o.rotation_euler = (0, 0, math.pi / 6)
    for i in range(6): a = math.pi * i / 3 + math.pi / 6; tube([(r * 0.965 * math.cos(a), r * 0.965 * math.sin(a), 0.14 + z) for r, z in dome[::3]], 0.018, g)
    lathe(round_profile([(0.93, 0.0), (1.05, 0.0), (1.05, 0.30), (0.93, 0.30)], 0.03), band, 128); torus(1.045, 0.028, (0, 0, 0.02), m=g); torus(1.045, 0.028, (0, 0, 0.29), m=g)
    ball(0.165, (0, 0, 1.24), m=g); torus(0.12, 0.035, (0, 0, 1.115), m=g); cyl(0.15, 0.06, (0, -1.07, 0.155), (90, 0, 0), b=0.02, m=g, v=48); ball(0.095, (0, -1.10, 0.155), (1, 0.5, 1), mat("jade", "#22b07d", rough=0.12, coat=1, sss=0.05), 32)
    shoot(png, px, 2.36, 2.36, samples, (0, 0, 0.62), 12)


def turned(pts, deg): c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return [(x * c - y * s, x * s + y * c) for x, y in pts]


def diamond(gold, word="福", side=1.86, flakes=70, seed=3):
    """red paper on its corner, flecked with gold, one word written on it"""
    paper = mat("paper", "#cf1a20", rough=0.55, coat=0.12, sss=0.02); rnd = random.Random(seed); line = lambda k, w, r=0.05: tube([(x, -0.040, z) for x, z in turned(rrect(side * k, side * k, r), 45)], w, gold, cyclic=True, res=2)
    shape(turned(rrect(side, side, 0.05), 45), 0.06, 0.022, (0, 0, 0), (90, 0, 0), paper); line(0.915, 0.0165); line(0.845, 0.0075)
    for q in range(4):      # a flower cut out of gold in every corner
        a = math.radians(90 * q + 90); m = Vector((math.cos(a), 0, math.sin(a))) * side * 0.485
        for i in range(5): b = a + 2 * math.pi * i / 5; cyl(0.046, 0.014, tuple(m + Vector((math.cos(b), 0, math.sin(b))) * 0.060 + Vector((0, -0.036, 0))), (90, 0, 0), b=0.004, m=gold, v=24)
        cyl(0.020, 0.020, tuple(m + Vector((0, -0.036, 0))), (90, 0, 0), b=0.004, m=paper, v=20)
    for i in range(flakes):
        x, z = turned([(rnd.uniform(-0.40, 0.40) * side, rnd.uniform(-0.40, 0.40) * side)], 45)[0]; r = rnd.uniform(0.006, 0.020); shape([(r * rnd.uniform(0.6, 1.2) * math.cos(k * 1.256), r * rnd.uniform(0.6, 1.2) * math.sin(k * 1.256)) for k in range(5)], 0.004, 0.0008, (x, -0.0335, z), (90, 0, 0), gold)
    zh(word, 1.30, 0.012, (0.0, -0.046, 0.0), gold, b=0.008)


def paper(png, word, px, samples):
    """福 for the front page, 新春快乐 a word at a time for the big screen's window"""
    reset(); room("#5a3a2c", "#fff1da"); studio(rimA="#ffc06a", rimB="#ff9fb0", key=300, rim=120); light("AREA", (-2.6, -5.2, 1.2), (0, 0, 0), 60, "#fff4e2", 1.4, 3.4); light("AREA", (1.2, -5.2, -2.4), (0, 0, 0), 26, "#ffd9a6", 3.6, 0.8)
    diamond(leafgold(), word, flakes=70 if word == "福" else 34); shoot(png, px, 2.74, 2.74, samples)


def lamp_shot(png, px, samples, word=None):
    """the big screen's lanterns, in front of the window where one hangs the rest of the year (tv_props.py: the same frame), and without a word the one on the bar at the bottom of a phone"""
    reset(); room("#6a4a5c", "#fff0da"); studio(rimA="#ffc06a", rimB="#ff8fa0", key=170, rim=230); g = foil("lg", GOLDEN, 0.22)
    if word:
        put(lantern("big", 0.34, 18, 144, tall=0.80, hot="#ff6a1c"), (0, 0, 0.02), 0.80, spin=math.pi / 18); zh(word, 0.86, 0.012, (0, -0.835, 0.03), leafgold("ink", 0.75), b=0.008); capsule((0, 0, 0.70), (0, 0, 3.4), 0.010, g)
        camera(-6, 2.0, (0, 0, -0.10)); s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = px, round(px * 1.75); c = s.camera.data; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 2.0
        s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)
    else:
        put(lantern("dock", 0.50, 14, 112, tall=0.86, fringe=False), (0, 0, 0), 0.80, spin=math.pi / 14); torus(0.085, 0.026, (0, 0, 0.90), (90, 0, 0), g, 48); shoot(png, px, 2.0, 2.0, samples, (0, 0, 0.12))


# ---------------------------------------------------------------- the wish jar (wishjar.py), on the same table
def packet(loc, rot, k, gold, word="福"):
    """a red envelope lying down, 1 long"""
    with Collect() as c:
        box((0.62, 0.05, 1.0), (0, 0, 0), r=0.022, m=mat("env", "#dd1c26", rough=0.42, coat=0.35, sss=0)); shape([(-0.30, 0.49), (0.30, 0.49), (0.30, 0.30), (0.0, 0.12), (-0.30, 0.30)], 0.016, 0.005, (0, -0.030, 0), (90, 0, 0), mat("flap", "#b81220", rough=0.45, coat=0.3, sss=0)); tube([(-0.30, -0.041, 0.30), (0, -0.041, 0.12), (0.30, -0.041, 0.30)], 0.0085, gold)
        cyl(0.150, 0.022, (0, -0.036, -0.05), (90, 0, 0), b=0.008, m=gold, v=48); zh(word, 0.21, 0.003, (0, -0.052, -0.05), mat("seal", "#b81220", rough=0.5, coat=0.2, sss=0), b=0.0015); tube([(-0.26, -0.030, -0.44), (0.26, -0.030, -0.44)], 0.006, gold)
    return group(c.objs, loc, rot, k)


def necktie(front):
    """a red cord round the jar's neck, the half of it behind the stars or the half before them, and a small 福 hanging from it (as xmas.py's bow)"""
    import wishjar as W
    v = mat("cord", "#d2151f", rough=0.5, coat=0.25, sss=0); a = 0.44 + W.WALL + 0.004
    for z in (1.215, 1.245, 1.275): W.half(round_profile([(a, z - 0.015), (a + 0.026, z - 0.015), (a + 0.026, z + 0.015), (a, z + 0.015)], 0.012), v, front)
    if not front: return
    y = -a - 0.055; g = leafgold("charm")
    for s in (-1, 1): tube([(0, y, 1.245), (s * 0.13, y - 0.02, 1.330), (s * 0.235, y, 1.265), (s * 0.15, y + 0.01, 1.195), (0, y, 1.245)], 0.019, v, bez=True); tube([(0, y, 1.245), (s * 0.05, y - 0.02, 1.16), (s * 0.135, y - 0.01, 1.05)], 0.016, v, bez=True); ball(0.026, (s * 0.137, y - 0.01, 1.04), m=g, seg=20)
    ball(0.046, (0, y - 0.012, 1.245), (1, 0.8, 1), v, 24)
    with Collect() as c: diamond(g, flakes=0)
    group(c.objs, (0, y - 0.040, 1.02), (0, 0, 0), 0.128); capsule((0, y - 0.03, 1.20), (0, y - 0.03, 1.18), 0.010, g)


def gilded(RD, z=0.0022):
    """the paper-cut, laid on the lacquer: its gold where the drawing is, nothing where it isn't"""
    import cairosvg
    png = f"{OUT}/sp-gilded.png"; cairosvg.svg2png(bytestring=papercut(0.865, 0.37, 9, False).encode(), write_to=png, output_width=2600, output_height=2600)
    bpy.ops.mesh.primitive_plane_add(size=2 * 1.42 * (RD - 0.022) / 1.235, location=(0, 0, z)); o = bpy.context.object; m = mat("gilded", "#ffc65c", rough=0.30, metal=0.7, coat=0.5, sss=0, emit=0.10); nt = m.node_tree; i = nt.nodes.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(png, check_existing=False); nt.links.new(i.outputs["Alpha"], nt.nodes["Principled BSDF"].inputs["Alpha"]); give(o, m); return o


def jar_table(px):
    """the wish jar's table, and what lies on it round the jar; gives its lights"""
    import wishjar as W
    RD = X.JAR_TABLE; gold = red_disc(RD); under = floor_of(W.FAR, W.PITCH, -W.DROP - W.TALL / 2); lit = fruit_round(RD, 176 if px > 700 else 120, lambda y, z, r: under(y, z - W.LOOK, r), 0.86); gilded(RD); g = leafgold()
    lamp = light("POINT", (0, 0, 0.42), (0, 0, 0), 8, "#ffe0a8"); lamp.data.shadow_soft_size = 0.42; lamp.visible_glossy = False; lamp.visible_transmission = False
    with Collect() as c:      # (its lid, as wishjar.lid's, in red and gold)
        lathe(round_profile([(0, 0.0), (0.47, 0.0), (0.515, 0.03), (0.515, 0.13), (0.46, 0.185), (0, 0.20)], 0.05), mat("lid", "#c8141f", rough=0.2, coat=1, sss=0), 128)
        torus(0.515, 0.014, (0, 0, 0.045), m=gold); torus(0.36, 0.006, (0, 0, 0.196), m=gold); o = W.paper_star(0.22, 0.12, mat("lids", "#ffd46b", rough=0.22, metal=0.3, coat=1, emit=0.1)); o.location = (0, 0, 0.195)
    group(c.objs, (-0.78, 0.26, 0.02), (0, 3, 24))
    # two red envelopes, one on the other
    packet((-0.62, -0.73, 0.016), (-90, 0, 34), 0.37, g); packet((-0.43, -0.86, 0.034), (-88, 0, 8), 0.37, g, "春")
    # tangerines, one more on top, an ingot by them
    fr = orange(); lv = [leaf(), leaf("leaf2", "#3aa655", droop=0.5)]; rnd = random.Random(3)
    for i, (x, y, r, z) in enumerate(((0.50, -0.70, 0.112, 0), (0.71, -0.60, 0.108, 0), (0.62, -0.84, 0.110, 0), (0.61, -0.71, 0.106, 0.158))):
        up = Vector((rnd.uniform(-0.25, 0.25), rnd.uniform(-0.35, 0.1), 1)); put(fr, (x, y, z + r * 0.84), r, up, i * 1.7)
        for s in (-1, 1) if i in (0, 3) else (1,): put(lv[i % 2], (x + 0.0, y, z + r * 1.58), 0.135, (0, -0.15, 1), 0.7 + i * 1.9 + s * 1.2)
    put(ingot(), (0.27, -0.99, 0.050), 0.118, (0.05, -0.12, 1), 0.35)
    # petals that have come down on it, and two flowers
    ps = [fallen("p1", "#ff7d99", "#ffc2ce"), fallen("p2", "#ffb0be", "#fff0ee", 0.35), fallen("p3", "#d81f48", "#ff6a86", 0.65)]; bl = blooms(0.05)
    for i in range(20): a = rnd.uniform(-1.3, 1.3); r = rnd.uniform(0.66, 1.08); put(ps[i % 3], (r * math.sin(a), -r * math.cos(a), 0.010), 0.058 * rnd.uniform(0.8, 1.2), (rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25), 1), rnd.uniform(0, 6.28))
    for x, y, r, k in ((-0.12, -1.00, 0.070, 0), (0.93, -0.36, 0.062, 1), (-0.93, -0.40, 0.066, 3)): put(bl[k], (x, y, 0.012), r, (0.05, -0.18, 1), x * 5)
    return lit


def wish_jar(part, png, px, samples):
    """`scene`, `front`, `pile`: what each of them is, wishjar.py says (as xmas.py's)"""
    import json, wishjar as W
    reset(); lit_room(165, 230); W.strips(); lit = []
    light("AREA", (0, 3.6, 4.4), (0, 0.2, 0), 36, "#ffe9c4", 4.5, 2.2); light("AREA", (0, -5.2, 0.5), (0, -1.2, -0.1), 60, "#fff3e0", 5.0, 1.0)
    if part != "front": lit = jar_table(px); necktie(False); W.half(W.walls(), W.glass(), False)
    f = W.half(W.walls(), W.glass("glassf"), True); f.visible_camera = part != "scene"
    if part != "scene": necktie(True)
    if part == "pile": W.heap(json.load(open(f"{OUT}/wishpile.json")))
    W.eye(px); W.shoot(png, samples)
    if lit: X.aglow(png, lit, 0.075, 0.42)


# ---------------------------------------------------------------- the big screen's room
def kumquat(loc, k=1.0, seed=5):
    """a kumquat tree in a red pot, red envelopes tied to it, as by every door at New Year"""
    rnd = random.Random(seed); g = leafgold("tgold"); lv = [leaf("tl1", "#1d7a3c", W=0.42), leaf("tl2", "#2f9a4c", W=0.46, droop=0.5), leaf("tl3", "#155f33", W=0.40)]; fr = orange("kum", "#ff8a12")
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.30, 0), (0.40, 0.42), (0.43, 0.44), (0.43, 0.50), (0.38, 0.50), (0.36, 0.44), (0, 0.44)], 0.03), mat("pot", "#c2141e", rough=0.18, coat=1, sss=0), 96); torus(0.425, 0.016, (0, 0, 0.47), m=g); zh("吉", 0.30, 0.006, (0, -0.372, 0.22), g, b=0.003); cyl(0.36, 0.02, (0, 0, 0.45), m=mat("soil", "#3a241c", rough=0.9, coat=0, sss=0))
        tube([(0, 0, 0.44), (0.03, 0, 0.72), (-0.02, 0.02, 1.05), (0.0, 0, 1.6)], 0.036, mat("trunk", "#6a4630", rough=0.8, coat=0.1, sss=0), bez=True)
        H = lambda q, z: Vector((math.cos(q) * math.sqrt(max(0, 1 - z * z)) * 0.50, math.sin(q) * math.sqrt(max(0, 1 - z * z)) * 0.44, 1.22 + z * 0.64))
        for i in range(1500):
            z = rnd.uniform(-0.92, 1.0); q = rnd.uniform(0, 6.283); s = rnd.uniform(0.62, 1.03); p = H(q, z); mid = Vector((0, 0, 1.22)); p = mid + (p - mid) * s; n = (p - mid).normalized(); d = (n * 0.7 + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.9)))).normalized(); o = put(rnd.choice(lv), tuple(p), rnd.uniform(0.13, 0.19)); side = n.cross(d); o.rotation_quaternion = Matrix((d, side.normalized(), d.cross(side).normalized())).transposed().to_quaternion()
        for i in range(74): z = -0.80 + 1.68 * (i + 0.5) / 74; q = i * 2.39996; p = H(q, z); mid = Vector((0, 0, 1.22)); put(fr, tuple(mid + (p - mid) * rnd.uniform(1.0, 1.07)), rnd.uniform(0.046, 0.058), (0.3 * math.cos(q), 0.3 * math.sin(q), 1), q)
        for i, (x, z) in enumerate(((-0.30, 1.50), (0.12, 1.62), (0.34, 1.30), (-0.10, 1.18), (-0.40, 1.02), (0.20, 0.90))): y = -0.47 * math.sqrt(max(0.1, 1 - (x / 0.52) ** 2 - ((z - 1.22) / 0.68) ** 2)) - 0.05; packet((x, y, z), (0, 6 * math.sin(i * 2.2), 14 * math.sin(i * 1.3)), 0.21, g); capsule((x, y + 0.02, z + 0.10), (x, y + 0.08, z + 0.20), 0.004, g)
    return group(c.objs, loc, (0, 0, 0), k)


def branches(loc, k=1.0, seed=2):
    """a tall vase with plum branches in flower"""
    rnd = random.Random(seed); bl = blooms(0.06); b = bud(); bark = mat("vbark", BARK, rough=0.7, coat=0.15, sss=0); g = leafgold("vgold")
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.13, 0), (0.15, 0.03), (0.25, 0.42), (0.23, 0.62), (0.09, 0.80), (0.085, 0.92), (0.13, 0.98), (0.10, 0.98), (0.06, 0.92), (0, 0.80)], 0.05), mat("vase", "#f6efe4", rough=0.12, coat=1, sss=0.05), 96)
        for z, r in ((0.045, 0.163), (0.66, 0.205), (0.935, 0.094)): torus(r, 0.008, (0, 0, z), m=g)
        zh("春", 0.30, 0.004, (0, -0.252, 0.40), mat("vred", "#c8141f", rough=0.4, coat=0.4, sss=0), b=0.002)
        for i, (x, y, top, lean) in enumerate(((-0.34, 0.02, 1.86, -0.5), (0.10, -0.02, 2.30, 0.12), (0.52, 0.0, 1.98, 0.6), (0.30, 0.05, 1.50, 0.5))):
            p0, p3 = Vector((0, 0, 0.90)), Vector((x, y, top)); p1 = p0.lerp(p3, 0.35) + Vector((-0.10 * lean, 0, 0.05)); p2 = p0.lerp(p3, 0.70) + Vector((0.12 * lean, 0, -0.03)); P = [p0, p1, p2, p3]; tube([tuple(p) for p in P], 0.020, bark, bez=True, radii=[1.3, 1.1, 0.8, 0.45])
            at = lambda t: (P[0].lerp(P[1], t / 0.35) if t < 0.35 else P[1].lerp(P[2], (t - 0.35) / 0.35) if t < 0.7 else P[2].lerp(P[3], (t - 0.7) / 0.3))
            for j in range(13):
                t = 0.26 + 0.74 * j / 12; q = at(t) + Vector((rnd.uniform(-0.06, 0.06), -0.03 - 0.03 * rnd.random(), rnd.uniform(-0.05, 0.05))); up = (rnd.uniform(-0.7, 0.7), -1, rnd.uniform(-0.2, 0.7))
                if j % 4 == 3: put(b, tuple(q), 0.030, up)
                else: put(bl[(i + j) % 4], tuple(q), rnd.uniform(0.060, 0.092), up, rnd.uniform(0, 6.28))
            for j in range(3):
                t = 0.45 + 0.18 * j; q = at(t); r = q + Vector((0.16 * (-1) ** (i + j), -0.03, 0.13)); tube([tuple(q), tuple(r)], 0.010, bark); put(bl[(i + 2 * j) % 4], tuple(r), 0.070, (0.2 * (-1) ** j, -1, 0.4), j); put(b, tuple(q.lerp(r, 0.55) + Vector((0, -0.02, 0.02))), 0.026, (0.5, -0.4, 1))
    return group(c.objs, loc, (0, 0, 0), k)


def dressed(px):
    """what the Lunar New Year puts in the room: a kumquat tree and plum branches by the window, flowers, tangerines and small lanterns along the back of the booth, firecrackers at its ends"""
    import tv_room as R
    def more():
        kumquat((-2.12, 1.60, R.FLOOR + 0.12), 1.0); branches((-1.50, 1.72, R.FLOOR + 0.28), 0.92)
        rnd = random.Random(8); bl = blooms(0.0, 0.62); fr = [orange(), orange("peel2", "#ff9c1c")]; lv = [leaf(), leaf("leaf2", "#3aa655", droop=0.5)]; lamp = lantern("small", 0.8, 14, 56); a0, a1, rad = R.A0 + 1, R.A1 - 1, 2.262
        def line(t): a = math.radians(a0 + (a1 - a0) * t); return np.array([rad * math.sin(a), R.SEAT_Y + rad * math.cos(a), 0.43])
        def at(t): p = line(t); o = p - np.array([0, R.SEAT_Y, 0.43]); o /= np.linalg.norm(o); e = abs(2 * t - 1) ** 2; return p, o * (0.055 + 0.03 * e), np.array([0, 0, 0.055 + 0.05 * e])
        eye = Vector((0, -math.cos(R.PITCH), math.sin(R.PITCH))) * R.EYE
        for i, (p, r) in enumerate(pressed(270 if px > 1500 else 210, at, [0.050, 0.062, 0.075, 0.090], 11, k=lambda t: 0.88 + 0.34 * abs(2 * t - 1) ** 3)):
            p.z = max(p.z, 0.375 + r * 0.8); to = (eye - p).normalized(); k = i % 9
            if k in (2, 6): put(fr[i % 2], tuple(p), r * 0.94, to * 0.5 + Vector((rnd.uniform(-0.5, 0.5), 0, 1)), rnd.uniform(0, 6)); put(lv[i % 2], tuple(p + Vector((0, 0, r * 0.7)) + to * r * 0.3), r * 1.5, to * 0.6 + Vector((0, 0, 1)), rnd.uniform(0, 6.28))
            elif k == 4: put(lamp, tuple(p + to * 0.06 + Vector((0, 0, 0.02))), r * 1.12)
            else: put(bl[rnd.choice((0, 0, 1, 2, 2, 3))], tuple(p + to * r * 0.3), r * 1.32, to + Vector((rnd.uniform(-0.55, 0.55), 0, rnd.uniform(-0.35, 0.55))), rnd.uniform(0, 6.28))
        bulb = mat("blamp", "#ffd9a0", rough=0.3, coat=0.4, sss=0, emit=11)
        for i in range(40): t = (i + 0.5) / 40; p = Vector(line(t)); o = (p - Vector((0, R.SEAT_Y, 0.43))).normalized(); ball(0.0165, tuple(p - o * 0.155 + Vector((0, 0, 0.02 + 0.05 * (i % 3)))), m=bulb, seg=12)
        crack = cracker(); twine = mat("twine", "#e0b45a", rough=0.5, coat=0.2, sss=0)
        for t, q in ((0.0, 3), (1.0, 4)):
            p = Vector(line(t)); o = (p - Vector((0, R.SEAT_Y, 0.43))).normalized(); s_ = p - o * 0.22 + Vector((0, -0.05, 0)); string_of((s_.x, s_.y, 0.32), 10, 0.150, crack, twine, seed=q)
            for x, z, r, k in ((0, 0.42, 0.150, 2), (-0.15, 0.50, 0.110, 1), (0.15, 0.48, 0.115, 0)): put(bl[k], (s_.x + x, s_.y - 0.07 - 0.03 * (k == 2), z), r, (x, -1, 0.65), x * 9)
    return more


def tv_room_fest(hour, draft):
    import tv_room as R
    from tv import city_with_sky
    end = "" if hour == "night" else f"-{hour}"; seen = f"{OUT}/sp-seen-{hour}.png"; city = f"{OUT}/tv-city{end}.png"; px = 1080 if draft else 2160
    if not os.path.exists(city): Image.open(os.path.join(HERE, f"../../public/art/v1/tv/city-{hour}.webp")).convert("RGBA").save(city)      # (drawn before: tv.py)
    city_with_sky(hour).save(seen); R.CLOTH.update(velvet=("#9c1226", "#ff9a86"), curtain=("#c08a3c", "#ffe9c0"), rug="#4d0f1c", planks=("#3b1d1a", "#2f1614", "#150807"))
    R.draw_room(f"{OUT}/sp-room{end}.png", seen, px, 20 if draft else 34, hour, more=dressed(px))


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    if "all" in names: names = ["table", "jar", "inlay", "garland", "petals", "drift", "hat", "fu", "dock", "lantern", "room", "room-dusk", "room-day"]
    os.makedirs(OUT, exist_ok=True); half = 2 if draft else 1; q = 24 if draft else 56
    for name in names:
        t0 = time.time()
        if name == "table":
            png = f"{OUT}/sp-table.png"; table_top(png, 1456 // half, q)
            if not draft: webp(gone(bloom(Image.open(png), floor=0.86)), "table", 1296, 68, 86)
        elif name == "inlay": inlay()
        elif name == "garland":
            for part in ("green", "a", "b"): garland(f"{OUT}/sp-garland-{part}.png", part, 1200 // half, q if part == "green" else 16)
            if not draft: webp(Image.open(f"{OUT}/sp-garland-green.png"), "garland", 800, 82); webp(alight(f"{OUT}/sp-garland-a.png"), "lights-a", 800, 78); webp(alight(f"{OUT}/sp-garland-b.png"), "lights-b", 800, 78)
        elif name == "petals":
            png = f"{OUT}/sp-petals.png"; petal_strip(png, 1800 // half, q)
            if not draft: webp(Image.open(png), "petals", 900, 84, 90)
        elif name == "drift": png = f"{OUT}/sp-drift.png"; drift(png, 1152 // half, q); webp(Image.open(png), "drift", 576, 84, 92) if not draft else None
        elif name == "hat": png = f"{OUT}/sp-hat.png"; cap(png, 320 // half, q); webp(Image.open(png), "hat", 96, 86, 92) if not draft else None
        elif name.startswith("fu"):
            for k, word in dict(fu="福", xin="新", chun="春", kuai="快", le="乐").items():
                if name[3:] and k != name[3:]: continue
                png = f"{OUT}/sp-{k}.png"; paper(png, word, (960 if k == "fu" else 480) // half, q); webp(Image.open(png), k if k == "fu" else f"word/{k}", 480 if k == "fu" else 208, 84, 90) if not draft else None
        elif name == "dock": png = f"{OUT}/sp-dock.png"; lamp_shot(png, 384 // half, q); webp(Image.open(png), "dock", 192, 84, 90) if not draft else None
        elif name == "lantern":
            for k, word in (("fu", "福"), ("chun", "春")): png = f"{OUT}/sp-lantern-{k}.png"; lamp_shot(png, 420 // half, q, word); webp(Image.open(png), f"lantern-{k}", 420, 82, 90) if not draft else None
        elif name.startswith("jar"):
            for part in [name[4:]] if name[4:] else ["scene", "front", "pile"]:
                png = f"{OUT}/sp-jar-{part}.png"; wish_jar(part, png, 1296 // half, round(q * 1.5))
                if not draft: webp(gone(Image.open(png)) if part == "scene" else Image.open(png), f"jar/{part}", 1296, 80)
        elif name.startswith("room"): hour = name[5:] or "night"; tv_room_fest(hour, draft); X.pack_room(hour, "sp", 0.95) if not draft else None
        print("drew", name, round(time.time() - t0), "s", flush=True)
