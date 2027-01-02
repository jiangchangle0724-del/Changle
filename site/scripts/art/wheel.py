"""命运转盘's own pictures (docs/ART.md): the toy on each slice, and 骰子团子 looking up from the hub.

    python wheel.py                draw them all into site/public/art/v1/wheel
    python wheel.py sip dare up    only these
    python wheel.py --draft sip    small and quick, into scripts/art/out only

Same units, light and camera as the other toys: about 2 wide and 1.6 tall, standing on z = 0, facing -Y."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *
from fonts import UNB
from models import INK, W, beer, hand_glove, sdf_mesh, smin, smax, sd_box, sd_cap, sd_ell
import numpy as np

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/wheel")


# ---------------------------------------------------------------- drinks
def brew(name, color):
    """a drink lit from inside: dark by itself, so the lamps don't bleach it"""
    m = mat(name, color, rough=0.2, coat=0.3, sss=0, spec=0.2, emit=0.80); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = tuple(x * 0.16 for x in srgb(color)[:3]) + (1.0,); return m


def tumbler(liquid="#ff9a10", fill=0.42, loc=(0, 0, 0), rot=(0, 0, 0), k=1.0, foam=True, name="t"):
    """a small thick glass with something in it"""
    with Collect() as c:
        g = mat("gl" + name, "#cfe0ff", rough=0.04, coat=1, sss=0, alpha=0.085)
        lathe(round_profile([(0, 0.0), (0.40, 0.0), (0.42, 0.07), (0.50, 1.02), (0.45, 1.02), (0.385, 0.15), (0, 0.13)], 0.04), g, 96)
        torus(0.476, 0.026, (0, 0, 1.02), m=mat("glr" + name, "#ffffff", rough=0.05, coat=1, alpha=0.6))
        top = 0.15 + 0.85 * fill
        at = lambda z: 0.395 + 0.072 * (z - 0.15) / 0.85
        lathe(round_profile([(0, 0.145), (at(0.15) - 0.005, 0.145), (at(top) - 0.004, top), (0, top)], 0.02), brew("lq" + name, liquid), 96)
        if foam:
            f = mat("fm" + name, "#fffaf0", rough=0.5, coat=0.2, sss=0.3)
            for i in range(11):
                a = i * 2.39996; r = (at(top) - 0.10) * math.sqrt(i / 11)
                ball(0.105 + 0.02 * (i % 3), (r * math.cos(a), r * math.sin(a), top + 0.02 + 0.03 * (1 - r)), m=f, seg=24)
        for i in range(5): ball(0.026, ((at(0.4) - 0.02) * math.cos(-1.9 + i * 0.33), (at(0.4) - 0.01) * math.sin(-1.9 + i * 0.33), 0.22 + 0.06 * ((i * 3) % 4)), m=mat("bb" + name, "#fff0c8", rough=0.1, coat=1, emit=0.6), seg=14)
    return group(c.objs, loc, rot, k)


def sip():
    tumbler(fill=0.44, loc=(-0.10, 0, 0.02), k=1.16)
    # a striped straw with its bend: one pull on it, that's all
    foot, bend, tip = np.array((-0.20, -0.02, 0.34)), np.array((0.26, 0.02, 1.56)), np.array((0.74, 0.02, 1.70))
    n = 9
    for i in range(n):
        capsule(tuple(foot + (bend - foot) * i / n), tuple(foot + (bend - foot) * (i + 1) / n), 0.072 if i % 2 else 0.0725, mat("st%d" % (i % 2), "pink" if i % 2 else "#ffffff", rough=0.25, coat=1))
    ball(0.074, tuple(bend), m=mat("st1", "pink", rough=0.25, coat=1))
    for i in range(4): capsule(tuple(bend + (tip - bend) * i / 4), tuple(bend + (tip - bend) * (i + 1) / 4), 0.072 if i % 2 else 0.0725, mat("st%d" % (i % 2), "pink" if i % 2 else "#ffffff", rough=0.25, coat=1))


def two():
    tumbler(fill=0.62, loc=(-0.50, 0.10, 0.02), rot=(0, -5, 0), k=1.0, name="a")
    tumbler("#ff6a5a", fill=0.62, loc=(0.50, -0.14, 0.02), rot=(0, 5, 0), k=1.0, name="b")


