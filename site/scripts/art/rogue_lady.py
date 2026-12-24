"""流氓十三张's 小姐 (docs/ART.md): she comes with the 2 (陪酒), and to whoever has to drink when the table asks for her.
One figure, posed frame by frame, each of her moves a loop drawn out as one sheet of frames.

    python rogue_lady.py still wink 0.3        one frame of a move, big (scripts/art/out/lady)
    python rogue_lady.py strip wink            a move at a glance: eight small frames in a row
    python rogue_lady.py move wink fan …       those moves' sheets, into site/public/art/v2/rogue/lady/
    python rogue_lady.py card                  the 2's own picture and its shadow
    python rogue_lady.py bits                  a heart, the mark of a kiss, her face for the button

A picture already live never changes in place (phones keep it a year): a redrawn one goes in the next folder."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
import kit
from models import *
import bmesh  # (after bpy, which kit brings)

kit_torus = kit.torus

OUT = os.path.join(HERE, "out", "lady")
ART = os.path.join(HERE, "../../public/art/v2/rogue")
R = math.radians
V = lambda *a: np.array(a, float)

def sdf_mesh(f, lo, hi, n=110, mt=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """models.sdf_mesh, handing the points over as arrays: the dress is made again for every frame"""
    lo, hi = np.array(lo, float), np.array(hi, float); step = (hi - lo).max() / n
    X, Y, Z = np.meshgrid(*[np.arange(lo[i], hi[i] + step, step, dtype=np.float32) for i in range(3)], indexing="ij")
    vs, fs, _, _ = marching_cubes(f(X, Y, Z).astype(np.float32), 0.0, spacing=(step,) * 3); vs = (vs + lo).astype(np.float32); fs = fs[:, ::-1].astype(np.int32)
    me = bpy.data.meshes.new("sdf"); me.vertices.add(len(vs)); me.vertices.foreach_set("co", vs.ravel()); me.loops.add(fs.size); me.loops.foreach_set("vertex_index", fs.ravel())
    me.polygons.add(len(fs)); me.polygons.foreach_set("loop_start", np.arange(0, fs.size, 3, dtype=np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(fs), dtype=bool)); me.update(calc_edges=True)
    o = bpy.data.objects.new("sdf", me); bpy.context.collection.objects.link(o); q = o.modifiers.new("s", "SMOOTH"); q.factor = 0.5; q.iterations = 4
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if mt: give(o, mt)
    return o


SHAPES = {}


def ball(r, loc=(0, 0, 0), scale=(1, 1, 1), m=None, seg=48):
    """kit.ball without Blender's operators, which bring the whole scene up to date each time (eighty a frame)"""
    if ("ball", seg) not in SHAPES:
        me = bpy.data.meshes.new("ball"); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2, radius=1.0)
        for f in b.faces: f.smooth = True
        b.to_mesh(me); b.free(); SHAPES["ball", seg] = me
    return stamp(SHAPES["ball", seg], loc, tuple(r * k for k in scale), m)


def torus(big, r, loc=(0, 0, 0), rot=(0, 0, 0), m=None, seg=96):
    if ("ring", big, r) not in SHAPES:
        with Collect() as c: kit_torus(big, r, seg=seg)
        SHAPES["ring", big, r] = c.objs[0].data; bpy.data.objects.remove(c.objs[0], do_unlink=True)
    o = stamp(SHAPES["ring", big, r], loc, (1, 1, 1), m); o.rotation_euler = [math.radians(a) for a in rot]; return o


def stamp(me, loc, scale, mt):
    o = bpy.data.objects.new("part", me); bpy.context.collection.objects.link(o); o.location = loc; o.scale = scale
    if not me.materials: me.materials.append(None)
    o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = mt; return o


# ---------------------------------------------------------------- what she is made of
M = {}


def m(name, *a, **k):
    if name not in M: M[name] = mat("L" + name, *a, **k)
    return M[name]


SKIN = lambda: m("skin", "#fff3ee", rough=0.36, coat=0.45, sss=0.25)
HAIR = lambda: m("hair", "#1b1220", rough=0.20, coat=1.0, sss=0, spec=0.7)
SILK = lambda: m("silk", "#d3122f", rough=0.26, coat=0.75, sss=0.03, spec=0.6)
GILT = lambda: m("gilt", "#ffc24a", rough=0.20, metal=0.88, coat=0.6, sss=0)
LIPS = lambda: m("lips", "#e0102f", rough=0.14, coat=1.0, sss=0.08)
INK = lambda: m("ink", "#17142e", rough=0.25, coat=1.0, sss=0)
NAIL = lambda: m("nail", "#e0102f", rough=0.10, coat=1.0, sss=0)
JADE = lambda: m("jade", "#2fd39a", rough=0.12, coat=1.0, sss=0.35)


kit.ball = lambda r, loc=(0, 0, 0), scale=(1, 1, 1), m=None, seg=48: ball(r, loc, scale, m, seg)


def taper(pts, radii, mt, res=20):
    """a lock of hair, a lash: a bent tube that thins out"""
    return tube([tuple(p) for p in pts], 1.0, mt, bez=True, res=res, radii=radii)


# ---------------------------------------------------------------- her head (the neck's top is its origin)
HC = (0, 0, 0.44)      # the head's middle
FY = -0.455            # how far out the face is


def head_shape(X, Y, Z, o=0.0): return sd_box(X, Y, Z, HC, (0.52 + o, 0.46 + o, 0.435 + o), 0.36 + o)


