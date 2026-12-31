"""The places the table's celebrations happen in (src/online/fire): draw them and put them in site/public/art/v1/party.

    python parties.py [birthday toast xmas congrats welcome thanks]     both shapes of each: wide for a TV, tall for a phone
    python parties.py things                                            the beer, the bottle, the coin... that fly about there
    python parties.py --draft birthday                                  a third of the size and quick
    python parties.py pack                                              the page's files of what has been drawn

Everybody at the table stands in front of it, along the foot, and the words hang in the upper third: both are kept clear
and quiet, and what there is to look at stands at the sides, over them and behind. A picture takes two to five
minutes on two cores. The big PNGs stay in scripts/art/out (not in git)."""
import math, os, random, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/party")
NAMES = ["birthday", "toast", "xmas", "congrats", "welcome", "thanks"]
# how much of the set is seen, up and down; the picture's size
SHAPES = dict(wide=(1440, 960, 6.4), tall=(720, 1440, 8.6))

if "pack" not in sys.argv:
    import bpy
    from mathutils import Vector
    from kit import *
    import models, party


def stage(view, sky="#1a1030", amb=0.35):
    """an empty set, its eye at the height of somebody standing in it; gives back half its width"""
    s = reset(); W, H, tall = SHAPES[view]
    s.render.film_transparent = False
    n = s.world.node_tree.nodes; bg = [x for x in n if x.type == "BACKGROUND"][0]
    for l in list(bg.inputs[0].links): s.world.node_tree.links.remove(l)
    bg.inputs[0].default_value = srgb(sky); bg.inputs[1].default_value = amb
    d = 16; c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    mid = tall / 2 - 1.05
    o.location = (0, -d, mid + 0.7); o.rotation_euler = (Vector((0, 0, mid)) - o.location).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "VERTICAL"; c.sensor_height = 24; c.lens = 24 * d / tall; s.camera = o
    c.dof.use_dof = True; c.dof.focus_distance = d; c.dof.aperture_fstop = 0.55
    return tall / 2 * W / H, tall


def lamp(kind, loc, to, e, col="#ffffff", size=2.0, size_y=None): return light(kind, loc, to, e, col, size, size_y)


def floor(col, rough=0.18, y=4.0, coat=0.9):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y - 12, 0)); o = bpy.context.object; o.scale = (60, 24, 1); return give(o, mat("floor", col, rough=rough, coat=coat, sss=0))


def wall(col, y=4.0, rough=0.7, top=20):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, top / 2), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (60, top, 1); return give(o, mat("wall", col, rough=rough, coat=0, sss=0))


def curtain(x0, x1, y, col, top=11.0, fold=0.34, deep=0.16, rough=0.45, hem=0.02):
    """a hanging cloth in folds, from x0 to x1; `top`: how high, or how high at each x"""
    n = max(24, int(abs(x1 - x0) / fold * 14)); v, f = [], []
    for i in range(n + 1):
        t = i / n; x = x0 + (x1 - x0) * t; w = math.sin(t * abs(x1 - x0) / fold * math.pi * 2) + 0.35 * math.sin(t * abs(x1 - x0) / fold * math.pi * 3.1 + 1)
        t1 = top(x) if callable(top) else top
        for z in (hem, t1 * 0.5, t1): v.append((x, y + deep * w * (1.0 if z < t1 else 0.8), z))
    for i in range(n):
        for j in range(2): a = i * 3 + j; f.append((a, a + 3, a + 4, a + 1))
    me = bpy.data.meshes.new("curtain"); me.from_pydata(v, [], f); o = bpy.data.objects.new("curtain", me); bpy.context.collection.objects.link(o)
    smooth(o); return give(o, mat("cloth", col, rough=rough, coat=0.25, sss=0.1))


def balloon(loc, col, k=1.0, string=True, lean=0.0):
    m = mat("bal", col, rough=0.09, coat=1.0, sss=0.16)
    with Collect() as c:
        ball(0.5, (0, 0, 0), (0.92, 0.92, 1.08), m, 40); cyl(0.055, 0.09, (0, 0, -0.565), b=0.01, m=m, r2=0.012, v=24)
        if string: tube([(0, 0, -0.6), (0.06, 0, -1.2), (-0.04, 0, -1.9), (0.03, 0, -2.8)], 0.008, mat("str", "#e9e4ff", rough=0.6, coat=0), bez=True)
    return group([o for o in c.objs if o.parent is None], loc, (0, lean, 0), k)


def bulbs(pts, r=0.07, col="#ffdf9a", emit=9.0):
    m = mat("bulb", col, rough=0.2, coat=1, emit=emit)
    for p in pts: ball(r, p, (1, 1, 1), m, 16)