def full():
    with Collect() as c: beer()
    for m in bpy.data.materials:
        if m.name.startswith("mugb"):
            for o in c.objs:
                if o.data and o.data.materials and o.data.materials[0] == m: give(o, brew("brew", "#ff9a10"))
    group([o for o in c.objs if o.parent is None], (-0.12, 0, 0.04), (0, 0, -8), 1.28)


def everyone():
    for i, (col, x, y, t) in enumerate((("#ff9a10", -0.58, 0.05, 17), ("#ff5fa2", 0.58, 0.05, -17), ("#31b9ff", 0.0, -0.42, 0))):
        tumbler(col, fill=0.66, loc=(x, y, 0.02 if i == 2 else 0.10), rot=(9 if i == 2 else 0, t, 0), k=0.86, name="c%d" % i)
    for i, (x, z, col, s) in enumerate(((0, 1.52, "lemon", 1.5), (-0.42, 1.36, "pink", 1.0), (0.42, 1.38, "aqua", 1.0), (-0.80, 1.44, "lime", 0.7), (0.80, 1.46, "amber", 0.7))):
        shape([(p[0] * s, p[1] * s) for p in star(0.13, 0.06)], 0.05, 0.018, (x, -0.1, z), (78, i * 14, 0), mat("sp%d" % i, col, rough=0.22, coat=1, emit=0.7))


# ---------------------------------------------------------------- who, and which way
def pick():
    g = hand_glove("pink", fold=(0, 1, 2)); g.scale = (1.0, 0.92, 1.0); g.location = (-0.02, 0, 0.0); g.rotation_euler = (math.radians(-6), math.radians(10), math.radians(4))
    for a in (-44, -8, 30):
        p = Vector((0.40 + math.sin(math.radians(a)) * 0.34, -0.02, 1.36 + math.cos(math.radians(a)) * 0.34)); d = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a))))
        capsule(p, p + d * 0.14, 0.036, mat("ray", "lemon", rough=0.25, coat=1, emit=0.5))


def arrow(col, loc, flip=1):
    m = mat("ar" + col, col, rough=0.18, coat=1, sss=0.05)
    pts = [(0.0, 0.14), (0.18, 0.14), (0.18, 0.33), (0.52, 0.0), (0.18, -0.33), (0.18, -0.14), (0.0, -0.14)]
    o = shape([(x * flip, y) for x, y in pts][::flip], 0.26, 0.085, loc, (90, 0, 0), m)
    return o


def neighbors():
    dumpling((0, 0, 0.16), 0.70, arms="none", mood="wow", look=(0, 0.2))
    arrow("pink", (-0.50, 0, 0.62), -1); arrow("cyan", (0.50, 0, 0.62), 1)


# ---------------------------------------------------------------- what comes up
def safe():
    with Collect() as c: angel()
    group([o for o in c.objs if o.parent is None], (0, 0, 0.05), (0, 0, 0), 0.9)


def angel():
    dumpling((0, 0, 0.02), 1.0, arms="none", mood="happy")
    torus(0.40, 0.062, (0, 0.05, 1.56), (14, 0, 0), mat("halo", "#ffd24a", rough=0.15, metal=0.4, coat=1, emit=0.9))
    w = mat("wing", "#ffffff", rough=0.45, coat=0.3, sss=0.3)
    for s in (-1, 1):
        f = lambda X, Y, Z: smin(smin(sd_ell(X, Y, Z, (0.26, 0, 0.16), (0.36, 0.085, 0.17)), sd_ell(X, Y, Z, (0.22, 0, -0.04), (0.29, 0.08, 0.13)), 0.03), sd_ell(X, Y, Z, (0.15, 0, -0.20), (0.20, 0.075, 0.10)), 0.03)
        o = sdf_mesh(f, (-0.2, -0.2, -0.4), (0.75, 0.2, 0.45), 110, w, (s * 0.56, 0.16, 0.80), (0, 0, 0)); o.rotation_euler = (0, math.radians(-24), 0) if s > 0 else (0, math.radians(24), math.radians(180))


def heart(k, thick, m, loc, rot=(0, 0, 0)):
    """a soft heart, `k` from its middle to its side, facing -Y"""
    def f(X, Y, Z):
        O = np.zeros_like(X); a = sd_cap(X, O, Z, (0.40, 0, 0.30), (0, 0, -0.66), 0.50, 0.12); b = sd_cap(X, O, Z, (-0.40, 0, 0.30), (0, 0, -0.66), 0.50, 0.12)
        return smax(smin(a, b, 0.06), np.abs(Y) - thick / k, 0.26)
    o = sdf_mesh(f, (-1.15, -thick / k - 0.25, -1.1), (1.15, thick / k + 0.25, 1.05), 110, m, loc, rot); o.scale = (k,) * 3; return o


