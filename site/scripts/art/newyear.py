"""The New Year (docs/ART.md, newyear): the lazy Susan as a midnight clock with balloons round its edge, balloons and
small lights along the top of every page, foil confetti lying on the edges of things, the year in foil balloons, a
mirror ball, and the big screen's room with a tall clock in it. site/src/styles/newyear.css hangs it all. What it
shares with Christmas (the table's eye, the swag, the glow of lamps, how a picture is packed) is xmas.py's.

    python newyear.py table garland confetti digits ball dock inlay       these; `all`: every one
    python newyear.py jar                                                the wish page's jar on that table (wishjar.py; its stars' places first: draw.py's head says how)
    python newyear.py room room-dusk room-day                             the big screen's room (tv_room.py), dressed
    python newyear.py --draft table                                       half the size and quick, into scripts/art/out only"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image, ImageFilter
import xmas as X
from kit import *
from xmas import swag, UNIT, SAG, TALL, bloom, lamps, webp, room, ribbon, OUT

ART = X.ART = os.path.join(HERE, "../../public/art/newyear/v1")
GOLDEN, SILVER, ROSE = "#ffc552", "#eaf0fb", "#ff9bb2"


def gone(im, rows=16):
    """whatever glows near the picture's sides and foot is gone before the edge is"""
    a = np.asarray(im.convert("RGBA")).copy(); h, w = a.shape[:2]; y, x = np.arange(h)[::-1], np.arange(w)
    k = np.minimum(1, np.minimum.outer(y, np.minimum(x, x[::-1])) / rows); a[..., 3] = (a[..., 3] * k * k * (3 - 2 * k)).round().astype("uint8")
    return Image.fromarray(a, "RGBA")


# ---------------------------------------------------------------- what it is made of
def cards(k=1.0, front=(0, 0, 0), tints=("#fff4e2", "#ffd9a6", "#ffc3d0", "#cfdcff")):
    """pale screens round a thing of metal, as a photographer puts them: without them gold has only the dark to show"""
    for i, (x, z, w, h, e, c) in enumerate(((-3.6, 1.4, 1.3, 3.6, 46, 0), (3.6, 0.8, 1.0, 3.2, 34, 3), (0.0, 3.6, 4.2, 1.0, 40, 1), (0.6, -2.8, 3.6, 0.8, 22, 2), (-1.0, 0.5, 0.5, 1.9, 9, 0))):
        light("AREA", (front[0] + x, front[1] - 5.2, front[2] + z), front, e * k, tints[c], w, h)


def foil(name, color, rough=0.2): return mat(name, color, rough=rough, metal=0.92, coat=0.6, sss=0, spec=0.6)


def rubber():
    """balloons: chrome gold and silver, pearl, ink, a little rose"""
    return dict(gold=foil("bgold", GOLDEN, 0.17), silver=foil("bsilver", SILVER, 0.15), pearl=mat("bpearl", "#ffe9c6", rough=0.22, metal=0.25, coat=1, sss=0.05), ink=mat("bink", "#141a3c", rough=0.10, coat=1, sss=0, spec=0.7), rose=mat("brose", ROSE, rough=0.2, metal=0.3, coat=1, sss=0.03))


KINDS = ["gold", "pearl", "gold", "silver", "ink", "gold", "pearl", "silver", "gold", "ink", "pearl", "rose"]


def balloon(loc, r, m, down=(0, 0, -1), knot=True, seg=36):
    """a round one, a little longer towards its knot"""
    d = Vector(down).normalized(); o = ball(r, loc, (1, 1, 1.09), m, seg); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (-d).to_track_quat("Z", "Y")
    if knot:
        k = lathe([(0.0001, 0.0), (r * 0.075, -r * 0.03), (r * 0.05, -r * 0.10), (r * 0.115, -r * 0.20), (0.0001, -r * 0.19)], m, 20); k.location = Vector(loc) + d * r * 1.075; k.rotation_mode = "QUATERNION"; k.rotation_quaternion = (-d).to_track_quat("Z", "Y")
    return o


def pressed(n, at, sizes, seed, turns=260, squash=0.88, wrap=None, k=None):
    """`n` balloons pressed against each other round a line (`at`, 0..1, gives a point of it and two ways across it, each
    as far as they may go): where each one is, and how large. They push apart until none is inside another. `wrap`: the
    line repeats that far along X; `k`: how large they are along it"""
    r = np.random.default_rng(seed); t = (np.arange(n) + r.uniform(-0.3, 0.3, n)) / n; rad = r.choice(sizes, n) * r.uniform(0.88, 1.12, n) * (np.array([k(x % 1.0) for x in t]) if k else 1); a = r.uniform(0, 2 * math.pi, n); far = np.sqrt(r.uniform(0.1, 1, n))
    mid = np.array([at(x % 1.0)[0] for x in t], float); u = np.array([at(x % 1.0)[1] for x in t], float); v = np.array([at(x % 1.0)[2] for x in t], float)
    p = mid + u * (far * np.cos(a))[:, None] + v * (far * np.sin(a))[:, None]
    for _ in range(turns):
        d = p[:, None] - p[None]
        if wrap: d[..., 0] -= wrap * np.round(d[..., 0] / wrap)
        l = np.linalg.norm(d, axis=2) + np.eye(n) * 9; near = (rad[:, None] + rad[None]) * squash - l; push = np.where(near > 0, near, 0)[..., None] * d / l[..., None]; p += push.sum(1) * 0.30
        off = p - mid; w = np.sqrt((np.einsum("ij,ij->i", off, u) / np.einsum("ij,ij->i", u, u)) ** 2 + (np.einsum("ij,ij->i", off, v) / np.einsum("ij,ij->i", v, v)) ** 2); out = np.maximum(1, w)[:, None]; p = mid + off * (0.6 + 0.4 / out)
    return [(Vector(q), float(s)) for q, s in zip(p, rad)]


def curl(loc, long, m, turns=4, r=0.028, half=0.014, lean=(0, 0), seed=0):
    """a curl of ribbon hanging down"""
    rnd = random.Random(seed); n = turns * 8; q0 = rnd.uniform(0, 6.28); pts = []
    for i in range(n + 1):
        t = i / n; q = q0 + turns * 2 * math.pi * t; k = r * (0.35 + 0.65 * min(1, t * 3)); pts.append((loc[0] + lean[0] * t + k * math.cos(q), loc[1] + lean[1] * t + k * math.sin(q), loc[2] - long * t))
    return ribbon(pts, half, m, thick=0.004)