def swag(x0, x1, z, dip, y, n=16):
    """points along something hanging between two nails"""
    return [(x0 + (x1 - x0) * i / n, y, z - dip * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]


def bunting(x0, x1, z, dip, y, cols, n=11, k=0.36):
    pts = swag(x0, x1, z, dip, y, n * 2); tube(pts, 0.018, mat("cord", "#fff6e6", rough=0.6, coat=0))
    for i in range(n):
        a, b = pts[2 * i], pts[2 * i + 1]; ang = math.degrees(math.atan2(pts[2 * i + 2][2] - a[2], pts[2 * i + 2][0] - a[0]))
        shape([(-k * 0.52, 0), (k * 0.52, 0), (0, -k * 1.25)], 0.03, 0.01, (b[0], b[1], b[2]), (90, -ang, 0), mat("flag", cols[i % len(cols)], rough=0.5, coat=0.4, sss=0.1))


def made(fn, loc, k=1.0, yaw=0):
    """one of the kit's toys, set down somewhere"""
    with Collect() as c: fn()
    return group([o for o in c.objs if o.parent is None], loc, (0, 0, yaw), k)


def present(loc, w, h, col, rib, yaw=0):
    with Collect() as c:
        box((w, w, h), (0, 0, h / 2), r=0.05, m=mat("g", col, rough=0.24, coat=1)); y = mat("r", rib, rough=0.2, coat=1)
        box((w * 0.17, w * 1.02, h * 1.02), (0, 0, h / 2), r=0.02, m=y, seg=3); box((w * 1.02, w * 0.17, h * 1.02), (0, 0, h / 2), r=0.02, m=y, seg=3)
        for s in (-1, 1): torus(w * 0.17, w * 0.05, (s * w * 0.17, 0, h + w * 0.1), (90, s * 24, 0), y, 48)
    return group([o for o in c.objs if o.parent is None], loc, (0, 0, yaw))


def bokeh(n, y, x, z0, z1, cols, r=(0.05, 0.16), emit=5.0, seed=1):
    """lights a long way off: the eye's focus is on the front, and each opens into a disc"""
    rs = random.Random(seed); ms = [mat("bk", c, rough=1, coat=0, sss=0, emit=emit) for c in cols]
    for _ in range(n): ball(rs.uniform(*r), (rs.uniform(-x, x), y + rs.uniform(-1, 1), rs.uniform(z0, z1)), (1, 1, 1), rs.choice(ms), 12)


# ---------------------------------------------------------------- 生日快乐: a room somebody has been blowing up balloons in
def birthday(view):
    w, tall = stage(view, "#2a1238", 0.5); rs = random.Random(5); cols = ["pink", "lemon", "cyan", "violet", "coral", "mint", "rose"]
    floor("#54257a", 0.16); wall("#4a1f6e")
    # a round pale panel to stand in front of, balloons climbing round it
    R = min(2.55, w * 0.86); cz = 2.35 if view == "wide" else 3.0
    cyl(R, 0.12, (0, 3.2, cz), (90, 0, 0), 0.05, mat("panel", "#8a2a72", rough=0.55, coat=0.3, sss=0.03), 160); torus(R, 0.055, (0, 3.12, cz), (90, 0, 0), mat("ring", "#ffe08a", rough=0.18, coat=1, metal=0.3, emit=0.5))
    for i in range(46):
        a = math.radians(-205 + i * 3.6 if i < 30 else 20 + (i - 30) * 5.2); q = R + rs.uniform(-0.22, 0.26); k = rs.uniform(0.34, 0.80)
        balloon((q * math.cos(a), 2.9 - rs.uniform(0, 0.7), cz + q * math.sin(a)), cols[(i * 3) % 7], k, False, rs.uniform(-40, 40))
    for s in (-1, 1):
        for i in range(7 if view == "wide" else 4): balloon((s * (w * 0.80 + rs.uniform(-0.55, 0.45) * (1.3 if view == "wide" else 0.4)), rs.uniform(-0.4, 2.0), rs.uniform(1.9, tall - 2.4)), cols[(i * 2 + (s > 0) * 3) % 7], rs.uniform(0.85, 1.25), True, rs.uniform(-8, 8))
        x = s * w * 0.80; present((x, 0.6, 0), 1.0, 0.72, "#ff5fa2" if s > 0 else "#31b9ff", "#ffe08a", s * 14); present((x - s * 0.55, -0.35, 0), 0.62, 0.5, "#f5df3b" if s > 0 else "#ff6b5e", "#ffffff", -s * 20); present((x + s * 0.1, 0.6, 0.72), 0.6, 0.42, "#8c86ff" if s > 0 else "#4be38f", "#fff3dc", s * 30)
    top = tall - 1.15
    bunting(-w * 1.1, 0.0, top, 0.75, 0.4, ["#ff5fa2", "#f5df3b", "#31b9ff", "#b072ff"]); bunting(0.0, w * 1.1, top, 0.75, 0.4, ["#4be38f", "#ff6b5e", "#f5df3b", "#31b9ff"])
    lamp("AREA", (-3, -8, 8), (0, 1, 1.5), 1100, "#fff0dc", 4); lamp("AREA", (5, -7, 4), (0, 2, 2), 420, "#ffc9e6", 4); lamp("AREA", (0, 0.5, tall + 2), (0, 2.5, 0), 500, "#ff9ad0", 4)
    lamp("AREA", (-w - 2, 2, 3), (0, 1, 1), 380, "#31b9ff", 2, 4); lamp("AREA", (w + 2, 2, 3), (0, 1, 1), 380, "#ffb82e", 2, 4)


# ---------------------------------------------------------------- 干杯: a bar, its shelves lit from behind
def toast(view):
    w, tall = stage(view, "#1d0d06", 0.35); rs = random.Random(9)
    wood = mat("wood", "#7a3d1b", rough=0.42, coat=0.5, sss=0.02); dark = mat("dark", "#3a1a0c", rough=0.4, coat=0.6)
    floor("#3b1c0e", 0.2); wall("#4a2110", 4.4)
    glass = ["#2fae66", "#ffb02e", "#ff6a3d", "#e5304a", "#2f8fd8", "#ffe7a8", "#8a4bd6"]
    back = mat("glow", "#e8681c", rough=1, coat=0, sss=0, emit=0.62)
    rows = 3 if view == "wide" else 4
    for r in range(rows):
        z = 1.75 + r * 1.35; box((w * 2.6, 0.7, 0.09), (0, 3.7, z), r=0.03, m=wood); box((w * 2.6, 0.03, 0.95), (0, 4.2, z + 0.52), r=0.01, m=back)
        x = -w * 1.2
        while x < w * 1.2:
            c = rs.choice(glass); k = rs.uniform(0.82, 1.12); m = mat("btl", c, rough=0.05, coat=1, sss=0, emit=0.34); r0 = rs.uniform(0.12, 0.17)
            lathe(round_profile([(0, 0), (r0, 0), (r0, 0.52 * k), (0.05, 0.70 * k), (0.05, 0.92 * k), (0, 0.92 * k)], 0.03), m, 40, (x, 3.65 + rs.uniform(-0.1, 0.1), z + 0.045)); cyl(0.055, 0.07, (x, 3.65, z + 0.05 + 0.93 * k), b=0.01, m=mat("cap", "#ffe08a", rough=0.2, coat=1, metal=0.4), v=24)
            x += r0 * 2 + rs.uniform(0.10, 0.42)
    for i in range(2, 2 * 5):  # posts between the shelves
        if i % 3 == 0: box((0.12, 0.72, rows * 1.4 + 0.4), (-w * 1.25 + i * w * 0.28, 3.72, 1.7 + rows * 0.7), r=0.03, m=wood)
    # barrels at the sides, mugs on them
    for s in (-1, 1):
        x = s * w * 0.84
        with Collect() as c:
            lathe(round_profile([(0, 0), (0.62, 0), (0.80, 0.75), (0.62, 1.5), (0, 1.5)], 0.05), mat("brl", "#a55a26", rough=0.45, coat=0.4), 96)
            for z, q in ((0.22, 0.70), (0.52, 0.775), (0.98, 0.775), (1.28, 0.70)): torus(q, 0.04, (0, 0, z), m=mat("hoop", "#d9b36a", rough=0.25, coat=0.6, metal=0.7))
        group([o for o in c.objs if o.parent is None], (x, 1.0, 0)); made(models.beer, (x - s * 0.1, 0.9, 1.5), 0.72, 200 if s > 0 else -20)
    # lamps on their wires
    for i in range(7 if view == "wide" else 3):
        x = (i - (3 if view == "wide" else 1)) * (w * 0.31 if view == "wide" else w * 0.7); z = tall - 1.75 + 0.28 * ((i * 5) % 3); tube([(x, 0.6, z + 0.2), (x, 0.6, 20)], 0.012, dark); cyl(0.09, 0.16, (x, 0.6, z + 0.24), b=0.03, m=mat("brass", "#d9b36a", rough=0.2, coat=0.6, metal=0.8), v=32)
        ball(0.20, (x, 0.6, z), (1, 1, 1.1), mat("bulb", "#ffc46b", rough=0.1, coat=1, emit=7), 32); lamp("POINT", (x, 0.2, z - 0.35), (0, 0, 0), 70, "#ffb45c", 0.2)
    lamp("AREA", (-3, -8, 7), (0, 1, 1.5), 620, "#ffd9a8", 4); lamp("AREA", (5, -7, 3), (0, 2, 2), 200, "#ff9a5c", 4); lamp("AREA", (0, 2.6, 0.2), (0, 4.2, 3), 160, "#ff8c42", 4, 0.6)


# ---------------------------------------------------------------- 圣诞快乐: a clearing in the snow, a house with its lights on
def pine(loc, k, lit, seed):
    rs = random.Random(seed); g = mat("pine", "#0f7a58", rough=0.5, coat=0.4, sss=0.08); sn = mat("snow", "#f3f7ff", rough=0.6, coat=0.2, sss=0.3)
    with Collect() as c:
        cyl(0.14, 0.4, (0, 0, 0.2), b=0.03, m=mat("trk", "#7a4a2a", rough=0.6, coat=0.2)); t = [(1.0, 0.3, 1.25), (0.82, 0.85, 1.75), (0.62, 1.4, 2.25), (0.40, 1.95, 2.8)]
        for R, z0, z1 in t:
            lathe(round_profile([(0, z0 + 0.04), (R * 0.9, z0), (R, z0 + 0.08), (0.05, z1), (0, z1)], 0.06), g, 72); lathe(round_profile([(0, z1 + 0.02), (0.06, z1 + 0.02), (R * 0.66, z0 + (z1 - z0) * 0.40), (R * 0.58, z0 + (z1 - z0) * 0.36), (0, z0 + (z1 - z0) * 0.5)], 0.05), sn, 72)
        if lit:
            for i in range(34): a = i * 2.39996; q = i / 34; R, z0, z1 = t[min(3, int(q * 4))]; z = z0 + 0.10 + rs.random() * 0.25; r = R * (1 - (z - z0) / (z1 - z0)) * 1.02; ball(0.06, (r * math.cos(a), r * math.sin(a), z), m=mat("fairy", ("#ffd36b", "#ff5a6e", "#5bd0ff", "#ffd36b", "#c58bff")[i % 5], rough=0.2, coat=1, emit=6), seg=14)
            shape(star(0.30, 0.14), 0.12, 0.04, (0, 0, 2.98), (90, 0, 0), mat("top", "#ffd23f", rough=0.18, coat=1, emit=3.0))
    return group([o for o in c.objs if o.parent is None], loc, (0, 0, seed * 40), k)


def xmas(view):
    w, tall = stage(view, "#0b1a3d", 0.8); rs = random.Random(3); sn = mat("ground", "#e6efff", rough=0.75, coat=0.1, sss=0.25)
    for x, y, z, sx, sy, sz in ((0, 0, -1.55, 14, 7, 1.7), (-w * 1.0, 5.5, -1.2, 5.5, 4, 2.4), (w * 1.05, 6.5, -1.4, 6.5, 4, 3.1), (0, 10, -1.6, 12, 4, 3.4)): ball(1, (x, y, z), (sx, sy, sz), sn, 96)
    # the sky's own light: a moon, stars
    ball(0.72, (-w * (1.02 if view == "wide" else 0.9), 16, tall - (1.0 if view == "wide" else 2.6)), (1, 0.2, 1), mat("moon", "#fff4cf", rough=1, coat=0, emit=3.4), 48)
    st = mat("star", "#ffffff", rough=1, coat=0, sss=0, emit=5)
    for _ in range(90): ball(rs.uniform(0.012, 0.034), (rs.uniform(-w * 2, w * 2), 17, rs.uniform(2.6, tall + 1.6)), (1, 1, 1), st, 8)
    # a house at the left, its windows warm
    hx = -w * 0.74
    with Collect() as c:
        box((2.0, 1.7, 1.35), (0, 0, 0.68), r=0.06, m=mat("log", "#9a5630", rough=0.55, coat=0.2)); shape([(-1.35, 0), (1.35, 0), (0, 1.15)], 2.0, 0.05, (0, 0, 1.32), (90, 0, 0), mat("gable", "#8a4a28", rough=0.55, coat=0.2))
        for s in (-1, 1): box((1.86, 2.25, 0.20), (s * 0.68, 0, 1.98), (0, s * 40, 0), 0.09, sn)
        warm = mat("win", "#ffc45e", rough=0.4, coat=0.2, emit=6)
        for x in (-0.62, 0.62): box((0.46, 0.06, 0.50), (x, -0.86, 0.78), r=0.03, m=warm); box((0.05, 0.09, 0.52), (x, -0.88, 0.78), r=0.01, m=sn, seg=2); box((0.48, 0.09, 0.05), (x, -0.88, 0.78), r=0.01, m=sn, seg=2)
        box((0.44, 0.06, 0.82), (0, -0.86, 0.42), r=0.04, m=mat("door", "#d8344a", rough=0.3, coat=0.8)); torus(0.15, 0.05, (0, -0.92, 0.60), (90, 0, 0), mat("wreath", "#17a066", rough=0.5, coat=0.4)); box((0.34, 0.34, 0.8), (0.62, 0.3, 2.45), r=0.04, m=mat("chim", "#b0563a", rough=0.6, coat=0.1)); box((0.42, 0.42, 0.14), (0.62, 0.3, 2.88), r=0.06, m=sn)
    group([o for o in c.objs if o.parent is None], (hx, 2.6, 0.05), (0, 0, 16), 1.15 if view == "wide" else 0.92); lamp("POINT", (hx + 0.2, 0.9, 0.9), (0, 0, 0), 120, "#ffb45c", 0.4)
    pine((w * 0.80, 1.6, 0), 1.22 if view == "wide" else 1.02, True, 4)
    for x, y, k, q in ((w * 0.46, 5.2, 1.0, 5), (-w * 0.30, 6.4, 1.05, 6), (w * 0.10, 7.6, 0.95, 7), (-w * 1.08, 1.0, 1.35, 8), (w * 1.12, 4.4, 1.5, 9), (-w * 0.58, 7.0, 1.2, 10)): pine((x, y, 0.1), k, False, q)
    present((w * 0.52, 0.5, 0.1), 0.62, 0.5, "#e5304a", "#ffe08a", 18); present((w * 0.66, -0.2, 0.08), 0.48, 0.36, "#22d3a6", "#ffffff", -14)
    # lights strung over the clearing
    for a, b, z in ((-w * 1.1, 0.15 * w, tall - 1.35), (0.15 * w, w * 1.15, tall - 1.35)):
        pts = swag(a, b, z, 0.62, 0.6, 18); tube(pts, 0.012, mat("wire", "#0c2a22", rough=0.6, coat=0))
        for i, p in enumerate(pts[1:-1]): ball(0.085, (p[0], p[1], p[2] - 0.09), (1, 1, 1.25), mat("str%d" % (i % 4), ("#ffd36b", "#ff5a6e", "#5bd0ff", "#6be38f")[i % 4], rough=0.15, coat=1, emit=7), 16)
    lamp("AREA", (-4, -8, 8), (0, 2, 1), 520, "#cfe0ff", 5); lamp("AREA", (6, 6, 9), (0, 1, 0), 700, "#8fb4ff", 5); lamp("AREA", (0, -6, 1.5), (0, 2, 1), 120, "#ffd9a8", 4)


# ---------------------------------------------------------------- 恭喜: the stage a prize is given on
def congrats(view):
    w, tall = stage(view, "#2a0610", 0.4); gold = mat("gold", "#ffc94d", rough=0.16, coat=1, metal=0.75); red = "#c81f36"
    floor("#5a0f1c", 0.12); wall("#8f1426", 4.6)
    # rays behind, a great gold medal of a sun
    cz = 2.9 if view == "wide" else 3.6
    for i in range(24):
        a = i * 2 * math.pi / 24; r0, r1 = 1.35, 9; d = math.pi / 24 * 0.92
        shape_ = [(r0 * math.cos(a - d * 0.5), r0 * math.sin(a - d * 0.5)), (r1 * math.cos(a - d), r1 * math.sin(a - d)), (r1 * math.cos(a + d), r1 * math.sin(a + d)), (r0 * math.cos(a + d * 0.5), r0 * math.sin(a + d * 0.5))]
        if i % 2 == 0: shape(shape_, 0.05, 0.0, (0, 4.45, cz), (90, 0, 0), mat("ray", "#ffb02e", rough=0.4, coat=0.4, sss=0, emit=0.55))
    cyl(1.5, 0.22, (0, 4.2, cz), (90, 0, 0), 0.08, gold, 128); cyl(1.22, 0.26, (0, 4.15, cz), (90, 0, 0), 0.05, mat("disc", "#e2243d", rough=0.25, coat=1), 128)
    shape(star(0.86, 0.40), 0.24, 0.08, (0, 4.0, cz), (90, 0, 0), mat("st", "#ffd75e", rough=0.12, coat=1, metal=0.55, emit=0.35)); bulbs([(1.37 * math.cos(i * math.pi / 14), 4.05, cz + 1.37 * math.sin(i * math.pi / 14)) for i in range(28)], 0.055, "#fff1c4", 10)
    # the curtain: drawn to both sides, and a pelmet over it
    for s in (-1, 1): curtain(s * w * 0.60, s * w * 1.5, 1.7, red, 12, 0.42, 0.20)
    top = tall - 0.75
    for i in range(-3, 4):
        x = i * w * 0.36; pts = [(x - w * 0.19, 0), (x + w * 0.19, 0), (x + w * 0.19, 1.6), (x - w * 0.19, 1.6)]
        with Collect() as c: ball(1, (x, 1.0, top + 0.15), (w * 0.195, 0.34, 0.62), mat("pel", "#d7263d", rough=0.4, coat=0.4, sss=0.1), 48)
        torus(w * 0.17, 0.035, (x, 0.72, top + 0.05), (90, 0, 0), gold, 64).scale = (1, 1, 1)
    # steps, and a cup on either side
    for i, (R, h) in enumerate(((w * 0.70, 0.22), (w * 0.56, 0.44))): cyl(R, h, (0, 2.6, h / 2), b=0.05, m=mat("step%d" % i, ("#a3182d", "#c9263c")[i], rough=0.2, coat=1), v=160).scale = (1, 0.5, 1); o = torus(R, 0.035, (0, 2.6, h), m=gold); o.scale = (1, 0.5, 1)
    for s in (-1, 1):
        x = s * w * 0.80; cyl(0.52, 1.05, (x, 0.5, 0.52), b=0.06, m=mat("ped", "#fff3dc", rough=0.3, coat=0.8)); torus(0.52, 0.05, (x, 0.5, 1.04), m=gold); made(lambda: models.trophy_shape(), (x, 0.5, 1.07), 1.05)
    lamp("AREA", (-3, -8, 8), (0, 1, 1.5), 900, "#fff0d6", 4); lamp("AREA", (5, -7, 4), (0, 2, 2), 320, "#ffc18a", 4)
    for s in (-1, 1): lamp("SPOT", (s * w * 0.9, -3, tall + 2.5), (0, 3.4, cz - 0.6), 2600, "#fff0cc", 1); lamp("AREA", (s * (w + 1), -1, 2.5), (0, 1, 1), 240, "#ff5a6e", 2, 4)


# ---------------------------------------------------------------- 欢迎你: the red carpet, and everyone at the ropes
def welcome(view):
    w, tall = stage(view, "#141040", 0.5); gold = mat("gold", "#ffcf5e", rough=0.14, coat=1, metal=0.8)
    floor("#231c5c", 0.14, 14); bokeh(70 if view == "wide" else 50, 12, w * 2.2, 0.8, tall + 1, ["#ff5fa2", "#31b9ff", "#ffb82e", "#b072ff", "#4be38f"], (0.06, 0.17), 4.0, 4)
    # the way in: an arch with its lamps on
    R = min(2.35, w * 0.80); z = 1.9 if view == "wide" else 2.7; path = [(-R, 0)] + [(-R, z)] + [(R * math.cos(math.pi - i * math.pi / 24), z + R * math.sin(math.pi - i * math.pi / 24)) for i in range(1, 24)] + [(R, z), (R, 0)]
    tube([(x, 3.4, q) for x, q in path], 0.30, mat("arch", "#e5304a", rough=0.2, coat=1)); tube([(x * 0.86, 3.2, q * 0.955) for x, q in path], 0.055, gold)
    bulbs([(x, 3.06, q) for x, q in [(-R, k * z / 7) for k in range(1, 7)] + [(R * math.cos(math.pi - i * math.pi / 22), z + R * math.sin(math.pi - i * math.pi / 22)) for i in range(23)] + [(R, k * z / 7) for k in range(1, 7)]], 0.085, "#ffe6a8", 11)
    curtain(-R * 1.02, R * 1.02, 3.9, "#6a35c9", lambda x: z + math.sqrt(max(0, (R * 1.02) ** 2 - x * x)), 0.36, 0.10)
    # the carpet, towards us
    v = [(-R * 0.62, 4.4, 0.012), (R * 0.62, 4.4, 0.012), (R * 0.86, -9, 0.012), (-R * 0.86, -9, 0.012)]; me = bpy.data.meshes.new("carpet"); me.from_pydata(v, [], [(0, 1, 2, 3)]); o = bpy.data.objects.new("carpet", me); bpy.context.collection.objects.link(o); give(o, mat("carpet", "#d81e3c", rough=0.85, coat=0, sss=0.05))
    for s in (-1, 1):
        posts = [(s * (R * 0.80 + 0.42 + i * (0.36 if view == "wide" else 0.16)), 2.4 - i * 1.55) for i in range(3)]
        for x, y in posts: cyl(0.20, 0.06, (x, y, 0.03), b=0.02, m=gold, v=48); cyl(0.045, 1.05, (x, y, 0.55), b=0.01, m=gold, v=32); ball(0.10, (x, y, 1.12), m=gold, seg=32)
        for (x0, y0), (x1, y1) in zip(posts, posts[1:]): tube([(x0, y0, 0.98), ((x0 + x1) / 2, (y0 + y1) / 2, 0.58), (x1, y1, 0.98)], 0.055, mat("rope", "#8d1fd0", rough=0.6, coat=0.3), bez=True)
        # a round tree in a pot
        x = s * w * 0.90; lathe(round_profile([(0, 0), (0.34, 0), (0.46, 0.7), (0, 0.7)], 0.05), mat("pot", "#fff3dc", rough=0.3, coat=0.8), 64, (x, 1.4, 0)); capsule((x, 1.4, 0.6), (x, 1.4, 1.5), 0.05, mat("stem", "#7a4a2a", rough=0.6, coat=0.2)); rs = random.Random(8)
        for i in range(60): a, b = i * 2.39996, math.acos(1 - 2 * (i + 0.5) / 60); ball(0.17, (x + 0.52 * math.sin(b) * math.cos(a), 1.4 + 0.52 * math.sin(b) * math.sin(a), 1.95 + 0.52 * math.cos(b)), m=mat("leaf%d" % (i % 3), ("#1fae74", "#27c684", "#189a66")[i % 3], rough=0.5, coat=0.4, sss=0.1), seg=14)
        bulbs([(x + 0.60 * math.sin(math.acos(1 - 2 * (i + 0.5) / 14)) * math.cos(i * 2.4), 1.4 - abs(0.60 * math.sin(math.acos(1 - 2 * (i + 0.5) / 14)) * math.sin(i * 2.4)), 1.95 + 0.60 * (1 - 2 * (i + 0.5) / 14)) for i in range(14)], 0.045, "#fff0b8", 9)
    lamp("AREA", (-3, -8, 8), (0, 1, 1.5), 760, "#fff0e0", 4); lamp("AREA", (5, -7, 4), (0, 2, 2), 300, "#c9ccff", 4); lamp("AREA", (0, 2.2, tall), (0, 2.4, 0), 380, "#ffd9a8", 2.4)
    for s in (-1, 1): lamp("AREA", (s * (w + 1.5), 1, 3), (0, 1, 1), 360, "#ff5fa2" if s < 0 else "#31b9ff", 2, 4)


# ---------------------------------------------------------------- 谢谢你: lanterns going up over a field of flowers
def thanks(view):
    w, tall = stage(view, "#e8879a", 0.9); rs = random.Random(12)
    # a sky from violet down to peach
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 18, 7), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (70, 20, 1); m = bpy.data.materials.new("sky"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new("ShaderNodeEmission"); r = nt.nodes.new("ShaderNodeValToRGB"); t = nt.nodes.new("ShaderNodeTexCoord"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); ou = nt.nodes.new("ShaderNodeOutputMaterial")
    for p, c in ((0.16, "#ffb27a"), (0.30, "#ff8a98"), (0.46, "#b964b8"), (0.72, "#4a2f8f")): q = r.color_ramp.elements.new(p); q.color = srgb(c)
    r.color_ramp.elements[0].color = srgb("#ffb27a"); r.color_ramp.elements[-1].color = srgb("#2b1f66"); nt.links.new(t.outputs["Generated"], sp.inputs[0]); nt.links.new(sp.outputs["Y"], r.inputs[0]); nt.links.new(r.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], ou.inputs[0]); e.inputs[1].default_value = 0.95; give(o, m)
    g = mat("hill", "#3c8f5e", rough=1.0, coat=0, sss=0.1, spec=0.0)
    for x, y, z, sx, sy, sz in ((0, 1, -1.5, 14, 8, 1.62), (-w, 9, -1.8, 8, 4, 3.0), (w * 1.1, 11, -1.8, 9, 4, 3.5)): ball(1, (x, y, z), (sx, sy, sz), g if y < 5 else mat("far", "#7b4f96", rough=0.9, coat=0, sss=0), 96)
    # flowers: thick at the sides, thin in the middle where everybody stands
    cols = ["#ff5f8f", "#ffd34d", "#ffffff", "#ff8a5c", "#c58bff", "#ff9cc5"]; stem = mat("stm", "#2f9b5a", rough=0.6, coat=0.2, sss=0.1); eye = mat("eye", "#ffb82e", rough=0.4, coat=0.6)
    ms = [mat("ptl%d" % i, c, rough=0.35, coat=0.6, sss=0.25) for i, c in enumerate(cols)]
    for i in range(120 if view == "wide" else 80):
        x = rs.uniform(-1, 1); x = math.copysign(abs(x) ** 0.55, x) * w * 1.12; y = rs.uniform(-2.2, 5.5); k = rs.uniform(0.7, 1.25) * (1.0 if abs(x) > w * 0.5 else 0.55); h = rs.uniform(0.5, 1.25) * k * (1.3 if abs(x) > w * 0.62 else 0.8); lean = rs.uniform(-0.12, 0.12)
        capsule((x, y, 0), (x + lean, y, h), 0.025 * k, stem); m = rs.choice(ms); a0 = rs.random()
        with Collect() as c:
            for j in range(6): a = (j + a0) * math.pi / 3; ball(0.12, (0.15 * math.cos(a), -0.02, 0.15 * math.sin(a)), (1, 0.42, 1), m, 16)
            ball(0.095, (0, -0.06, 0), (1, 0.6, 1), eye, 16)
        group(c.objs, (x + lean, y, h), (rs.uniform(-30, 10), 0, rs.uniform(-25, 25)), k)
    # paper lanterns on their way up
    pap = mat("paper", "#ffb45c", rough=0.7, coat=0, sss=0.3, emit=2.4); rim = mat("rim", "#8a4a20", rough=0.6, coat=0.2)
    for i in range(34 if view == "wide" else 22):
        x = rs.uniform(-1.05, 1.05) * w; y = rs.uniform(1.5, 13); z = rs.uniform(2.4, tall + 0.6); k = rs.uniform(0.42, 0.72)
        if abs(x) < w * 0.42: continue  # (the words hang there)
        with Collect() as c: lathe(round_profile([(0, 1.0), (0.34, 0.98), (0.46, 0.74), (0.36, 0.0), (0.32, 0.0), (0, 0.55)], 0.05), pap, 48); torus(0.35, 0.022, (0, 0, 0.0), m=rim)
        group([o for o in c.objs if o.parent is None], (x, y, z), (rs.uniform(-8, 8), rs.uniform(-8, 8), 0), k)
    lamp("AREA", (-3, -8, 6), (0, 1, 1), 520, "#ffd9c0", 4); lamp("AREA", (0, 14, 5), (0, 0, 1), 900, "#ffb27a", 8, 3); lamp("AREA", (5, -6, 5), (0, 2, 1), 200, "#e6b0ff", 4)