def hair():
    def cap(X, Y, Z):
        d = head_shape(X, Y, Z, 0.055)
        # the face looks out of an oval, higher on her left where the parting is
        a = np.arctan2(Z - 0.40, X + 0.05); oval = sd_ell(X, Y, Z, (0.03, -0.62, 0.345), (0.455, 0.56, 0.435))
        sweep = 0.055 * np.clip((X + 0.20) / 0.6, 0, 1) ** 2
        # and nothing under the chin: it all goes up at the back
        chin = np.minimum(np.maximum(Y - 0.12, Z - 0.34 + 0.25 * np.maximum(0, np.abs(X) - 0.30)), Z - 0.15)
        return smax(smax(d, -(oval + sweep), 0.03), -chin, 0.05)
    sdf_mesh(cap, (-0.62, -0.56, -0.05), (0.62, 0.56, 0.98), 120, HAIR())
    # the wave across her forehead, from the parting down to the cheek, and the shorter one the other way
    taper([(-0.22, -0.40, 0.845), (0.10, -0.500, 0.79), (0.36, -0.480, 0.62), (0.500, -0.34, 0.42), (0.520, -0.30, 0.20), (0.44, -0.40, 0.07)], [0.075, 0.115, 0.115, 0.085, 0.055, 0.016], HAIR())
    taper([(-0.20, -0.36, 0.875), (0.14, -0.445, 0.865), (0.42, -0.38, 0.70), (0.535, -0.22, 0.46)], [0.06, 0.10, 0.10, 0.05], HAIR())
    taper([(-0.20, -0.40, 0.84), (-0.36, -0.455, 0.74), (-0.485, -0.36, 0.55), (-0.525, -0.24, 0.34)], [0.055, 0.085, 0.075, 0.03], HAIR())
    # the bun, wound up, a little to one side
    for i in range(3):
        r = 0.20 - 0.055 * i
        taper([(0.20 + r * math.cos(R(a)), 0.10 + r * math.sin(R(a)) * 0.95, 0.93 + 0.085 * i + 0.0002 * a) for a in range(0, 361, 45)], [0.115 - 0.012 * i] * 9, HAIR())
    ball(0.12, (0.20, 0.10, 1.16), (1, 1, 0.8), HAIR())
    # a gold pin through it, with its little chain
    capsule((-0.12, -0.10, 1.06), (0.56, 0.20, 1.17), 0.017, GILT()); ball(0.052, (0.57, 0.205, 1.175), m=m("ruby", "#ff2f5f", rough=0.05, coat=1))
    for i, z in enumerate((1.09, 1.03, 0.97)): ball(0.021, (0.572, 0.20, z), m=GILT())
    ball(0.034, (0.572, 0.20, 0.90), (1, 1, 1.35), JADE())


def peony(loc, rot, k=1.0):
    """the flower in her hair"""
    with Collect() as c:
        for ring, (n, r, tilt, size, col) in enumerate(((7, 0.155, 28, 0.125, "#ff3b63"), (6, 0.095, 52, 0.105, "#ff6485"), (5, 0.045, 72, 0.080, "#ff97ad"))):
            mt = m("petal%d" % ring, col, rough=0.38, coat=0.35, sss=0.25)
            for i in range(n):
                a = 360 / n * i + ring * 23
                o = ball(size, (r * math.cos(R(a)), r * math.sin(R(a)), 0.03 * ring), (1.0, 0.92, 0.30), mt, 32)
                o.rotation_euler = Euler((0, R(-tilt), R(a)), "XYZ")
        for i in range(7): ball(0.014, (0.030 * math.cos(i * 0.9), 0.030 * math.sin(i * 0.9), 0.095), m=GILT(), seg=16)
        ball(0.018, (0, 0, 0.10), m=GILT(), seg=16)
        for a in (150, 205):
            leaf = ball(0.12, (0.20 * math.cos(R(a)), 0.20 * math.sin(R(a)), -0.035), (1.25, 0.5, 0.14), m("leaf", "#1f9d63", rough=0.3, coat=0.7, sss=0.1), 32); leaf.rotation_euler = (0, 0, R(a))
    return group([o for o in c.objs if o.parent is None], loc, rot, k)


EYE = 0.232
EZ = 0.375


def eye(s, lid):
    """one of her eyes: how far the lid is down (0 wide, .42 her own look, 1 shut). Everything on the face's plane."""
    x, r = s * EYE, 0.118
    if lid < 0.95:
        white = m("white", "#ffffff", rough=0.10, coat=1, sss=0.03)
        ball(r, (x, FY + 0.012, EZ), (1.10, 0.34, 1.0), white)
        ball(r * 0.80, (x - s * 0.004, FY - 0.012, EZ - 0.006), (0.96, 0.32, 1.04), m("iris", "#3a1220", rough=0.12, coat=1, sss=0))
        ball(r * 0.30, (x - 0.034, FY - 0.043, EZ + 0.026), (1, 0.4, 1), m("glint", "#ffffff", rough=0.1, emit=0.9), 24)
        ball(r * 0.14, (x + 0.036, FY - 0.042, EZ - 0.045), (1, 0.4, 1), M["glint"], 16)
    # the lid, painted, down to a line that rises to the outside
    cut = EZ + r * (1.0 - 2.0 * lid)
    def f(X, Y, Z): return smax(sd_ell(X, Y, Z, (x, FY + 0.012, EZ), (r * 1.16, r * 0.42, r * 1.08)), (cut + 0.16 * (X - x) * s) - Z, 0.012)
    if lid < 0.95: sdf_mesh(f, (x - 0.16, FY - 0.08, EZ - 0.15), (x + 0.16, FY + 0.08, EZ + 0.15), 70, m("shadow", "#e2577f", rough=0.28, coat=0.6, sss=0.1))
    else: ball(r, (x, FY + 0.012, EZ), (1.16, 0.40, 1.02), m("shadow", "#e2577f", rough=0.28, coat=0.6, sss=0.1))
    # the line along it, ending in a wing, and her lashes
    if lid < 0.95: arc = [(x + s * r * 1.14 * math.cos(a), 0, cut + 0.16 * r * 1.14 * math.cos(a) + 0.030 * math.sin(a)) for a in np.linspace(math.pi, 0, 7)]
    else: arc = [(x + s * r * 1.18 * math.cos(a), 0, EZ - 0.020 - 0.058 * math.sin(a)) for a in np.linspace(math.pi, 0, 7)]
    ys = lambda p: FY - 0.040 + 0.055 * ((p[0] - x) / (r * 1.14)) ** 2
    pts = [(p[0], ys(p), p[2]) for p in arc]; tip = pts[-1]
    up = 1 if lid < 0.95 else 0.35
    pts.append((tip[0] + s * 0.052, tip[1] + 0.012, tip[2] + 0.050 * up))
    taper(pts, [0.008, 0.013, 0.017, 0.019, 0.021, 0.022, 0.020, 0.004], INK(), 8)
    for i, (at, dx, dz) in enumerate(((4, 0.040, 0.066), (5, 0.066, 0.064), (6, 0.088, 0.046))):
        p = pts[at]; dz = dz if lid < 0.95 else -dz * 0.9
        taper([p, (p[0] + s * dx * 0.45, p[1] - 0.030, p[2] + dz * 0.40), (p[0] + s * dx, p[1] - 0.034, p[2] + dz)], [0.0115, 0.0085, 0.0015], INK(), 6)