def foil_star(R, loc, m, rot=(90, 0, 0), k=0.44, fat=0.34):
    """a star of foil, blown up: thick in the middle, thin at its points"""
    pts = star(R, R * k); vs = [(0, 0, R * fat), (0, 0, -R * fat)] + [(x, y, 0) for x, y in pts]; n = len(pts); fs = []
    for i in range(n): j = (i + 1) % n; fs += [(0, 2 + i, 2 + j), (1, 2 + j, 2 + i)]
    me = bpy.data.meshes.new("fstar"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("fstar", me); bpy.context.collection.objects.link(o); give(o, m); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    e = o.modifiers.new("soft", "BEVEL"); e.width = R * 0.10; e.segments = 5; e.limit_method = "NONE"; e.offset_type = "OFFSET"; smooth(o); return o


def mirrored(R, rows, loc=(0, 0, 0), color="#eef2ff", seed=2, tilt=2.6, gap=0.90, rough=0.05):
    """a ball of little mirrors, each a touch out of true, on a dark core"""
    rnd = random.Random(seed); vs, fs = [], []
    for j in range(rows):
        th0 = math.pi * (j + 0.5) / rows; n = max(3, round(2 * rows * math.sin(th0))); hh, hw = math.pi * R / rows / 2 * gap, math.pi * R * math.sin(th0) / n * gap
        for i in range(n):
            q = 2 * math.pi * (i + 0.5 * (j % 2)) / n; out = Vector((math.sin(th0) * math.cos(q), math.sin(th0) * math.sin(q), math.cos(th0))); a = Vector((-math.sin(q), math.cos(q), 0)); b = out.cross(a)
            e = Euler((math.radians(rnd.uniform(-tilt, tilt)), math.radians(rnd.uniform(-tilt, tilt)), 0)).to_matrix(); f = Matrix((a, b, out)).transposed(); k = len(vs)
            for x, y in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)): vs.append(tuple(Vector(loc) + out * R + f @ (e @ Vector((x, y, 0)))))
            fs.append((k, k + 1, k + 2, k + 3))
    me = bpy.data.meshes.new("mirrors"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("mirrors", me); bpy.context.collection.objects.link(o); give(o, mat("mirror" + color, color, rough=rough, metal=1.0, coat=0, sss=0))
    ball(R * 0.985, loc, m=mat("core" + color, "#20243c", rough=0.4, metal=0.6, coat=0.3, sss=0), seg=64); return o


# ---------------------------------------------------------------- the table
def clock_disc(RD):
    """table.py's disc, in ink lacquer, and a champagne lip"""
    lac = mat("lacquer", "#1c2357", rough=0.42, coat=1.0, sss=0, spec=0.35); lac.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.30
    side = mat("side", "#0c1026", rough=0.2, coat=1.0, sss=0); gold = foil("lip", "#ffcf74", 0.18)
    lathe(round_profile([(0, -0.02), (RD - 0.03, -0.02), (RD - 0.03, 0.0), (0, 0.0)], 0.005), lac, 256)
    lathe(round_profile([(RD - 0.04, 0.0), (RD + 0.0, 0.03), (RD + 0.055, 0.0), (RD + 0.05, -0.06), (RD - 0.02, -0.07)], 0.02), gold, 256)
    lathe(round_profile([(RD + 0.03, -0.05), (RD + 0.05, -0.08), (RD + 0.01, -0.135), (RD - 0.2, -0.17), (0, -0.17), (0, -0.05)], 0.04), side, 256)
    return gold


def floor_of(P, pitch, foot):
    """for an eye `P` away, looking down at `pitch`: how far above the picture's lower edge (`foot`) something at the front of
    the table ends, and how much larger it looks than at the hub"""
    c, q = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
    def clear(y, z, r): near = P / (P + c * y - q * z); return (q * y + c * z) * near - 1.16 * r * near - foot
    return clear


def balloons_round(RD, n, clear, k=1.0):
    """balloons pressed together under the lip, a curl of ribbon and a small light here and there; gives where the lights are.
    `clear`: how far each is from the picture's lower edge (floor_of): none runs over it"""
    m = rubber(); R = RD + 0.052
    def at(t): a = 2 * math.pi * t; o = np.array([math.sin(a), -math.cos(a), 0.0]); return o * R + np.array([0, 0, -0.112]), o * 0.066, np.array([0, 0, 0.056])
    for i, (p, r) in enumerate(pressed(n, at, [0.038, 0.050, 0.060, 0.072, 0.082], 7)):
        r *= k
        far = math.hypot(p.x, p.y); top = 0.010 if far - r > RD + 0.045 else -0.030; p.z = min(p.z, top - r)      # (none looks over the lip, none hangs out of the picture)
        while clear(p.y, p.z, r) < 0.035 and p.z < top - r: p.z += 0.004
        while clear(p.y, p.z, r) < 0.035 and r > 0.02: r *= 0.95; p.y *= 0.997; p.z = min(p.z, top - r)
        out = Vector((p.x, p.y, 0)).normalized(); balloon(tuple(p), r, m[KINDS[i % len(KINDS)]], down=out * 0.5 + Vector((0, 0, -1)), knot=i % 3 == 0 and p.y > -1.1)
    glow = mat("bulb", "#ffd9a0", rough=0.3, coat=0.6, sss=0, emit=3.4); lit = []
    for i in range(30):
        a = 2 * math.pi * (i + 0.5) / 30; r = R + 0.128 + 0.012 * math.sin(i * 2.4); p = (r * math.sin(a), -r * math.cos(a), -0.080 - 0.030 * (i % 3) * (math.cos(a) < 0.85)); lit.append((p, ball(0.0125, p, m=glow, seg=14)))
    ends = [m["gold"], m["silver"], m["rose"]]
    for i in range(22):
        a = 2 * math.pi * (i + 0.2) / 22; r = R + 0.085
        if math.cos(a) > 0.80: continue      # (at the very front there's no room under them)
        curl((r * math.sin(a), -r * math.cos(a), -0.15), 0.17 + 0.05 * (i % 3) if math.cos(a) < 0.4 else 0.10, ends[i % 3], turns=3 + i % 2, r=0.020, half=0.009, lean=(0.05 * math.sin(a), -0.05 * math.cos(a)), seed=i)
    return lit


def drum(gold):
    """the step the mascot stands on: ink between two gold hoops, a row of studs round it"""
    ink = mat("drum", "#2a3370", rough=0.22, coat=1, sss=0); lathe(round_profile([(0, 0), (0.292, 0), (0.294, 0.088), (0, 0.09)], 0.008), ink, 128)
    torus(0.297, 0.013, (0, 0, 0.083), m=gold); torus(0.302, 0.011, (0, 0, 0.007), m=gold)
    for i in range(40): a = 2 * math.pi * (i + 0.5) / 40; ball(0.0085, (0.298 * math.cos(a), 0.298 * math.sin(a), 0.045), m=gold, seg=12)


def look_at_table(s, px, png, samples):
    """table.py's eye and middle, a wider picture: room for what hangs round the edge (as xmas.py's)"""
    P, W, H = 2.8, 3.64, 2.72; c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(35); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * P; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * P / W; c.shift_y = -0.46 / W; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * H / W); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def table_top(png, px, samples):
    import table as T
    RD = T.RD; s = reset(); room("#1c1c38", "#d9cdb8"); studio(rimA="#ffcf86", rimB="#9fb9ff", key=62, rim=130)
    light("AREA", (0, 3.4, 4.6), (0, 0.2, 0), 40, "#ffe9c4", 4.5, 2.2); light("AREA", (0, -5.2, 0.5), (0, -1.4, -0.1), 74, "#fff3e0", 5.0, 1.0)
    for x in (-3.4, -1.2, 1.2, 3.4): light("AREA", (x, -3.6, 2.6), (0, -1.2, -0.1), 9, "#ffffff", 0.5)      # (points of light on every balloon)
    gold = clock_disc(RD); drum(gold); balloons_round(RD, 210 if px > 700 else 150, floor_of(2.8, 35, -1.82)); look_at_table(s, px, png, samples)