def soft_star(R, thick, m, loc, rot=(0, 0, 0), inner=0.56, r=0.13):
    """a five-pointed star with round points, facing -Y"""
    P = [(((1 - r) if i % 2 == 0 else inner * (1 - r)) * math.sin(math.pi * i / 5), ((1 - r) if i % 2 == 0 else inner * (1 - r)) * math.cos(math.pi * i / 5)) for i in range(10)]
    def f(X, Y, Z):
        d = np.full(X.shape, 1e9); side = np.ones(X.shape)
        for i in range(10):
            (x0, z0), (x1, z1) = P[i], P[i - 1]; ex, ez = x1 - x0, z1 - z0; wx, wz = X - x0, Z - z0
            h = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1); d = np.minimum(d, (wx - ex * h) ** 2 + (wz - ez * h) ** 2)
            a, b, c = Z >= z0, Z < z1, ex * wz > ez * wx; side = np.where((a & b & c) | (~a & ~b & ~c), -side, side)
        return smax(side * np.sqrt(d) - r, np.abs(Y) - thick / R, 0.22)
    o = sdf_mesh(f, (-1.1, -thick / R - 0.25, -1.1), (1.1, thick / R + 0.25, 1.1), 130, m, loc, rot); o.scale = (R,) * 3; return o


def truth():
    m = mat("bub", "pink", rough=0.18, coat=1.0, sss=0.12)
    def f(X, Y, Z):
        d = sd_box(X, Y, Z, (0, 0, 0.94), (0.86, 0.26, 0.60), 0.255); tail = sd_cap(X, Y, Z, (-0.34, 0, 0.46), (-0.58, -0.02, 0.06), 0.18, 0.035); return smin(d, tail, 0.10)
    with Collect() as c:
        sdf_mesh(f, (-1.05, -0.5, -0.1), (1.05, 0.5, 1.7), 140, m)
        heart(0.37, 0.13, mat("hrt", "#ffffff", rough=0.2, coat=1, sss=0.2, emit=0.12), (0, -0.25, 0.97))
    group(c.objs, (0, 0, 0), (-6, -5, 7))


def dare():
    b = mat("bomb", "#2a2352", rough=0.14, coat=1, sss=0)
    ball(0.66, (0, 0, 0.68), m=b, seg=64)
    face(0, -0.60, 0.66, 0.98, mood="squeeze", ink=mat("inkw", "#ffffff", rough=0.3, coat=1, emit=0.25))
    cyl(0.19, 0.17, (0.27, 0.02, 1.30), (0, 24, 0), 0.03, mat("neck", "#4a3f86", rough=0.2, coat=1))
    tube([(0.31, 0.02, 1.38), (0.40, 0.0, 1.58), (0.62, -0.02, 1.60), (0.74, -0.04, 1.46)], 0.042, mat("fuse", "#fff1d4", rough=0.6, coat=0.1), bez=True)
    shape(star(0.27, 0.12, 8), 0.05, 0.018, (0.78, -0.10, 1.44), (90, 12, 0), mat("sparkA", "#ff8c2e", rough=0.3, coat=1, emit=1.6))
    shape(star(0.15, 0.07, 8), 0.06, 0.018, (0.78, -0.15, 1.44), (90, 34, 0), mat("sparkB", "#fff27a", rough=0.3, coat=1, emit=2.4))


def again():
    m = mat("loop", "#ffd23f", rough=0.18, coat=1, sss=0.05); R = 0.60
    for s in (0, 180):
        a = [math.radians(s + t) for t in np.linspace(22, 158, 30)]
        tube([(R * math.cos(t), 0, 0.84 + R * math.sin(t)) for t in a], 0.118, m, res=4)
        e = math.radians(s + 12); p = Vector((R * math.cos(e), 0, 0.84 + R * math.sin(e)))
        d = Vector((math.sin(e), 0, -math.cos(e)))
        tip = p + d * 0.24; back = p - d * 0.10; n = Vector((math.cos(e), 0, math.sin(e)))
        tri = [tip, back + n * 0.27, back - n * 0.27]
        o = shape([(q.x, q.z) for q in tri][::-1], 0.25, 0.08, (0, 0, 0), (90, 0, 0), m)