def brows(up=0.0):
    for s in (-1, 1):
        u = up if s > 0 else 0
        taper([(s * 0.130, FY - 0.004, 0.585 + u * 0.6), (s * 0.235, FY - 0.004, 0.632 + u), (s * 0.350, FY + 0.028, 0.592 + u)], [0.0085, 0.0115, 0.003], m("brow", "#4a2636", rough=0.5, coat=0.1, sss=0), 10)


def mouth(kind):
    """her lips: `smile` closed and pleased, `kiss` pushed out, `open` laughing or saying something"""
    y, z = FY - 0.006, 0.150
    if kind == "smile":
        def f(X, Y, Z):
            c = z + 2.7 * X * X + 0.10 * X       # (one corner higher than the other: she knows something)
            q = Z - c + z
            up = smin(sd_ell(X, Y, q, (-0.036, y, z + 0.021), (0.056, 0.034, 0.024)), sd_ell(X, Y, q, (0.036, y, z + 0.021), (0.056, 0.034, 0.024)), 0.010)
            low = smin(sd_ell(X, Y, q, (0, y - 0.005, z - 0.019), (0.070, 0.040, 0.029)), sd_ell(X, Y, q, (0, y + 0.004, z + 0.004), (0.122, 0.020, 0.0125)), 0.016)
            return smin(up, low, 0.004)
        sdf_mesh(f, (-0.16, y - 0.07, z - 0.07), (0.16, y + 0.06, z + 0.11), 120, LIPS())
        line = lambda X: z + 2.7 * X * X + 0.10 * X + 0.001
        taper([(q, y - 0.038 + 1.3 * q * q, line(q)) for q in (-0.118, -0.07, -0.03, 0, 0.03, 0.07, 0.118)], [0.0015, 0.005, 0.0055, 0.006, 0.0055, 0.005, 0.0015], m("seam", "#7d0a22", rough=0.4, coat=0.5, sss=0), 8)
    elif kind == "print":
        def f(X, Y, Z):
            c = 1.6 * X * X; up = smin(sd_ell(X, Y, Z - c, (-0.040, y, z + 0.030), (0.058, 0.020, 0.024)), sd_ell(X, Y, Z - c, (0.040, y, z + 0.030), (0.058, 0.020, 0.024)), 0.010)
            low = sd_ell(X, Y, Z - c, (0, y, z - 0.026), (0.080, 0.020, 0.027)); gap = np.abs(Z - c - z - 0.002) - 0.0055 * np.clip(1 - (X / 0.10) ** 2, 0, 1)
            return smax(np.minimum(up, low), -gap, 0.004)
        sdf_mesh(f, (-0.13, y - 0.04, z - 0.08), (0.13, y + 0.04, z + 0.10), 190, LIPS())
    elif kind == "kiss":
        def f(X, Y, Z):
            up = smin(sd_ell(X, Y, Z, (-0.028, y - 0.022, z + 0.030), (0.040, 0.050, 0.030)), sd_ell(X, Y, Z, (0.028, y - 0.022, z + 0.030), (0.040, 0.050, 0.030)), 0.012)
            return smin(up, sd_ell(X, Y, Z, (0, y - 0.024, z - 0.018), (0.054, 0.052, 0.034)), 0.006)
        sdf_mesh(f, (-0.10, y - 0.10, z - 0.08), (0.10, y + 0.06, z + 0.09), 90, LIPS())
        ball(0.013, (0, y - 0.070, z + 0.005), (1.3, 0.5, 0.8), m("seam", "#7d0a22", rough=0.4, coat=0.5, sss=0), 24)
    elif kind == "open":
        pts = [(0.108 * math.cos(R(t)), 0.105 * math.sin(R(t)) if math.sin(R(t)) < 0 else 0.022 * math.sin(R(t)) - 0.012 * abs(math.cos(R(3 * t)))) for t in range(0, 360, 10)]
        shape(pts, 0.03, 0.008, (0, y - 0.002, z + 0.030), (90, 0, 0), m("inside", "#5a0a1c", rough=0.4, coat=0.4, sss=0))
        shape([(p[0] * 0.78, max(-0.026, min(0.012, p[1]))) for p in pts], 0.012, 0.004, (0, y - 0.018, z + 0.030), (90, 0, 0), m("teeth", "#ffffff", rough=0.12, coat=1, sss=0.1))
        ball(0.052, (0, y - 0.012, z - 0.045), (1, 0.25, 0.55), m("tongue", "#ff5c8d", rough=0.3, coat=0.8), 32)
        taper([(p[0] * 1.06, y - 0.020, z + 0.030 + p[1] * 1.06) for p in pts[::3]] + [(pts[0][0] * 1.06, y - 0.020, z + 0.030 + pts[0][1] * 1.06)], [0.021] * (len(pts[::3]) + 1), LIPS(), 8)


LIDS = {"look": 0.36, "low": 0.52, "wide": 0.14, "shut": 1.0}


def head():
    """the head, and every look it can have: {part: {name: objects}}, all but one of each hidden while drawing"""
    with Collect() as c:
        sdf_mesh(lambda X, Y, Z: head_shape(X, Y, Z), (-0.56, -0.50, -0.03), (0.56, 0.50, 0.90), 70, SKIN())
        hair(); brows(0.022); peony((-0.43, -0.26, 0.80), (62, -24, -32), 1.28)
        for s in (-1, 1): ball(0.10, (s * 0.355, FY + 0.045, 0.215), (1.15, 0.26, 0.66), m("cheek", "#ff9db4", rough=0.5, coat=0.2, sss=0.1))
        ball(0.0145, (0.165, FY - 0.004, 0.245), (1, 0.5, 1), INK(), 20)       # a beauty spot
        for s in (-1, 1):
            ball(0.030, (s * 0.515, -0.12, 0.225), m=GILT(), seg=24); ball(0.050, (s * 0.520, -0.125, 0.135), (1, 1, 1.15), JADE(), 32); ball(0.017, (s * 0.520, -0.125, 0.070), m=GILT(), seg=16)
    looks = {}
    for part, names, make in (("L", LIDS, lambda n: eye(-1, LIDS[n])), ("R", LIDS, lambda n: eye(1, LIDS[n])), ("mouth", ("smile", "kiss", "open"), mouth)):
        looks[part] = {}
        for n in names:
            with Collect() as d: make(n)
            looks[part][n] = d.objs
    every = [o for o in c.objs if o.parent is None] + [o for p in looks.values() for ob in p.values() for o in ob if o.parent is None]
    return group(every), looks