def inlay():
    """what turns on the table's top (inlay.py's, seen from straight above, 1 unit = R): a clock round the hub at two
    minutes to midnight, a burst of fireworks between every two dishes, star dust"""
    RD = 1.42; P = lambda r, a: f"{r*math.sin(a):.4f},{-r*math.cos(a):.4f}"; rnd = random.Random(9)
    g = ['<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1.42"><stop offset="0" stop-color="#fff3d2"/><stop offset=".45" stop-color="#ffdb95"/><stop offset="1" stop-color="#ffc464"/></radialGradient></defs>']
    ring = lambda r, w, o=1: g.append(f'<circle r="{r}" fill="none" stroke="url(#g)" stroke-width="{w}" opacity="{o}"/>')
    line = lambda r0, r1, a, w, o=1: g.append(f'<path d="M{P(r0, a)}L{P(r1, a)}" stroke="url(#g)" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>')
    # star dust, thicker towards the middle
    for i in range(210):
        r = 0.36 + 0.80 * rnd.random() ** 0.8; a = rnd.uniform(0, 2 * math.pi)
        if 0.44 < r < 0.68: continue
        g.append(f'<circle cx="{r*math.sin(a):.3f}" cy="{-r*math.cos(a):.3f}" r="{rnd.choice((.0028, .0028, .004, .0055)):.4f}" fill="{rnd.choice(("#ffe7b8", "#ffe7b8", "#fff", "#c9d6ff"))}" opacity="{rnd.uniform(.35, .95):.2f}"/>')
    # the rim: two rings, a bead for every minute, a lozenge every five
    ring(1.228, .012); ring(1.120, .0045, .85)
    for i in range(60):
        a = 2 * math.pi * i / 60
        if i % 5: g.append(f'<circle cx="{1.174*math.sin(a):.4f}" cy="{-1.174*math.cos(a):.4f}" r=".0085" fill="url(#g)" opacity=".9"/>')
        else: h = .020; g.append(f'<path d="M{P(1.140, a)}L{P(1.174, a+h)}L{P(1.208, a)}L{P(1.174, a-h)}Z" fill="url(#g)"/>')
    # the dial
    ring(.362, .007); ring(.430, .0045, .85); ring(.672, .009); ring(.640, .0035, .85)
    for i in range(48): line(.374, .418, 2 * math.pi * (i + .5) / 48, .0055, .75)
    for i in range(60): a = 2 * math.pi * i / 60; line(.645, .667, a, .009 if i % 5 == 0 else .0045, 1 if i % 5 == 0 else .8)
    NUM = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]; wide = dict(I=.030, V=.074, X=.074); H = .112
    for h, word in enumerate(NUM):
        x = -sum(wide[c] for c in word) / 2; fat, thin = [], []
        for c in word:
            w = wide[c]; l, r, t, b = x + w * .5 - (w * .5 - .012), x + w * .5 + (w * .5 - .012), -H / 2, H / 2; m = x + w / 2
            if c == "I": fat.append(f"M{m:.4f} {t:.4f}V{b:.4f}")
            elif c == "V": fat.append(f"M{l:.4f} {t:.4f}L{m:.4f} {b:.4f}"); thin.append(f"M{r:.4f} {t:.4f}L{m:.4f} {b:.4f}")
            else: fat.append(f"M{l:.4f} {t:.4f}L{r:.4f} {b:.4f}"); thin.append(f"M{r:.4f} {t:.4f}L{l:.4f} {b:.4f}")
            x += w
        half = sum(wide[c] for c in word) / 2; thin += [f"M{-half+.004:.4f} {y:.4f}H{half-.004:.4f}" for y in (-H / 2, H / 2)]
        g.append(f'<g transform="rotate({h*30}) translate(0 -.535)" fill="none" stroke="url(#g)" stroke-linecap="square"><path d="{"".join(fat)}" stroke-width=".0145"/><path d="{"".join(thin)}" stroke-width=".006"/></g>')
    # its hands, two minutes to twelve: they come out from under the step the mascot stands on
    def hand(a, end, w): u = lambda r, s: P(math.hypot(r, s), a + math.atan2(s, r)); g.append(f'<path d="M{u(.28, w)}L{u(end - .06, w * 1.5)}L{u(end, 0)}L{u(end - .06, -w * 1.5)}L{u(.28, -w)}Z" fill="#fff6df" stroke="#1c2357" stroke-width=".005" stroke-linejoin="round"/>')
    hand(math.radians(-1), .470, .013); hand(math.radians(-12), .632, .0085)
    # fireworks between the dishes, and a small one further in
    def burst(r, a, k, n=16):
        x, y = r * math.sin(a), -r * math.cos(a); d, dots = [], []
        for i in range(n):
            b = a + 2 * math.pi * i / n; far = k * (1 if i % 2 == 0 else .66); ux, uy = math.sin(b), -math.cos(b); d.append(f"M{x+ux*k*.22:.4f} {y+uy*k*.22:.4f}L{x+ux*far*.86:.4f} {y+uy*far*.86:.4f}"); dots.append(f'<circle cx="{x+ux*far:.4f}" cy="{y+uy*far:.4f}" r="{.0078 if i % 2 == 0 else .0055}" fill="url(#g)"/>')
        g.append(f'<path d="{"".join(d)}" fill="none" stroke="url(#g)" stroke-width=".0068" stroke-linecap="round"/>' + "".join(dots))
    for i in range(7): burst(.955, 2 * math.pi * (i + .5) / 7, .135)
    os.makedirs(ART, exist_ok=True)
    with open(f"{ART}/inlay.svg", "w") as f: f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-RD} {-RD} {2*RD} {2*RD}" width="852" height="852">' + "".join(g) + "</svg>")
    print("  ", "inlay", os.path.getsize(f"{ART}/inlay.svg") // 1024, "KB")


# ---------------------------------------------------------------- the wish jar (wishjar.py), on the same table
def flute(loc, lean, k):
    """a glass of champagne"""
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.17, 0), (0.17, 0.02), (0.03, 0.05), (0.026, 0.34), (0.12, 0.46), (0.15, 0.92), (0.13, 0.92), (0.10, 0.50), (0, 0.42)], 0.02), mat("fl", "#f2f7ff", rough=0.04, coat=1, sss=0, alpha=0.30))
        lathe(round_profile([(0, 0.44), (0.09, 0.50), (0.128, 0.80), (0, 0.80)], 0.01), mat("chp", "#ffd25e", rough=0.1, coat=1, sss=0, emit=0.55)); torus(0.140, 0.007, (0, 0, 0.92), m=foil("rim", "#ffe2a0", 0.2))
        for i, (x, z) in enumerate(((0.03, 0.58), (-0.04, 0.66), (0.02, 0.73), (-0.01, 0.52))): ball(0.012, (x, -0.10, z), m=mat("fizz", "#fff8e6", rough=0.2, coat=1, emit=0.8), seg=12)
    return group(c.objs, loc, lean, k)