# ---------------------------------------------------------------- what is thrown there: small, alone, on nothing
def _champagne():
    g = mat("gls", "#14703f", rough=0.08, coat=1, sss=0.02); f = mat("foil", "#ffcf5e", rough=0.22, coat=1, metal=0.7)
    lathe(round_profile([(0, 0), (0.36, 0), (0.37, 0.95), (0.13, 1.42), (0.12, 1.72), (0, 1.72)], 0.05), g, 96); lathe(round_profile([(0, 1.36), (0.175, 1.36), (0.145, 1.62), (0.145, 1.90), (0, 1.90)], 0.04), f, 96)
    lathe([(0.374, 0.28), (0.380, 0.30), (0.380, 0.80), (0.374, 0.82)], mat("lbl", "#fff3dc", rough=0.45, coat=0.4), 96); shape(star(0.17, 0.08), 0.03, 0.012, (0, -0.385, 0.55), (90, 0, 0), mat("lst", "#ff5fa2", rough=0.25, coat=1))
def _coin():
    g = mat("gold", "#ffc94d", rough=0.16, coat=1, metal=0.55); cyl(0.86, 0.20, (0, 0, 0.9), (90, 0, 0), 0.05, g, 128); torus(0.78, 0.06, (0, -0.10, 0.9), (90, 0, 0), mat("rim", "#ffe08a", rough=0.14, coat=1, metal=0.5)); shape(star(0.46, 0.215), 0.10, 0.035, (0, -0.14, 0.9), (90, 0, 0), mat("st", "#fff1b8", rough=0.16, coat=1, metal=0.35))