# ---------------------------------------------------------------- the rest of her, made again for each frame
def bend(a, b, l1, l2, pole):
    """where an elbow or a knee is: the two lengths, and the way it points"""
    a, b, pole = np.array(a, float), np.array(b, float), np.array(pole, float)
    d = b - a; n = min(np.linalg.norm(d), (l1 + l2) * 0.999); u = d / max(1e-6, np.linalg.norm(d))
    x = (l1 * l1 - l2 * l2 + n * n) / (2 * n); h = math.sqrt(max(0, l1 * l1 - x * x))
    p = pole - u * (pole @ u); p /= max(1e-6, np.linalg.norm(p)); return a + u * x + p * h, a + u * n


UP = 0.17              # how much longer than a doll's her legs are: the rest is written as if they weren't
HEADK = 0.90


def knees(p):
    """each leg: hip, knee, ankle"""
    out = {}
    for s, foot, knee in ((-1, p["footL"], p["kneeL"]), (1, p["footR"], p["kneeR"])):
        a = V(p["hip"] + s * 0.118, 0.02, 0.52); k, f = bend(a, V(*foot) - V(0, 0, UP), 0.335, 0.325, knee); out[s] = (a, k, f)
    return out


def body(p):
    hx, cx, sway = p["hip"], p["chest"], p["skirt"]
    tilt = p["tip"]                                   # the hips' own lean
    leg = knees(p); hem = 0.235
    def silk(X, Y, Z):
        zz = Z - tilt * (X - hx)
        hips = sd_ell(X, Y, zz, (hx, 0.02, 0.60), (0.300, 0.250, 0.205))
        # the skirt lies along both thighs and falls straight between them, a beat behind the hips
        lag = V(sway - hx * 0.6, 0, 0)
        thigh = smin(*[sd_cap(X, Y * 1.02, Z, leg[s][0] + V(0, 0, 0.02), leg[s][1] + lag * 0.30 + V(s * 0.004, -0.004, -0.03), 0.150, 0.128) for s in (-1, 1)], 0.16)
        fall = sd_cap(X, Y * 1.06, Z, (hx * 0.9, 0.02, 0.56), tuple((leg[-1][1] + leg[1][1]) / 2 + lag * 0.6), 0.235, 0.165)
        waist = sd_cap(X, Y, Z, (hx * 0.72, 0.0, 0.70), (cx * 0.8, 0.0, 0.92), 0.146, 0.148)
        chest = smin(sd_ell(X, Y, Z, (cx, 0.0, 0.985), (0.225, 0.175, 0.125)), smin(sd_ell(X, Y, Z, (cx - 0.092, -0.085, 0.965), (0.115, 0.115, 0.110)), sd_ell(X, Y, Z, (cx + 0.092, -0.085, 0.965), (0.115, 0.115, 0.110)), 0.05), 0.06)
        d = smin(smin(smin(hips, smin(thigh, fall, 0.08), 0.09), waist, 0.11), chest, 0.10)
        return smin(d, sd_cap(X, Y, Z, (cx, 0.02, 1.04), (p["neck"][0], 0.01, 1.135), 0.105, 0.098), 0.05)
    # the slit, up the front of the leg she isn't standing on
    sx = lambda z: leg[-1][0][0] + (leg[-1][1][0] - leg[-1][0][0]) * (0.52 - z) / max(0.05, 0.52 - leg[-1][1][2]) - 0.030
    wide = lambda z: 0.088 * np.clip((0.575 - z) / 0.30, 0, 1.15) ** 0.75
    def f(X, Y, Z):
        d = smax(silk(X, Y, Z), hem - Z, 0.02)
        return smax(d, -np.maximum(np.abs(X - sx(Z)) - wide(Z), np.maximum(Y - 0.03, Z - 0.575)), 0.010)
    lo, hi = min(hx, cx, sway), max(hx, cx, sway)
    sdf_mesh(f, (lo - 0.38, -0.40, 0.18), (hi + 0.38, 0.36, 1.20), 135, SILK())

    def on(x, z, out=0.0):
        """the silk's own surface, in front, at (x, z)"""
        ys = np.linspace(-0.46, 0.05, 90); d = silk(np.full(90, x), ys, np.full(90, z)); i = np.nonzero(d < 0)[0]
        if not len(i): return None
        i = i[0]; q = d[i - 1] / (d[i - 1] - d[i]) if i else 0; return (x, float(ys[max(0, i - 1)] + q * (ys[1] - ys[0])) - out, z)
    # gold piping: the collar, the closing across her chest with its knots, up one side of the slit and down the other
    torus(0.103, 0.014, (p["neck"][0], 0.01, 1.135), m=GILT(), seg=48)
    close = [on(cx + x, z, 0.003) for x, z in ((0.02, 1.092), (0.085, 1.060), (0.150, 1.035), (0.200, 1.005))]
    taper([q for q in close if q] + [(cx + 0.228, -0.01, 0.985)], [0.010, 0.011, 0.011, 0.011, 0.008][-len([q for q in close if q]) - 1:], GILT(), 10)
    for x, z in ((0.045, 1.081), (0.140, 1.038)):
        q = on(cx + x, z, 0.012)
        if not q: continue
        ball(0.021, q, m=GILT(), seg=20)
        for s in (-1, 1): torus(0.017, 0.006, (q[0] + s * 0.026, q[1] + (0.006 if s < 0 else 0.012), q[2] - s * 0.012), (78, 0, 0), GILT(), 24)
    for s in (-1, 1):
        edge = [on(sx(z) + s * (wide(z) + 0.004), z, 0.002) for z in np.linspace(0.575, hem + 0.012, 9)]; edge = [q for q in edge if q]
        if len(edge) > 2: taper(edge, [0.0095] * len(edge), GILT(), 8)
    # plum blossom sewn on it, a branch of it round the hip
    for x, z, q, a in ((0.150, 0.655, 1.0, 10), (0.060, 0.560, 0.8, 40), (0.205, 0.530, 0.72, 0), (0.125, 0.445, 0.95, 25), (0.045, 0.360, 0.7, 50), (0.180, 0.330, 0.85, 5), (-0.100, 0.690, 0.62, 30), (-0.030, 0.840, 0.62, 0)):
        c = on(hx * (0.75 if z > 0.7 else 1) + x, z, 0.001)
        if not c: continue
        for j in range(5):
            w = on(c[0] + 0.026 * q * math.cos(R(72 * j + a)), z + 0.026 * q * math.sin(R(72 * j + a)), 0.001)
            if w: ball(0.0185 * q, w, (1, 0.42, 1), m("sewn", "#ffcf6b", rough=0.28, metal=0.55, coat=0.6, sss=0), 16)
        ball(0.0095 * q, (c[0], c[1] - 0.007, c[2]), m=m("sewn2", "#fff3dc", rough=0.3, coat=0.8), seg=12)