def necktie(front):
    """a satin ribbon round the jar's neck, gold, the half of it that is behind the stars or the half before them, with its bow (as xmas.py's)"""
    import wishjar as W
    v = mat("satin", "#f0b850", rough=0.32, metal=0.35, coat=0.5, sss=0, spec=0.5); a = 0.44 + W.WALL + 0.004
    W.half(round_profile([(a, 1.200), (a + 0.016, 1.200), (a + 0.016, 1.285), (a, 1.285)], 0.006), v, front)
    if not front: return
    X.bow((0, -a - 0.045, 1.245), 0.66, "#f0b850"); foil_star(0.085, (0, -a - 0.115, 1.225), foil("charm", "#ffe7b4", 0.16))


def jar_table(px):
    """the wish jar's table, and what lies on it round the jar; gives its lights"""
    import wishjar as W
    RD = X.JAR_TABLE; gold = clock_disc(RD); under = floor_of(W.FAR, W.PITCH, -W.DROP - W.TALL / 2); lit = balloons_round(RD, 190 if px > 700 else 120, lambda y, z, r: under(y, z - W.LOOK, r), 0.84)
    torus(0.79, 0.005, (0, 0, 0.002), m=gold); torus(1.115, 0.0045, (0, 0, 0.002), m=gold)
    for i in range(60): a = 2 * math.pi * i / 60; o = Vector((math.sin(a), -math.cos(a), 0)); capsule(tuple(o * (1.075 if i % 5 else 1.045) + Vector((0, 0, 0.0015))), tuple(o * 1.103 + Vector((0, 0, 0.0015))), 0.0035 if i % 5 else 0.006, gold)
    for i in range(12):      # (fireworks let into the lacquer, but where something lies)
        if i in (0, 1, 10, 11): continue
        a = 2 * math.pi * i / 12; mid = Vector((0.925 * math.sin(a), -0.925 * math.cos(a), 0.0015))
        for j in range(12): b = math.pi * j / 6; d = Vector((math.sin(b), -math.cos(b), 0)); capsule(tuple(mid + d * 0.022), tuple(mid + d * (0.088 if j % 2 else 0.060)), 0.0032, gold)
    for i in range(44):
        a = 2 * math.pi * (i + 0.5) / 44; ball(0.0105 if i % 4 else 0.0155, (1.165 * math.cos(a), 1.165 * math.sin(a), 0.005), (1, 1, 0.7), mat("dot" + str(i % 4), "#ffe2a8", rough=0.3, coat=0.4, emit=2.2), 14)
    lamp = light("POINT", (0, 0, 0.42), (0, 0, 0), 8, "#ffe0a8"); lamp.data.shadow_soft_size = 0.42; lamp.visible_glossy = False; lamp.visible_transmission = False
    with Collect() as c:      # (its lid, as wishjar.lid's, in ink and gold)
        lathe(round_profile([(0, 0.0), (0.47, 0.0), (0.515, 0.03), (0.515, 0.13), (0.46, 0.185), (0, 0.20)], 0.05), mat("lid", "#232c72", rough=0.2, coat=1, sss=0), 128)
        torus(0.515, 0.014, (0, 0, 0.045), m=gold); torus(0.36, 0.006, (0, 0, 0.196), m=gold); o = W.paper_star(0.22, 0.12, mat("lids", "#ffd46b", rough=0.22, metal=0.3, coat=1, emit=0.1)); o.location = (0, 0, 0.195)
    group(c.objs, (-0.78, 0.26, 0.02), (0, 3, 24))
    flute((0.40, -0.90, 0.0), (0, 7, 10), 0.50); flute((0.62, -0.80, 0.0), (0, -7, -10), 0.50)
    m = rubber(); balloon((-0.50, -0.80, 0.088), 0.080, m["silver"], down=(0.8, -0.3, -0.35), seg=48); foil_star(0.115, (-0.28, -0.93, 0.050), m["gold"], (18, 8, 20)); curl((-0.62, -0.62, 0.03), 0.02, m["rose"], turns=3, r=0.045, half=0.014, lean=(0.30, -0.26), seed=2)
    bits = [m["gold"], m["pearl"], m["rose"], m["silver"], mat("cb", "#7fa8ff", rough=0.3, metal=0.3, coat=1, sss=0)]; rnd = random.Random(8)
    for i in range(46):
        a = rnd.uniform(-1.25, 1.25); r = rnd.uniform(0.60, 1.08); o = box((0.040, 0.024, 0.002), (r * math.sin(a), -r * math.cos(a), 0.006), (rnd.uniform(-8, 8), rnd.uniform(-8, 8), rnd.uniform(0, 180)), r=0.0008, m=bits[i % 5], seg=1)
    return lit


def wish_jar(part, png, px, samples):
    """`scene`, `front`, `pile`: what each of them is, wishjar.py says (as xmas.py's)"""
    import json, wishjar as W
    reset(); room("#1c1c38", "#d9cdb8"); studio(rimA="#ffcf86", rimB="#9fb9ff", key=165, rim=250); W.strips(); lit = []
    light("AREA", (0, 3.6, 4.4), (0, 0.2, 0), 36, "#ffe9c4", 4.5, 2.2); light("AREA", (0, -5.2, 0.5), (0, -1.2, -0.1), 60, "#fff3e0", 5.0, 1.0)
    if part != "front": lit = jar_table(px); necktie(False); W.half(W.walls(), W.glass(), False)
    f = W.half(W.walls(), W.glass("glassf"), True); f.visible_camera = part != "scene"
    if part != "scene": necktie(True)
    if part == "pile": W.heap(json.load(open(f"{OUT}/wishpile.json")))
    W.eye(px); W.shoot(png, samples)
    if lit: X.aglow(png, lit)