# ---------------------------------------------------------------- things to do
def own():
    soft_star(0.96, 0.24, mat("own", "#ffc62e", rough=0.18, coat=1, sss=0.1), (0, 0, 0.86), (0, -5, 0))
    face(0, -0.245, 0.86, 0.80, mood="happy")


def sing():
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.155, 0.0), (0.18, 0.05), (0.235, 0.86), (0, 0.86)], 0.04), mat("mic", "pink", rough=0.22, coat=1))
        lathe(round_profile([(0, 0.85), (0.27, 0.85), (0.30, 0.93), (0.27, 1.01), (0, 1.01)], 0.03), mat("col", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0))
        ball(0.36, (0, 0, 1.24), m=mat("gr", "#d8d6f2", rough=0.28, metal=0.75, coat=0.6, sss=0))
        g = mat("gr2", "#8d88c4", rough=0.4, metal=0.6, sss=0)
        for k in range(6): torus(0.362, 0.0105, (0, 0, 1.24), (90, 0, k * 30), g, 72)
        for z in (-0.17, 0, 0.17): torus(math.sqrt(0.362 ** 2 - z * z), 0.0105, (0, 0, 1.24 + z), m=g, seg=72)
        box((0.07, 0.03, 0.17), (0, -0.215, 0.55), r=0.014, m=mat("sw", "lemon", rough=0.2, coat=1, emit=0.4))
    group(c.objs, (-0.24, 0, 0.10), (0, 24, 0), 1.0)
    n = mat("nt", "cyan", rough=0.2, coat=1)
    ball(0.13, (-0.72, -0.1, 0.92), (1.2, 0.8, 0.95), n); ball(0.13, (-0.34, -0.1, 1.02), (1.2, 0.8, 0.95), n)
    capsule((-0.60, -0.1, 0.94), (-0.60, -0.1, 1.44), 0.036, n); capsule((-0.22, -0.1, 1.04), (-0.22, -0.1, 1.54), 0.036, n); capsule((-0.60, -0.1, 1.44), (-0.22, -0.1, 1.54), 0.062, n)


def animal():
    dumpling((0, 0, 0.0), 1.0, tint="#ffb45e", arms="none", mood="smile", pip=False)
    m = mat("ear", "#ffb45e", rough=0.34, coat=0.55, sss=0.2); p = mat("earin", "#ff8fbe", rough=0.4, coat=0.4)
    for s in (-1, 1):
        f = lambda X, Y, Z: smin(sd_cap(X, Y, Z, (-0.10, 0, 0), (0, 0, 0.36), 0.13, 0.05), sd_cap(X, Y, Z, (0.10, 0, 0), (0, 0, 0.36), 0.13, 0.05), 0.08)
        sdf_mesh(f, (-0.35, -0.2, -0.2), (0.35, 0.2, 0.5), 80, m, (s * 0.35, 0.0, 1.06), (0, s * 17, 0))
        sdf_mesh(lambda X, Y, Z: f(X * 1.6, Y * 1.2, Z * 1.5), (-0.25, -0.2, -0.15), (0.25, 0.2, 0.4), 70, p, (s * 0.35, -0.085, 1.08), (0, s * 17, 0))
        for k in (-1, 0, 1): capsule((s * 0.44, -0.50, 0.46 + 0.06 * k), (s * 0.80, -0.50, 0.47 + 0.13 * k), 0.013, INK())
    ball(0.055, (0, -0.53, 0.50), (1.25, 0.6, 0.85), mat("nose", "#ff5f95", rough=0.3, coat=1))
    for k in (-1, 0, 1): capsule((k * 0.15, -0.44, 1.05), (k * 0.13, -0.50, 0.93), 0.03, mat("strp", "#e8863a", rough=0.5, coat=0.3))