def legs(p):
    for s, (a, k, f) in knees(p).items():
        taper([tuple(a), tuple(k), tuple(f)], [0.115, 0.082, 0.047], SKIN(), 16)
        with Collect() as c:   # a red shoe with a heel
            sh = m("shoe", "#e0102f", rough=0.12, coat=1.0, sss=0)
            sdf_mesh(lambda X, Y, Z: smax(smin(sd_cap(X, Y, Z, (0, -0.165, 0.000), (0, -0.04, 0.050), 0.040, 0.050), sd_ell(X, Y, Z, (0, 0.02, 0.085), (0.056, 0.062, 0.050)), 0.05), -sd_ell(X, Y, Z, (0, -0.035, 0.150), (0.048, 0.085, 0.066)), 0.012), (-0.10, -0.25, -0.07), (0.10, 0.11, 0.17), 60, sh)
            taper([(0, 0.050, 0.070), (0, 0.062, 0.0), (0, 0.055, -0.052)], [0.030, 0.014, 0.012], sh, 8)
        group([o for o in c.objs if o.parent is None], (f[0], f[1] + 0.0, f[2] - 0.085), p["shoeL"] if s < 0 else p["shoeR"], 1.12)


def hand(kind, curl=0.0, k=1.0):
    """a hand along +Z, its palm to -Y, the thumb at -X; red nails. fist, open, beckon (the first finger curls), flat, pinch"""
    s = SKIN(); fingers = []
    for i, x in enumerate((-0.054, -0.018, 0.018, 0.052)):
        L = (0.108, 0.122, 0.114, 0.092)[i]; fan = (x * 1.1 if kind in ("open", "flat") else x * 0.35)
        c = {"fist": 1.0, "open": 0.10, "flat": 0.0, "pinch": (0.75, 0.35, 0.18, 0.05)[i], "beckon": curl if i == 0 else 0.98}[kind]
        a = V(x, 0.0, 0.060); u = V(fan * 1.6, -math.sin(c * 1.6), math.cos(c * 1.6)); b = a + u / np.linalg.norm(u) * L * 0.55
        w = V(fan * 1.2, -math.sin(c * 3.1), math.cos(c * 3.1)); e = b + w / np.linalg.norm(w) * L * 0.55
        fingers.append((a, b, e))
    def f(X, Y, Z):
        d = sd_ell(X, Y, Z, (0, 0.004, 0.020), (0.080, 0.046, 0.078))
        for a, b, e in fingers: d = smin(d, smin(sd_cap(X, Y, Z, a, b, 0.0245, 0.0225), sd_cap(X, Y, Z, b, e, 0.0225, 0.0190), 0.006), 0.012)
        th = ((-0.060, -0.010, 0.000), (-0.105, -0.045, 0.050)) if kind != "fist" else ((-0.060, -0.020, 0.010), (-0.030, -0.075, 0.055))
        return smin(d, sd_cap(X, Y, Z, *th, 0.027, 0.021), 0.018)
    with Collect() as c:
        sdf_mesh(f, (-0.18, -0.16, -0.08), (0.18, 0.09, 0.26), 90, s)
        for a, b, e in fingers:
            u = (e - b) / np.linalg.norm(e - b); back = V(0, 1, 0) - u * u[1]; back = back / max(1e-6, np.linalg.norm(back))
            n = ball(0.0165, tuple(e + u * 0.010 + back * 0.010), (0.95, 0.52, 1.45), NAIL(), 20); n.rotation_mode = "QUATERNION"; n.rotation_quaternion = Vector(u).to_track_quat("Z", "Y")
    return group([o for o in c.objs if o.parent is None], scale=k)


def aim(o, at, along, palm, roll=0):
    """put a hand (or what it holds) at the wrist: fingers along `along`, palm towards `palm`"""
    z = Vector(along).normalized(); y = -Vector(palm); y = (y - z * y.dot(z)).normalized(); x = y.cross(z)
    mt = Matrix((x, y, z)).transposed().to_4x4(); mt.translation = Vector(at); o.matrix_world = mt @ Matrix.Rotation(R(roll), 4, "Z") @ Matrix.Diagonal((*o.scale, 1)); return o


def arm(p, side):
    s = -1 if side == "L" else 1; a = p["arm" + side]
    S = V(p["chest"] + s * 0.205, 0.0, 1.015 + s * p["shrug"]); E, W = bend(S, a["at"], 0.285, 0.275, a["elbow"])
    taper([tuple(S), tuple((S + E) / 2 * 1.0), tuple(E), tuple((E + W) / 2), tuple(W)], [0.074, 0.064, 0.056, 0.050, 0.041], SKIN(), 14)
    ball(0.088, tuple(S + V(s * -0.018, 0, 0.004)), (1, 1, 0.92), SILK())      # the little sleeve
    u = (W - E) / np.linalg.norm(W - E); b = E + (W - E) * 0.80
    t = torus(0.056, 0.0125, tuple(b), m=JADE(), seg=40); t.rotation_mode = "QUATERNION"; t.rotation_quaternion = Vector(u).to_track_quat("Z", "Y")
    h = hand(a.get("hand", "open"), a.get("curl", 0), 1.12)
    aim(h, tuple(W + V(*a["along"]) / np.linalg.norm(a["along"]) * 0.030), a["along"], a["palm"])
    return h, W