# ---------------------------------------------------------------- balloons along the top of the page
def tassel(loc, long, m, n=34, seed=0, half=0.013):
    """a bunch of narrow strips of foil"""
    rnd = random.Random(seed)
    for i in range(n):
        q = i * 2.39996; r = 0.055 * math.sqrt((i + 0.5) / n); x, y = r * math.cos(q), r * math.sin(q); l = long * rnd.uniform(0.72, 1.05); s = rnd.uniform(-0.03, 0.03)
        ribbon([(loc[0] + x * 0.3, loc[1] + y * 0.3, loc[2]), (loc[0] + x * 1.6, loc[1] + y * 1.4, loc[2] - l * 0.35), (loc[0] + x * 2.2 + s, loc[1] + y * 1.6, loc[2] - l * 0.7), (loc[0] + x * 2.4 + s * 0.4, loc[1] + y * 1.6, loc[2] - l)], half, m[i % len(m)], thick=0.003)


def garland(png, part, px, samples):
    """`green` (the name the first one's leaves gave it): balloons, stars and tassels, bulbs unlit; `a`, `b`: every other bulb, lit, on nothing"""
    s = reset(); dark = part != "green"
    if dark: s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    else:
        room("#3c3448", "#fff0d8"); light("AREA", (-2.5, -5.0, 4.5), (0, 0, -0.4), 300, "#fff1dd", 2.2); light("AREA", (3.5, -4.0, 1.0), (0, 0, -0.4), 120, "#cfdcff", 2.4)
        light("AREA", (0, 2.4, 3.2), (0, 0, -0.3), 240, "#ffd9a0", 6.0, 1.5); light("AREA", (0.6, -6.0, -1.6), (0, 0, -0.4), 50, "#ffc9d6", 3.0)
    m = None if dark else rubber()
    def at(t): e = abs(2 * t - 1) ** 1.6; return np.array(swag(t)) + np.array([0, 0, 0.02]), np.array([0, 0.10 + 0.05 * e, 0]), np.array([0, 0, 0.10 + 0.13 * e])
    spots = [] if dark else pressed(64, at, [0.075, 0.095, 0.12, 0.145], 5, wrap=UNIT, k=lambda t: 0.80 + 0.55 * abs(2 * t - 1) ** 1.5)
    for u in (-1, 0, 1):
        off = Vector((u * UNIT, 0, 0))
        for i, (p, r) in enumerate(spots): balloon(tuple(p + off), r, m[KINDS[i % len(KINDS)]], down=(0.25 * math.sin(i * 2.1), 0.5, -1), knot=i % 4 == 0)
        if not dark:
            thread = mat("thread", "#cdb27a", rough=0.5, coat=0, sss=0)
            for t, dz, R, c in ((0.20, -0.42, 0.105, "gold"), (0.35, -0.30, 0.075, "silver"), (0.50, -0.42, 0.125, "gold"), (0.65, -0.30, 0.075, "silver"), (0.80, -0.42, 0.105, "gold")):
                p = Vector(swag(t)) + off + Vector((0, -0.10, dz)); foil_star(R, tuple(p), m[c], (90, 0, 8 * math.sin(t * 40))); capsule(tuple(p + Vector((0, 0.02, R * 0.9))), tuple(Vector(swag(t)) + off), 0.005, thread)
        for i, t in enumerate(X.LAMPS):
            p = Vector(swag(t)) + off + Vector((0, -0.40, 0.11 if i % 2 else -0.12)); lit = dark and (i % 2 == 0) == (part == "a")
            if dark and not lit: continue
            ball(0.040, tuple(p), (1, 1, 1.2), mat("l%d%d" % (u, i), "#ffd68a" if i % 4 else "#fff2d8", rough=0.2, coat=1, sss=0, emit=1.6 if lit else 0.35), 20)
    if not dark:
        for k in (-1, 1):      # where two swags meet: a star and its tassels
            x = k * UNIT / 2; foil_star(0.27, (x, -0.46, -0.02), foil("bstar", "#ffe7b4", 0.2), (90, 0, 0)); tassel((x - 0.07, -0.34, -0.12), 0.72, [m["gold"], m["pearl"]], seed=3); tassel((x + 0.09, -0.32, -0.12), 0.58, [m["silver"], m["pearl"]], seed=4)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); o.location = (0, -12, 0.30 - TALL / 2); o.rotation_euler = (math.radians(90), 0, 0)
    c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = UNIT; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * TALL / UNIT); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- confetti lying on an edge
def confetti_strip(png, px, samples):
    """a run of foil confetti lying on an edge, seen from the front, a few pieces over it. The middle third repeats (the
    page stretches it as it does Christmas's snow, xmas.snow_strip: the same frame), the ends thin out"""
    s = reset(); room("#6a5a60", "#fff4e2")
    light("AREA", (-2.0, -5.0, 4.0), (0, 0, 0), 300, "#ffffff", 2.0); light("AREA", (3.0, -4.0, -1.5), (0, 0, 0), 70, "#cfdcff", 3.0); light("AREA", (0, 1.5, 4.0), (0, 0, 0), 160, "#ffe9c4", 6.0, 1.0)
    def flat(name, pts, bend):
        me = bpy.data.meshes.new(name); n = len(pts); me.from_pydata([(x, y, bend * x * x) for x, y in pts], [], [tuple(range(n))]); me.update(); return me
    bit = lambda n, c, k=0.26: mat(n, c, rough=0.3, metal=0.25, coat=1, sss=0, emit=k)
    ms = [bit("cg", "#ffc24a"), bit("cg2", "#ffe09a"), bit("cs", "#eef2ff"), bit("cp", "#fff6e6"), bit("cr", "#ff8fab"), bit("cb", "#7fa8ff")]; cut = []
    for j, m in enumerate(ms):
        for k, pts in enumerate(([(-0.060, -0.036), (0.060, -0.036), (0.060, 0.036), (-0.060, 0.036)], [(0.048 * math.cos(a * math.pi / 9), 0.048 * math.sin(a * math.pi / 9)) for a in range(18)], star(0.066, 0.030))):
            me = flat(f"c{j}{k}", pts, 2.2 if k == 0 else 0.0); me.materials.append(m); cut.append(me)
    per, X0 = 2.0, 3.0; rnd = random.Random(12)
    top = lambda x: 0.105 + 0.034 * math.sin(2 * math.pi * x / per) + 0.026 * math.sin(4 * math.pi * x / per + 1.1) + 0.016 * math.sin(6 * math.pi * x / per + 2.3)
    pick = lambda: cut[rnd.choices(range(6), (30, 22, 16, 14, 12, 8))[0] * 3 + rnd.choices((0, 1, 2), (10, 6, 3))[0]]
    for i in range(330):
        x = rnd.uniform(-per / 2, per / 2); over = i % 11 == 0; h = rnd.uniform(-0.12, 0.03) if over else 0.03 + top(x) * rnd.random() ** 1.15 * (1.35 if i % 9 == 0 else 1); y = -0.15 if over else rnd.uniform(-0.13, 0.13); e = (rnd.uniform(0, 6.28), rnd.uniform(0, 6.28), rnd.uniform(0, 6.28)); me = pick(); thin = rnd.random()
        if not over and i % 3: e = (rnd.gauss(0.5, 0.55), rnd.gauss(0, 0.45), rnd.uniform(0, 6.28))      # (most lie, the rest stand on end)
        for u in (-1, 0, 1):
            q = x + u * per; end = min(1, (X0 - 0.12 - abs(q)) / 0.75)
            if end <= 0 or thin > end ** 0.8 or (h - 0.03) > 0.16 * end + 0.02: continue
            o = bpy.data.objects.new("bit", me); bpy.context.collection.objects.link(o); o.location = (q, y, h); o.rotation_euler = e; o.scale = (1.30,) * 3
    c = bpy.data.cameras.new("c"); q = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(q); q.location = (0, -10, 0); q.rotation_euler = (math.radians(90), 0, 0); c.type = "ORTHO"; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 6.0; s.camera = q
    s.render.resolution_x = px; s.render.resolution_y = round(px * 0.72 / 6.0); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- the year, in foil balloons