def _balloon(): balloon((0, 0, 0.98), "#ff5fa2", 1.45, False)
def _snowball():
    rs = random.Random(3); m = mat("snw", "#f1f6ff", rough=0.7, coat=0.15, sss=0.35); ball(0.78, (0, 0, 0.85), m=m)
    for i in range(46): a, b = i * 2.39996, math.acos(1 - 2 * (i + 0.5) / 46); ball(rs.uniform(0.10, 0.19), (0.70 * math.sin(b) * math.cos(a), 0.70 * math.sin(b) * math.sin(a), 0.85 + 0.70 * math.cos(b)), m=m, seg=16)
THINGS = dict(beer=lambda: models.beer(), champagne=_champagne, coin=_coin, balloon=_balloon, snowball=_snowball)


def thing(name):
    reset(); studio(); made(THINGS[name], (0, 0, 0), 1.0, -18 if name in ("coin", "beer") else 0); bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0)
    camera(12, 2.15, (0.12 if name == "beer" else 0, 0, 0.95 if name == "champagne" else 0.86)); render(f"{OUT}/thing-{name}.png", 320, 48)


def draw(name, view, draft):
    globals()[name](view); W, H, _ = SHAPES[view]; s = bpy.context.scene; k = 2.4 if draft else 1
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = int(W / k), int(H / k), 100
    s.cycles.samples = 20 if draft else 30; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.04; s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 3; s.cycles.transparent_max_bounces = 8
    s.render.film_transparent = False; s.render.image_settings.color_mode = "RGB"; s.render.filepath = f"{OUT}/party-{name}-{view}{'-draft' if draft else ''}.png"; bpy.ops.render.render(write_still=True)


