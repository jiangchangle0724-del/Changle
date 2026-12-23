"""The worlds themselves: a function each, building one on the turntable. See kit.py."""
import math
import random

import bmesh
import bpy
from mathutils import Vector

import kit
from kit import TOP, add, ball, box, cyl, flame, glowmat, ground, group, lathe, lamp, lin, mat, mix, pine, poly, prism, ring, rock, sky, text, tube, turntable


def peak(loc, R, H, seed, snowline, rockc="#4d478c", n=13, rings=8, ridge=0.2, snowc="#f3f4ff"):
    """A faceted mountain, snow above a ragged line and wherever it lies flat."""
    rnd = random.Random(seed)
    phase = [rnd.uniform(0, 6.28) for _ in range(3)]
    bm = bmesh.new()
    rows = []
    for j in range(rings):
        t = j / rings
        row = []
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (j % 2)) / n
            w = 1 + ridge * math.cos(3 * a + phase[0]) * (1 - t * 0.5) + ridge * 0.5 * math.cos(5 * a + phase[1]) + rnd.uniform(-0.07, 0.07)
            r = R * (1 - t) ** 1.08 * w
            row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), H * t + (rnd.uniform(-0.05, 0.05) * H if j else 0))))
        rows.append(row)
    top = bm.verts.new((rnd.uniform(-0.04, 0.04), 0, H))
    for j in range(rings - 1):
        A, B = rows[j], rows[j + 1]
        o = j % 2
        for i in range(n):
            k = (i + 1) % n
            if o == 0:
                bm.faces.new((A[i], A[k], B[i])), bm.faces.new((A[k], B[k], B[i]))
            else:
                bm.faces.new((A[i], A[k], B[k])), bm.faces.new((A[i], B[k], B[i]))
    for i in range(n):
        bm.faces.new((rows[-1][i], rows[-1][(i + 1) % n], top))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        z = f.calc_center_median().z / H
        f.material_index = 1 if z > snowline + rnd.uniform(-0.09, 0.09) or f.normal.z > 0.74 else 0
    me = bpy.data.meshes.new("peak")
    bm.to_mesh(me)
    bm.free()
    return add(me, [mat(rockc, 0.8), mat(snowc, 0.55, sss=0.1)], loc, smooth=False)


def flakes(n, seed, color="#ffffff", r=0.014, lo=0.8, hi=3.0, wide=1.9, emit=1.4):
    rnd = random.Random(seed)
    m = mat(color, 0.5, emit=emit)
    for _ in range(n):
        a, d = rnd.uniform(0, 6.28), wide * math.sqrt(rnd.random())
        ball((d * math.cos(a), d * math.sin(a), rnd.uniform(lo, hi)), r * rnd.uniform(0.7, 1.5), m, n=10)


def snow():
    turntable("cyan")
    white = mat("#eceffe", 0.6, sss=0.15)
    ball((0, 0, TOP - 0.03), 1.70, white, scale=(1, 1, 0.11), n=64)
    peak((-0.42, 0.55, TOP - 0.02), 1.12, 2.35, 5, 0.42)
    peak((0.72, 0.72, TOP - 0.02), 0.82, 1.55, 11, 0.50)
    peak((-1.22, 0.45, TOP - 0.02), 0.5, 0.95, 3, 0.55)
    # the cabin, its windows lit, snow on its roof
    g = group((0.62, -0.62, TOP + 0.10), (0, 0, -24), 1.08)
    wood = mat("#a8553a", 0.7)
    box((0, 0, 0), (0.62, 0.46, 0.34), wood, bevel=0.015, parent=g)
    for z in (0.09, 0.18, 0.27):
        box((0, 0, z), (0.632, 0.472, 0.012), mat("#7c3a2c", 0.8), bevel=0, parent=g)
    prism((0, 0, 0.33), 0.80, 0.62, 0.34, mat("#7c3a2c", 0.7), bevel=0.012, rot=(0, 0, 0), parent=g)
    prism((0, 0, 0.375), 0.84, 0.66, 0.345, white, bevel=0.03, parent=g)
    glow = mat("honey", 0.5, emit=7)
    box((-0.15, -0.232, 0.13), (0.15, 0.02, 0.14), glow, bevel=0.006, parent=g)
    box((0.15, -0.232, 0.02), (0.13, 0.02, 0.25), mat("#5d2b22", 0.6), bevel=0.006, parent=g)
    box((0.312, 0.0, 0.13), (0.02, 0.17, 0.14), glow, bevel=0.006, parent=g)
    box((0.20, 0.12, 0.50), (0.10, 0.10, 0.28), mat("#6b6490", 0.8), bevel=0.01, parent=g)
    box((0.20, 0.12, 0.77), (0.12, 0.12, 0.04), white, bevel=0.015, parent=g)
    lamp((-0.15, -0.48, 0.2), "honey", 7, 0.1, parent=g)
    # the gondola: two posts, a cable, two cars with their lights on
    steel = mat("#3b3768", 0.4, metal=0.6)
    a, b, c = Vector((-1.38, -0.78, TOP + 1.05)), Vector((-0.10, 0.02, TOP + 1.95)), Vector((0.62, 0.55, TOP + 2.02))
    cyl((a.x, a.y, TOP - 0.02), 0.035, 1.12, steel, bevel=0, n=12)
    box((a.x, a.y, TOP + 1.04), (0.3, 0.05, 0.05), steel, rot=(0, 0, 32))
    peaktop = Vector((-0.42, 0.52, TOP + 2.30))
    sag = lambda p, q, t, s: p.lerp(q, t) - Vector((0, 0, s * 4 * t * (1 - t)))
    tube([sag(a, peaktop, t / 8, 0.16) for t in range(9)], 0.010, mat("#c9c7ef", 0.5, emit=0.25))
    for t, col in ((0.30, "coral"), (0.66, "amber")):
        p = sag(a, peaktop, t, 0.16)
        g = group((p.x, p.y - 0.02, p.z - 0.36), (0, 0, 32), 1.0)
        cyl((0, 0, 0.27), 0.012, 0.11, steel, bevel=0, n=8, parent=g)
        box((0, 0, 0), (0.34, 0.24, 0.27), mat(col, 0.35, coat=0.6), bevel=0.06, seg=5, parent=g)
        box((0, 0, 0.115), (0.348, 0.17, 0.10), mat("honey", 0.4, emit=4.5), bevel=0.02, parent=g)
        box((0, 0, 0.115), (0.25, 0.248, 0.10), mat("honey", 0.4, emit=4.5), bevel=0.02, parent=g)
    for i, (x, y, h) in enumerate(((-1.18, -0.38, 0.62), (-0.86, -0.72, 0.50), (-0.52, -0.98, 0.62), (-1.36, -0.02, 0.5), (1.32, -0.18, 0.62), (1.10, 0.18, 0.72), (1.30, -0.62, 0.44), (0.12, -1.20, 0.46), (-0.18, -0.62, 0.42), (0.92, -1.10, 0.40), (0.30, 0.02, 0.5))):
        pine((x, y, TOP + 0.06), h, "#1c7c72", snow=True, seed=i)
    flakes(46, 4)


def lantern(loc, r=0.2, color="coral", parent=None, cord=0.0, emit=2.6):
    g = group(loc) if parent is None else parent
    x, y, z = (0, 0, 0) if parent is None else loc
    ball((x, y, z), r, mat(color, 0.6, emit=emit), scale=(1, 1, 0.82), n=28, parent=g)
    for i in range(8):
        ring((x, y, z), r * 1.005, r * 0.028, mat(mix(color, "night", 0.25), 0.6, emit=emit * 0.35), n=36, rn=6, rot=(90, 0, i * 22.5), scale=(1, 0.82, 1), parent=g)
    gold = mat("honey", 0.35, metal=0.6, emit=0.4)
    cyl((x, y, z + r * 0.74), r * 0.42, r * 0.16, gold, bevel=0.005, n=20, parent=g)
    cyl((x, y, z - r * 0.90), r * 0.42, r * 0.16, gold, bevel=0.005, n=20, parent=g)
    cyl((x, y, z - r * 1.75), r * 0.09, r * 0.9, mat("honey", 0.6, emit=0.8), bevel=0, n=8, parent=g)
    if cord:
        cyl((x, y, z + r * 0.85), 0.008, cord, mat("#8a86b8", 0.6), bevel=0, n=6, parent=g)
    return g