def bow_of(cx, cy, rx, ry, a0, a1, n=30): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


#: each digit as lines a balloon is blown up round, 1.4 high with its thickness
LINES = {
    "0": [bow_of(0, 0, 0.31, 0.52, 90, 450, 48)],
    "1": [[(-0.17, 0.33), (0.05, 0.52), (0.05, -0.52)]],
    "2": [bow_of(0, 0.215, 0.30, 0.305, 172, -28, 28) + [(-0.28, -0.52), (0.33, -0.52)]],
    "3": [bow_of(-0.01, 0.255, 0.28, 0.265, 160, -88, 26), bow_of(-0.01, -0.245, 0.32, 0.275, 88, -160, 26)],
    "4": [[(0.14, -0.52), (0.14, 0.52), (-0.32, -0.20), (0.36, -0.20)]],
    "5": [[(0.27, 0.52), (-0.22, 0.52), (-0.26, 0.07)] + bow_of(0.0, -0.19, 0.32, 0.33, 128, -150, 28)],
    "6": [[(0.20, 0.52), (-0.02, 0.28)] + bow_of(0.0, -0.20, 0.31, 0.32, 160, 520, 40)],
    "7": [[(-0.31, 0.52), (0.31, 0.52), (-0.07, -0.52)]],
    "8": [bow_of(0, 0.265, 0.25, 0.255, 90, 450, 36), bow_of(0, -0.25, 0.31, 0.27, 90, 450, 36)],
    "9": [[(-0.20, -0.52), (0.02, -0.28)] + bow_of(0.0, 0.20, 0.31, 0.32, 340, 700, 40)],
}


def digit(ch, r=0.165, dx=0.0105):
    """one of them, standing up, facing -Y: blown up round its lines, a little flat, a seam round its edge and creases across it"""
    from skimage import measure
    gx, gz = np.arange(-0.62, 0.62, dx), np.arange(-0.80, 0.80, dx); A, C = np.meshgrid(gx, gz, indexing="ij"); d = np.full(A.shape, 9.0); far = np.zeros(A.shape); run = 0.0
    for path in LINES[ch]:
        for (x0, z0), (x1, z1) in zip(path, path[1:]):
            vx, vz = x1 - x0, z1 - z0; L2 = vx * vx + vz * vz + 1e-9; t = np.clip(((A - x0) * vx + (C - z0) * vz) / L2, 0, 1); e = np.hypot(A - x0 - t * vx, C - z0 - t * vz); near = e < d; d = np.where(near, e, d); far = np.where(near, run + t * math.sqrt(L2), far); run += math.sqrt(L2)
        run += 1.0
    tight = np.clip((d / r - 0.45) / 0.55, 0, 1); rr = r * (1 + 0.030 * tight * np.sin(far * 62) + 0.018 * tight * np.sin(far * 97 + 1.3) + 0.012 * np.sin(far * 9))      # (creases, deeper towards the seam)
    gy = np.arange(-0.19, 0.19, dx); f = np.sqrt((d[..., None] / 1.0) ** 2 + (gy[None, None, :] * 1.10) ** 2) - rr[..., None]
    v, fs, _, _ = measure.marching_cubes(f, 0, spacing=(dx,) * 3); v += np.array([gx[0], gz[0], gy[0]]); me = bpy.data.meshes.new("digit"); me.from_pydata([(p[0], p[2], p[1]) for p in v.tolist()], [], [tuple(t) for t in fs.tolist()]); me.update(); o = bpy.data.objects.new("digit", me); bpy.context.collection.objects.link(o)
    me.update(); w = o.modifiers.new("sm", "SMOOTH"); w.factor = 0.5; w.iterations = 4; smooth(o); gold = foil("foil", GOLDEN, 0.16); give(o, gold)
    for line in measure.find_contours(d - r * 1.015, 0):
        pts = [(gx[0] + p[0] * dx, 0, gz[0] + p[1] * dx) for p in line[:-1:2]]; tube(pts, 0.0085, foil("seam", "#ffd27a", 0.25), cyclic=True)
    return o


def draw_digit(png, ch, px, samples):
    s = reset(); room("#6b5a4c", "#fff3de"); studio(rimA="#ffcf86", rimB="#8fb0ff", key=200, rim=170); cards(1.3)
    o = digit(ch); o.rotation_euler = (0, 0, 0)
    c = bpy.data.cameras.new("c"); q = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(q); q.location = (0, -10, 0); q.rotation_euler = (math.radians(90), 0, 0); c.type = "ORTHO"; c.sensor_fit = "VERTICAL"; c.ortho_scale = 1.44; s.camera = q
    s.render.resolution_x = round(px * 1.04 / 1.44); s.render.resolution_y = px; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = png; bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- mirror balls