# ---------------------------------------------------------------- what she holds
def fan(k=1.0):
    """a folding fan, open: pleated silk, gold along the edge, dark ribs; its rivet at the origin, up along +Z, its face to -Y"""
    n, a0, a1, r0, r1 = 18, -72, 72, 0.17, 0.52
    with Collect() as c:
        def strip(ra, rb, mt, y=0):
            vs, fs = [], []
            for i in range(n * 2 + 1):
                a = R(a0 + (a1 - a0) * i / (n * 2)); yy = (0.011 if i % 2 else -0.011) + y
                for r in (ra, rb): vs.append((r * math.sin(a), yy * (r / r1), r * math.cos(a)))
            for i in range(n * 2): fs.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))
            me = bpy.data.meshes.new("fan"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("fan", me); bpy.context.collection.objects.link(o); give(o, mt)
            so = o.modifiers.new("t", "SOLIDIFY"); so.thickness = 0.006; return o
        strip(r0, r1 * 0.90, m("fansilk", "#ff2f5f", rough=0.36, coat=0.4, sss=0.12)); strip(r1 * 0.90, r1, GILT())
        strip(r0 + 0.045, r0 + 0.062, GILT(), -0.004)
        for i in range(n + 1):
            a = R(a0 + (a1 - a0) * i / n); capsule((0.0, 0.004, 0.0), (r0 * 1.15 * math.sin(a), 0.008, r0 * 1.15 * math.cos(a)), 0.0085, m("rib", "#4a1020", rough=0.25, coat=0.9, sss=0))
        for a in (a0 - 1.5, a1 + 1.5): capsule((0, 0, 0), (r1 * math.sin(R(a)), 0, r1 * math.cos(R(a))), 0.013, m("rib", "#4a1020"))
        ball(0.022, (0, -0.010, 0), m=GILT(), seg=20)
        # plum blossom on the silk
        for x, z, q in ((-0.13, 0.33, 1.0), (0.05, 0.38, 0.8), (0.20, 0.27, 0.9)):
            for j in range(5): ball(0.020 * q, (x + 0.024 * q * math.cos(R(72 * j + 90)), -0.013, z + 0.024 * q * math.sin(R(72 * j + 90))), (1, 0.22, 1), m("plum", "#fff0f4", rough=0.4, coat=0.3), 16)
            ball(0.011 * q, (x, -0.018, z), (1, 0.4, 1), GILT(), 12)
        taper([(0.0, 0.0, -0.01), (0.01, -0.01, -0.09), (0.0, -0.01, -0.15)], [0.006] * 3, m("tassel", "#ff2f5f"), 6); taper([(0.0, -0.01, -0.14), (0.0, -0.01, -0.24)], [0.017, 0.024], m("tassel", "#ff2f5f"), 6)
    return group([o for o in c.objs if o.parent is None], scale=k)


def coupe(k=1.0, full=1.0):
    """a wide shallow glass of something golden, its stem at the origin"""
    with Collect() as c:
        glass = m("glass", "#ffffff", rough=0.02, coat=1.0, trans=0.92, ior=1.25, sss=0, alpha=0.55)
        lathe([(0, -0.150), (0.095, -0.150), (0.095, -0.142), (0.016, -0.128), (0.012, -0.02), (0.022, 0.012), (0.110, 0.050), (0.152, 0.105), (0.160, 0.160), (0.153, 0.160), (0.144, 0.108), (0.104, 0.060), (0.0, 0.022)], glass, 64)
        lathe([(0, 0.028), (0.100, 0.062), (0.138, 0.108), (0.142, 0.122), (0, 0.122)], m("wine", "#ffb02e", rough=0.05, coat=1.0, sss=0.2, emit=0.25), 64)
        torus(0.1565, 0.0055, (0, 0, 0.160), m=GILT(), seg=64)
        for i in range(6): ball(0.009, (0.07 * math.cos(i * 1.9), 0.07 * math.sin(i * 1.9), 0.125), m=m("fizz", "#fff3cf", rough=0.1, coat=1), seg=12)
        cherry = ball(0.030, (0.055, -0.075, 0.140), m=m("cherry", "#ff1f4b", rough=0.06, coat=1), seg=24)
    return group([o for o in c.objs if o.parent is None], scale=k)


# ---------------------------------------------------------------- how she stands, and her moves
def wave(t, k=1, at=0.0): return math.sin(2 * math.pi * (k * t + at))


def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)


def pulse(t, a, b, c, d):
    """0 until a, up to 1 by b, stays, back to 0 from c to d"""
    return ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))


def stand(**k):
    """an S: the weight on one leg, that hip out, the shoulders the other way, the head back over the middle"""
    p = dict(hip=0.085, tip=0.16, chest=-0.030, neck=(0.0, 0.0), skirt=0.020, shrug=0.020, head=(0.0, 0.0, 0.0), tilt=(0, -7, 0), eyes=("look", "look"), mouth="smile",
             footL=(-0.115, -0.09, 0.115), kneeL=(0.15, -1, 0), footR=(0.120, 0.02, 0.115), kneeR=(0.25, -1, 0), shoeL=(0, 0, -16), shoeR=(0, 0, 12),
             armL=dict(at=(-0.245, -0.10, 0.700), elbow=(-1, 0.25, 0.2), hand="flat", along=(0.75, -0.45, -0.5), palm=(0.6, 0.3, -0.4)),
             armR=dict(at=(0.36, -0.20, 1.10), elbow=(1, 0.1, -0.6), hand="open", along=(0.1, -0.2, 1), palm=(0, -1, 0)), hold=None)
    p.update(k); return p


def wink(t):
    """come here: a hand on the hip, one finger calling, and a wink"""
    w = wave(t); c = 0.5 - 0.5 * math.cos(2 * math.pi * 2 * t); shut = 0.42 < t < 0.70
    return stand(hip=0.085 + 0.034 * w, tip=0.16 + 0.04 * w, chest=-0.030 - 0.020 * w, skirt=0.020 + 0.024 * wave(t, 1, -0.1), tilt=(2 * wave(t, 1, 0.2), -7 - 5 * pulse(t, 0.28, 0.45, 0.66, 0.88), 5), head=(-0.006 * w, 0, 0.008 * wave(t, 2)), shrug=0.020 + 0.014 * w,
                 eyes=("look", "shut" if shut else "look"), armR=dict(at=(0.43, -0.36, 1.00 + 0.014 * wave(t, 2)), elbow=(0.7, 0.2, -1), hand="beckon", curl=0.05 + 0.85 * c, along=(-0.05, -0.30, 1), palm=(0.15, 1.0, 0.2)))


def fanned(t):
    """her eyes over the fan, a flutter, then it comes down on a smile"""
    down = pulse(t, 0.44, 0.60, 0.82, 0.98); w = wave(t); fl = wave(t, 5) * (1 - down * 0.6)
    return stand(hip=0.085 - 0.026 * w, tip=0.16 - 0.04 * w, chest=-0.030 + 0.016 * w, skirt=0.020 - 0.018 * wave(t, 1, -0.1), tilt=(5 - 8 * down, -4 - 6 * down, 4 * w), head=(0, 0, 0.010 * down), eyes=("low", "low") if down < 0.45 else ("look", "shut" if 0.64 < t < 0.80 else "look"),
                 hold=("fan", 7 * fl + 10 * down), armR=dict(at=(0.075 + 0.205 * down, -0.60 + 0.06 * down, 0.815 - 0.035 * down), elbow=(1, 0.0, -0.45), hand="fist", along=(0.02 + 0.30 * down, -0.16, 1), palm=(-0.3, -1, 0)))