def pack():
    from PIL import Image
    os.makedirs(ART, exist_ok=True)
    for n in ("beer", "champagne", "coin", "balloon", "snowball"):
        p = f"{OUT}/thing-{n}.png"
        if os.path.exists(p): Image.open(p).convert("RGBA").resize((256, 256), Image.LANCZOS).save(f"{ART}/{n}.webp", "WEBP", quality=84, method=6); print(n, os.path.getsize(f"{ART}/{n}.webp") // 1024, "KB")
    for n in NAMES:
        for view, size in (("wide", SHAPES["wide"][:2]), ("tall", SHAPES["tall"][:2])):
            p = f"{OUT}/party-{n}-{view}.png"
            if os.path.exists(p): Image.open(p).convert("RGB").resize(size, Image.LANCZOS).save(f"{ART}/{n}-{view}.webp", "WEBP", quality=80, method=6); print(n, view, os.path.getsize(f"{ART}/{n}-{view}.webp") // 1024, "KB")
        if os.path.exists(p := f"{OUT}/party-{n}-wide.png"): Image.open(p).convert("RGB").resize((360, 240), Image.LANCZOS).save(f"{ART}/{n}-card.webp", "WEBP", quality=78, method=6)
    c = Image.open(f"{ART}/../tv/city.webp").convert("RGB"); w, h = c.size; card = Image.new("RGB", (360, 240), "#0b0a1e"); k = 300 / h; card.paste(c.resize((int(w * k), 300), Image.LANCZOS).crop((int(w * k / 2) - 180, 30, int(w * k / 2) + 180, 270))); card.save(f"{ART}/newyear-card.webp", "WEBP", quality=78, method=6)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    if "pack" in sys.argv: pack(); sys.exit()
    if "things" in sys.argv:
        for n in [a for a in sys.argv[1:] if a in THINGS] or THINGS: thing(n); print("OK", n, flush=True)
        sys.exit()
    draft = "--draft" in sys.argv; only = [a for a in sys.argv[1:] if a in SHAPES]
    for n in [a for a in sys.argv[1:] if a in NAMES] or NAMES:
        for view in only or SHAPES: t = time.time(); draw(n, view, draft); print("OK", n, view, round(time.time() - t), "s", flush=True)