def party_lights(n=26, seed=6, k=1.0, tints=("#ffffff", "#ffe2b0", "#ffb3c6", "#b9ccff", "#ffd58a")):
    """many small lamps round a mirror ball: every little mirror finds another one"""
    rnd = random.Random(seed)
    for i in range(n):
        q, z = rnd.uniform(-1.9, 1.9), rnd.uniform(-0.75, 0.95); c = math.sqrt(1 - z * z); w = rnd.uniform(0.5, 1.5); light("AREA", (6 * math.sin(q) * c, -6 * math.cos(q) * c, 6 * z), (0, 0, 0), 30 * k * w, tints[i % len(tints)], w)


def hung(png, color, px, samples):
    """a mirror ball in front of the window, where a lantern hangs the rest of the year (tv_props.py: the same frame)"""
    s = reset(); room("#7078ac", "#fff0da"); studio(rimA="#ff9ab4", rimB="#7fb0ff", key=300, rim=330); party_lights()
    mirrored(0.80, 21, (0, 0, 0.02), color); gold = foil("cap", "#ffcf74", 0.2); cyl(0.16, 0.12, (0, 0, 0.86), b=0.03, m=gold, v=64); torus(0.060, 0.018, (0, 0, 0.97), (90, 0, 0), gold, 48); capsule((0, 0, 1.02), (0, 0, 3.4), 0.010, gold)
    camera(-6, 2.0, (0, 0, -0.10)); s.render.resolution_x, s.render.resolution_y = px, round(px * 1.75); c = s.camera.data; c.sensor_fit = "HORIZONTAL"; c.ortho_scale = 2.0
    s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)


def dock_ball(png, px, samples):
    """the way to a friend's table, on the bar at the bottom: a gold mirror ball, a ring to hang it by"""
    s = reset(); room("#a06a22", "#fff6df"); studio(rimA="#ffb0c0", rimB="#bcd0ff", key=300, rim=160); party_lights(k=0.8, tints=("#ffffff", "#fff0cf", "#ffe2b0"))
    mirrored(0.80, 13, (0, 0, 0), "#ffc65a", tilt=3.4, gap=0.93, rough=0.16); gold = foil("cap", "#ffcf74", 0.2); cyl(0.17, 0.13, (0, 0, 0.85), b=0.03, m=gold, v=64); torus(0.075, 0.026, (0, 0, 0.99), (90, 0, 0), gold, 48)
    camera(0, 2.0, (0, 0, 0.12)); s.render.resolution_x = s.render.resolution_y = px; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- the big screen's room
def tall_clock(loc, k=1.0):
    """a clock as tall as a person, in ink and gold, its face and its pendulum's window lit: two minutes to midnight"""
    ink = mat("cink", "#1b2356", rough=0.18, coat=1, sss=0, spec=0.6); gold = foil("cgold", "#ffcf74", 0.2); face = mat("cface", "#ffe6bd", rough=0.5, coat=0.2, sss=0, emit=0.20); dark = mat("cdark", "#141833", rough=0.5, coat=0.3, sss=0); warm = mat("cwarm", "#ffb65a", rough=0.6, coat=0, sss=0, emit=0.55)
    with Collect() as c:
        box((0.86, 0.50, 0.16), (0, 0, 0.08), r=0.03, m=ink); box((0.90, 0.54, 0.03), (0, 0, 0.17), r=0.012, m=gold); box((0.74, 0.42, 0.34), (0, 0, 0.35), r=0.03, m=ink)
        box((0.60, 0.36, 1.18), (0, 0, 1.08), r=0.03, m=ink); box((0.78, 0.46, 0.03), (0, 0, 0.53), r=0.012, m=gold); box((0.78, 0.46, 0.03), (0, 0, 1.68), r=0.012, m=gold)
        for x in (-0.262, 0.262): cyl(0.022, 1.10, (x, -0.185, 1.10), b=0.006, m=gold, v=24)
        # the window, and what swings in it
        box((0.36, 0.02, 0.92), (0, -0.180, 1.10), r=0.008, m=warm); shape(rrect(0.42, 0.98, 0.05), 0.03, 0.010, (0, -0.196, 1.10), (90, 0, 0), gold, holes=(rrect(0.34, 0.90, 0.03)[::-1],)); capsule((0.03, -0.215, 1.52), (0.06, -0.215, 0.92), 0.010, gold); cyl(0.095, 0.03, (0.063, -0.222, 0.86), (90, 0, 0), b=0.010, m=foil("bob", "#ffe2a0", 0.14), v=48)
        # its head: steps up to a crown, as they built them in the twenties
        box((0.80, 0.46, 0.74), (0, 0, 2.06), r=0.04, m=ink); box((0.62, 0.42, 0.10), (0, 0, 2.47), r=0.02, m=ink); box((0.44, 0.38, 0.09), (0, 0, 2.55), r=0.02, m=gold); box((0.26, 0.34, 0.10), (0, 0, 2.63), r=0.02, m=ink); foil_star(0.13, (0, -0.02, 2.80), gold)
        for w, h, z in ((0.76, 0.70, 2.06), (0.70, 0.29, 0.35)): shape(rrect(w, h, 0.03), 0.016, 0.006, (0, -0.236 if z > 1 else -0.214, z), (90, 0, 0), gold, holes=(rrect(w - 0.028, h - 0.028, 0.02)[::-1],))
        for q in range(-3, 4): a = math.radians(q * 13); box((0.012, 0.012, 0.10), (0.42 * math.sin(a) * 0.72, -0.226, 2.40 + 0.012 * (3 - abs(q))), (0, math.degrees(a), 0), r=0.004, m=gold)
        cyl(0.300, 0.03, (0, -0.235, 2.04), (90, 0, 0), b=0.006, m=face, v=96); torus(0.300, 0.026, (0, -0.250, 2.04), (90, 0, 0), gold, 96); torus(0.205, 0.004, (0, -0.254, 2.04), (90, 0, 0), dark, 96)
        for i in range(12): a = math.pi * i / 6; big = i % 3 == 0; p = lambda r: (r * math.sin(a), -0.256, 2.04 + r * math.cos(a)); capsule(p(0.226 if big else 0.244), p(0.268), 0.0125 if big else 0.0075, dark)
        for a, l, w in ((math.radians(-1), 0.135, 0.018), (math.radians(-12), 0.212, 0.0135)): capsule((0, -0.262, 2.04), (l * math.sin(a), -0.262, 2.04 + l * math.cos(a)), w, dark)
        ball(0.022, (0, -0.264, 2.04), m=gold, seg=24)
    return group(c.objs, loc, (0, 0, 0), k)