def praise():
    w = mat("glove", "#fffdfa", rough=0.35, coat=0.55, sss=0.25)
    def f(X, Y, Z):
        d = sd_box(X, Y, Z, (0.06, 0, 0.74), (0.42, 0.24, 0.38), 0.17)
        for i in range(4): d = smin(d, sd_cap(X, Y, Z, (0.20, -0.20, 0.48 + 0.175 * i), (-0.16, -0.25, 0.48 + 0.175 * i), 0.108, 0.10), 0.035)
        return smin(d, sd_cap(X, Y, Z, (0.02, 0.0, 1.02), (-0.10, -0.03, 1.56), 0.155, 0.135), 0.09)
    with Collect() as c:
        sdf_mesh(f, (-0.6, -0.5, 0.2), (0.7, 0.4, 1.8), 130, w)
        with Collect() as k: lathe(round_profile([(0, 0.0), (0.34, 0.0), (0.37, 0.06), (0.35, 0.36), (0, 0.36)], 0.05), mat("cuff", "violet", rough=0.3, coat=0.9)); torus(0.345, 0.06, (0, 0, 0.36), m=mat("cuff2", "#ffffff", rough=0.3, coat=0.8))
        group(k.objs, (0.86, 0, 0.74), (0, -90, 0))
    group(c.objs, (-0.12, 0, 0.0), (0, -8, 6))
    for x, z, s, col in ((-0.78, 1.30, 1.3, "pink"), (0.52, 1.52, 0.95, "pink")): heart(0.15 * s, 0.07, mat("ph%d" % (x > 0), col, rough=0.2, coat=1), (x, -0.1, z), (0, -12 if x < 0 else 14, 0))


def squat():
    with Collect() as c:
        cyl(0.085, 1.0, (0, 0, 0), (0, 90, 0), 0.01, mat("bar", "#e6e4f8", rough=0.15, metal=0.85, coat=0.5, sss=0))
        for s in (-1, 1):
            cyl(0.50, 0.24, (s * 0.52, 0, 0), (0, 90, 0), 0.07, mat("wtA", "coral", rough=0.24, coat=1)); cyl(0.36, 0.20, (s * 0.74, 0, 0), (0, 90, 0), 0.06, mat("wtB", "#ff8f82", rough=0.24, coat=1)); cyl(0.12, 0.10, (s * 0.88, 0, 0), (0, 90, 0), 0.03, mat("end", "#e6e4f8", rough=0.15, metal=0.85, coat=0.5, sss=0))
    group(c.objs, (0, 0, 0.82), (0, -24, 22))


def mimic():
    dumpling((0, 0, 0.0), 1.0, arms="none", mood="none", pip=True)
    k = INK()
    for s in (-1, 1):
        torus(0.205, 0.042, (s * 0.265, -0.60, 0.70), (90, 0, 0), k); ball(0.072, (s * 0.265 + 0.03, -0.555, 0.69), (1, 0.45, 1.15), k)
        tube([(s * 0.12, -0.60, 1.02), (s * 0.28, -0.61, 1.09), (s * 0.45, -0.58, 1.02)], 0.05, k, bez=True)
        f = lambda X, Y, Z: smin(sd_cap(X, Y, Z, (0, 0, 0), (0.20, 0, 0.0), 0.105, 0.085), sd_cap(X, Y, Z, (0.20, 0, 0.0), (0.42, 0, 0.13), 0.085, 0.014), 0.04)
        o = sdf_mesh(f, (-0.2, -0.2, -0.25), (0.6, 0.2, 0.3), 90, k, (s * 0.03, -0.66, 0.36)); o.scale = (s, 1, 1)
    capsule((-0.07, -0.60, 0.72), (0.07, -0.60, 0.72), 0.034, k)
    ball(0.155, (0, -0.70, 0.55), (1, 1, 1.05), mat("nose2", "#ffb3a0", rough=0.35, coat=0.6, sss=0.3))


def joke():
    # 冷笑话: a cold one
    box((1.22, 1.06, 1.12), (0, 0, 0.60), (0, 0, 0), 0.24, mat("ice", "#7fd4ff", rough=0.06, coat=1, sss=0.3, trans=0.2, ior=1.31, emit=0.10), 12)
    face(0, -0.545, 0.60, 1.05, mood="happy")
    f = mat("snow", "#ffffff", rough=0.7, coat=0.1, sss=0.35)
    g = lambda X, Y, Z: np.minimum.reduce([sd_ell(X, Y, Z, c, s) for c, s in (((0, 0, 0), (0.56, 0.48, 0.16)), ((-0.34, -0.36, -0.06), (0.17, 0.15, 0.17)), ((0.06, -0.40, -0.04), (0.17, 0.14, 0.13)), ((0.40, -0.34, -0.09), (0.15, 0.15, 0.20)), ((-0.2, 0.05, 0.10), (0.26, 0.26, 0.14)), ((0.22, -0.05, 0.08), (0.24, 0.24, 0.12)))])
    sdf_mesh(lambda X, Y, Z: g(X, Y, Z), (-0.7, -0.65, -0.35), (0.7, 0.6, 0.35), 130, f, (0, 0, 1.17))
    tube([(0.57, -0.34, 1.0), (0.60, -0.36, 0.86)], 0.0001, f)