def preen(t):
    """one hand behind her head, the hips going round, eyes shut at the best of it"""
    w = wave(t); u = wave(t, 1, 0.25); shut = 0.28 < t < 0.62
    return stand(hip=0.100 + 0.062 * w, tip=0.17 + 0.07 * w, chest=-0.045 - 0.036 * w, skirt=0.020 + 0.040 * wave(t, 1, -0.10), shrug=0.040 + 0.014 * u, tilt=(-7 - 4 * u, -11 - 5 * w, 3), head=(-0.014 * w, 0, 0.010 * u),
                 eyes=("shut", "shut") if shut else ("look", "look"),
                 armR=dict(at=(0.47, 0.12, 1.49 + 0.014 * u), elbow=(1, -0.30, 0.55), hand="flat", along=(-0.8, 0.10, 0.45), palm=(-0.4, -0.9, 0)))


def kiss(t):
    """a kiss, put on her fingers and blown across the table"""
    out = pulse(t, 0.36, 0.52, 0.74, 0.96); w = wave(t)
    return stand(hip=0.085 + 0.024 * w, tip=0.16 + 0.03 * w, chest=-0.030 - 0.016 * w, skirt=0.020 + 0.018 * wave(t, 1, -0.1), tilt=(3 - 9 * out, -6 + 2 * w, 8 - 5 * out), head=(0, -0.03 * out, 0), eyes=("shut", "shut") if t < 0.40 or t > 0.93 else ("look", "shut" if 0.56 < t < 0.72 else "look"), mouth="kiss" if t < 0.64 or t > 0.93 else "smile",
                 armR=dict(at=(0.120 + 0.25 * out, -0.60 - 0.08 * out, 1.140 - 0.06 * out), elbow=(1, 0.0, -0.8), hand="flat", along=(-0.55 - 0.15 * out, -0.15 - 0.85 * out, 0.85 - 0.75 * out), palm=(-0.15, 1.0 - 0.2 * out, 0.15 + 0.85 * out)))


def dance(t):
    """both arms up, hips side to side, one knee and then the other"""
    w = wave(t); v = wave(t, 1, 0.07)
    return stand(hip=0.140 * w, tip=0.26 * w, chest=-0.062 * w, skirt=0.080 * wave(t, 1, -0.07), shrug=-0.026 * w, tilt=(-3, 10 * w, 0), head=(-0.030 * w, 0, 0.014 * wave(t, 2)), eyes=("look", "look") if w > -0.55 else ("shut", "shut"), mouth="open",
                 footL=(-0.115, -0.05 - 0.05 * max(0, w), 0.115 + 0.065 * max(0, w)), footR=(0.115, -0.05 - 0.05 * max(0, -w), 0.115 + 0.065 * max(0, -w)), kneeL=(-0.2, -1, 0), kneeR=(0.2, -1, 0), shoeL=(18 * max(0, w), 0, -10), shoeR=(18 * max(0, -w), 0, 10),
                 armL=dict(at=(-0.62 + 0.03 * v, -0.20, 1.31 + 0.050 * wave(t, 1, 0.5)), elbow=(-0.5, -0.1, -1), hand="open", along=(-0.25 + 0.55 * v, -0.15, 1), palm=(0.2, -1, 0.1)),
                 armR=dict(at=(0.62 + 0.03 * v, -0.20, 1.31 + 0.050 * w), elbow=(0.5, -0.1, -1), hand="open", along=(0.25 + 0.55 * v, -0.15, 1), palm=(-0.2, -1, 0.1)))


def toast(t):
    """her glass, to you: up, held out, and a look over the rim"""
    out = pulse(t, 0.10, 0.34, 0.62, 0.88); w = wave(t)
    return stand(hip=0.085 + 0.030 * w, tip=0.16 + 0.04 * w, chest=-0.030 - 0.018 * w, skirt=0.020 + 0.020 * wave(t, 1, -0.1), shrug=0.020 + 0.018 * out, tilt=(2 - 5 * out, -6 - 6 * out, 6), eyes=("look", "shut") if 0.40 < t < 0.62 else ("look", "look"), hold=("coupe", 6 * wave(t, 1, 0.2)),
                 armR=dict(at=(0.465 - 0.05 * out, -0.34 - 0.16 * out, 0.830 + 0.085 * out), elbow=(1, 0.1, -0.6), hand="pinch", along=(-0.25, -0.35, 0.9), palm=(-0.9, -0.3, 0)))


MOVES = {"wink": wink, "fan": fanned, "hair": preen, "kiss": kiss, "dance": dance, "toast": toast}


class Lady:
    """her head is made once, the rest of her for every frame"""
    def __init__(self):
        self.head, self.looks = head(); self.now = []; self.props = {}
        for n, f in (("fan", lambda: fan(1.0)), ("coupe", lambda: coupe(1.0))):
            with Collect() as c: self.props[n] = f()
            self.props[n].hide_render = True; self.kids = getattr(self, "kids", {}); self.kids[n] = c.objs

    def pose(self, p):
        for o in self.now: bpy.data.objects.remove(o, do_unlink=True)
        with Collect() as c:
            body(p); legs(p); nx = p["neck"][0] + p["chest"] * 0.55
            capsule((p["chest"] * 0.8, 0.01, 1.06), (nx, 0.0, 1.20), 0.078, SKIN())
            hands = {s: arm(p, s) for s in "LR"}
        self.now = list(c.objs)
        x, y, z = p["head"]; self.head.location = (nx + x, y - 0.005, 1.135 + z); self.head.scale = (HEADK,) * 3; self.head.rotation_euler = [R(a) for a in p["tilt"]]
        for part, on in (("L", p["eyes"][0]), ("R", p["eyes"][1]), ("mouth", p["mouth"])):
            for n, obs in self.looks[part].items():
                for o in obs: o.hide_render = n != on
        held, turn = p["hold"] or (None, 0)
        for n, obs in self.kids.items():
            for o in obs: o.hide_render = n != held
        if held:
            a = p["armR"]; h, W = hands["R"]; g = self.props[held]; u = V(*a["along"]) / np.linalg.norm(a["along"])
            if held == "fan": aim(g, tuple(W + u * 0.075 + V(0, -0.045, 0)), a["along"], (0, -1, 0)); g.matrix_world = g.matrix_world @ Matrix.Rotation(R(turn), 4, "Y")
            else: g.matrix_world = Matrix.Translation(Vector(tuple(W + u * 0.105 + V(-0.045, -0.050, 0.055)))) @ Matrix.Rotation(R(turn), 4, "Y") @ Matrix.Diagonal((1.12, 1.12, 1.12, 1))
        bpy.context.view_layer.update()