def dinner():
    turntable("coral", plate="#3a2f62")
    gold, dark = mat("#e8a54a", 0.26, metal=0.85), mat("#5a4a86", 0.4, coat=0.5)
    # the hotpot: a copper pot with a chimney, its broth glowing
    c = (0, -0.05, TOP)
    cyl(c, 0.46, 0.14, gold, r2=0.34, bevel=0.02)
    cyl((0, -0.05, TOP + 0.13), 0.34, 0.10, gold, r2=0.52, bevel=0.01)
    cyl((0, -0.05, TOP + 0.22), 0.52, 0.30, gold, r2=0.74, bevel=0.02, n=64)
    ring((0, -0.05, TOP + 0.52), 0.735, 0.035, gold)
    cyl((0, -0.05, TOP + 0.44), 0.70, 0.045, mat("#ff4a2e", 0.12, emit=0.55, coat=1.0), bevel=0.0, n=64)
    cyl((0, -0.05, TOP + 0.30), 0.24, 0.62, gold, r2=0.16, bevel=0.02)
    ring((0, -0.05, TOP + 0.92), 0.165, 0.028, gold)
    cyl((0, -0.05, TOP + 0.89), 0.14, 0.02, mat("tangerine", 0.5, emit=10), bevel=0)
    for s in (-1, 1):
        ring((s * 0.80, -0.05, TOP + 0.44), 0.10, 0.026, gold, rot=(90, 0, 0), n=32)
    rnd = random.Random(2)
    for i in range(22):
        a, d = i * 2.4, rnd.uniform(0.34, 0.60)
        p = (d * math.cos(a), -0.05 + d * math.sin(a), TOP + 0.50)
        if i % 4 == 0:
            ball(p, 0.075, mat("#fff3e2", 0.45, sss=0.2), n=18)
        elif i % 4 == 1:
            ring(p, 0.075, 0.032, mat("#ff9a78", 0.4, sss=0.2), n=22, rn=8, arc=240, rot=(8, 14, rnd.uniform(0, 360)))
        elif i % 4 == 2:
            rock(p, 0.085, mat("#7bd45a", 0.6), scale=(1.2, 0.9, 0.45), rough=0.3, seed=i, sub=2)
        else:
            cyl((p[0], p[1], p[2] - 0.02), 0.07, 0.05, mat("#ffd9a8", 0.5), bevel=0.012, n=18, rot=(rnd.uniform(-14, 14), rnd.uniform(-14, 14), 0))
    # the plates round it
    plate, rimc = mat("#e9e8fb", 0.25, coat=0.8), mat("#5b9bff", 0.3)
    spots = [(-1.18, -0.52), (-0.62, -1.18), (0.18, -1.33), (0.94, -0.98), (1.32, -0.22), (-1.36, 0.28)]
    for i, (x, y) in enumerate(spots):
        cyl((x, y, TOP), 0.20, 0.03, plate, r2=0.32, bevel=0.008)
        ring((x, y, TOP + 0.036), 0.315, 0.013, plate, n=48, rn=8)
        z = TOP + 0.05
        if i == 0:  # sliced beef, rolled
            for k in range(7):
                a = k * 0.9
                cyl((x + 0.13 * math.cos(a) * (k > 0), y + 0.13 * math.sin(a) * (k > 0), z + 0.03 * (k == 0)), 0.048, 0.20, mat("#ff7f93" if k % 2 else "#ffb0bb", 0.5, sss=0.2), bevel=0.012, n=14, rot=(68, 0, k * 51))
        if i == 1:  # greens
            for k in range(7):
                rock((x + 0.13 * math.cos(k * 1.05) * (k > 0), y + 0.13 * math.sin(k * 1.05) * (k > 0), z + 0.05), 0.11, mat("#5fce57" if k % 2 else "#9be35f", 0.65), scale=(1, 1, 0.75), rough=0.32, seed=k)
        if i == 2:  # tofu
            for k in range(6):
                box((x - 0.11 + 0.11 * (k % 3), y - 0.06 + 0.12 * (k // 3), z), (0.10, 0.10, 0.09), mat("#fff6df", 0.5, sss=0.3), bevel=0.012, rot=(0, 0, 6 * k))
        if i == 3:  # prawns
            for k in range(4):
                ring((x - 0.09 + 0.08 * k, y + 0.03 * (-1) ** k, z + 0.05), 0.09, 0.034, mat("#ff8a6b", 0.4, sss=0.2), n=24, rn=8, arc=230, rot=(62, 0, 30 + 18 * k))
        if i == 4:  # corn
            for k in range(5):
                cyl((x + 0.12 * math.cos(k * 1.26), y + 0.12 * math.sin(k * 1.26), z), 0.065, 0.09, mat("#ffd23e", 0.45), bevel=0.014, n=16)
        if i == 5:  # mushrooms
            for k in range(5):
                q = (x + 0.12 * math.cos(k * 1.26), y + 0.12 * math.sin(k * 1.26))
                cyl((*q, z), 0.028, 0.08, mat("#fff0dc", 0.6), bevel=0.006, n=12)
                ball((*q, z + 0.08), 0.07, mat("#c98556", 0.5), scale=(1, 1, 0.6), n=18)
    # beer, and a pair of chopsticks
    for x, y in ((0.58, -1.42), (1.42, 0.30)):
        cyl((x, y, TOP), 0.105, 0.26, mat("#ffb02a", 0.12, emit=0.9, coat=1.0), bevel=0.015, n=24)
        ball((x, y, TOP + 0.27), 0.115, mat("#fffaf0", 0.7), scale=(1, 1, 0.5), n=20)
        ring((x + 0.13, y, TOP + 0.14), 0.07, 0.017, mat("#ffd58a", 0.2, coat=1), n=24, rn=8, rot=(90, 0, 0))
    for k in (0, 1):
        cyl((-0.30 + 0.05 * k, -1.52, TOP + 0.03), 0.014, 0.62, mat("#ff6b5e", 0.4), r2=0.009, bevel=0, n=10, rot=(90, 0, 72 + 3 * k))
    # a gate behind, its lanterns lit
    red = mat("#c93a45", 0.45, coat=0.4)
    for s in (-1, 1):
        cyl((s * 1.02, 0.98, TOP), 0.065, 1.72, red, bevel=0.01, n=20)
        cyl((s * 1.02, 0.98, TOP), 0.11, 0.12, mat("#8a86b8", 0.6), bevel=0.02, n=20)
    box((0, 0.98, TOP + 1.30), (2.30, 0.10, 0.10), red, bevel=0.02)
    box((0, 0.98, TOP + 1.60), (2.52, 0.13, 0.13), red, bevel=0.02)
    for k, (w, z, h) in enumerate(((2.95, 1.76, 0.20), (1.5, 2.02, 0.16))):
        o = prism((0, 0.98, TOP + z), 0.62 - 0.12 * k, w, h, mat("#2f7f86" if k == 0 else "#38949a", 0.4, coat=0.5), bevel=0.03, rot=(0, 0, 90), over=-0.16)
        box((0, 0.98, TOP + z + h - 0.03), (w - 0.42, 0.06, 0.06), mat("honey", 0.35, metal=0.5), bevel=0.02)
        for s in (-1, 1):
            ball((s * (w / 2 - 0.02), 0.98, TOP + z + 0.05), 0.05, mat("honey", 0.35, metal=0.5), n=14)
    box((0, 0.93, TOP + 1.40), (0.62, 0.05, 0.22), mat("#2c2955", 0.4), bevel=0.02)
    for x in (-0.62, 0.62):
        lantern((x, 0.90, TOP + 1.02), 0.21, "#ff4033", cord=0.14)
    lamp((0, 0.4, TOP + 1.0), "coral", 26, 0.2)
    lamp((0, -0.05, TOP + 1.05), "tangerine", 9, 0.12)


def lit(x, y, z, w, h, face, color, g, emit=5, d=0.02):
    """A lit window on a wall: face 'f' looks at us, 's' to the right."""
    m = mat({"honey": "#ffb84d", "rose": "#ff8fc0"}.get(color, color), 0.5, emit=emit) if color else mat("#2b2858", 0.25, coat=0.8)
    fr = mat("#efeaff", 0.5)
    if face == "f":
        box((x, y - 0.012, z - 0.02), (w + 0.04, 0.03, h + 0.04), fr, bevel=0.008, parent=g)
        box((x, y - 0.02, z), (w, 0.04, h), m, bevel=0.004, parent=g)
        box((x, y - 0.036, z), (0.014, 0.02, h), fr, bevel=0, parent=g)
        box((x, y - 0.036, z + h / 2 - 0.007), (w, 0.02, 0.014), fr, bevel=0, parent=g)
    else:
        box((x + 0.012, y, z - 0.02), (0.03, w + 0.04, h + 0.04), fr, bevel=0.008, parent=g)
        box((x + 0.02, y, z), (0.04, w, h), m, bevel=0.004, parent=g)
        box((x + 0.036, y, z), (0.02, 0.014, h), fr, bevel=0, parent=g)


def home():
    turntable("violet")
    ball((0, 0, TOP - 0.03), 1.70, mat("#2f6f6a", 0.85), scale=(1, 1, 0.09), n=64)
    g = group((0.02, 0.18, TOP + 0.05), (0, 0, -28), 1.0)
    wall, wall2, trim = mat("#8f6fe0", 0.7), mat("#6f55bd", 0.7), mat("#efeaff", 0.55)
    W, D, F = 1.70, 1.16, 0.62
    box((0, 0, 0), (W, D, F * 3), wall, bevel=0.03, parent=g)
    for k in range(1, 4):
        box((0, 0, F * k - 0.025), (W + 0.06, D + 0.06, 0.05), trim, bevel=0.012, parent=g)
    cols = [["honey", "cyan", None], ["rose", "honey", "honey"], ["honey", None, "violet"]]
    fx, fy = [-0.54, 0, 0.54], -D / 2
    for r in range(1, 3):
        for i in range(3):
            lit(fx[i], fy, F * r + 0.17, 0.30, 0.30, "f", cols[r][i], g)
    side = [["honey", None], ["honey", "honey"], [None, "aqua"]]
    for r in range(3):
        for i in range(2):
            lit(W / 2, -0.27 + 0.54 * i, F * r + 0.17, 0.28, 0.30, "s", side[r][i], g)
    # the ground floor: a door under an awning, a shop window
    box((-0.52, fy - 0.01, 0.0), (0.30, 0.05, 0.44), mat("#ff8a6b", 0.5), bevel=0.012, parent=g)
    ball((-0.42, fy - 0.05, 0.22), 0.018, mat("honey", 0.3, metal=0.8), n=12, parent=g)
    box((0.24, fy - 0.015, 0.09), (0.86, 0.04, 0.33), mat("honey", 0.5, emit=4.2), bevel=0.01, parent=g)
    for x in (0.02, 0.46):
        box((x, fy - 0.035, 0.09), (0.018, 0.03, 0.33), trim, bevel=0, parent=g)
    for i in range(8):
        box((-0.16 + 0.125 * i, fy - 0.17, 0.455), (0.125, 0.34, 0.03), mat("#ff5fa2" if i % 2 else "#fff4fb", 0.6), bevel=0.006, rot=(-24, 0, 0), parent=g)
    # a balcony with plants, an air conditioner, things on the roof
    box((0.54, fy - 0.12, F * 2 + 0.05), (0.46, 0.24, 0.035), trim, bevel=0.01, parent=g)
    for i in range(6):
        cyl((0.35 + 0.076 * i, fy - 0.225, F * 2 + 0.08), 0.010, 0.15, trim, bevel=0, n=8, parent=g)
    box((0.54, fy - 0.225, F * 2 + 0.22), (0.44, 0.024, 0.02), trim, bevel=0.004, parent=g)
    for x in (0.42, 0.66):
        rock((x, fy - 0.15, F * 2 + 0.17), 0.075, mat("#66d06a", 0.7), rough=0.3, seed=int(x * 100), parent=g)
    box((W / 2 + 0.09, 0.0, F * 2 - 0.02), (0.15, 0.24, 0.15), mat("#dcdaf3", 0.5), bevel=0.02, parent=g)
    top = F * 3
    for (x, y, w, d) in ((0, -D / 2 + 0.03, W + 0.02, 0.05), (0, D / 2 - 0.03, W + 0.02, 0.05), (-W / 2 + 0.03, 0, 0.05, D), (W / 2 - 0.03, 0, 0.05, D)):
        box((x, y, top), (w, d, 0.12), trim, bevel=0.012, parent=g)
    box((-0.45, 0.2, top), (0.50, 0.44, 0.34), wall2, bevel=0.02, parent=g)
    box((-0.45, -0.03, top + 0.02), (0.18, 0.03, 0.26), mat("honey", 0.5, emit=3), bevel=0.006, parent=g)
    cyl((0.42, 0.28, top + 0.14), 0.20, 0.32, mat("#ff8c42", 0.5), bevel=0.02, n=28, parent=g)
    cyl((0.42, 0.28, top + 0.46), 0.22, 0.13, mat("#c9572b", 0.5), r2=0.02, bevel=0.01, n=28, parent=g)
    for a in range(3):
        cyl((0.42 + 0.13 * math.cos(a * 2.1), 0.28 + 0.13 * math.sin(a * 2.1), top), 0.015, 0.16, trim, bevel=0, n=8, parent=g)
    # string lights over the roof
    p, q, r = Vector((-W / 2, -D / 2, top + 0.62)), Vector((W / 2, -D / 2, top + 0.62)), None
    for e in (p, q):
        cyl((e.x, e.y, top), 0.014, 0.64, trim, bevel=0, n=8, parent=g)
    pts = [p.lerp(q, t / 12) - Vector((0, 0, 0.9 * (t / 12) * (1 - t / 12))) for t in range(13)]
    tube(pts, 0.007, mat("#9f9bd0", 0.6), parent=g)
    for t in range(1, 12):
        ball(tuple(pts[t] - Vector((0, 0, 0.035))), 0.032, mat(["honey", "rose", "aqua", "lime"][t % 4], 0.4, emit=6), n=12, parent=g)
    # the cat, on the edge of the roof
    cat = mat("#2a2550", 0.55)
    cx, cy, cz = 0.02, -D / 2 + 0.02, top + 0.12
    ball((cx, cy, cz + 0.10), 0.115, cat, scale=(0.9, 0.85, 1.15), n=20, parent=g)
    ball((cx, cy - 0.03, cz + 0.285), 0.098, cat, scale=(1.08, 0.95, 0.92), n=20, parent=g)
    for sd in (-1, 1):
        cyl((cx + sd * 0.062, cy - 0.03, cz + 0.345), 0.036, 0.085, cat, r2=0.003, bevel=0, n=10, rot=(0, sd * 12, 0), parent=g)
        ball((cx + sd * 0.040, cy - 0.118, cz + 0.295), 0.017, mat("lemon", 0.4, emit=5), n=10, parent=g)
    tube([(cx + 0.09, cy + 0.02, cz + 0.03), (cx + 0.24, cy, cz + 0.02), (cx + 0.30, cy - 0.02, cz - 0.12), (cx + 0.25, cy - 0.03, cz - 0.24)], 0.026, cat, parent=g)
    lamp((0.2, fy - 0.45, 0.3), "honey", 14, 0.2, parent=g)
    # the street: a lamp, a tree, a bench, a bicycle's wheels
    cyl((-1.18, -0.92, TOP + 0.05), 0.022, 0.86, mat("#3b3768", 0.4, metal=0.5), bevel=0, n=12)
    ball((-1.18, -0.92, TOP + 0.96), 0.085, mat("honey", 0.4, emit=8), n=18)
    lamp((-1.18, -0.98, TOP + 0.86), "honey", 7, 0.08)
    for (x, y, s, c) in ((1.28, -0.56, 0.40, "#46c98b"), (-1.36, 0.30, 0.34, "#3bb882"), (1.02, -1.06, 0.24, "#7fdc6a")):
        cyl((x, y, TOP + 0.03), 0.045, s * 1.0, mat("#6a4650", 0.8), bevel=0, n=10)
        rock((x, y, TOP + 0.06 + s * 1.35), s * 0.66, mat(c, 0.75), rough=0.14, seed=int(s * 100), sub=2, scale=(1, 1, 1.08))
    bike = group((-0.62, -1.24, TOP + 0.17), (0, 0, 14), 1.0)
    for x in (-0.17, 0.17):
        ring((x, 0, 0), 0.115, 0.013, mat("#17152f", 0.5), rot=(90, 0, 0), n=32, rn=8, parent=bike)
    for a, b in (((-0.17, 0, 0), (0.0, 0, 0.17)), ((0.0, 0, 0.17), (0.15, 0, 0.17)), ((0.17, 0, 0), (0.14, 0, 0.24)), ((-0.17, 0, 0), (-0.02, 0, -0.01)), ((-0.02, 0, -0.01), (0.15, 0, 0.17)), ((-0.02, 0, -0.01), (-0.05, 0, 0.22))):
        tube([a, b], 0.013, mat("aqua", 0.35), smooth=False, parent=bike)
    box((-0.05, 0, 0.22), (0.10, 0.05, 0.025), mat("#17152f", 0.5), bevel=0.01, parent=bike)


def road():
    turntable("tangerine")
    lay = lambda x, y: TOP + 0.13 - 0.05 * (x * x + y * y) / 2.89 + 0.012 * math.sin(3 * x + 1) * math.cos(2.4 * y)
    surface(1.70, lay, mat("#c2643f", 0.85))
    peak((-0.62, 0.92, TOP), 0.86, 1.42, 21, 2.0, rockc="#a24a55", n=10, rings=5, ridge=0.12)
    peak((0.52, 1.06, TOP), 0.72, 1.02, 8, 2.0, rockc="#8b3f5e", n=10, rings=5, ridge=0.12)
    peak((1.22, 0.56, TOP), 0.40, 0.56, 4, 2.0, rockc="#a24a55", n=8, rings=4, ridge=0.12)
    # a table mountain
    cyl((-1.22, 0.10, TOP), 0.42, 0.62, mat("#b9554a", 0.85), r2=0.30, bevel=0.02, n=11, smooth=False)
    cyl((-1.22, 0.10, TOP + 0.62), 0.33, 0.06, mat("#e07a52", 0.8), r2=0.31, bevel=0.01, n=11, smooth=False)
    # the road, winding forward
    def at(t):
        x, y = 0.80 * math.sin(t * 5.0 + 0.35) * (1 - 0.30 * t), -1.72 + 2.30 * t
        return Vector((x, y, lay(x, y) + 0.012))
    n = 60
    bm = bmesh.new()
    L, R = [], []
    for i in range(n + 1):
        p, q = at(i / n), at(min(1, i / n + 0.01)) - at(max(0, i / n - 0.01))
        s = Vector((-q.y, q.x, 0)).normalized() * (0.24 - 0.10 * i / n)
        up = lambda v: (lambda x, y: Vector((x, y, lay(x, y) + 0.010)))(*(Vector((v.x, v.y)) * min(1, 1.697 / math.hypot(v.x, v.y))))
        L.append(bm.verts.new(up(p + s))), R.append(bm.verts.new(up(p - s)))
    for i in range(n):
        bm.faces.new((R[i], R[i + 1], L[i + 1], L[i]))
    me = bpy.data.meshes.new("road")
    bm.to_mesh(me), bm.free()
    add(me, mat("#3a3566", 0.6))
    for i in range(1, 15):
        t = i / 15.5
        p, q = at(t), at(t + 0.01) - at(t - 0.01)
        box((p.x, p.y, p.z + 0.004), (0.030 * (1 - 0.4 * t), 0.10 * (1 - 0.35 * t), 0.008), mat("honey", 0.5, emit=2.4), bevel=0, rot=(0, 0, math.degrees(math.atan2(q.y, q.x)) - 90))
    # the van
    t = 0.30
    p, q = at(t), at(t + 0.02) - at(t - 0.02)
    van = group((p.x + 0.02, p.y - 0.02, p.z + 0.10), (0, 0, math.degrees(math.atan2(q.y, q.x)) + 180), 1.18)
    body, cream, dark = mat("#22d3c0", 0.3, coat=0.9), mat("#fff6e8", 0.35, coat=0.8), mat("#17152f", 0.5)
    box((0, 0, 0), (0.86, 0.42, 0.22), body, bevel=0.06, seg=5, parent=van)
    box((0.01, 0, 0.20), (0.82, 0.40, 0.24), cream, bevel=0.07, seg=5, parent=van)
    for x in (-0.24, 0.0, 0.24):
        box((x, 0, 0.255), (0.17, 0.408, 0.12), mat("honey", 0.3, emit=3.2), bevel=0.02, parent=van)
    box((0.395, 0, 0.24), (0.05, 0.32, 0.13), mat("#bfe9ff", 0.2, emit=1.2), bevel=0.02, parent=van)
    for x in (-0.25, 0.26):
        for y in (-0.19, 0.19):
            cyl((x, y - 0.035, 0.0), 0.088, 0.07, dark, bevel=0.018, n=24, rot=(-90, 0, 0), parent=van)
            cyl((x, y - 0.045 if y < 0 else y + 0.005, 0.0), 0.042, 0.05, cream, bevel=0.01, n=16, rot=(-90, 0, 0), parent=van)
    for y in (-0.13, 0.13):
        ball((0.432, y, 0.10), 0.040, mat("#fff3d0", 0.3, emit=12), n=16, parent=van)
        ball((-0.432, y, 0.10), 0.030, mat("#ff4d6d", 0.3, emit=7), n=14, parent=van)
    # luggage on its roof
    box((-0.05, 0, 0.44), (0.60, 0.34, 0.02), dark, bevel=0.005, parent=van)
    for (x, w, h, c) in ((-0.23, 0.18, 0.13, "coral"), (-0.03, 0.18, 0.10, "violet"), (0.15, 0.14, 0.15, "honey")):
        box((x, 0, 0.46), (w, 0.26, h), mat(c, 0.6), bevel=0.02, parent=van)
    lamp((0.75, 0, 0.12), "#ffe9b8", 12, 0.06, parent=van)
    # cactuses, a sign, rocks
    for i, (x, y, s) in enumerate(((1.16, -0.42, 0.50), (-1.18, -0.72, 0.42), (0.98, 0.26, 0.34), (-0.34, 0.30, 0.30))):
        c = mat("#3fc48e", 0.7)
        cyl((x, y, TOP + 0.04), 0.075 * s * 2, s * 0.9, c, bevel=0.0, n=16)
        ball((x, y, TOP + 0.04 + s * 0.9), 0.075 * s * 2, c, n=16)
        for sd, hz in ((-1, 0.35), (1, 0.5)):
            tube([(x, y, TOP + 0.04 + s * hz), (x + sd * s * 0.30, y, TOP + 0.04 + s * hz), (x + sd * s * 0.32, y, TOP + 0.04 + s * (hz + 0.30))], 0.05 * s * 2, c)
            ball((x + sd * s * 0.32, y, TOP + 0.04 + s * (hz + 0.30)), 0.05 * s * 2, c, n=12)
        ball((x, y, TOP + 0.05 + s * 1.04), 0.035, mat("pink", 0.5, emit=1), n=10)
    cyl((1.12, -0.98, TOP + 0.04), 0.022, 0.56, mat("#8a5a4a", 0.8), bevel=0, n=10)
    for z, c, r in ((0.40, "honey", 8), (0.25, "aqua", 172)):
        poly([(-0.20, -0.065), (0.14, -0.065), (0.23, 0), (0.14, 0.065), (-0.20, 0.065)], 0.03, mat(c, 0.5, emit=0.5), loc=(1.12, -1.005, TOP + 0.04 + z), rot=(90, 0, r), bevel=0.008)
    for i, (x, y, s) in enumerate(((-0.86, -1.06, 0.13), (0.06, -0.62, 0.10), (-1.42, -0.32, 0.10), (1.42, 0.02, 0.12), (-0.42, -1.38, 0.09))):
        rock((x, y, TOP + 0.08), s, mat("#8b3f5e", 0.85), rough=0.2, seed=i, scale=(1.2, 1, 0.8))
    # the sun going down behind
    sky(ball((0.02, 1.62, TOP + 1.02), 0.50, mat("#ff8a3c", 0.6, emit=4), n=48))


def surface(r, z, m, rings=26, segs=96, foot=0.10):
    """A round piece of ground or water whose height is z(x, y), closed round its edge."""
    bm = bmesh.new()
    c = bm.verts.new((0, 0, z(0, 0)))
    rows = []
    for j in range(1, rings + 1):
        d = r * j / rings
        rows.append([bm.verts.new((d * math.cos(2 * math.pi * i / segs), d * math.sin(2 * math.pi * i / segs), z(d * math.cos(2 * math.pi * i / segs), d * math.sin(2 * math.pi * i / segs)))) for i in range(segs)])
    for i in range(segs):
        bm.faces.new((c, rows[0][i], rows[0][(i + 1) % segs]))
    for A, B in zip(rows, rows[1:]):
        for i in range(segs):
            bm.faces.new((A[i], B[i], B[(i + 1) % segs], A[(i + 1) % segs]))
    low = [bm.verts.new((v.co.x, v.co.y, TOP - 0.01)) for v in rows[-1]]
    for i in range(segs):
        bm.faces.new((rows[-1][i], low[i], low[(i + 1) % segs], rows[-1][(i + 1) % segs]))
    me = bpy.data.meshes.new("surface")
    bm.to_mesh(me), bm.free()
    return add(me, m, angle=55)


def beam(loc, to, r0, r1, color, power=0.5, fade=0.0, soft=1.0):
    """A cone of light in the air, gone by its far end."""
    p, q = Vector(loc), Vector(to)
    o = cyl((0, 0, 0), r0, (q - p).length, glowmat(color, power, fade, soft), r2=r1, bevel=0, n=48)
    o.location, o.rotation_euler = p, (q - p).to_track_quat("Z", "Y").to_euler()
    o.visible_shadow = False
    return o


def sea():
    turntable("aqua")
    wave = lambda x, y: TOP + 0.10 + 0.022 * math.sin(5.2 * x + 2.1 * y) + 0.016 * math.sin(3.1 * x - 6.3 * y + 1) + 0.010 * math.sin(11 * x + 7 * y)
    surface(1.70, wave, mat("#1277c2", 0.10, coat=1.0, emit=0.10), rings=40, segs=140)
    sand, stone = mat("#f3cf95", 0.9), mat("#5d5796", 0.85)
    ball((-0.62, 0.40, TOP + 0.02), 0.98, sand, scale=(1, 0.86, 0.26), n=48)
    for (R, a) in ((1.06, 0.9), (1.14, 0.55)):
        ring((-0.62, 0.40, TOP + 0.115), R, 0.016, mat("#dff6ff", 0.6, alpha=a), scale=(1, 0.87, 0.6), n=120, rn=8)
    # the lighthouse on its rocks
    for i, (x, y, s) in enumerate(((-0.92, 0.72, 0.34), (-0.60, 0.92, 0.28), (-1.22, 0.60, 0.22), (-0.78, 0.44, 0.18))):
        rock((x, y, TOP + 0.24), s, stone, rough=0.2, seed=i, scale=(1.1, 1, 0.8))
    lx, ly, lz = -0.86, 0.72, TOP + 0.40
    white, red = mat("#fbf7ff", 0.45, coat=0.3), mat("#ff5a4f", 0.45, coat=0.3)
    H = 1.30
    for k in range(5):
        r0, r1 = 0.215 - 0.018 * k, 0.215 - 0.018 * (k + 1)
        cyl((lx, ly, lz + H * k / 5), r0, H / 5, red if k % 2 else white, r2=r1, bevel=0, n=40)
    cyl((lx, ly, lz + H), 0.185, 0.045, mat("#2c2955", 0.4), bevel=0.01, n=40)
    for i in range(12):
        a = i * math.pi / 6
        cyl((lx + 0.172 * math.cos(a), ly + 0.172 * math.sin(a), lz + H + 0.04), 0.006, 0.09, white, bevel=0, n=6)
    ring((lx, ly, lz + H + 0.13), 0.172, 0.007, white, n=48, rn=6)
    cyl((lx, ly, lz + H + 0.045), 0.085, 0.17, mat("#ffd27a", 0.3, emit=9), bevel=0, n=24)
    cyl((lx, ly, lz + H + 0.215), 0.14, 0.15, red, r2=0.012, bevel=0.006, n=32)
    ball((lx, ly, lz + H + 0.38), 0.022, mat("honey", 0.3, metal=0.7), n=12)
    lit(lx, ly - 0.196, lz + 0.30, 0.07, 0.11, "f", "honey", kit.ROOT)
    beam((lx + 0.08, ly - 0.03, lz + H + 0.13), (lx + 2.25, ly - 0.62, lz + H - 0.02), 0.06, 0.42, "#dbe9ff", 0.62)
    lamp((lx, ly - 0.35, lz + H + 0.15), "honey", 10, 0.1)
    for i, (x, y, h) in enumerate(((-1.34, 0.36, 0.42), (-0.34, 0.86, 0.50), (-1.18, 0.16, 0.34))):
        pine((x, y, TOP + 0.18), h, "#1c7c72", seed=i + 30)
    # a day at the beach: an umbrella, a towel, a surfboard
    u = group((-0.32, -0.02, TOP + 0.24), (10, 14, 0), 1.0)
    cyl((0, 0, 0), 0.012, 0.52, white, bevel=0, n=10, parent=u)
    for i in range(10):
        a0, a1 = 2 * math.pi * i / 10, 2 * math.pi * (i + 1) / 10
        bm = bmesh.new()
        t = bm.verts.new((0, 0, 0.60))
        pr = None
        for f in range(1, 6):
            rr, zz = 0.34 * f / 5, 0.60 - 0.17 * (f / 5) ** 1.8
            L, R = bm.verts.new((rr * math.cos(a0), rr * math.sin(a0), zz)), bm.verts.new((rr * math.cos(a1), rr * math.sin(a1), zz))
            bm.faces.new((t, L, R)) if pr is None else bm.faces.new((pr[0], L, R, pr[1]))
            pr = (L, R)
        me = bpy.data.meshes.new("umb")
        bm.to_mesh(me), bm.free()
        add(me, mat("#ff5fa2" if i % 2 else "#fff4fb", 0.6), parent=u)
    box((-0.02, -0.10, TOP + 0.215), (0.22, 0.40, 0.02), mat("#8c86ff", 0.8), bevel=0.006, rot=(-6, 6, 24))
    ball((-1.02, -0.02, TOP + 0.46), 0.10, mat("#ffb82e", 0.3, coat=0.8), scale=(0.9, 0.22, 3.2), n=28, rot=(6, 10, 18))
    # a boat under sail
    b = group((0.88, -0.62, TOP + 0.115), (0, 5, 26), 1.12)
    poly([(-0.34, -0.10), (0.20, -0.12), (0.44, 0), (0.20, 0.12), (-0.34, 0.10)], 0.13, mat("#fbf7ff", 0.35, coat=0.6), bevel=0.03, parent=b)
    poly([(-0.33, -0.103), (0.20, -0.123), (0.43, 0), (0.20, 0.123), (-0.33, 0.103)], 0.04, mat("#ff5a4f", 0.4, coat=0.5), loc=(0, 0, 0.035), bevel=0.01, parent=b)
    cyl((0.05, 0, 0.10), 0.013, 0.92, mat("#a8553a", 0.6), bevel=0, n=10, parent=b)
    poly([(0.0, 0.0), (-0.36, 0.02), (0.0, 0.78)], 0.012, mat("#fff4fb", 0.7, emit=0.45), loc=(0.03, 0.006, 0.20), rot=(90, 0, 0), bevel=0.004, parent=b)
    poly([(0.0, 0.0), (0.32, 0.0), (0.0, 0.66)], 0.012, mat("#ff8fbf", 0.7, emit=0.45), loc=(0.08, 0.006, 0.19), rot=(90, 0, 0), bevel=0.004, parent=b)
    ball((-0.26, 0, 0.19), 0.034, mat("#ffb84d", 0.4, emit=8), n=12, parent=b)
    # a whale's tail going down
    w = group((0.80, 0.62, TOP + 0.10), (0, 0, -16), 1.05)
    skin = mat("#7a78e6", 0.3, coat=0.8)
    tube([(0, 0.10, -0.10), (0, 0.04, 0.16), (0, 0.0, 0.38), (0, -0.02, 0.50)], 0.075, skin, parent=w)
    for sd in (-1, 1):
        ball((sd * 0.17, -0.02, 0.56), 0.21, skin, scale=(1.0, 0.26, 0.42), rot=(0, sd * -24, 0), n=24, parent=w)
    for R, a in ((0.20, 0.8), (0.31, 0.45)):
        ring((0, 0.06, 0.03), R, 0.014, mat("#dff6ff", 0.6, alpha=a), n=48, rn=8, scale=(1, 0.8, 0.6), parent=w)
    for i in range(7):
        ball((0.24 * math.cos(i * 0.9), 0.05 + 0.2 * math.sin(i * 0.9), 0.10 + 0.05 * (i % 3)), 0.022, mat("#dff6ff", 0.3), n=8, parent=w)
    flakes(20, 9, lo=1.4, hi=2.9)


def city():
    turntable("blue", plate="#26224c")
    cyl((0, 0, TOP - 0.02), 1.70, 0.05, mat("#2b2759", 0.5, coat=0.3), bevel=0.01, n=120)
    base = TOP + 0.03
    rnd = random.Random(12)
    wins = {}
    def quad(col, pts):
        wins.setdefault(col, []).append(pts)
    def tower(x, y, w, d, h, wall, step=0.105, on=0.62, tall=0.066, wide=0.056):
        box((x, y, base), (w, d, h), mat(wall, 0.35, coat=0.5), bevel=0.016)
        nx, ny, nz = max(2, int(w / step)), max(2, int(d / step)), int(h / 0.115)
        tone = rnd.choice([["#ffb84d", "#ffb84d", "#ffd79a"], ["#7fd4ff", "#ffb84d", "#bfe9ff"], ["#ffb84d", "#ff8fc0", "#c9a4ff"]])
        for k in range(nz):
            z = base + 0.075 + k * 0.115
            if z + tall > base + h - 0.03:
                break
            for i in range(nx):
                if rnd.random() < on:
                    cx = x - w / 2 + w * (i + 0.5) / nx
                    quad(rnd.choice(tone), [(cx - wide / 2, y - d / 2 - 0.004, z), (cx + wide / 2, y - d / 2 - 0.004, z), (cx + wide / 2, y - d / 2 - 0.004, z + tall), (cx - wide / 2, y - d / 2 - 0.004, z + tall)])
            for i in range(ny):
                cy = y - d / 2 + d * (i + 0.5) / ny
                for sd in (-1, 1):
                    if rnd.random() < on:
                        X = x + sd * (w / 2 + 0.004)
                        quad(rnd.choice(tone), [(X, cy - wide / 2, z), (X, cy + wide / 2, z), (X, cy + wide / 2, z + tall), (X, cy - wide / 2, z + tall)])
    P = ["#4d46a0", "#5a4fb8", "#3f3b86", "#6a58c4", "#3a5fa8", "#4a4796"]
    for i, (x, y, w, d, h) in enumerate(((-1.02, 0.62, 0.44, 0.40, 1.30), (-0.52, 0.86, 0.42, 0.40, 1.86), (0.58, 0.90, 0.46, 0.40, 1.62), (1.08, 0.58, 0.40, 0.42, 1.12), (-1.22, 0.06, 0.38, 0.36, 0.78), (-0.72, 0.28, 0.40, 0.34, 1.06), (0.66, 0.34, 0.42, 0.34, 0.96), (1.26, 0.02, 0.34, 0.34, 0.66), (-0.98, -0.44, 0.36, 0.32, 0.56), (0.30, 1.20, 0.34, 0.28, 1.10), (-0.10, 1.26, 0.34, 0.26, 1.42), (1.0, -0.42, 0.34, 0.30, 0.46))):
        tower(x, y, w, d, h, P[i % len(P)])
        if i % 3 == 0:
            cyl((x, y, base + h), 0.012, 0.22, mat("#c9c7ef", 0.4), bevel=0, n=8)
            ball((x, y, base + h + 0.23), 0.022, mat("#ff4d6d", 0.4, emit=8), n=10)
        elif i % 3 == 1:
            box((x, y, base + h), (w * 0.5, d * 0.5, 0.10), mat("#3a3566", 0.5), bevel=0.012)
    for col, qs in wins.items():
        bm = bmesh.new()
        for q in qs:
            bm.faces.new([bm.verts.new(p) for p in q])
        me = bpy.data.meshes.new("windows")
        bm.to_mesh(me), bm.free()
        add(me, mat(col, 0.5, emit=4), smooth=False)
    # the tall one: a needle with its lookout lit
    st = mat("#e9e6ff", 0.35, coat=0.5)
    cyl((0.02, 0.36, base), 0.15, 1.72, st, r2=0.050, bevel=0, n=28)
    cyl((0.02, 0.36, base + 1.64), 0.08, 0.10, st, r2=0.24, bevel=0.01, n=40)
    cyl((0.02, 0.36, base + 1.74), 0.245, 0.07, mat("#ffb84d", 0.4, emit=6), bevel=0.0, n=40)
    cyl((0.02, 0.36, base + 1.81), 0.25, 0.09, st, r2=0.10, bevel=0.01, n=40)
    cyl((0.02, 0.36, base + 1.90), 0.030, 0.46, st, r2=0.006, bevel=0, n=12)
    ball((0.02, 0.36, base + 2.37), 0.030, mat("#ff4d6d", 0.4, emit=10), n=12)
    # neon boards with nothing written on them
    for (x, y, z, w, h, c) in ((-0.72, 0.095, 0.62, 0.11, 0.36, "#ff5fa2"), (0.50, 0.155, 0.52, 0.10, 0.34, "#2ed3d9"), (1.0, -0.585, 0.20, 0.22, 0.13, "#ffb82e"), (-0.98, -0.615, 0.24, 0.24, 0.14, "#b072ff")):
        box((x, y, base + z), (w + 0.03, 0.03, h + 0.03), mat("#17152f", 0.5), bevel=0.01)
        box((x, y - 0.012, base + z + 0.015), (w, 0.03, h), mat(c, 0.5, emit=6), bevel=0.008)
    # the train on its viaduct, going round in front
    R, zt = 1.30, base + 0.30
    ring((0, 0, zt), R, 0.045, mat("#8a86c9", 0.5), n=64, rn=4, arc=196, rot=(0, 0, 172))
    for i in range(9):
        a = math.radians(180 + 22.5 * i)
        cyl((R * math.cos(a), R * math.sin(a), base), 0.028, 0.28, mat("#6d68b0", 0.5), bevel=0, n=12)
    for k in range(4):
        a = math.radians(243 + 15.5 * k)
        c = group((R * math.cos(a), R * math.sin(a), zt + 0.035), (0, 0, math.degrees(a) + 90))
        box((0, 0, 0), (0.33, 0.13, 0.155), mat("#f5f4fd", 0.3, coat=0.8), bevel=0.03, parent=c)
        box((0, 0, 0.070), (0.27, 0.136, 0.055), mat("#ffb84d", 0.4, emit=5), bevel=0.01, parent=c)
        box((0, 0, 0.020), (0.332, 0.134, 0.022), mat("#31b9ff", 0.4), bevel=0.004, parent=c)
    # trees and cars in the square
    for i, (x, y, s) in enumerate(((-0.42, -0.52, 0.15), (0.44, -0.46, 0.14), (-0.10, -0.90, 0.13), (0.62, -0.72, 0.12), (-0.62, -0.78, 0.12), (0.10, -0.42, 0.11))):
        cyl((x, y, base), 0.018, s, mat("#6a4650", 0.8), bevel=0, n=8)
        rock((x, y, base + s * 1.35), s * 0.62, mat("#35b98a", 0.75), rough=0.14, seed=i, sub=2)
    for (x, y, r, c) in ((-0.22, -0.62, 10, "coral"), (0.24, -0.72, 188, "honey")):
        g = group((x, y, base + 0.03), (0, 0, r), 0.9)
        box((0, 0, 0), (0.22, 0.11, 0.055), mat(c, 0.3, coat=0.9), bevel=0.018, parent=g)
        box((-0.01, 0, 0.05), (0.12, 0.095, 0.05), mat("#bfe9ff", 0.2, coat=0.9), bevel=0.018, parent=g)
        for yy in (-0.035, 0.035):
            ball((0.108, yy, 0.03), 0.014, mat("#fff3d0", 0.4, emit=9), n=8, parent=g)
            ball((-0.108, yy, 0.03), 0.012, mat("#ff4d6d", 0.4, emit=8), n=8, parent=g)
    lamp((0, -0.55, base + 0.9), "#ffb84d", 10, 0.4)


def party():
    turntable("pink")
    plate = mat("#efe9ff", 0.2, coat=0.9)
    cyl((0, -0.10, TOP), 0.30, 0.10, plate, r2=0.22, bevel=0.02)
    cyl((0, -0.10, TOP + 0.10), 1.02, 0.05, plate, bevel=0.02, n=80)
    z = TOP + 0.15
    pinkc, cream, straw = mat("#ff9cc5", 0.5, sss=0.25), mat("#fff3f8", 0.45, sss=0.25), mat("#ff3f5e", 0.25, coat=0.9)
    cyl((0, -0.10, z), 0.82, 0.46, pinkc, bevel=0.05, seg=4, n=80)
    cyl((0, -0.10, z + 0.44), 0.835, 0.06, cream, bevel=0.03, seg=4, n=80)
    rnd = random.Random(3)
    for i in range(26):
        a = 2 * math.pi * i / 26
        l = rnd.uniform(0.07, 0.22)
        cyl((0.812 * math.cos(a), -0.10 + 0.812 * math.sin(a), z + 0.47 - l), 0.055, l, cream, bevel=0, n=14)
        ball((0.812 * math.cos(a), -0.10 + 0.812 * math.sin(a), z + 0.47 - l), 0.055, cream, n=14)
    for i in range(24):
        a = 2 * math.pi * i / 24
        ball((0.82 * math.cos(a), -0.10 + 0.82 * math.sin(a), z + 0.02), 0.062, mat("#c9a4ff", 0.45, sss=0.2), n=14)
    z2 = z + 0.50
    cyl((0, -0.10, z2), 0.50, 0.38, mat("#b98cff", 0.5, sss=0.25), bevel=0.05, seg=4, n=64)
    cyl((0, -0.10, z2 + 0.36), 0.515, 0.055, cream, bevel=0.028, seg=4, n=64)
    for i in range(17):
        a = 2 * math.pi * i / 17
        l = rnd.uniform(0.06, 0.18)
        cyl((0.494 * math.cos(a), -0.10 + 0.494 * math.sin(a), z2 + 0.385 - l), 0.048, l, cream, bevel=0, n=14)
        ball((0.494 * math.cos(a), -0.10 + 0.494 * math.sin(a), z2 + 0.385 - l), 0.048, cream, n=14)
    for i in range(9):
        a = 2 * math.pi * i / 9 + 0.2
        ball((0.655 * math.cos(a), -0.10 + 0.655 * math.sin(a), z2 + 0.05), 0.078, straw, scale=(0.9, 0.9, 1.1), n=18)
        cyl((0.655 * math.cos(a), -0.10 + 0.655 * math.sin(a), z2 + 0.115), 0.040, 0.022, mat("#5fce57", 0.6), r2=0.01, bevel=0, n=7)
    zt = z2 + 0.41
    for i, c in enumerate(("aqua", "amber", "pink", "lime", "cyan")):
        a = 2 * math.pi * i / 5 + 0.3
        x, y = 0.27 * math.cos(a), -0.10 + 0.27 * math.sin(a)
        cyl((x, y, zt), 0.026, 0.27, mat(c, 0.4, coat=0.5), bevel=0.005, n=14)
        for k in range(3):
            ring((x, y, zt + 0.05 + 0.08 * k), 0.027, 0.006, cream, n=20, rn=6, rot=(16, 0, 0))
        ball((x, y, zt + 0.335), 0.036, mat("#ffb22e", 0.4, emit=9), scale=(0.85, 0.85, 1.7), n=16)
        ball((x, y, zt + 0.320), 0.018, mat("#fff3c0", 0.4, emit=9), scale=(0.9, 0.9, 1.6), n=12)
    lamp((0, -0.10, zt + 0.55), "#ffb84d", 20, 0.15)
    # balloons tied behind
    for i, (x, y, h, c) in enumerate(((-1.18, 0.62, 1.50, "violet"), (-0.84, 0.98, 1.95, "cyan"), (-1.42, 0.30, 1.02, "amber"), (1.12, 0.72, 1.62, "coral"), (0.78, 1.08, 2.02, "mint"), (1.42, 0.28, 1.10, "orchid"))):
        c = mat(c, 0.18, coat=1.0, sss=0.15)
        ball((x, y, TOP + h), 0.235, c, scale=(1, 1, 1.18), n=36)
        cyl((x, y, TOP + h - 0.315), 0.035, 0.05, c, r2=0.008, bevel=0, n=12)
        tube([(x, y, TOP + h - 0.31), (x + 0.05, y - 0.02, TOP + h * 0.6), (x * 0.86, y * 0.9, TOP + h * 0.28), (x * 0.80, y * 0.80, TOP + 0.02)], 0.005, mat("#e9e6ff", 0.6))
    # presents
    for (x, y, w, h, r, c, t) in ((-1.10, -0.62, 0.42, 0.32, 18, "aqua", "honey"), (1.16, -0.56, 0.40, 0.40, -22, "amber", "pink"), (1.02, -1.04, 0.28, 0.20, 12, "coral", "moon"), (-0.80, -1.18, 0.26, 0.22, -14, "periwinkle", "rose")):
        g = group((x, y, TOP), (0, 0, r))
        box((0, 0, 0), (w, w, h), mat(c, 0.45, coat=0.4), bevel=0.02, parent=g)
        box((0, 0, h * 0.78), (w + 0.035, w + 0.035, h * 0.24), mat(c, 0.4, coat=0.5), bevel=0.016, parent=g)
        rb = mat(t, 0.35, coat=0.7)
        box((0, 0, 0), (0.07, w + 0.045, h * 1.03), rb, bevel=0.004, parent=g)
        box((0, 0, 0), (w + 0.045, 0.07, h * 1.03), rb, bevel=0.004, parent=g)
        for sd in (-1, 1):
            ring((sd * 0.075, 0, h * 1.03 + 0.05), 0.060, 0.021, rb, n=26, rn=8, rot=(90, sd * 24, 0), scale=(1.15, 0.8, 1.6), parent=g)
        ball((0, 0, h * 1.03 + 0.025), 0.034, rb, n=12, parent=g)
    for i in range(70):
        a, d = rnd.uniform(0, 6.28), 1.85 * math.sqrt(rnd.random())
        c = rnd.choice(["pink", "amber", "aqua", "lime", "violet", "coral", "moon"])
        up = rnd.random() < 0.62
        box((d * math.cos(a), d * math.sin(a), rnd.uniform(1.5, 3.1) if up else TOP + 0.004), (0.05, 0.028, 0.006), mat(c, 0.5, emit=0.5 if up else 0), bevel=0, rot=(rnd.uniform(0, 360), rnd.uniform(0, 360), rnd.uniform(0, 360)) if up else (0, 0, rnd.uniform(0, 360)))


def camp():
    turntable("lime")
    ball((0, 0, TOP - 0.03), 1.70, mat("#2b7a5e", 0.9), scale=(1, 1, 0.09), n=64)
    up = lambda x, y: ground(x, y, 0.09)
    # the lake
    cyl((0.92, 0.42, up(0.92, 0.42) - 0.045), 0.62, 0.06, mat("#2d6fc4", 0.06, coat=1.0, emit=0.12), bevel=0.01, n=64)
    ring((0.92, 0.42, up(0.92, 0.42) + 0.004), 0.62, 0.030, mat("#a9b7a0", 0.9), n=64, rn=8)
    # the tent, lit from inside
    g = group((-0.42, 0.02, up(-0.42, 0.02) - 0.01), (0, 0, 16), 1.12)
    W, D, H = 1.02, 1.05, 0.80
    prism((0, 0.03, 0), W - 0.06, D - 0.10, H - 0.04, mat("#ffb84d", 0.7, emit=4.0), bevel=0, parent=g)
    for sd in (-1, 1):
        L = math.hypot(W / 2, H)
        an = math.degrees(math.atan2(H, W / 2))
        box((sd * W / 4, 0, H / 2), (L + 0.03, D + 0.10, 0.03), mat("#ff8c42" if sd < 0 else "#ff7a3a", 0.75, sss=0.1), bevel=0.01, rot=(0, sd * an, 0), parent=g)
    for sd in (-1, 1):  # the two flaps, folded back
        poly([(0, H - 0.05), (sd * (W / 2 - 0.02), 0.0), (sd * 0.22, 0.0)], 0.02, mat("#ffd9a8", 0.8), loc=(0, -D / 2 - 0.015, 0), rot=(90, 0, 0), bevel=0.004, parent=g)
    tube([(0, -D / 2 - 0.16, H + 0.03), (0, D / 2 + 0.14, H + 0.03)], 0.014, mat("#fff4e6", 0.6), smooth=False, parent=g)
    for sd in (-1, 1):
        tube([(0, -D / 2 - 0.10, H), (sd * 0.46, -D / 2 - 0.42, 0.02)], 0.006, mat("#e9e6ff", 0.6), smooth=False, parent=g)
    lamp((0, -D / 2 - 0.22, 0.30), "#ffb84d", 12, 0.12, parent=g)
    # the fire
    f = (0.42, -0.72)
    z = up(*f)
    for i in range(9):
        a = i * 0.7
        rock((f[0] + 0.21 * math.cos(a), f[1] + 0.21 * math.sin(a), z + 0.02), 0.058, mat("#7d79ad", 0.9), seed=i, rough=0.18, sub=1)
    for i in range(4):
        a = i * math.pi / 4 + 0.3
        o = cyl((f[0] - 0.13 * math.cos(a), f[1] - 0.13 * math.sin(a), z + 0.03), 0.026, 0.30, mat("#7c4a3a", 0.9), bevel=0.004, n=10, rot=(0, 72, math.degrees(a)))
    flame((f[0], f[1], z + 0.05), 0.50)
    lamp((f[0], f[1] - 0.05, z + 0.42), "tangerine", 34, 0.12)
    for (x, y, r) in ((-0.06, -1.18, 12), (0.98, -0.92, 118)):
        cyl((x, y, up(x, y) + 0.075), 0.085, 0.52, mat("#8a5a42", 0.85), bevel=0.012, n=18, rot=(90, 0, r))
    # a mug, a guitar against its log, a lantern
    cyl((0.02, -0.98, up(0.02, -0.98)), 0.045, 0.085, mat("#ff5a4f", 0.3, coat=0.8), bevel=0.008, n=18)
    cyl((-1.02, -0.56, up(-1.02, -0.56)), 0.055, 0.03, mat("#2c2955", 0.5), bevel=0.006, n=18)
    cyl((-1.02, -0.56, up(-1.02, -0.56) + 0.03), 0.042, 0.10, mat("#ffb84d", 0.4, emit=8), bevel=0, n=18)
    cyl((-1.02, -0.56, up(-1.02, -0.56) + 0.13), 0.055, 0.04, mat("#2c2955", 0.5), r2=0.02, bevel=0.006, n=18)
    ring((-1.02, -0.56, up(-1.02, -0.56) + 0.19), 0.04, 0.006, mat("#c9c7ef", 0.4, metal=0.7), n=20, rn=6, rot=(90, 0, 0))
    trees = [(-1.34, 0.42, 0.78), (-1.04, 0.86, 0.98), (-0.56, 1.14, 1.16), (0.02, 1.26, 1.02), (0.44, 1.16, 0.80), (-1.44, -0.12, 0.56), (1.40, -0.16, 0.60), (1.22, 1.02, 0.74), (1.46, 0.62, 0.52), (-0.18, 0.86, 0.72), (-1.30, -0.62, 0.40), (0.86, 1.24, 0.92)]
    for i, (x, y, h) in enumerate(trees):
        pine((x, y, up(x, y) - 0.02), h, "#1d7f63" if i % 2 else "#1a6e62", seed=i + 60)
    flakes(60, 17, color="#fff7dd", lo=1.7, hi=3.0, r=0.012)
    sky(ball((0.96, 1.46, TOP + 1.92), 0.24, mat("#ffe09a", 0.8, emit=0.85), n=48))


def fly():
    turntable("periwinkle", plate="#3a3780")
    rnd = random.Random(8)
    puff = mat("#e6e4ff", 0.85, sss=0.35)
    warm = mat("#ffd9ea", 0.85, sss=0.35)
    def cloud(x, y, z, s, m=puff, k=9):
        for i in range(k):
            a, d = rnd.uniform(0, 6.28), rnd.uniform(0, 0.42) * s
            r = s * rnd.uniform(0.20, 0.34) * (1.25 - d / s)
            ball((x + 1.35 * d * math.cos(a), y + d * math.sin(a), z + r * 0.55), r, m, scale=(1, 1, 0.86), n=28)
    for (x, y, s) in ((-0.95, -0.30, 1.05), (0.0, -0.75, 1.10), (0.92, -0.42, 1.00), (-0.55, 0.62, 1.15), (0.55, 0.60, 1.20), (1.22, 0.30, 0.72), (-1.28, 0.30, 0.72), (0.0, 0.05, 1.20), (-0.62, -1.12, 0.70), (0.66, -1.12, 0.72), (0.0, 1.20, 0.90)):
        cloud(x, y, TOP - 0.05, s, warm if rnd.random() < 0.35 else puff)
    cloud(-1.12, 0.95, TOP + 1.05, 0.62, puff, 7)
    cloud(1.25, 0.72, TOP + 0.66, 0.52, warm, 7)
    # the plane, climbing
    p = group((0.04, -0.02, TOP + 1.16), (0, -17, 24), 1.18)
    white, blue, pinkm = mat("#fbfaff", 0.25, coat=0.9), mat("#5b6cff", 0.3, coat=0.8), mat("#ff5fa2", 0.3, coat=0.8)
    ball((0, 0, 0), 0.20, white, scale=(3.4, 1, 1), n=40, parent=p)
    ball((0.455, 0, 0.055), 0.105, mat("#2b2858", 0.15, coat=1), scale=(1.1, 1.02, 0.62), n=24, parent=p)
    for sd in (-1, 1):
        poly([(0.16, 0), (-0.12, 0), (-0.30, sd * 0.92), (-0.16, sd * 0.92)][:: sd], 0.035, white, loc=(0.02, sd * 0.10, -0.06), rot=(sd * 5, 0, 0), bevel=0.012, parent=p)
        poly([(0.06, 0), (-0.12, 0), (-0.20, sd * 0.32), (-0.10, sd * 0.32)][:: sd], 0.026, blue, loc=(-0.54, sd * 0.05, 0.06), bevel=0.008, parent=p)
        cyl((0.12, sd * 0.42, -0.10), 0.066, 0.26, pinkm, bevel=0.02, n=24, rot=(0, -90, 0), parent=p)
        ball((-0.245, sd * 1.02, 0.045), 0.022, mat("#ff4d6d" if sd > 0 else "#4be38f", 0.4, emit=10), n=10, parent=p)
        for i in range(7):
            ball((0.24 - 0.10 * i, sd * 0.182, 0.055), 0.025, mat("#ffb84d", 0.4, emit=6), scale=(1, 0.5, 1.1), n=10, parent=p)
    poly([(0.10, 0), (-0.16, 0), (-0.26, 0.36), (-0.12, 0.36)], 0.034, blue, loc=(-0.50, 0.017, 0.08), rot=(90, 0, 0), bevel=0.010, parent=p)
    sky(ball((1.02, 1.30, TOP + 1.86), 0.33, mat("#ffe09a", 0.8, emit=0.85), n=48))
    flakes(38, 21, color="#fff7dd", lo=1.7, hi=3.1, r=0.012)


def burst(c, r, colors, n=26, seed=0, dots=True):
    """A firework at its widest."""
    rnd = random.Random(seed)
    c = Vector(c)
    for i in range(n):
        # (even all round a ball)
        y = 1 - 2 * (i + 0.5) / n
        a = i * 2.399963
        q = Vector((math.sqrt(1 - y * y) * math.cos(a), y, math.sqrt(1 - y * y) * math.sin(a)))
        col = colors[i % len(colors)]
        L = r * rnd.uniform(0.82, 1.05)
        tube([c + q * L * 0.30, c + q * L * 0.65 + Vector((0, 0, 0.005)), c + q * L * 0.93 - Vector((0, 0, 0.03 * r))], 0.0095, mat(col, 0.5, emit=6))
        if dots:
            ball(tuple(c + q * L - Vector((0, 0, 0.045 * r))), 0.026, mat(col, 0.5, emit=9), n=10)


def newyear():
    turntable("vermilion", plate="#7a2440")
    red, gold = mat("#e0333f", 0.4, coat=0.5), mat("#ffc04a", 0.22, metal=0.9)
    ring((0, 0, TOP), 1.58, 0.018, gold, n=120, rn=8)
    # two big lanterns on their stands
    for x, y, h in ((-1.10, 0.30, 1.22), (1.10, 0.30, 1.22)):
        cyl((x, y, TOP), 0.20, 0.07, gold, r2=0.12, bevel=0.01, n=32)
        cyl((x, y, TOP + 0.05), 0.028, h, red, bevel=0, n=14)
        s = 1 if x < 0 else -1
        tube([(x, y, TOP + h), (x + s * 0.06, y, TOP + h + 0.20), (x + s * 0.34, y, TOP + h + 0.20), (x + s * 0.40, y, TOP + h + 0.06)], 0.022, red)
        lantern((x + s * 0.40, y, TOP + h - 0.28), 0.29, "#ff3b30", cord=0.10)
    lamp((-0.6, 0.0, TOP + 1.2), "#ff5a3c", 12, 0.2)
    lamp((0.6, 0.0, TOP + 1.2), "#ff5a3c", 12, 0.2)
    # strings of firecrackers hanging from a bar
    tube([(-0.62, 0.95, TOP + 1.36), (0, 0.95, TOP + 1.44), (0.62, 0.95, TOP + 1.36)], 0.03, gold)
    for x in (-0.62, 0.62):
        cyl((x, 0.95, TOP), 0.035, 1.36, red, bevel=0, n=14)
    for x in (-0.24, 0.24):
        for k in range(9):
            for sd in (-1, 1):
                cyl((x + sd * 0.055, 0.95, TOP + 1.24 - 0.115 * k), 0.034, 0.105, red if k % 4 else gold, bevel=0.006, n=12, rot=(0, sd * 34, 0))
        flame((x, 0.95, TOP + 0.12), 0.17)
    # a pile of gold: ingots, coins, tangerines, red packets
    def ingot(x, y, z, s, r):
        g = group((x, y, z), (0, 0, r), s)
        lathe([(0.0, 0.0), (0.20, 0.0), (0.24, 0.05), (0.30, 0.17), (0.26, 0.17), (0.20, 0.12), (0.0, 0.12)], gold, scale=(1.45, 0.82, 1), parent=g)
        for sd in (-1, 1):
            ball((sd * 0.36, 0, 0.17), 0.10, gold, scale=(0.9, 1.1, 0.75), n=20, parent=g)
        ball((0, 0, 0.12), 0.165, gold, scale=(1.15, 0.85, 0.85), n=24, parent=g)
    for (x, y, z, s, r) in ((-0.30, -0.42, 0, 0.92, 14), (0.34, -0.36, 0, 0.92, -18), (0.02, -0.78, 0, 0.86, 4), (0.03, -0.44, 0.24, 0.92, -6)):
        ingot(x, y, TOP + z, s, r)
    rnd = random.Random(4)
    for i in range(22):
        a = rnd.uniform(3.4, 6.1)
        d = rnd.uniform(1.0, 1.42)
        cyl((d * math.cos(a), d * math.sin(a), TOP + 0.002 + 0.012 * (i % 3)), 0.075, 0.02, gold, bevel=0.005, n=24, rot=(rnd.uniform(-8, 8), rnd.uniform(-8, 8), 0))
    lathe([(0.0, 0.0), (0.15, 0.0), (0.17, 0.03), (0.30, 0.16), (0.27, 0.16), (0.14, 0.05), (0.0, 0.05)], mat("#e9e6ff", 0.2, coat=1), (-0.98, -0.60, TOP))
    for (x, y, z) in ((-0.12, 0.0, 0.17), (0.10, 0.06, 0.17), (0.02, -0.12, 0.17), (0.0, 0.0, 0.33)):
        ball((-0.98 + x, -0.60 + y, TOP + z), 0.125, mat("#ff8a1f", 0.45, sss=0.15, coat=0.3), scale=(1, 1, 0.88), n=24)
        cyl((-0.98 + x, -0.60 + y, TOP + z + 0.10), 0.03, 0.02, mat("#4fc06a", 0.6), r2=0.008, bevel=0, n=6)
    for k in range(4):
        g = group((0.98, -0.60, TOP + 0.02), (-18, 0, -30 + 20 * k))
        box((0, 0, 0.0), (0.26, 0.022, 0.46), red, bevel=0.012, parent=g)
        box((0, -0.004, 0.30), (0.262, 0.024, 0.02), gold, bevel=0.002, parent=g)
        cyl((0, -0.012, 0.23), 0.058, 0.012, gold, bevel=0.003, n=24, rot=(90, 0, 0), parent=g)
    burst((-0.98, 1.15, TOP + 1.66), 0.42, ["#ffb82e", "#ff8a3c"], seed=1)
    burst((0.06, 1.25, TOP + 1.80), 0.36, ["#ff5fa2", "#b072ff"], n=22, seed=2)
    burst((1.04, 1.15, TOP + 1.60), 0.40, ["#2ed3d9", "#4be38f"], n=24, seed=3)


def present(x, y, z, w, h, r, c, t, parent=None):
    """A box in paper, tied with a ribbon."""
    g = group((x, y, z), (0, 0, r))
    if parent:
        g.parent = parent
    box((0, 0, 0), (w, w, h), mat(c, 0.45, coat=0.4), bevel=0.02, parent=g)
    box((0, 0, h * 0.78), (w + 0.035, w + 0.035, h * 0.24), mat(c, 0.4, coat=0.5), bevel=0.016, parent=g)
    rb = mat(t, 0.35, coat=0.7)
    box((0, 0, 0), (w * 0.17, w + 0.045, h * 1.03), rb, bevel=0.004, parent=g)
    box((0, 0, 0), (w + 0.045, w * 0.17, h * 1.03), rb, bevel=0.004, parent=g)
    k = w / 0.42
    for sd in (-1, 1):
        ring((sd * 0.075 * k, 0, h * 1.03 + 0.05 * k), 0.060 * k, 0.021 * k, rb, n=26, rn=8, rot=(90, sd * 24, 0), scale=(1.15, 0.8, 1.6), parent=g)
    ball((0, 0, h * 1.03 + 0.025 * k), 0.034 * k, rb, n=12, parent=g)
    return g


def fir(loc, H, R, tiers=7, seed=2):
    """The big tree: skirts of branches one over another, each hem in points let down a little. Says where the points are, and how wide it is at a height."""
    g = group(loc)
    rnd = random.Random(seed)
    cyl((0, 0, 0), R * 0.13, H * 0.2, mat("#6b4336", 0.8), bevel=0, n=16, parent=g)
    tips = []
    for i in range(tiers):
        t = i / (tiers - 1)
        r, z, h, n = R * (1 - t) ** 0.9 * 0.86 + R * 0.14, H * (0.11 + 0.70 * t), H * (0.30 - 0.11 * t), round(17 - 8 * t)
        a0, N, K = rnd.uniform(0, 6.28), n * 6, 7

        def b(bm):
            rows = []
            for k in range(K + 1):
                q = k / K
                row = []
                for j in range(N):
                    a = 2 * math.pi * j / N
                    p = (0.5 + 0.5 * math.cos(n * a)) ** 0.8
                    d = (r * 0.05 + (r * (0.74 + 0.28 * p) - r * 0.05) * q**0.95) * (1 + 0.10 * (p - 0.5) * q)
                    row.append(bm.verts.new((d * math.cos(a + a0), d * math.sin(a + a0), h * (1 - q) ** 1.12 - r * 0.15 * p * q**2)))
                rows.append(row)
            under = [bm.verts.new((r * 0.42 * math.cos(2 * math.pi * j / N + a0), r * 0.42 * math.sin(2 * math.pi * j / N + a0), h * 0.16)) for j in range(N)]
            # (lighter toward the ends of the branches, the green of this year's needles)
            for k, (A, B) in enumerate(zip(rows, rows[1:] + [under])):
                for j in range(N):
                    bm.faces.new((A[j], A[(j + 1) % N], B[(j + 1) % N], B[j])).material_index = 1 if k in (K - 2, K - 1) else 0
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        body = mix("#0d5244", "#22906a", 0.25 + 0.55 * t)
        add(kit._bm("skirt", b), [mat(body, 0.72, sss=0.05), mat(mix(body, "#5fd39a", 0.34), 0.7, sss=0.05)], (0, 0, z), smooth=True, angle=50, parent=g)
        for j in range(n):
            a = 2 * math.pi * j / n + a0
            tips.append((r * 1.03 * math.cos(a), r * 1.03 * math.sin(a), z - r * 0.13, r, i, a))
    return g, tips


def star(loc, R, r, d, m, parent=None):
    """A star to be seen from all round: five points, fat in the middle."""
    def b(bm):
        rim = [bm.verts.new(((R if k % 2 == 0 else r) * math.sin(math.pi * k / 5), 0, (R if k % 2 == 0 else r) * math.cos(math.pi * k / 5))) for k in range(10)]
        for y in (-d, d):
            c = bm.verts.new((0, y, 0))
            for k in range(10):
                bm.faces.new((c, rim[k], rim[(k + 1) % 10]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(kit._bm("star", b), m, loc, smooth=False, parent=parent)


def cane(x, y, z, h, r, turn, colors=("#ff4d4d", "#fff6f3")):
    """A candy cane, its stripes one after another."""
    g = group((x, y, z), (0, 0, turn))
    R, up = h * 0.17, h * 0.76
    path = [(0, 0, up * k / 9) for k in range(10)] + [(R - R * math.cos(math.pi * k / 7), 0, up + R * math.sin(math.pi * k / 7)) for k in range(1, 8)] + [(2 * R, 0, up - h * 0.05)]
    for k in range(len(path) - 1):
        a, b = Vector(path[k]), Vector(path[k + 1])
        tube([a - (b - a) * 0.04, b + (b - a) * 0.04], r, mat(colors[k % 2], 0.25, coat=1.0, sss=0.1), smooth=False, parent=g)
    for e in (path[0], path[-1]):
        ball(e, r, mat(colors[0 if e is path[0] else 1], 0.25, coat=1.0, sss=0.1), n=16, parent=g)


def christmas():
    turntable("jade", plate="#2b2f66")
    white = mat("#eef1ff", 0.6, sss=0.15)
    k = 0.075
    ball((0, 0, TOP - 0.03), 1.70, white, scale=(1, 1, k), n=64)
    gold = mat("#ffc04a", 0.22, metal=0.9)
    H, R = 2.20, 0.86
    cx, cy = 0.0, 0.10
    g, tips = fir((cx, cy, ground(cx, cy, k) - 0.02), H, R)
    rnd = random.Random(8)
    for x, y, z, r, i, a in tips:
        if rnd.random() < 0.72:
            ball((x * 0.965, y * 0.965, z + r * 0.045), 0.030 + 0.030 * r, white, scale=(1.25, 1.25, 0.55), n=14, parent=g)
    # what hangs on it: baubles under the points, and lights wound round and round
    hung = 0
    for n, (x, y, z, r, i, a) in enumerate(tips):
        if i < 6 and (n + i) % 2 == 0:
            c = ("coral", "amber", "cyan", "orchid", "#ff4d4d", "honey", "violet")[hung % 7]
            hung += 1
            b = 0.066 - 0.004 * i
            ball((x * 0.985, y * 0.985, z - b * 1.05), b, mat(c, 0.10, metal=0.35, coat=1.0), n=28, parent=g)
            cyl((x * 0.985, y * 0.985, z - b * 0.16), 0.017, 0.022, gold, bevel=0.003, n=10, parent=g)
    turns, N = 5.4, 1400
    wound, gone, next_ = [], 0.0, 0.05
    lights = []
    for j in range(N + 1):
        t = j / N
        d = (R * (1 - t) ** 0.9 * 0.86 + R * 0.14) * (0.95 - 0.16 * t)
        a = 2 * math.pi * turns * (1 - (1 - t) ** 1.12) + 0.6
        p = Vector((d * math.cos(a), d * math.sin(a), H * (0.16 + 0.70 * t)))
        gone += (p - wound[-1]).length if wound else 0
        wound.append(p)
        if gone >= next_:
            lights.append(p)
            next_ += 0.142
    tube(wound[::14], 0.0065, mat("#0b3a31", 0.6), parent=g)
    for j, p in enumerate(lights):
        ball((p.x * 1.02, p.y * 1.02, p.z), 0.0245, mat(("honey", "honey", "coral", "honey", "cyan", "honey", "orchid")[j % 7], 0.4, emit=8), n=12, parent=g)
    star((0, 0, H * 1.055), 0.20, 0.088, 0.062, mat("#ffcf4a", 0.3, emit=5), parent=g)
    lamp((0, -0.10, H * 1.12), "honey", 9, 0.12, parent=g)
    for a, z in ((-90, 0.55), (-65, 1.25), (-115, 1.25), (20, 0.55), (160, 0.55), (60, 1.2), (120, 1.2)):
        d = 1.20 - 0.22 * z
        lamp((d * math.cos(math.radians(a)), d * math.sin(math.radians(a)), z), "#ffb55a", 5, 0.25, parent=g)
    # the railway round it
    TR = 1.36
    zr = lambda a: ground(TR * math.cos(a), TR * math.sin(a), k)
    for i in range(46):
        a = 2 * math.pi * i / 46
        box((TR * math.cos(a), TR * math.sin(a), zr(a) - 0.008), (0.21, 0.045, 0.022), mat("#6b4336", 0.8), bevel=0.004, rot=(0, 0, math.degrees(a)))
    for d in (-0.062, 0.062):
        ring((0, 0, zr(0) + 0.022), TR + d, 0.010, mat("#c9c7ef", 0.25, metal=0.8), n=140, rn=8)
    on = zr(0) + 0.030

    def car(deg):
        a = math.radians(deg)
        return group((TR * math.cos(a), TR * math.sin(a), on), (0, 0, deg - 90))

    def wheels(c, xs, r=0.046):
        for x in xs:
            for sd in (-1, 1):
                cyl((x, sd * 0.098 + 0.011, r), r, 0.022, gold, bevel=0.004, n=24, rot=(90, 0, 0), parent=c)
                cyl((x, sd * 0.098 + (0.012 if sd > 0 else -0.012) + 0.007, r), r * 0.42, 0.014, mat("#e0333f", 0.35, coat=0.6), bevel=0.003, n=16, rot=(90, 0, 0), parent=c)

    red, green, dark = mat("#e8383f", 0.3, coat=0.8), mat("#1f9d74", 0.35, coat=0.7), mat("#2a2550", 0.4, coat=0.5)
    glow = mat("honey", 0.5, emit=7)
    # the engine, its lamp lit, steam over it
    e = car(-122)
    box((0, 0, 0.055), (0.40, 0.17, 0.04), dark, bevel=0.01, parent=e)
    cyl((-0.06, 0, 0.175), 0.082, 0.235, red, bevel=0.012, n=40, rot=(0, 90, 0), parent=e)
    for x in (-0.02, 0.09):
        cyl((x, 0, 0.175), 0.085, 0.016, gold, bevel=0.003, n=40, rot=(0, 90, 0), parent=e)
    cyl((0.170, 0, 0.175), 0.070, 0.022, dark, bevel=0.006, n=36, rot=(0, 90, 0), parent=e)
    ball((0.196, 0, 0.180), 0.034, glow, scale=(0.7, 1, 1), n=20, parent=e)
    lathe([(0.030, 0.0), (0.028, 0.07), (0.050, 0.12), (0.052, 0.135), (0.036, 0.135)], dark, (0.110, 0, 0.245), n=28, parent=e)
    ball((0.015, 0, 0.255), 0.036, gold, n=20, parent=e)
    box((-0.135, 0, 0.09), (0.135, 0.185, 0.20), green, bevel=0.012, parent=e)
    for sd in (-1, 1):
        box((-0.135, sd * 0.093, 0.185), (0.075, 0.008, 0.070), glow, bevel=0.003, parent=e)
    box((-0.135, 0, 0.29), (0.185, 0.235, 0.022), red, bevel=0.008, parent=e)
    ball((-0.135, 0, 0.312), 0.10, white, scale=(0.92, 1.12, 0.26), n=24, parent=e)
    prism((0.215, 0, 0.012), 0.16, 0.05, 0.07, gold, bevel=0.004, rot=(0, 0, 90), parent=e)
    wheels(e, (0.115, 0.0, -0.13), 0.050)
    puff = mat("#f4f5ff", 0.8, sss=0.3)
    for x, z, r in ((0.095, 0.44, 0.045), (0.045, 0.53, 0.062), (-0.035, 0.635, 0.080), (-0.055, 0.60, 0.05)):
        ball((x, 0.0, z), r, puff, n=20, parent=e)
    # what it pulls: presents, baubles, a little house on wheels
    w1 = car(-103.5)
    box((0, 0, 0.060), (0.27, 0.185, 0.085), mat("amber", 0.35, coat=0.7), bevel=0.012, parent=w1)
    box((0, 0, 0.140), (0.285, 0.20, 0.016), gold, bevel=0.004, parent=w1)
    wheels(w1, (0.085, -0.085))
    present(-0.062, 0.02, 0.150, 0.115, 0.115, 12, "coral", "moon", parent=w1)
    present(0.068, -0.012, 0.150, 0.105, 0.085, -16, "cyan", "honey", parent=w1)
    w2 = car(-86)
    box((0, 0, 0.060), (0.27, 0.185, 0.085), mat("cyan", 0.35, coat=0.7), bevel=0.012, parent=w2)
    box((0, 0, 0.140), (0.285, 0.20, 0.016), gold, bevel=0.004, parent=w2)
    wheels(w2, (0.085, -0.085))
    for x, y, z, r, c in ((-0.080, 0.035, 0.18, 0.052, "coral"), (0.012, -0.036, 0.18, 0.054, "amber"), (0.085, 0.030, 0.18, 0.050, "orchid"), (-0.070, -0.050, 0.175, 0.044, "mint"), (-0.025, 0.012, 0.245, 0.050, "violet"), (0.060, -0.010, 0.24, 0.040, "#ff4d4d")):
        ball((x, y, z), r, mat(c, 0.12, metal=0.35, coat=1.0), n=24, parent=w2)
    w3 = car(-68.5)
    box((0, 0, 0.060), (0.27, 0.175, 0.175), mat("#e8383f", 0.35, coat=0.7), bevel=0.012, parent=w3)
    for sd in (-1, 1):
        for x in (-0.068, 0.068):
            box((x, sd * 0.088, 0.115), (0.070, 0.008, 0.065), glow, bevel=0.003, parent=w3)
    box((0, 0, 0.232), (0.31, 0.225, 0.020), green, bevel=0.008, parent=w3)
    ball((0, 0, 0.250), 0.13, white, scale=(1.12, 0.82, 0.26), n=24, parent=w3)
    wheels(w3, (0.085, -0.085))
    # presents under the tree, and a snowman who has come to look
    for x, y, w, h, r, c, t in ((-0.52, -0.66, 0.34, 0.27, 18, "violet", "honey"), (-0.10, -0.86, 0.27, 0.20, -10, "coral", "moon"), (0.25, -0.70, 0.30, 0.33, 24, "aqua", "rose"), (-0.86, -0.30, 0.26, 0.30, -24, "amber", "#e8383f"), (0.0, 0.98, 0.34, 0.26, 12, "periwinkle", "honey"), (-0.62, 0.80, 0.28, 0.24, -18, "mint", "#e8383f"), (0.60, 0.86, 0.26, 0.32, 30, "coral", "honey")):
        present(x, y, ground(x, y, k) - 0.01, w, h, r, c, t)
    m = group((0.84, -0.50, ground(0.84, -0.50, k) - 0.02), (0, 0, 24), 0.92)
    ball((0, 0, 0.17), 0.205, white, scale=(1, 1, 0.92), n=36, parent=m)
    ball((0, 0, 0.42), 0.150, white, scale=(1, 1, 0.95), n=32, parent=m)
    ball((0, 0, 0.625), 0.118, white, n=32, parent=m)
    coal = mat("#1b1838", 0.4)
    for x in (-0.042, 0.042):
        ball((x, -0.106, 0.655), 0.0155, coal, n=12, parent=m)
    cyl((0, -0.108, 0.622), 0.021, 0.115, mat("#ff8a1f", 0.5), r2=0.003, bevel=0, n=14, rot=(96, 0, 0), parent=m)
    for z in (0.36, 0.45):
        ball((0, -0.146, z), 0.0165, coal, n=12, parent=m)
    ring((0, 0, 0.530), 0.108, 0.034, mat("#e8383f", 0.75), n=48, rn=12, parent=m)
    box((0.075, -0.125, 0.36), (0.062, 0.028, 0.17), mat("#e8383f", 0.75), bevel=0.012, rot=(-8, 6, 0), parent=m)
    cyl((0, 0, 0.705), 0.150, 0.020, coal, bevel=0.006, n=36, rot=(-5, 7, 0), parent=m)
    cyl((0.002, 0.004, 0.720), 0.092, 0.135, coal, bevel=0.010, n=36, rot=(-5, 7, 0), parent=m)
    cyl((0.004, 0.005, 0.722), 0.095, 0.034, mat("#e8383f", 0.5), bevel=0.003, n=36, rot=(-5, 7, 0), parent=m)
    for sd, q in ((-1, 0.13), (1, 0.19)):
        tube([(sd * 0.13, 0, 0.44), (sd * 0.24, -0.02, 0.44 + q * 0.7), (sd * 0.31, -0.03, 0.44 + q)], 0.013, mat("#6b4336", 0.8), parent=m)
    # canes and small trees beyond the rails
    for a in (-155, -32, 12, 168):
        x, y = 1.60 * math.cos(math.radians(a)), 1.60 * math.sin(math.radians(a))
        cane(x, y, ground(x, y, k) - 0.02, 0.46, 0.026, a + (180 if abs(a) < 90 else 0))
    for i, (a, h) in enumerate(((44, 0.60), (66, 0.46), (92, 0.54), (118, 0.44), (140, 0.62))):
        x, y = 1.58 * math.cos(math.radians(a)), 1.58 * math.sin(math.radians(a))
        pine((x, y, ground(x, y, k) - 0.02), h, "#1c7c72", snow=True, seed=i + 3)
    flakes(64, 12, lo=0.7, hi=3.05)


FONT = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"


def games():
    turntable("violet", plate="#1f7a5c")
    felt = mat("#1f8a66", 0.95)
    cyl((0, 0, TOP + 0.004), 1.62, 0.02, felt, bevel=0.005, n=120)
    z = TOP + 0.024
    ivory, green = mat("#fffaf0", 0.28, coat=0.8, sss=0.1), mat("#21c08b", 0.3, coat=0.8)
    W, H, D = 0.30, 0.42, 0.20
    def tile(loc, rot=(0, 0, 0), face=None, color="#d8323c", s=1.0):
        """Standing, its face to us."""
        g = group(loc, rot, s)
        box((0, -D * 0.18, 0), (W, D * 0.64, H), ivory, bevel=0.028, seg=4, parent=g)
        box((0, D * 0.32, 0), (W, D * 0.36, H), green, bevel=0.028, seg=4, parent=g)
        if face:
            text(face, (0, -D * 0.50 - 0.002, H / 2 + 0.005), 0.40, mat(color, 0.5), depth=0.004, font=FONT, parent=g).data.offset = 0.006
        return g
    # a hand fanned at the front
    hand = [("\u4e2d", "#e0333f"), ("\u767c", "#128a5c"), ("\u6771", "#2a2760"), ("\u4e5d", "#2a2760"), ("\u842c", "#e0333f")]
    for i, (f, c) in enumerate(hand):
        a = (i - 2) * 11
        tile(((i - 2) * 0.395, -0.98 + 0.040 * (i - 2) ** 2, z), (-6, 0, a * 0.75), f, c, 1.28)
    # the walls behind, two high
    for i in range(6):
        for k in (0, 1):
            g = tile(((i - 4) * 0.312, 0.92, z + 0.20 * k), (0, 0, 0))
            g.rotation_euler = (math.radians(-90), 0, 0)
            g.location = ((i - 2.5) * 0.312, 0.86, z + 0.10 + 0.205 * k)
    for sd in (-1, 1):
        for i in range(4):
            for k in (0, 1):
                g = tile((0, 0, 0))
                g.rotation_euler = (math.radians(-90), 0, math.radians(90))
                g.location = (sd * 1.16, 0.30 - i * 0.312, z + 0.10 + 0.205 * k)
    # dice
    def die(x, y, s, r, col="#fffaf0", up=(1, 2, 3)):
        g = group((x, y, z), (0, 0, r), s)
        box((0, 0, 0), (0.30, 0.30, 0.30), mat(col, 0.25, coat=1.0), bevel=0.055, seg=5, parent=g)
        at = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (1, 1), (-1, 1), (1, -1), (-1, 0), (1, 0)]}
        for face, n in zip(("t", "f", "s"), up):
            for (u, v) in at[n]:
                rr = 0.052 if n == 1 else 0.030
                m = mat("#e0333f" if n in (1, 4) else "#2a2760", 0.4)
                u, v = u * 0.078, v * 0.078
                loc = (u, v, 0.301) if face == "t" else (u, -0.151, 0.15 + v) if face == "f" else (0.151, u, 0.15 + v)
                ball(loc, rr, m, scale=(1, 1, 0.22) if face == "t" else (1, 0.22, 1) if face == "f" else (0.22, 1, 1), n=16, parent=g)
        return g
    die(-0.34, -0.02, 1.45, 24, up=(5, 1, 3))
    die(0.26, 0.16, 1.45, -16, up=(6, 4, 2))
    # chips, and tea
    for (x, y, n, c) in ((0.78, -0.20, 8, "coral"), (0.72, 0.36, 6, "cyan"), (-0.80, 0.34, 7, "violet"), (-0.80, -0.22, 4, "amber")):
        for k in range(n):
            cyl((x + 0.008 * math.sin(k * 2.3), y + 0.008 * math.cos(k * 3.1), z + 0.044 * k), 0.135, 0.040, mat(c, 0.35, coat=0.6), bevel=0.008, n=32)
            for q in range(6):
                a = q * math.pi / 3 + k * 0.4
                box((x + 0.122 * math.cos(a), y + 0.122 * math.sin(a), z + 0.044 * k + 0.004), (0.036, 0.045, 0.032), mat("#fffaf0", 0.4), bevel=0.003, rot=(0, 0, math.degrees(a)))
    # a neon arch over the table: four suits' colours, nothing written
    for k, c in enumerate(("#ff5fa2", "#b072ff", "#31b9ff")):
        ring((0, 1.30, TOP + 0.30), 1.34 - 0.14 * k, 0.026, mat(c, 0.4, emit=8), n=80, rn=12, rot=(90, 0, 0), arc=180)


def shop():
    turntable("mint")
    cyl((0, 0, TOP - 0.01), 1.68, 0.05, mat("#4a4396", 0.8), bevel=0.01, n=120)
    z = TOP + 0.04
    wood, pale = mat("#b5683f", 0.75), mat("#d99258", 0.75)
    # the stall: posts, a striped awning, bulbs
    for x in (-1.10, 1.10):
        for y, h in ((-0.36, 1.50), (0.72, 1.86)):
            box((x, y, z), (0.07, 0.07, h), wood, bevel=0.01)
    n = 11
    for i in range(n):
        x = -1.28 + 2.56 * (i + 0.5) / n
        m = mat("#19b98a" if i % 2 else "#fffaf5", 0.6)
        box((x, 0.02, z + 1.645), (2.56 / n + 0.002, 1.36, 0.045), m, bevel=0.004, rot=(21, 0, 0))
        poly([(-2.56 / n / 2, 0), (2.56 / n / 2, 0), (2.56 / n / 2, -0.10), (2.56 / n * 0.28, -0.165), (0, -0.185), (-2.56 / n * 0.28, -0.165), (-2.56 / n / 2, -0.10)], 0.03, m, loc=(x, -0.605, z + 1.42), rot=(90, 0, 0), bevel=0.004)
    pts = [Vector((-1.10 + 2.2 * t / 10, -0.40, z + 1.40 - 0.5 * (t / 10) * (1 - t / 10))) for t in range(11)]
    tube(pts, 0.007, mat("#e9e6ff", 0.6))
    for t in range(1, 10, 2):
        ball(tuple(pts[t] - Vector((0, 0, 0.05))), 0.050, mat("#ffb84d", 0.4, emit=10), scale=(1, 1, 1.15), n=16)
    lamp((-0.5, -0.55, z + 1.12), "#ffb84d", 16, 0.12)
    lamp((0.5, -0.55, z + 1.12), "#ffb84d", 16, 0.12)
    # the counter and its crates, tipped toward us
    box((0, 0.10, z), (2.12, 0.62, 0.50), pale, bevel=0.02)
    for i in range(7):
        box((-0.92 + 0.307 * i, -0.215, z + 0.03), (0.27, 0.02, 0.44), wood, bevel=0.006)
    def crate(x, y, zz, w, d, fill, tip=24):
        g = group((x, y, zz), (tip, 0, 0))
        for (a, b, ww, dd) in ((0, -d / 2, w, 0.03), (0, d / 2, w, 0.03), (-w / 2, 0, 0.03, d), (w / 2, 0, 0.03, d)):
            box((a, b, 0), (ww, dd, 0.15), wood, bevel=0.005, parent=g)
        box((0, 0, 0), (w, d, 0.05), wood, bevel=0, parent=g)
        fill(g, w, d)
    rnd = random.Random(6)
    def balls(c, r, sc=(1, 1, 1), coat=0.6, leaf=False):
        def f(g, w, d):
            nx, ny = max(2, int((w - 0.03) / (2 * r))), max(2, int((d - 0.03) / (2 * r)))
            for i in range(nx):
                for j in range(ny):
                    p = (-w / 2 + w * (i + 0.5) / nx + rnd.uniform(-0.006, 0.006), -d / 2 + d * (j + 0.5) / ny, 0.12 + r * 0.55 + rnd.uniform(-0.01, 0.02))
                    ball(p, r, mat(c if rnd.random() < 0.75 else mix(c, "#ffffff", 0.18), 0.35, coat=coat), scale=sc, n=16, parent=g)
                    if leaf:
                        cyl((p[0], p[1], p[2] + r * 0.9), 0.012, 0.03, mat("#4fc06a", 0.6), bevel=0, n=6, parent=g)
        return f
    def greens(g, w, d):
        for i in range(9):
            rock((-w / 2 + w * ((i % 3) + 0.5) / 3, -d / 2 + d * (i // 3 + 0.5) / 3, 0.17), 0.085, mat("#6fdc5f" if i % 2 else "#3fb95a", 0.7), rough=0.32, seed=i, scale=(1, 1, 0.8), parent=g)
    crate(-0.80, -0.02, z + 0.50, 0.46, 0.50, balls("#ff8a1f", 0.068))
    crate(-0.27, -0.02, z + 0.50, 0.46, 0.50, balls("#ff4d57", 0.062, leaf=True))
    crate(0.27, -0.02, z + 0.50, 0.46, 0.50, greens)
    crate(0.80, -0.02, z + 0.50, 0.46, 0.50, balls("#b072ff", 0.052))
    crate(-0.55, 0.48, z + 0.80, 0.62, 0.38, balls("#ffd23e", 0.060, sc=(0.8, 0.8, 1.3)))
    crate(0.55, 0.48, z + 0.80, 0.62, 0.38, balls("#7fe05a", 0.066))
    box((0, 0.56, z + 0.5), (2.0, 0.34, 0.28), pale, bevel=0.01)
    # in front: a paper bag of shopping, a melon, a box
    g = group((-0.72, -0.94, z), (0, 0, 16), 1.12)
    box((0, 0, 0), (0.36, 0.24, 0.44), mat("#d9a26a", 0.9), bevel=0.012, parent=g)
    box((0, 0, 0.42), (0.33, 0.21, 0.03), mat("#8a5a3a", 0.9), bevel=0, parent=g)
    cyl((-0.09, 0.02, 0.30), 0.050, 0.44, mat("#e8a55a", 0.6), bevel=0.03, n=16, rot=(8, -12, 0), parent=g)
    for k in range(3):
        cyl((0.03 + 0.035 * k, 0.03, 0.30), 0.020, 0.30, mat("#f4fff0", 0.5), bevel=0, n=10, rot=(4, 6 + 5 * k, 0), parent=g)
        ball((0.06 + 0.062 * k, 0.05, 0.64), 0.055, mat("#3fb95a", 0.7), scale=(0.6, 0.5, 1.8), n=12, parent=g, rot=(0, 10 * k, 0))
    ball((0.02, -0.05, 0.47), 0.075, mat("#ff4d57", 0.3, coat=0.8), n=18, parent=g)
    ball((0.10, -1.12, z + 0.185), 0.19, mat("#2f9e5a", 0.35, coat=0.6), scale=(1.12, 1, 0.98), n=36)
    for i in range(8):
        ring((0.10, -1.12, z + 0.185), 0.190, 0.012, mat("#1b6e45", 0.5), n=48, rn=6, rot=(90, 0, i * 22.5), scale=(1.10, 0.985, 1))
    g = group((0.86, -0.88, z), (0, 0, -20))
    box((0, 0, 0), (0.46, 0.34, 0.30), mat("#c98a55", 0.9), bevel=0.012, parent=g)
    box((0, 0, 0.0), (0.075, 0.346, 0.304), mat("#f0cf9a", 0.5), bevel=0.002, parent=g)
    box((0, 0, 0.30), (0.30, 0.24, 0.17), mat("#5b9bff", 0.6), bevel=0.012, rot=(0, 0, 12), parent=g)


def sport():
    turntable("lime")
    court = mat("#1c8f7a", 0.7, coat=0.2)
    cyl((0, 0, TOP - 0.01), 1.68, 0.05, mat("#1a6e74", 0.8), bevel=0.01, n=120)
    z = TOP + 0.04
    cg = group((0, 0.02, 0), (0, 0, 52), 1.0)
    box((0, 0, z - 0.005), (2.30, 1.86, 0.012), court, bevel=0, parent=cg)
    line = mat("#ffffff", 0.6, emit=0.35)
    for (x, y, w, d) in ((0, -0.88, 2.22, 0.028), (0, 0.88, 2.22, 0.028), (-1.10, 0, 0.028, 1.78), (1.10, 0, 0.028, 1.78), (-0.42, 0, 0.022, 1.78), (0.42, 0, 0.022, 1.78), (-0.76, 0, 0.68, 0.022), (0.76, 0, 0.68, 0.022), (0, -0.72, 2.22, 0.018), (0, 0.72, 2.22, 0.018)):
        box((x, y, z + 0.006), (w, d, 0.004), line, bevel=0, parent=cg)
    # the net
    for y in (-0.98, 0.98):
        cyl((0, y, z), 0.028, 0.78, mat("#e9e6ff", 0.3, metal=0.4), bevel=0.006, n=16, parent=cg)
        cyl((0, y, z), 0.09, 0.04, mat("#2c2955", 0.5), bevel=0.01, n=20, parent=cg)
    netm = mat("#d9d6ff", 0.7, alpha=0.75)
    for i in range(29):
        cyl((0, -0.98 + 0.07 * i, z + 0.36), 0.0042, 0.38, netm, bevel=0, n=6, parent=cg)
    for k in range(6):
        cyl((0, -0.98, z + 0.36 + 0.07 * k), 0.0042, 1.96, netm, bevel=0, n=6, rot=(-90, 0, 0), parent=cg)
    box((0, 0, z + 0.725), (0.022, 1.96, 0.045), mat("#ffffff", 0.6), bevel=0.004, parent=cg)
    # two rackets, crossed, and a big shuttlecock
    def racket(loc, rot, c, s=1.0):
        g = group(loc, rot, s)
        ring((0, 0, 0.98), 0.27, 0.020, mat(c, 0.25, coat=1.0), n=64, rn=10, rot=(90, 0, 0), scale=(1, 1.28, 1), parent=g)
        for i in range(-5, 6):
            hh = 0.335 * math.sqrt(max(0, 1 - (i * 0.047 / 0.27) ** 2))
            cyl((i * 0.047, 0, 0.98 - hh), 0.0035, 2 * hh, mat("#ffffff", 0.6), bevel=0, n=6, parent=g)
        for k in range(-6, 7):
            ww = 0.265 * math.sqrt(max(0, 1 - (k * 0.05 / 0.345) ** 2))
            cyl((-ww, 0, 0.98 + k * 0.05), 0.0035, 2 * ww, mat("#ffffff", 0.6), bevel=0, n=6, rot=(0, 90, 0), parent=g)
        cyl((0, 0, 0.30), 0.016, 0.34, mat("#f5f4fd", 0.3, metal=0.5), bevel=0, n=12, parent=g)
        cyl((0, 0, 0.0), 0.034, 0.32, mat("#2c2955", 0.7), bevel=0.008, n=16, parent=g)
        ring((0, 0, 0.32), 0.026, 0.012, mat(c, 0.3, coat=0.8), n=20, rn=8, parent=g)
    racket((-1.50, 0.62, z + 0.05), (8, 26, 0), "#ff5fa2", 1.42)
    racket((-0.42, 0.72, z + 0.05), (8, -26, 0), "#31b9ff", 1.42)
    g = group((-0.66, -0.74, z + 0.155), (34, 40, 0), 1.32)
    ball((0, 0, 0), 0.115, mat("#fffdf6", 0.5, sss=0.2), scale=(1, 1, 0.95), n=28, parent=g)
    cyl((0, 0, 0.03), 0.117, 0.045, mat("#ff4d57", 0.4), bevel=0.004, n=32, parent=g)
    feather = mat("#ffffff", 0.7, sss=0.15, emit=0.12)
    for i in range(14):
        a = 2 * math.pi * i / 14
        f = group((0, 0, 0), (0, 0, math.degrees(a)))
        f.parent = g
        poly([(-0.030, 0.05), (0.030, 0.05), (0.066, 0.38), (0.036, 0.46), (-0.036, 0.46), (-0.066, 0.38)], 0.008, feather, loc=(0, 0.085, 0.0), rot=(74, 0, 0), bevel=0.002, parent=f)
    for h, r in ((0.14, 0.126), (0.24, 0.155)):
        ring((0, 0, h), r, 0.006, mat("#ff4d57", 0.5), n=48, rn=6, parent=g)
    # a basketball, a cup
    b = group((0.80, -0.78, z + 0.33), (24, 16, 30), 1.40)
    ball((0, 0, 0), 0.235, mat("#ff7a2e", 0.55, coat=0.2), n=48, parent=b)
    for r in ((0, 0, 0), (90, 0, 0)):
        ring((0, 0, 0), 0.235, 0.0075, mat("#2a2550", 0.6), n=64, rn=8, rot=r, parent=b)
    for sd in (-1, 1):
        ring((sd * 0.155, 0, 0), 0.178, 0.0075, mat("#2a2550", 0.6), n=64, rn=8, rot=(0, 90, 0), parent=b)
    c = (0.06, -1.36, z)
    gold = mat("#ffc04a", 0.2, metal=0.9)
    lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 0.05), (0.05, 0.08), (0.032, 0.16), (0.05, 0.20), (0.135, 0.27), (0.165, 0.42), (0.150, 0.42), (0.11, 0.29), (0.0, 0.25)], gold, c)
    for sd in (-1, 1):
        ring((sd * 0.165, c[1], z + 0.335), 0.062, 0.013, gold, n=28, rn=8, rot=(90, 0, 0))
    # the scoreboard, lit
    q = group((0.74, 1.02, z), (0, 0, -10), 1.22)
    box((0, 0, 0.78), (1.06, 0.10, 0.52), mat("#17152f", 0.4, coat=0.4), bevel=0.03, parent=q)
    for xx in (-0.36, 0.36):
        cyl((xx, 0, 0), 0.022, 0.80, mat("#8a86c9", 0.4, metal=0.5), bevel=0, n=12, parent=q)
    seg = {"2": "abged", "1": "bc", "9": "abcdfg"}
    at = {"a": (0, 0.30, 1), "b": (0.075, 0.18, 0), "c": (0.075, 0.03, 0), "d": (0, 0.0, 1), "e": (-0.075, 0.03, 0), "f": (-0.075, 0.18, 0), "g": (0, 0.15, 1)}
    for xx, ch, col in ((-0.37, "2", "#ff5fa2"), (-0.17, "1", "#ff5fa2"), (0.17, "1", "#31b9ff"), (0.37, "9", "#31b9ff")):
        for sgm in seg[ch]:
            u, v, flat = at[sgm]
            box((xx + u, -0.055, 0.875 + v), (0.115, 0.012, 0.030) if flat else (0.030, 0.012, 0.125), mat(col, 0.4, emit=9), bevel=0.006, parent=q)
    for dz in (0.10, 0.22):
        ball((0, -0.055, 0.875 + dz), 0.020, mat("#ffb82e", 0.4, emit=9), n=10, parent=q)


def music():
    turntable("orchid")
    cyl((0, 0, TOP - 0.01), 1.68, 0.05, mat("#241f52", 0.35, coat=0.6), bevel=0.01, n=120)
    z = TOP + 0.04
    # the stage, its edge lit
    cyl((0, 0.18, z), 1.18, 0.16, mat("#3b3476", 0.3, coat=0.7), bevel=0.02, n=96)
    ring((0, 0.18, z + 0.165), 1.165, 0.014, mat("#ff5fa2", 0.4, emit=9), n=120, rn=10)
    s = z + 0.16
    # neon arches behind it
    for k, c in enumerate(("#ff5fa2", "#b072ff", "#5b9bff", "#2ed3d9")):
        ring((0, 0.92, s), 1.12 - 0.15 * k, 0.026, mat(c, 0.4, emit=8), n=80, rn=12, rot=(90, 0, 0), arc=180)
    # the microphone, up front
    steel, dark = mat("#d9d6ff", 0.2, metal=0.9), mat("#1b1838", 0.5)
    cyl((0, -0.34, s), 0.17, 0.035, dark, bevel=0.012, n=36)
    cyl((0, -0.34, s + 0.03), 0.016, 0.80, steel, bevel=0, n=14)
    m = group((0, -0.37, s + 0.84), (52, 0, 0), 1.28)
    lathe([(0.0, -0.16), (0.034, -0.16), (0.040, 0.0), (0.056, 0.13), (0.0, 0.13)], dark, parent=m)
    ring((0, 0, 0.135), 0.062, 0.014, mat("#ffc04a", 0.25, metal=0.9), n=32, rn=8, parent=m)
    ball((0, 0, 0.205), 0.088, mat("#c9c6f2", 0.32, metal=0.8), n=30, parent=m)
    for i in range(5):
        ring((0, 0, 0.205), 0.0885, 0.0045, dark, n=36, rn=6, rot=(90, 0, i * 36), parent=m)
    for h in (-0.04, 0.0, 0.04):
        ring((0, 0, 0.205 + h), math.sqrt(0.0885**2 - h * h), 0.0045, dark, n=36, rn=6, parent=m)
    # speakers either side
    for sd in (-1, 1):
        g = group((sd * 0.94, 0.02, s), (0, 0, sd * -16))
        for k, (h, w) in enumerate(((0.62, 0.50), (0.44, 0.44))):
            zz = 0 if k == 0 else 0.63
            box((0, 0, zz), (w, 0.36, h), mat("#2c2760", 0.5, coat=0.3), bevel=0.025, parent=g)
            r = 0.17 if k == 0 else 0.135
            cyl((0, -0.182, zz + h * 0.48), r, 0.02, dark, bevel=0.004, n=40, rot=(90, 0, 0), parent=g)
            ring((0, -0.196, zz + h * 0.48), r, 0.013, mat("#2ed3d9" if sd < 0 else "#ffb82e", 0.4, emit=8), n=56, rn=8, rot=(90, 0, 0), parent=g)
            ball((0, -0.196, zz + h * 0.48), r * 0.42, mat("#8a84d6", 0.35, coat=0.5), scale=(1, 0.45, 1), n=24, parent=g)
    # a mirror ball, and light in the air
    c = (0, 0.42, s + 1.86)
    cyl((c[0], c[1], c[2] + 0.26), 0.010, 0.22, steel, bevel=0, n=8)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=26, v_segments=15, radius=0.28)
    me = bpy.data.meshes.new("mirror")
    bm.to_mesh(me), bm.free()
    add(me, mat("#eceaff", 0.08, metal=1.0), c, smooth=False)
    rnd = random.Random(5)
    for i in range(26):
        a, e = rnd.uniform(3.3, 6.1), rnd.uniform(-0.9, 1.1)
        q = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * 0.281
        box((c[0] + q.x, c[1] + q.y, c[2] + q.z), (0.036, 0.006, 0.036), mat(rnd.choice(["#ff8fc0", "#8fe6ff", "#ffe09a", "#ffffff"]), 0.3, emit=7), bevel=0, rot=(math.degrees(e), 0, math.degrees(a) + 90))
    for (x, tx, col) in ((-1.24, -0.20, "#ff5fa2"), (-0.62, 0.50, "#8c86ff"), (0.62, -0.50, "#31b9ff"), (1.24, 0.20, "#e765f0")):
        p = (x, 0.98, s + 2.05 - 0.55 * abs(x) ** 2 * 0.55)
        box((p[0], p[1], p[2] - 0.05), (0.13, 0.15, 0.15), dark, bevel=0.03)
        beam(p, (tx, -0.25, s + 0.01), 0.05, 0.40, col, 0.50, 0.10, 1.0)
    # notes going up
    for (x, y, h, c, r) in ((-1.42, -0.32, 1.52, "#ffb82e", -10), (1.40, -0.42, 1.36, "#4be38f", 12), (1.10, -0.72, 0.72, "#ff5fa2", -8)):
        g = group((x, y, s + h), (0, r, 0), 1.15)
        nm = mat(c, 0.35, emit=2.2)
        ball((0, 0, 0), 0.075, nm, scale=(1.25, 0.6, 0.9), rot=(0, 18, 0), n=20, parent=g)
        cyl((0.078, 0, 0), 0.012, 0.32, nm, bevel=0, n=10, parent=g)
        tube([(0.078, 0, 0.32), (0.13, 0, 0.26), (0.18, 0, 0.20), (0.17, 0, 0.12)], 0.016, nm, parent=g)


def table():
    """No theme of its own: the site's dumpling-die, keeping the accounts."""
    turntable("amber")
    cyl((0, 0, TOP - 0.01), 1.68, 0.05, mat("#3a3476", 0.7), bevel=0.01, n=120)
    z = TOP + 0.04
    body = mat("#fdf9ff", 0.42, sss=0.35, coat=0.35)
    g = group((0.0, 0.16, z), (0, 0, -7), 1.62)
    box((0, 0, 0), (0.80, 0.72, 0.74), body, bevel=0.235, seg=10, parent=g)
    fy = -0.362
    ball((0, fy + 0.055, 0.60), 0.050, mat("#ff5fa2", 0.4), scale=(1, 0.8, 1), n=22, parent=g)
    for sd in (-1, 1):
        ball((sd * 0.145, fy + 0.012, 0.385), 0.043, mat("#15132c", 0.12, coat=1.0), scale=(0.92, 0.55, 1.1), n=24, parent=g)
        ball((sd * 0.145 + 0.014, fy - 0.012, 0.402), 0.013, mat("#ffffff", 0.3, emit=1.5), n=10, parent=g)
        ball((sd * 0.255, fy + 0.030, 0.300), 0.060, mat("#ff8fb8", 0.6), scale=(1.1, 0.35, 0.66), n=22, parent=g)
    tube([(-0.062, fy - 0.004, 0.312), (-0.030, fy - 0.010, 0.285), (0.030, fy - 0.010, 0.285), (0.062, fy - 0.004, 0.312)], 0.0125, mat("#15132c", 0.4), parent=g)
    tube([(0.37, 0.02, 0.32), (0.50, -0.02, 0.40), (0.545, -0.03, 0.56)], 0.060, body, parent=g)
    ball((0.545, -0.03, 0.565), 0.066, body, n=20, parent=g)
    tube([(-0.37, -0.04, 0.28), (-0.47, -0.16, 0.22), (-0.43, -0.30, 0.24)], 0.058, body, parent=g)
    for sd in (-1, 1):
        ball((sd * 0.19, -0.14, 0.02), 0.105, body, scale=(1, 1.2, 0.6), n=20, parent=g)
    # the bill it holds, unrolled across the table
    paper = mat("#fffdf6", 0.85)
    pts = [(-0.74, -0.18, z + 0.60), (-0.76, -0.40, z + 0.62), (-0.77, -0.56, z + 0.42), (-0.77, -0.64, z + 0.12), (-0.73, -0.82, z + 0.020), (-0.62, -1.08, z + 0.020), (-0.50, -1.30, z + 0.035)]
    bm = bmesh.new()
    def cr(P, t):
        i = min(int(t), len(P) - 2)
        f = t - i
        p0, p1, p2, p3 = (Vector(P[max(i - 1, 0)]), Vector(P[i]), Vector(P[i + 1]), Vector(P[min(i + 2, len(P) - 1)]))
        return 0.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f**3)
    N = 60
    L, R = [], []
    for i in range(N + 1):
        p = cr(pts, (len(pts) - 1) * i / N)
        L.append(bm.verts.new(p + Vector((-0.20, 0.02, 0)))), R.append(bm.verts.new(p + Vector((0.20, -0.02, 0))))
    for i in range(N):
        bm.faces.new((L[i], R[i], R[i + 1], L[i + 1]))
    me = bpy.data.meshes.new("bill")
    bm.to_mesh(me), bm.free()
    o = add(me, paper)
    so = o.modifiers.new("t", "SOLIDIFY")
    so.thickness = 0.008
    for i in range(17, N - 3, 5):
        p = cr(pts, (len(pts) - 1) * i / N)
        q = cr(pts, (len(pts) - 1) * (i + 0.6) / N) - p
        tilt = math.degrees(math.atan2(-q.z, -q.y))
        for (dx, w, c) in ((-0.075, 0.17, "#6d68a8"), (0.125, 0.075, "#ffb82e" if i > N - 9 else "#6d68a8")):
            nrm = Vector((0, -q.z, q.y)).normalized() * (-1 if q.y < 0 else 1)
            box(tuple(p + Vector((dx, 0, 0)) + nrm * 0.006 - Vector((0, 0, 0.002))), (w, 0.026, 0.005), mat(c, 0.6), bevel=0, rot=(-tilt, 0, 0))
    # coins, stacked and spilled
    gold = mat("#ffc04a", 0.2, metal=0.92)
    rnd = random.Random(9)
    def coin(x, y, zz, rot=(0, 0, 0), s=1.0):
        c = group((x, y, zz), rot, s)
        cyl((0, 0, 0), 0.165, 0.044, gold, bevel=0.009, n=40, parent=c)
        ring((0, 0, 0.044), 0.128, 0.008, gold, n=40, rn=8, parent=c)
        box((0, 0, 0.040), (0.07, 0.07, 0.010), mat("#c9822a", 0.4, metal=0.7), bevel=0.004, rot=(0, 0, 45), parent=c)
    for (x, y, n) in ((0.94, -0.24, 9), (1.24, -0.52, 5), (0.76, -0.66, 3), (1.18, 0.14, 6), (-1.20, 0.06, 4)):
        for k in range(n):
            coin(x + rnd.uniform(-0.014, 0.014), y + rnd.uniform(-0.014, 0.014), z + 0.047 * k)
    coin(0.22, -1.10, z)
    coin(0.52, -1.24, z)
    coin(0.40, -1.02, z + 0.035, (0, 13, 0))
    coin(-1.18, -0.52, z)
    coin(0.96, -0.98, z + 0.16, (78, 0, 34))
    flakes(30, 33, color="#ffe09a", lo=1.4, hi=3.0, r=0.013)


WORLDS = {
    "snow": (snow, dict(gel="cyan", rim="violet", rim2="cyan")),
    "dinner": (dinner, dict(gel="coral", rim="coral", rim2="violet")),
    "home": (home, dict(gel="violet", rim="pink", rim2="cyan")),
    "road": (road, dict(gel="tangerine", rim="tangerine", rim2="pink")),
    "sea": (sea, dict(gel="aqua", rim="pink", rim2="cyan")),
    "city": (city, dict(gel="blue", rim="pink", rim2="cyan")),
    "party": (party, dict(gel="pink", rim="pink", rim2="violet")),
    "camp": (camp, dict(gel="lime", rim="aqua", rim2="violet")),
    "fly": (fly, dict(gel="periwinkle", rim="pink", rim2="cyan")),
    "newyear": (newyear, dict(gel="vermilion", rim="coral", rim2="violet")),
    "games": (games, dict(gel="violet", rim="pink", rim2="cyan")),
    "shop": (shop, dict(gel="mint", rim="pink", rim2="cyan")),
    "sport": (sport, dict(gel="lime", rim="pink", rim2="cyan")),
    "music": (music, dict(gel="orchid", rim="pink", rim2="cyan")),
    "table": (table, dict(gel="amber", rim="pink", rim2="violet")),
    "christmas": (christmas, dict(gel="jade", rim="coral", rim2="cyan")),
}