def dance():
    from models import freeze
    with Collect() as c: freeze()
    for o in list(c.objs):
        if o.data and o.data.materials and o.data.materials[0].name.startswith("ice"): bpy.data.objects.remove(o)
    left = [o for o in bpy.data.objects if o in c.objs and o.parent is None]
    group(left, (0, 0, -0.20), (0, 0, 0), 1.2)


def photo():
    b = mat("cam", "#ff6fae", rough=0.22, coat=1); d = INK(); s = mat("sil", "#ece9ff", rough=0.15, metal=0.8, coat=0.5, sss=0)
    with Collect() as c:
        box((1.56, 0.52, 1.0), (0, 0, 0.56), r=0.17, m=b, seg=10); box((1.57, 0.44, 0.36), (0, 0, 0.58), r=0.04, m=mat("band", "#ffffff", rough=0.3, coat=0.9))
        box((0.52, 0.42, 0.22), (0, 0, 1.12), r=0.08, m=b); cyl(0.42, 0.30, (0, -0.30, 0.56), (90, 0, 0), 0.05, s); cyl(0.33, 0.12, (0, -0.45, 0.56), (90, 0, 0), 0.03, d); ball(0.27, (0, -0.44, 0.56), (1, 0.42, 1), mat("lens", "#3b63ff", rough=0.03, coat=1, metal=0.3)); ball(0.055, (-0.09, -0.56, 0.66), (1, 0.4, 1), mat("gl2", "#ffffff", rough=0.1, emit=1.2))
        cyl(0.10, 0.12, (0.52, 0, 1.10), b=0.03, m=mat("shut", "lemon", rough=0.2, coat=1)); box((0.24, 0.05, 0.16), (-0.52, -0.25, 0.92), r=0.03, m=mat("fl", "#fff6cf", rough=0.2, coat=1, emit=1.0))
    group(c.objs, (0, 0, 0.12), (0, -6, 14))


# ---------------------------------------------------------------- the same slices at a table that doesn't drink
def me():
    """it's you: 骰子团子 caught, with a big mark over it"""
    dumpling((0, 0, 0.02), 0.98, arms="cheer", mood="wow")
    m = mat("bang", "#ff3f6e", rough=0.18, coat=1, emit=0.45)
    lathe(round_profile([(0, 0.0), (0.055, 0.0), (0.125, 0.36), (0, 0.40)], 0.05), m, 64, (0, -0.05, 1.42))
    ball(0.075, (0, -0.05, 1.30), m=m)


def crowd():
    """everyone at once: three of them, arms up"""
    dumpling((-0.50, 0.22, 0.10), 0.62, arms="cheer", mood="happy", tint="aqua")
    dumpling((0.50, 0.22, 0.10), 0.62, arms="cheer", mood="squeeze", tint="amber")
    dumpling((0, -0.30, 0.0), 0.80, arms="cheer", mood="happy")


def gift():
    """a present: a box, its lid, a ribbon round it and a fat bow"""
    red, gold = mat("paper", "#ff4d6d", rough=0.3, coat=0.8), mat("ribbon", "#ffcf4a", rough=0.18, coat=1, metal=0.25)
    with Collect() as c:
        box((1.16, 1.02, 0.86), (0, 0, 0.45), r=0.10, m=red)
        box((1.30, 1.16, 0.30), (0, 0, 0.98), r=0.09, m=red)
        for s, at in (((0.26, 1.055, 0.87), 0.45), ((0.27, 1.20, 0.315), 0.98)): box(s, (0, 0, at), r=0.05, m=gold)
        for s, at in (((1.195, 0.26, 0.87), 0.45), ((1.34, 0.27, 0.315), 0.98)): box(s, (0, 0, at), r=0.05, m=gold)
        for s in (-1, 1): tube([(0, -0.1, 1.18), (s * 0.30, -0.16, 1.58), (s * 0.56, -0.12, 1.42), (s * 0.44, -0.10, 1.20), (0, -0.1, 1.18)], 0.085, gold, bez=True)
        ball(0.13, (0, -0.14, 1.20), (1, 0.8, 0.9), gold)
    group(c.objs, (0, 0, 0.02), (0, 0, 20), 0.98)