def bunch(at, tied, m, sizes, seed=3):
    """balloons on strings, floating together"""
    rnd = random.Random(seed); thread = mat("string", "#e8d8b8", rough=0.6, coat=0, sss=0)
    for i, (dx, dy, dz, r, k) in enumerate(sizes):
        p = Vector(at) + Vector((dx, dy, dz)); balloon(tuple(p), r, m[k], down=(rnd.uniform(-0.12, 0.12), 0, -1), seg=48); q = p - Vector((0, 0, r * 1.15)); t = Vector(tied); tube([tuple(q), tuple(q.lerp(t, 0.4) + Vector((0.03 * math.sin(i * 2), 0, -0.05))), tuple(t)], 0.0045, thread, bez=True)


def dressed(px):
    """what the New Year puts in the room: a tall clock by the window with balloons tied to it, balloons and lights along the back of the booth, tassels of foil at its ends"""
    import tv_room as R
    def more():
        m = rubber(); tall_clock((-2.20, 1.66, R.FLOOR), 0.86)
        bunch((-1.62, 1.60, 1.02), (-1.76, 1.50, -0.55), m, ((0, 0, 0.05, 0.17, "gold"), (0.26, 0.05, -0.12, 0.15, "pearl"), (-0.20, 0.10, -0.20, 0.145, "rose"), (0.10, -0.04, -0.36, 0.14, "silver"), (0.36, 0.0, 0.18, 0.13, "ink"), (-0.12, 0.05, 0.30, 0.14, "pearl")))
        a0, a1, rad = R.A0 + 1, R.A1 - 1, 2.262
        def line(t): a = math.radians(a0 + (a1 - a0) * t); return np.array([rad * math.sin(a), R.SEAT_Y + rad * math.cos(a), 0.43])
        def at(t): p = line(t); o = p - np.array([0, R.SEAT_Y, 0.43]); o /= np.linalg.norm(o); e = abs(2 * t - 1) ** 2; return p, o * (0.055 + 0.03 * e), np.array([0, 0, 0.055 + 0.05 * e])
        for i, (p, r) in enumerate(pressed(250 if px > 1500 else 200, at, [0.045, 0.060, 0.075, 0.095, 0.110], 11, k=lambda t: 0.86 + 0.42 * abs(2 * t - 1) ** 3)):
            p.z = max(p.z, 0.375 + r * 0.8); balloon(tuple(p), r, m[KINDS[i % len(KINDS)]], down=(0.3 * math.sin(i), 0.2, -1), knot=False, seg=32)
        lamp = mat("blamp", "#ffd9a0", rough=0.3, coat=0.4, sss=0, emit=11)
        for i in range(46):
            t = (i + 0.5) / 46; p = Vector(line(t)); o = (p - Vector((0, R.SEAT_Y, 0.43))).normalized(); ball(0.0185, tuple(p - o * 0.155 + Vector((0, 0, 0.02 + 0.05 * (i % 3)))), m=lamp, seg=12)
        for t, q in ((0.0, 3), (1.0, 4)):
            p = Vector(line(t)); o = (p - Vector((0, R.SEAT_Y, 0.43))).normalized(); s_ = p - o * 0.20; foil_star(0.15, tuple(s_ + Vector((0, -0.05, 0.02))), foil("bstar%d" % q, "#ffe7b4", 0.2)); tassel((s_.x - 0.03, s_.y - 0.02, 0.36), 0.62, [m["gold"], m["pearl"]], seed=q); tassel((s_.x + 0.05, s_.y, 0.36), 0.48, [m["silver"], m["pearl"]], seed=q + 2)
    return more


def tv_room_fest(hour, draft):
    import tv_room as R
    from tv import city_with_sky
    end = "" if hour == "night" else f"-{hour}"; city = f"{OUT}/tv-city{end}.png"
    if not os.path.exists(city): Image.open(os.path.join(HERE, f"../../public/art/v1/tv/city-{hour}.webp")).convert("RGBA").save(city)      # (drawn before: tv.py)
    seen = f"{OUT}/ny-seen-{hour}.png"; city_with_sky(hour).save(seen); px = 1080 if draft else 2160
    R.CLOTH.update(velvet=("#1b2a78", "#9fb8ff"), curtain=("#c08a3c", "#ffe9c0"), rug="#151b45", planks=("#2b2138", "#231b30", "#0f0b18"))
    R.draw_room(f"{OUT}/ny-room{end}.png", seen, px, 20 if draft else 34, hour, more=dressed(px))


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    if "all" in names: names = ["table", "jar", "inlay", "garland", "confetti", "digits", "ball", "dock", "room", "room-dusk", "room-day"]
    os.makedirs(OUT, exist_ok=True); half = 2 if draft else 1; q = 24 if draft else 56
    for name in names:
        t0 = time.time()
        if name == "table":
            png = f"{OUT}/ny-table.png"; table_top(png, 1456 // half, q)
            if not draft: webp(gone(bloom(Image.open(png), floor=0.86)), "table", 1296, 68, 86)
        elif name == "inlay": inlay()
        elif name == "garland":
            for part in ("green", "a", "b"): garland(f"{OUT}/ny-garland-{part}.png", part, 1200 // half, q if part == "green" else 12)
            if not draft: webp(Image.open(f"{OUT}/ny-garland-green.png"), "garland", 800, 82); webp(lamps(f"{OUT}/ny-garland-a.png"), "lights-a", 800, 78); webp(lamps(f"{OUT}/ny-garland-b.png"), "lights-b", 800, 78)
        elif name == "confetti":
            png = f"{OUT}/ny-confetti.png"; confetti_strip(png, 1800 // half, q)
            if not draft: webp(Image.open(png), "confetti", 900, 84, 90)
        elif name.startswith("digits"):
            for ch in name[7:] or "0123456789":
                png = f"{OUT}/ny-digit-{ch}.png"; draw_digit(png, ch, 400 // half, q)
                if not draft: webp(Image.open(png), f"digit/{ch}", 208, 84, 90)
        elif name == "ball":
            for k, col in (("silver", "#eef2ff"), ("gold", "#ffc65a")):
                png = f"{OUT}/ny-ball-{k}.png"; hung(png, col, 420 // half, q); webp(Image.open(png), f"ball-{k}", 420, 80, 88) if not draft else None
        elif name.startswith("jar"):
            for part in [name[4:]] if name[4:] else ["scene", "front", "pile"]:
                png = f"{OUT}/ny-jar-{part}.png"; wish_jar(part, png, 1296 // half, round(q * 1.5))
                if not draft: webp(gone(Image.open(png)) if part == "scene" else Image.open(png), f"jar/{part}", 1296, 80)
        elif name.startswith("room"): hour = name[5:] or "night"; tv_room_fest(hour, draft); X.pack_room(hour, "ny") if not draft else None
        elif name == "dock":
            png = f"{OUT}/ny-dock.png"; dock_ball(png, 384 // half, q); webp(Image.open(png), "dock", 192, 84, 90) if not draft else None
        print("drew", name, round(time.time() - t0), "s", flush=True)