# ---------------------------------------------------------------- drawing
W0, H0 = 1.98, 2.70                  # how wide and tall a frame is, in her units
SEE = dict(pitch=6, lens=70, target=(0.02, 0, 0.99))
FRAMES, COLS = 24, 6
CELL = (440, 600)


def scene():
    s = reset(); M.clear(); SHAPES.clear(); studio("pink", "orchid", key=430, rim=520); light("AREA", (0.6, -6.0, 1.8), (0, 0, 1.0), 42, "#ffffff", 4.0); bounce(-UP - 0.005, "#ffc6d8")
    c = s.cycles; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 8
    c.use_adaptive_sampling = True; c.adaptive_threshold = 0.04
    camera(SEE["pitch"], target=SEE["target"], dist=H0 * SEE["lens"] / 36, lens=SEE["lens"]); return Lady()


def shoot(png, w, h, samples):
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True); return Image.open(png).convert("RGBA")


def webp(im, path, quality=56): os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, "WEBP", quality=quality, alpha_quality=62, method=6)


def card():
    """the 2 (陪酒), as rogue.py draws the others: she on its floor with her glass up, and the shadow she throws"""
    import rogue as C
    view = dict(pitch=8, lens=44, width=2.95, target=(0, 0, 1.22)); reset(); M.clear(); SHAPES.clear(); studio("pink", "cyan", key=430, rim=480); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.9), 34, "#ffffff", 4.0)
    with Collect() as c:
        her = Lady(); her.pose(toast(0.46)); shown = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE")]
        root = group([o for o in bpy.data.objects if o.parent is None and o.type in ("MESH", "CURVE", "EMPTY")], (-0.06, 0.05, UP + 0.045), (0, 0, 0), 0.96)
        for k, col, at, turn in ((0.15, "#ff3d7f", (-0.98, -0.30, 1.30), -14), (0.10, "#ff6fa3", (-0.84, -0.20, 0.72), 12), (0.13, "#ff3d7f", (0.96, -0.25, 1.78), 16), (0.08, "#ff6fa3", (0.92, -0.25, 0.90), -8)): C.heart(k, col, at, (0, turn, 0))
    bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, 0)); floor = bpy.context.object; give(floor, mat("ground", "#a9a2d8", rough=0.9, coat=0, sss=0))
    at = C.look(**view); res = round(C.UNIT * view["width"]); floor.visible_camera = False; png = f"{OUT}/card.png"; C.quick(28, res, png); actor, place = C.trimmed(png, at)
    floor.visible_camera = True; floor.is_shadow_catcher = True
    for o in c.objs: o.visible_camera = False
    C.quick(24, res // 3, f"{OUT}/shade.png"); shade, under = C.trimmed(f"{OUT}/shade.png", at, 10)
    C.webp(actor, os.path.join(ART, "card", "buddy.webp"), 80); C.webp(shade, os.path.join(ART, "shade", "buddy.webp"), 60); C.places("buddy", place, under); print(place, under)


def bits():
    """small things of hers: a heart, the mark her lips leave, and her face, winking, for the button"""
    import rogue as C
    def one(make, name, size, wide, target=(0, 0, 0)):
        reset(); M.clear(); SHAPES.clear(); studio("pink", "orchid", key=330, rim=380); light("AREA", (0.5, -5.0, -2.6), (0, 0, target[2]), 190, "#ffd9e6", 4.0); make(); camera(4, target=target, dist=wide * 70 / 36, lens=70)
        im = shoot(f"{OUT}/{name}.png", size, size, 40); a = np.asarray(im)[:, :, 3]; ys, xs = np.nonzero(a > 6); im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); webp(im, os.path.join(ART, "lady", name + ".webp"), 82); print(name, im.size)
    one(lambda: C.heart(1.0, "#ff4d86"), "heart", 190, 2.5)
    one(lambda: mouth("print"), "lips", 200, 0.34, (0, FY, 0.150))
    if "face" in sys.argv or not os.path.exists(f"{OUT}/face-big.png"): her = scene(); her.pose(wink(0.55)); shoot(f"{OUT}/face-big.png", 880, 1200, 30)
    im = Image.open(f"{OUT}/face-big.png").convert("RGBA"); f = im.crop((60, 70, 660, 670)).resize((144, 144), Image.LANCZOS); webp(f, os.path.join(ART, "lady", "face.webp"), 84)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); what, args = sys.argv[1], sys.argv[2:]; t0 = time.time()
    if what == "still":
        her = scene(); her.pose(MOVES[args[0]](float(args[1]))); shoot(f"{OUT}/still-{args[0]}-{args[1]}.png", *((880, 1200) if "big" in args else CELL), 24 if "big" in args else 14)
    elif what == "strip":
        her = scene(); n = 8 if 'full' not in args else 24; args = [a for a in args if a != 'full']
        for name in args:
            sheet = Image.new("RGBA", (200 * n, 300), (26, 20, 48, 255))
            for i in range(n):
                her.pose(MOVES[name](i / n)); im = shoot(f"{OUT}/f.png", 200, 300, 10); sheet.alpha_composite(im, (200 * i, 0))
            sheet.save(f"{OUT}/strip-{name}.png"); print(name, round(time.time() - t0), flush=True)
    elif what == "move":
        her = scene()
        for name in args:
            sheet = Image.new("RGBA", (CELL[0] * COLS, CELL[1] * (FRAMES // COLS)))
            for i in range(FRAMES):
                her.pose(MOVES[name](i / FRAMES)); sheet.paste(shoot(f"{OUT}/{name}-{i:02}.png", *CELL, 16), (CELL[0] * (i % COLS), CELL[1] * (i // COLS)))
            sheet.save(f"{OUT}/sheet-{name}.png"); webp(sheet, os.path.join(ART, "lady", name + ".webp")); print(name, round(time.time() - t0), flush=True)
    elif what == "card": card()
    elif what == "bits": bits()
    print("done", round(time.time() - t0, 1))