# ---------------------------------------------------------------- the one before and the one after, and a few of the games (src/data/wheelPlays.ts)
def prev():
    dumpling((0.34, 0, 0.14), 0.74, arms="none", mood="wow", look=(-0.5, 0.1))
    g = arrow("pink", (-0.16, -0.05, 0.66), -1); g.scale = (1.3, 1.3, 1.0)


def next_():
    dumpling((-0.34, 0, 0.14), 0.74, arms="none", mood="wow", look=(0.5, 0.1))
    g = arrow("cyan", (0.16, -0.05, 0.66), 1); g.scale = (1.3, 1.3, 1.0)


def frog():
    """青蛙跳水: a green one of them, all eyes and mouth, on its way into the water"""
    g = "#63d66b"; skin = mat("frog", g, rough=0.34, coat=0.6, sss=0.2)
    dumpling((0, 0, 0.16), 0.92, tint=g, arms="none", mood="none", pip=False)
    for s in (-1, 1):
        ball(0.25, (s * 0.30, -0.10, 1.10), m=skin); ball(0.185, (s * 0.30, -0.22, 1.13), m=mat("fw", "#ffffff", rough=0.12, coat=1)); ball(0.098, (s * 0.285, -0.375, 1.13), (1, 0.55, 1.1), INK()); ball(0.03, (s * 0.285 + 0.035, -0.43, 1.18), m=mat("fg", "#ffffff", rough=0.1, emit=1.0))
        ball(0.085, (s * 0.37, -0.475, 0.60), (1.25, 0.3, 0.8), mat("fc", "#ff8fbe", rough=0.5))
        for k in (-1, 0, 1): ball(0.10, (s * 0.50 + k * 0.10, -0.42, 0.13), (0.8, 1.5, 0.62), skin)
    tube([(-0.25, -0.475, 0.72), (-0.10, -0.50, 0.615), (0.10, -0.50, 0.615), (0.25, -0.475, 0.72)], 0.030, INK(), bez=True)
    w = mat("splash", "#4fc6ff", rough=0.08, coat=1, emit=0.25)
    torus(0.80, 0.055, (0, -0.06, 0.06), m=w)
    for x, z, r in ((-0.92, 0.52, 0.085), (-0.78, 0.80, 0.055), (0.94, 0.56, 0.085), (0.80, 0.86, 0.055)): ball(r, (x, -0.1, z), (0.85, 0.85, 1.25), w)


def melon():
    """大小西瓜: a big one and a small one"""
    skin, dark, stem = mat("mel", "#57c85f", rough=0.25, coat=1, sss=0.1), mat("mld", "#14803f", rough=0.3, coat=0.9), mat("stem", "#8a6a3a", rough=0.6)
    def one(R, loc, mood):
        with Collect() as c:
            ball(R, (0, 0, R), (1, 1, 0.96), skin, 72)
            for k in range(8):
                a = math.radians(22.5 + 45 * k); pts = []
                for i in range(13):
                    t = math.radians(12 + 156 * i / 12); r = R * 1.004; w = 0.055 * math.sin(i * 2.1)
                    pts.append((r * math.sin(t) * math.cos(a + w), r * math.sin(t) * math.sin(a + w), R + r * 0.96 * math.cos(t)))
                tube(pts, R * 0.085, dark, res=6, radii=[0.25 + 0.75 * math.sin(math.pi * i / 12) for i in range(13)])
            tube([(0, 0, R * 1.94), (0.03 * R, 0, R * 2.10), (0.16 * R, -0.03, R * 2.20)], 0.05 * R + 0.012, stem, bez=True)
            face(0, -R * 1.02, R * 0.98, R * 1.15, mood=mood)
        group([o for o in c.objs if o.parent is None], loc)
    one(0.66, (-0.30, 0.16, 0.06), "happy"); one(0.36, (0.66, -0.34, 0.04), "wow")


def radish():
    """萝卜蹲: a white radish going down for it, leaves up"""
    skin, top = mat("rad", "#fbf7ff", rough=0.34, coat=0.6, sss=0.25), mat("radt", "#b7e36a", rough=0.4, coat=0.5, sss=0.2)
    f = lambda X, Y, Z: smin(sd_ell(X, Y, Z, (0, 0, 0.66), (0.60, 0.54, 0.56)), sd_cap(X, Y, Z, (0, 0, 0.40), (0, 0, 0.02), 0.34, 0.10), 0.16)
    sdf_mesh(f, (-0.8, -0.75, -0.2), (0.8, 0.75, 1.4), 130, skin)
    ball(0.40, (0, 0, 1.06), (1, 0.92, 0.42), top)
    leaf = mat("leaf", "#35c45a", rough=0.35, coat=0.7, sss=0.15)
    for a, k in ((-46, 0.84), (-15, 1.0), (17, 1.02), (48, 0.84)):
        g = lambda X, Y, Z: smin(sd_cap(X, Y, Z, (0, 0, 0), (0, 0, 0.30), 0.045, 0.06), sd_ell(X, Y, Z, (0, 0, 0.44), (0.155, 0.06, 0.24)), 0.07)
        o = sdf_mesh(g, (-0.3, -0.2, -0.1), (0.3, 0.2, 0.8), 80, leaf, (0.10 * math.sin(math.radians(a)), 0, 1.12), (0, a, 0)); o.scale = (k, k, k)
    face(0, -0.545, 0.72, 0.92, mood="squeeze")
    for s in (-1, 1):
        ball(0.16, (s * 0.30, -0.16, 0.05), (1.1, 1.35, 0.55), skin)
        tube([(s * 0.55, -0.05, 0.62), (s * 0.74, -0.30, 0.56), (s * 0.66, -0.56, 0.58)], 0.075, skin, bez=True)


def ghost():
    """隐身: nobody can see this one"""
    m = mat("gho", "#dfe6ff", rough=0.28, coat=0.8, sss=0.35, emit=0.12)
    def f(X, Y, Z):
        d = sd_cap(X, Y, Z, (0, 0, 0.90), (0, 0, 0.42), 0.55, 0.60)
        hem = 0.24 + 0.085 * np.cos(np.arctan2(Y, X) * 7)
        d = np.maximum(d, hem - Z)
        for s in (-1, 1): d = smin(d, sd_cap(X, Y, Z, (s * 0.50, -0.06, 0.78), (s * 0.84, -0.20, 1.02), 0.13, 0.10), 0.09)
        return d
    sdf_mesh(f, (-1.1, -0.9, 0.0), (1.1, 0.9, 1.7), 150, m, (0, 0, 0.05), (0, 6, 0))
    face(0.0, -0.575, 0.98, 1.0, mood="wow")
    for x, z, r in ((-0.86, 0.42, 0.05), (0.90, 0.50, 0.065), (0.74, 1.52, 0.05), (-0.72, 1.46, 0.07)): ball(r, (x, -0.1, z), m=mat("dust", "#b9c4ff", rough=0.2, coat=1, emit=0.8))


TOYS = dict(prev=prev, next=next_, frog=frog, melon=melon, radish=radish, ghost=ghost, me=me, crowd=crowd, gift=gift, sip=sip, two=two, full=full, pick=pick, neighbors=neighbors, all=everyone, safe=safe, truth=truth, dare=dare, again=again, star=own, sing=sing, animal=animal, praise=praise, squat=squat, mimic=mimic, joke=joke, dance=dance, photo=photo)


# ---------------------------------------------------------------- 骰子团子 on the hub
def host(arms, mood, look, tilt):
    dumpling((0, 0, 0), 1.0, arms=arms, mood=mood, look=look, rot=(tilt, 0, 0))


# up: seen from the flapper, face turned up to see where it stops. peek: it can't look
HOSTS = dict(up=dict(arms="cheer", mood="wow", look=(0, 1.0), tilt=-24), upshut=dict(arms="cheer", mood="squeeze", look=(0, 0.6), tilt=-24))


def draw(name, draft):
    px, samples = (180, 14) if draft else (720, 44)
    png = f"{OUT}/wheel-{name}.png"
    reset(); studio()
    if name in TOYS:
        with Collect() as c: TOYS[name]()
        group([o for o in c.objs if o.parent is None]); bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0); camera(18, 2.36, (0, 0, 0.82)); size = 320
    else:
        bounce(color="#8f86c8"); host(**HOSTS[name]); camera(38, 2.35, (0, 0, 0.62)); size = 640
    render(png, px, samples)
    if draft: return
    im = Image.open(png).convert("RGBA").resize((size, size), Image.LANCZOS)
    os.makedirs(ART, exist_ok=True); im.save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args
    os.makedirs(OUT, exist_ok=True)
    for name in [a for a in args if not a.startswith("--")] or [*TOYS, *HOSTS]:
        t = time.time(); draw(name, draft); print("drew", name, round(time.time() - t), "s", flush=True)
