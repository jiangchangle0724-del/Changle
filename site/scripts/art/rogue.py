"""流氓十三张's pictures (docs/ART.md): every card is a little scene 骰子团子 acts out, and everyone at the
table is a 团子 in their own colour, in a few moods.

    python rogue.py A 2 camera …      these cards (a rank, or a way's id)
    python rogue.py cards             all of them
    python rogue.py seats             everyone's 团子, 20 colours, every mood
    python rogue.py garden            the three gardens' own pictures
    python rogue.py crown             last deck's king's crown
    python rogue.py pass              the bathroom pass by itself (抢票)
    python rogue.py --draft K         small and quick, into scripts/art/out only

They go to site/public/art/v1/rogue/. A picture already live never changes in place (phones keep it a year):
a redrawn one goes in the next folder, and ROGUE_ART in src/games/rogueArt.ts says which."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from models import *

OUT, ART = os.path.join(HERE, "out", "rogue"), os.path.join(HERE, "../../public/art/v1/rogue")
R = math.radians

# ---------------------------------------------------------------- the actor
def skin(color="#fbf8ff"): return mat("skin" + color, color, rough=0.34, coat=0.55, sss=0.22)


def face2(k=1.0, mood="smile", look=(0, 0), blush=1.0, ink=None, y=-0.50, z=0.60):
    """the kit's face with more to say. Eyes: smile wow blink happy squeeze dizzy, and here wink, shades (none drawn),
    googly (white eyes: `look` is where each pupil points, ((x, z), (x, z)), or one for both), tipsy (half shut), stare"""
    ink = ink or mat("ink", "ink", rough=0.25, coat=1.0, sss=0)
    eyes, _, mouth = mood.partition("+")
    mouth = mouth or {"wow": "o", "dizzy": "wavy", "happy": "laugh", "googly": "smile", "stare": "o", "tipsy": "smirk"}.get(eyes, "smile")
    both = look if isinstance(look[0], (tuple, list)) else (look, look)
    glint = lambda: mat("glint", "white", rough=0.1, emit=0.6)
    for i, sx in enumerate((-1, 1)):
        lx, lz = both[i][0] * 0.055 * k, both[i][1] * 0.05 * k
        ex, ez = sx * 0.25 * k + (lx if eyes != "googly" else 0), z + (lz if eyes != "googly" else 0)
        kind = eyes
        if eyes == "wink": kind = "smile" if sx < 0 else "happy"
        if kind in ("smile", "wow", "stare"):
            r = 0.085 * k * {"wow": 1.12, "stare": 1.3}.get(kind, 1)
            ball(r, (ex, y, ez), (1, 0.45, 1.18), ink); ball(0.030 * k, (ex - 0.025 * k + lx * 0.3, y - 0.036 * k, ez + 0.04 * k), (1, 0.6, 1), glint())
        elif kind == "blink": tube([(ex - 0.085 * k, y - 0.01, ez), (ex, y - 0.012, ez - 0.022 * k), (ex + 0.085 * k, y - 0.01, ez)], 0.020 * k, ink, bez=True)
        elif kind == "happy": tube([(ex - 0.085 * k, y - 0.01, ez - 0.03 * k), (ex, y - 0.012, ez + 0.055 * k), (ex + 0.085 * k, y - 0.01, ez - 0.03 * k)], 0.023 * k, ink, bez=True)
        elif kind == "squeeze": tube([(ex + sx * 0.07 * k, y - 0.01, ez + 0.065 * k), (ex - sx * 0.05 * k, y - 0.012, ez), (ex + sx * 0.07 * k, y - 0.01, ez - 0.065 * k)], 0.022 * k, ink)
        elif kind == "dizzy": tube([(ex + (0.012 + 0.0125 * t) * k * math.cos(t * sx), y - 0.012, ez + (0.012 + 0.0125 * t) * k * math.sin(t * sx)) for t in [j * 0.35 for j in range(21)]], 0.013 * k, ink)
        elif kind == "tipsy":
            shape([(0.095 * k * math.cos(R(t)), 0.085 * k * math.sin(R(t))) for t in range(180, 361, 12)], 0.05 * k, 0.012 * k, (ex, y - 0.004, ez + 0.01 * k), (90, 0, 0), ink)
            capsule((ex - 0.105 * k, y - 0.02, ez + 0.018 * k), (ex + 0.105 * k, y - 0.02, ez + 0.018 * k), 0.017 * k, ink); ball(0.020 * k, (ex - 0.02 * k, y - 0.036 * k, ez - 0.018 * k), (1, 0.6, 1), glint())
        elif kind == "googly":
            w = (0.135, 0.105)[i] * k if blush == 9 else 0.125 * k
            ball(w, (ex, y + 0.01, ez), (1, 0.55, 1.05), mat("eyew", "white", rough=0.12, coat=1, sss=0.05)); ball(w * 0.52, (ex + lx * 1.1, y - w * 0.42, ez + lz * 1.1), (1, 0.4, 1), ink); ball(w * 0.17, (ex + lx * 1.1 - w * 0.16, y - w * 0.60, ez + lz * 1.1 + w * 0.18), (1, 0.6, 1), glint())
        c = {"tipsy": 1.25, "dizzy": 1.4}.get(eyes, 1.0)
        ball(0.10 * k, (sx * 0.42 * k + lx * 0.5, y + 0.02 * k, z - 0.17 * k + lz * 0.5), (1.15 * c, 0.28, 0.66 * c), mat("cheek" + str(c), "#ff9cc5" if c == 1 else "#ff6f9c", rough=0.5, coat=0.2))
    lx, lz = (both[0][0] + both[1][0]) / 2 * 0.055 * k, (both[0][1] + both[1][1]) / 2 * 0.05 * k
    if eyes == "googly": lx = lz = 0
    mx, mz = lx * 0.8, z + lz * 0.8
    tongue = lambda: mat("tongue", "#ff5c8d", rough=0.3, coat=0.8)
    if mouth == "o": ball(0.062 * k, (mx, y - 0.002, mz - 0.17 * k), (1, 0.35, 1.2), ink)
    elif mouth == "sip": ball(0.040 * k, (mx, y - 0.004, mz - 0.16 * k), (1, 0.5, 1), ink)
    elif mouth == "wavy": tube([(mx + t * 0.14 * k, y - 0.008, mz - 0.16 * k + 0.022 * k * math.sin(t * 6.3)) for t in np.linspace(-1, 1, 15)], 0.020 * k, ink)
    elif mouth == "flat": capsule((mx - 0.075 * k, y - 0.006, mz - 0.155 * k), (mx + 0.075 * k, y - 0.006, mz - 0.155 * k), 0.020 * k, ink)
    elif mouth == "smirk": tube([(mx - 0.09 * k, y - 0.006, mz - 0.165 * k), (mx + 0.02 * k, y - 0.008, mz - 0.185 * k), (mx + 0.12 * k, y - 0.004, mz - 0.115 * k)], 0.021 * k, ink, bez=True)
    elif mouth in ("laugh", "shout"):
        w, h = (0.125, 0.13) if mouth == "laugh" else (0.16, 0.20)
        if mouth == "laugh": pts = [(w * k * math.cos(R(t)), h * k * math.sin(R(t))) for t in range(180, 361, 12)]
        else: pts = [(w * k * math.cos(R(t)), h * k * math.sin(R(t)) * (1 if math.sin(R(t)) < 0 else 0.45)) for t in range(0, 360, 12)]
        shape(pts, 0.05 * k, 0.012 * k, (mx, y - 0.010, mz - 0.115 * k), (90, 0, 0), ink); ball(0.062 * k * (1.35 if mouth == "shout" else 1), (mx, y - 0.028 * k, mz - (0.198 if mouth == "laugh" else 0.245) * k), (1, 0.25, 0.62), tongue())
    elif mouth == "tongue":
        tube([(mx + 0.11 * k * math.cos(R(a)), y - 0.005, mz - 0.10 * k + 0.09 * k * math.sin(R(a))) for a in range(200, 341, 14)], 0.021 * k, ink); ball(0.058 * k, (mx + 0.05 * k, y - 0.03 * k, mz - 0.215 * k), (0.9, 0.45, 1.25), tongue())
    elif mouth == "smile": tube([(mx + 0.11 * k * math.cos(R(a)), y - 0.005, mz - 0.10 * k + 0.09 * k * math.sin(R(a))) for a in range(200, 341, 14)], 0.021 * k, ink)


def doll(loc=(0, 0, 0), k=1.0, color="#fbf8ff", rot=(0, 0, 0), arms=(), mood="smile", look=(0, 0), pip="pink", feet=((-0.26, -0.10, 0.06), (0.26, -0.10, 0.06)), shoes=None, extra=None, blush=1.0):
    """骰子团子 acting: `arms`, each a bent tube of points; `extra()` makes more things that move with it (hats)"""
    with Collect() as c:
        s = skin(color); box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=s, seg=14)
        face2(1.0, mood, look, blush)
        if pip: ball(0.075, (0, -0.505, 0.93), (1, 0.35, 1), mat("pip" + pip, pip, rough=0.3, coat=1))
        for a in arms: tube([tuple(p) for p in a], 0.085, s, bez=True)
        for f in feet: ball(0.15, f, (1, 1.25, 0.55), mat("shoe", shoes, rough=0.3, coat=0.8) if shoes else s)
        if extra: extra()
    return group([o for o in c.objs if o.parent is None], loc, rot, k)


# ---------------------------------------------------------------- props
GOLD = lambda: mat("gold", "gold", rough=0.18, metal=0.88, coat=0.6, sss=0)


def put(fn, loc=(0, 0, 0), rot=(0, 0, 0), k=1.0):
    """whatever `fn` makes, as one thing, moved"""
    with Collect() as c: fn()
    return group([o for o in c.objs if o.parent is None], loc, rot, k)


def heart(k=0.2, col="pink", loc=(0, 0, 0), rot=(0, 0, 0)):
    def f(X, Y, Z):
        lobes = smin(sd_cap(X, Y, Z, (-0.44, 0, 0.36), (0, 0, -0.62), 0.50, 0.10), sd_cap(X, Y, Z, (0.44, 0, 0.36), (0, 0, -0.62), 0.50, 0.10), 0.06)
        return smax(lobes, np.abs(Y) - 0.40, 0.30)
    o = sdf_mesh(f, (-1.1, -0.55, -1.0), (1.1, 0.55, 1.05), 130, mat("heart" + col, col, rough=0.16, coat=1, sss=0.12), loc, rot); o.scale = (k,) * 3; return o


def shades(col="ink"):
    m = mat("shd", col, rough=0.05, coat=1.0, sss=0, spec=0.9)
    for s in (-1, 1): shape([(p[0] * 1.0, p[1]) for p in rrect(0.36, 0.25, 0.10)], 0.07, 0.03, (s * 0.235, -0.545, 0.66), (90, 0, 0), m)
    capsule((-0.09, -0.56, 0.70), (0.09, -0.56, 0.70), 0.028, m)
    for s in (-1, 1): capsule((s * 0.40, -0.54, 0.72), (s * 0.60, -0.10, 0.74), 0.026, m)
    for s in (-1, 1): capsule((s * 0.235 - 0.10, -0.587, 0.715), (s * 0.235 - 0.02, -0.587, 0.74), 0.012, mat("shg", "#ffffff", rough=0.1, emit=1.2))


def pointing_hand(col="#ffd23f"):
    """a small fist with one long finger out along -Y, the thumb up"""
    w = mat("ph" + col, col, rough=0.32, coat=0.7, sss=0.15)
    def f(X, Y, Z):
        d = sd_ell(X, Y, Z, (0, 0.03, -0.02), (0.235, 0.225, 0.215)); d = smin(d, sd_cap(X, Y, Z, (0.07, -0.10, 0.06), (0.05, -0.72, 0.09), 0.092, 0.080), 0.035)
        for i, x in enumerate((-0.07, 0.05, 0.16)): d = smin(d, sd_cap(X, Y, Z, (x, -0.14, -0.16 + 0.02 * i), (x, -0.215, -0.06 + 0.02 * i), 0.072), 0.018)
        return smin(d, sd_cap(X, Y, Z, (-0.14, 0.0, 0.10), (-0.17, -0.13, 0.33), 0.078, 0.070), 0.035)
    return sdf_mesh(f, (-0.42, -0.95, -0.40), (0.42, 0.36, 0.48), 150, w)


def crown(k=1.0): return put(king, k=k)


def camera_prop():
    dk = mat("camb", "#2a2358", rough=0.28, coat=0.95); band = mat("camr", "aqua", rough=0.3, coat=0.9); met = mat("camm", "#efeaff", rough=0.14, metal=0.85, coat=0.5, sss=0)
    box((0.92, 0.34, 0.58), (0, 0, 0), r=0.10, m=dk, seg=8); box((0.935, 0.30, 0.17), (0, -0.012, -0.03), r=0.05, m=band)
    box((0.34, 0.26, 0.14), (0.02, 0, 0.33), r=0.05, m=dk); box((0.20, 0.06, 0.085), (0.02, -0.12, 0.335), r=0.02, m=mat("flash", "#fffbe8", rough=0.1, emit=2.4))
    cyl(0.075, 0.07, (0.33, 0, 0.31), b=0.02, m=mat("btn", "#ff4d6d", rough=0.2, coat=1))
    cyl(0.255, 0.20, (0, -0.22, 0), (90, 0, 0), 0.03, met); cyl(0.215, 0.24, (0, -0.24, 0), (90, 0, 0), 0.02, dk)
    ball(0.185, (0, -0.30, 0), (1, 0.45, 1), mat("lens", "#3b2bb8", rough=0.02, coat=1.0, sss=0, spec=1.0)); ball(0.045, (-0.075, -0.385, 0.08), (1, 0.4, 1), mat("lg", "white", rough=0.1, emit=1.5)); ball(0.022, (0.06, -0.385, -0.06), (1, 0.4, 1), mat("lg", "white", rough=0.1, emit=1.5))


def burst(r0, r1, n, col, loc, w=0.034, rot=0, emit=1.6):
    m = mat("burst" + col, col, rough=0.2, coat=1, emit=emit)
    for i in range(n):
        a = 2 * math.pi * i / n + rot; d = Vector((math.cos(a), 0, math.sin(a))); long = r1 if i % 2 == 0 else r0 + (r1 - r0) * 0.6
        capsule(Vector(loc) + d * r0, Vector(loc) + d * long, w, m)


# ---------------------------------------------------------------- the cards: name -> (scene, how it is looked at)
SCENES = {}
def scene(name, **view):
    def keep(fn): SCENES[name] = (fn, view); return fn
    return keep


def stein(k=1.0, loc=(0, 0, 0), rot=(0, 0, 0), fill=0.86, foam=True, side=1):
    """a beer mug: thick glass, amber beer, a head of foam"""
    def make():
        g = mat("stg", "#ffe9b0", rough=0.05, coat=0.6, sss=0, alpha=0.10); b = mat("stb", "#ffab00", rough=0.4, coat=0, sss=0, emit=0.30, spec=0.2); f = mat("stf", "#fffaf0", rough=0.5, coat=0.2, sss=0.3)
        lathe(round_profile([(0, 0.02), (0.44, 0.02), (0.46, 0.08), (0.44, 1.0), (0.395, 1.0), (0.405, 0.12), (0, 0.12)], 0.03), g, 96); lathe(round_profile([(0, 0.13), (0.392, 0.13), (0.386, fill), (0, fill)], 0.02), b, 96)
        tube([(side * 0.42, 0, 0.80), (side * 0.74, 0, 0.80), (side * 0.76, 0, 0.28), (side * 0.42, 0, 0.26)], 0.062, mat("sth", "#ffd98a", rough=0.10, coat=1, sss=0.1), bez=True)
        rs = random.Random(2)
        for i in range(7): ball(0.024, (0.40 * math.cos(-1.9 + i * 0.2), 0.40 * math.sin(-1.9 + i * 0.2), 0.24 + 0.07 * ((i * 5) % 7)), m=mat("stbub", "#fff0c4", rough=0.1, coat=1, emit=0.6), seg=14)
        if foam:
            for i in range(15): a = i * 2.39996; r = 0.36 * math.sqrt(i / 15); ball(0.15 + 0.03 * rs.random(), (r * math.cos(a), r * math.sin(a), fill + 0.12 + 0.13 * (1 - r / 0.4) + 0.03 * rs.random()), m=f, seg=28)
            ball(0.12, (-0.30, -0.36, fill + 0.06), (0.8, 0.8, 1.5), f, 28)
    return put(make, loc, rot, k)


@scene("point", pitch=8, lens=30, width=2.75, target=(0.10, 0, 0.66))
def point():
    """A 指定: shades on, one big glove pointing straight out of the card at whoever is looking"""
    doll((-0.16, 0.30, 0), 1.0, arms=[[(0.52, -0.08, 0.50), (0.86, -0.06, 0.48), (1.02, -0.36, 0.58)], [(-0.55, -0.02, 0.50), (-0.84, -0.06, 0.56), (-0.62, -0.38, 0.30)]], mood="shades+smirk", extra=shades)
    h = pointing_hand("#ffd23f"); h.location = (0.80, -0.58, 0.64); h.rotation_euler = (R(13), R(-8), R(-52)); h.scale = (1.22,) * 3
    cyl(0.23, 0.17, (0.96, -0.41, 0.60), (76, 0, -52), 0.05, mat("pcuff", "#ffffff", rough=0.3, coat=0.9))


def bow(col="#ff4d8d"):
    m = mat("bow" + col, col, rough=0.28, coat=0.9, sss=0.1)
    for s in (-1, 1): sdf_mesh(lambda X, Y, Z: smax(np.hypot(X * 0.9, Z) - 0.26 * np.clip(X / 0.34 + 0.25, 0.15, 1), np.abs(Y) - 0.10 * np.clip(X / 0.3 + 0.4, 0.4, 1), 0.05), (-0.05, -0.2, -0.34), (0.42, 0.2, 0.34), 80, m).rotation_euler = (0, 0 if s > 0 else R(180), 0)
    ball(0.085, (0, -0.02, 0), (1, 1, 1.1), m)


@scene("buddy", pitch=8, lens=44, width=2.95, target=(0, 0, 1.0))
def buddy():
    """2 陪酒: a wink, a bow, the glass held up over its head in both hands, hearts"""
    doll((0, 0.14, 0), 1.0, arms=[[(-0.55, -0.02, 0.66), (-0.88, -0.10, 0.98), (-0.42, -0.14, 1.40)], [(0.55, -0.02, 0.66), (0.88, -0.10, 0.98), (0.42, -0.14, 1.40)]], mood="wink+laugh")
    put(lambda: bow(), (0.0, -0.44, 0.14), (0, 0, 0), 0.72)
    stein(0.74, (0.0, 0.02, 1.20), (0, 7, 0))
    heart(0.15, "#ff3d7f", (-0.98, -0.30, 1.52), (0, -14, 0)); heart(0.10, "#ff6fa3", (-1.10, -0.20, 1.08), (0, 12, 0)); heart(0.13, "#ff3d7f", (1.02, -0.25, 1.30), (0, 16, 0)); heart(0.08, "#ff6fa3", (0.88, -0.25, 1.74), (0, -8, 0))


def berry():
    red = mat("berry", "#ff2f4f", rough=0.22, coat=1, sss=0.12)
    sdf_mesh(lambda X, Y, Z: np.sqrt(X ** 2 + Y ** 2 + (Z * 0.86) ** 2) - (0.33 + 0.13 * np.clip(Z, -0.4, 0.3)), (-0.5, -0.5, -0.5), (0.5, 0.5, 0.5), 90, red)
    for i in range(22):
        z = -0.28 + 0.028 * i; a = i * 2.39996; r = math.sqrt(max(0.0, (0.33 + 0.13 * max(-0.4, min(0.3, z))) ** 2 - (z * 0.86) ** 2)); ball(0.024, (r * math.cos(a), r * math.sin(a), z), (1, 1, 1.4), mat("seed", "#ffe27a", rough=0.4), 14)
    for i in range(6): a = i * math.pi / 3; ball(0.13, (0.15 * math.cos(a), 0.15 * math.sin(a), 0.38), (1.3 if i % 3 == 0 else 0.9, 0.9, 0.22), mat("calyx", "#35c456", rough=0.35, coat=0.7), 24)
    capsule((0, 0, 0.38), (0.05, 0, 0.52), 0.030, mat("calyx", "#35c456", rough=0.35, coat=0.7))


def carrot():
    skin = mat("carrot", "#ff8a1f", rough=0.32, coat=0.8, sss=0.1)
    out = lambda z: 0.215 * (math.sin(min(1.0, z / 0.74) * math.pi / 2) ** 0.62) * (1.0 if z < 0.74 else math.sqrt(max(0.0, 1 - ((z - 0.74) / 0.185) ** 2)))
    zs = [0.9 * (1 - math.cos(math.pi * i / 40)) / 2 for i in range(41)]
    lathe([(0, 0)] + [(max(0.012, out(z)), z) for z in zs[1:-1]] + [(0, 0.905)], skin)
    for z, a in ((0.36, -1.9), (0.53, -1.15), (0.67, -2.0)): tube([((out(z) + 0.001) * math.cos(a + t), (out(z) + 0.001) * math.sin(a + t), z) for t in np.linspace(0, 0.62, 7)], 0.009, mat("cline", "#d8620a", rough=0.6, coat=0))
    for i in range(5): a = i * 1.26; tube([(0, 0, 0.86), (0.07 * math.cos(a), 0.07 * math.sin(a), 1.08), (0.17 * math.cos(a), 0.17 * math.sin(a), 1.24)], 0.034, mat("top", "#35c456", rough=0.35, coat=0.7), bez=True)


def elephant():
    el = mat("ele", "#8fb4ff", rough=0.32, coat=0.7, sss=0.12)
    ball(0.30, (0, 0.10, 0.34), (1.0, 1.15, 0.92), el)
    for x in (-0.15, 0.15):
        for y in (-0.08, 0.28): cyl(0.092, 0.22, (x, y, 0.11), b=0.03, m=el)
    ball(0.23, (0, -0.22, 0.52), m=el); tube([(0, -0.40, 0.48), (0, -0.56, 0.36), (0.04, -0.60, 0.22), (0.12, -0.66, 0.24)], 0.062, el, bez=True, radii=[1.15, 1.0, 0.85, 0.75])
    for s in (-1, 1): ball(0.19, (s * 0.27, -0.14, 0.55), (0.95, 0.30, 1.05), el); ball(0.12, (s * 0.28, -0.195, 0.55), (0.95, 0.2, 1.05), mat("eari", "#ffb3cf", rough=0.4, coat=0.4)); ball(0.030, (s * 0.10, -0.425, 0.57), (1, 0.6, 1.2), INK(), 18)


@scene("gardens", pitch=11, lens=44, width=3.0, target=(0.04, 0, 0.78))
def gardens():
    """3 逛三园: a straw hat among a strawberry, a carrot and a small elephant"""
    straw = mat("straw", "#ffd98a", rough=0.75, coat=0.05, sss=0.05)
    def hat():
        lathe(round_profile([(0, 0.30), (0.30, 0.28), (0.40, 0.04), (0.78, -0.02), (0.80, 0.02), (0.42, 0.10), (0.32, 0.34), (0, 0.36)], 0.05), straw); torus(0.395, 0.045, (0, 0, 0.10), m=mat("hatb", "#ff4d6d", rough=0.4, coat=0.5))
        for r in (0.52, 0.62, 0.72): torus(r, 0.012, (0, 0, 0.075 - 0.09 * (r - 0.42)), m=mat("strawl", "#eab85a", rough=0.8, coat=0))
    doll((0.02, 0.30, 0), 1.0, arms=[[(-0.55, -0.02, 0.60), (-0.86, -0.12, 0.80), (-0.92, -0.14, 1.10)], [(0.55, -0.02, 0.60), (0.84, -0.14, 0.74), (0.96, -0.18, 1.02)]], mood="happy", extra=lambda: put(hat, (0, 0.02, 1.06), (-10, 5, 0)))
    put(berry, (-0.80, -0.44, 0.33), (-14, 12, 0), 0.95)
    put(carrot, (0.78, 0.02, 0.05), (4, 18, 0), 0.98)
    put(elephant, (0.46, -0.86, 0.0), (0, 0, -16), 0.80)


@scene("grab", pitch=9, lens=42, width=2.9, target=(0, 0, 0.86))
def grab():
    """4 抢数字: three of them jumping for the same gold number"""
    n = text("2", 1.0, 0.13, (0, 0, 0), m=mat("num", "#ff3d7f", rough=0.18, coat=1, sss=0.05), face=UNB, b=0.045); n.location = (0.02, -0.02, 1.36); n.rotation_euler = (R(82), R(6), R(-6))
    up = [[(0.52, -0.05, 0.72), (0.70, -0.06, 0.98), (0.58, -0.08, 1.30)], [(-0.52, -0.05, 0.72), (-0.70, -0.06, 0.98), (-0.58, -0.08, 1.30)]]
    one = [[(0.52, -0.05, 0.72), (0.66, -0.06, 1.00), (0.46, -0.08, 1.34)], [(-0.55, -0.02, 0.62), (-0.80, -0.04, 0.60), (-0.98, -0.05, 0.76)]]
    doll((-0.82, 0.02, 0.18), 0.72, "#ff7fb4", (0, 16, 8), one, "wow+shout", (0.8, 0.9), "white")
    doll((0.84, 0.06, 0.28), 0.72, "#4cc3ff", (0, -18, -8), [[(-p[0], p[1], p[2]) for p in a] for a in one], "squeeze+laugh", (0, 0), "white")
    doll((0.02, -0.46, 0.02), 0.74, "#7be36b", (-6, 0, 0), up, "wow+laugh", (0, 1.0), "white")


@scene("camera", pitch=8, lens=44, width=2.75, target=(0.04, 0, 0.78))
def camera_card():
    """5 照相机: one eye behind the camera, the flash going"""
    doll((-0.20, 0.20, 0), 1.0, arms=[[(-0.55, -0.04, 0.46), (-0.74, -0.52, 0.30), (-0.16, -0.78, 0.34)], [(0.55, -0.02, 0.60), (0.96, -0.30, 0.66), (0.86, -0.66, 0.82)]], mood="wink+tongue", look=(-0.2, 0.1))
    put(camera_prop, (0.36, -0.66, 0.66), (0, -7, -6), 0.92)
    burst(0.15, 0.36, 12, "#fff3b0", (0.40, -0.80, 1.16), 0.026, 0.1, 2.0)


@scene("nose", pitch=8, lens=44, width=2.5, target=(0, 0, 0.74))
def nose():
    """6 摸鼻子: a clown's nose, a finger on it, both eyes on the finger"""
    def hair():
        for s in (-1, 1):
            for i, (x, z, r) in enumerate(((0.60, 0.98, 0.17), (0.70, 0.80, 0.16), (0.52, 1.13, 0.15), (0.78, 0.97, 0.13), (0.66, 0.66, 0.12))): ball(r, (s * x, 0.05 + 0.04 * (i % 2), z), m=mat("hair%d" % (i % 3), ["#ff4d8d", "#ffd23f", "#31b9ff"][i % 3], rough=0.5, coat=0.3, sss=0.15), seg=28)
        def hat(): lathe(round_profile([(0, 0.52), (0.03, 0.52), (0.25, 0.0), (0, 0.0)], 0.03), mat("cone", "#8c5bff", rough=0.3, coat=0.9)); ball(0.085, (0, 0, 0.54), m=mat("pom", "#ffd23f", rough=0.6, coat=0.1)); [ball(0.045, (0.17 * math.cos(a), 0.17 * math.sin(a), 0.16 + 0.12 * (i % 2)), m=mat("dot", "white", rough=0.4)) for i, a in enumerate((-2.2, -1.5, -0.8))]
        put(hat, (0.10, 0.04, 1.10), (0, 12, 0), 0.95)
    doll((0, 0.12, 0), 1.06, arms=[[(0.55, -0.06, 0.48), (0.76, -0.56, 0.40), (0.16, -0.76, 0.44)], [(-0.55, -0.02, 0.56), (-0.80, -0.10, 0.50), (-0.90, -0.14, 0.74)]], mood="googly+o", look=((1.0, -0.8), (-1.0, -0.8)), pip="", extra=hair)
    ball(0.165, (0, -0.50, 0.52), m=mat("clown", "#ff2f3f", rough=0.12, coat=1, sss=0.1))


@scene("sevens", pitch=9, lens=44, width=2.8, target=(0, 0, 0.96))
def sevens():
    """7 逢七过: a giant 7, and both hands over the mouth"""
    t = text("7", 2.05, 0.16, (0, 0, 0), m=mat("seven", "#ffd23f", rough=0.22, coat=1.0, sss=0.05), face=UNB, b=0.05); t.location = (0.16, 0.66, 1.20); t.rotation_euler = (R(88), R(7), R(-4))
    doll((-0.16, -0.10, 0), 0.94, arms=[[(-0.55, -0.08, 0.40), (-0.62, -0.60, 0.30), (-0.10, -0.66, 0.44)], [(0.55, -0.08, 0.40), (0.62, -0.62, 0.28), (0.08, -0.70, 0.41)]], mood="stare+none", look=(0.5, 0.7))
    ball(0.075, (-0.80, -0.35, 1.02), (0.8, 0.8, 1.25), mat("sweat", "#8fe3ff", rough=0.05, coat=1, trans=0.2)); ball(0.05, (-0.92, -0.30, 0.80), (0.8, 0.8, 1.25), mat("sweat", "#8fe3ff", rough=0.05, coat=1, trans=0.2))


def throne(x=0.0, roll_at=(-0.98, -0.34, 0)):
    """a toilet fit for a king: the tank, the bowl, the pink seat; and the roll beside it"""
    ce = mat("ceram", "#bfe6ff", rough=0.12, coat=1.0, sss=0.1); seat = mat("seat", "#ff7fb4", rough=0.25, coat=0.95)
    box((1.42, 0.34, 0.92), (x, 0.62, 1.12), r=0.12, m=ce); box((1.52, 0.42, 0.12), (x, 0.62, 1.62), r=0.055, m=ce); capsule((x - 0.62, 0.42, 1.44), (x - 0.46, 0.38, 1.40), 0.04, GOLD())
    lathe(round_profile([(0, 0.0), (0.34, 0.0), (0.36, 0.08), (0.28, 0.24), (0.46, 0.50), (0.58, 0.62), (0, 0.62)], 0.05), ce, loc=(x, 0.02, 0)).scale = (1, 1.12, 1)
    o = torus(0.47, 0.085, (x, 0.02, 0.64), m=seat); o.scale = (1.05, 1.16, 0.8)
    def roll(): cyl(0.19, 0.30, (0, 0, 0.15), b=0.03, m=mat("tp", "#fffdf8", rough=0.8, coat=0)); cyl(0.075, 0.31, (0, 0, 0.155), b=0.01, m=mat("tpc", "#d9b38c", rough=0.8, coat=0)); box((0.02, 0.22, 0.26), (0.185, -0.10, 0.13), r=0.008, m=mat("tp", "#fffdf8", rough=0.8, coat=0))
    put(roll, roll_at, (0, 0, -30), 1.0)


def wc_ticket(loc=(0, 0, 0), lean=-14, k=0.50):
    """the one bathroom pass, its face towards the eye, leaning over by `lean`"""
    tk = put(ticket, loc, (0, 0, 0), k); tk.rotation_euler = (Matrix.Rotation(R(6), 4, "Z") @ Matrix.Rotation(R(84), 4, "X") @ Matrix.Rotation(R(lean), 4, "Z")).to_euler()
    w = text("WC", 0.20, 0.010, (0, 0, 0), m=mat("wct", "#17142e", rough=0.3), face=UNB, b=0.002); w.matrix_world = tk.matrix_basis @ Matrix.Translation((-0.20, 0.0, 0.075)) @ Matrix.Diagonal((1.6, 1.6, 1.6, 1))


@scene("wc", pitch=12, lens=44, width=3.0, target=(0.02, 0, 1.06))
def wc():
    """8 WC 票: on the throne, the only ticket held high"""
    throne()
    doll((0, -0.02, 0.60), 0.90, arms=[[(0.55, -0.02, 0.66), (0.84, -0.06, 0.90), (0.80, -0.08, 1.26)], [(-0.55, -0.04, 0.50), (-0.74, -0.34, 0.36), (-0.50, -0.58, 0.24)]], mood="blink+smile", feet=((-0.26, -0.50, -0.02), (0.26, -0.50, -0.02)))
    wc_ticket((0.80, -0.14, 1.96))


@scene("me", pitch=9, lens=44, width=2.6, target=(0.02, 0, 0.78))
def me():
    """9 自己喝: arms round a tall glass, eyes shut, a straw"""
    g = mat("stg", "#ffe9b0", rough=0.05, coat=0.6, sss=0, alpha=0.10); b = mat("stb", "#ff9d00", rough=0.4, coat=0, sss=0, emit=0.30, spec=0.2)
    doll((-0.20, 0.16, 0), 1.0, arms=[[(-0.50, -0.20, 0.46), (-0.36, -0.72, 0.34), (0.10, -0.98, 0.42)], [(0.55, -0.02, 0.52), (0.92, -0.26, 0.52), (0.84, -0.70, 0.56)]], mood="blink+sip", look=(0.4, 0))
    def glass():
        lathe(round_profile([(0, 0.02), (0.30, 0.02), (0.40, 1.08), (0.36, 1.08), (0.27, 0.12), (0, 0.12)], 0.03), g); lathe(round_profile([(0, 0.13), (0.265, 0.13), (0.335, 0.86), (0, 0.86)], 0.02), b)
        rs = random.Random(4)
        for i in range(12): a = i * 2.39996; r = 0.30 * math.sqrt(i / 12); ball(0.12 + 0.03 * rs.random(), (r * math.cos(a), r * math.sin(a), 0.92 + 0.05 * rs.random()), m=mat("stf", "#fffaf0", rough=0.5, coat=0.2, sss=0.3), seg=24)
    put(glass, (0.42, -0.78, 0.0), (0, 5, 0), 0.94)
    st = mat("strw", "#ff4d8d", rough=0.25, coat=0.9); tube([(0.38, -0.80, 0.55), (0.30, -0.86, 1.36), (0.20, -0.82, 1.40), (-0.165, -0.44, 0.47)], 0.034, st, bez=False)


@scene("trouble", pitch=8, lens=44, width=2.8, target=(-0.02, 0, 0.84))
def trouble():
    """10 神经病: a saucepan on its head, a banana for a phone"""
    def pan():
        m = mat("pan", "#c9c4e8", rough=0.16, metal=0.85, coat=0.4, sss=0); lathe(round_profile([(0, 0.44), (0.42, 0.44), (0.47, 0.38), (0.50, 0.0), (0.46, 0.0), (0.43, 0.36), (0, 0.40)], 0.04), m); torus(0.49, 0.026, (0, 0, 0.0), m=m)
        capsule((0.48, 0.0, 0.10), (1.00, -0.05, 0.16), 0.055, mat("pah", "#e5304a", rough=0.3, coat=0.8))
    doll((-0.04, 0.10, 0), 1.0, arms=[[(-0.55, -0.02, 0.52), (-0.86, -0.20, 0.44), (-0.80, -0.30, 0.68)], [(0.55, -0.02, 0.56), (0.82, -0.14, 0.92), (0.86, -0.20, 1.22)]], mood="googly+shout", look=((-0.9, 0.9), (0.8, -0.7)), pip="", blush=9)
    put(pan, (-0.04, 0.10, 1.00), (-4, -8, 24), 1.0)
    def banana():
        y = mat("ban", "#ffd91a", rough=0.32, coat=0.7, sss=0.12); pts = [(0.42 * math.cos(R(a)), 0, 0.42 * math.sin(R(a))) for a in np.linspace(118, 242, 9)]
        tube(pts, 0.118, y, bez=True, radii=[0.42, 0.78, 0.96, 1.0, 1.0, 1.0, 0.96, 0.78, 0.42]); e = mat("bane", "#5b3a16", rough=0.6); ball(0.056, pts[0], m=e, seg=18); capsule(pts[-1], (pts[-1][0] + 0.06, 0, pts[-1][2] - 0.10), 0.034, e)
    put(banana, (-0.44, -0.42, 0.62), (0, 8, 24), 1.0)
    for a in (-24, 0, 24): d = Vector((-math.cos(R(a)), 0, math.sin(R(a)))); q = Vector((-0.98, -0.40, 0.72)); capsule(q + d * 0.05, q + d * 0.21, 0.026, mat("zap", "#fff3b0", rough=0.2, emit=1.4))


@scene("left", pitch=9, lens=44, width=2.95, target=(-0.14, 0, 0.78))
def left():
    """J 左边: the knave in cap and bells, sending a beer to the left"""
    cs = ["#ff4d6d", "#ffd23f", "#8c5bff"]
    def cap():
        for i, (dx, dz, x0) in enumerate(((-0.62, 0.28, -0.24), (0.0, 0.62, 0.0), (0.62, 0.28, 0.24))):
            tube([(x0, 0, 0.02), (x0 + dx * 0.45, 0, 0.16 + dz * 0.75), (x0 + dx * 0.95, 0, 0.10 + dz * 0.62), (x0 + dx, 0, -0.02 + dz * 0.5)] if dx else [(0, 0, 0.0), (0.0, 0.02, 0.30), (0.10, 0, 0.50), (0.24, 0, 0.50)], 0.20, mat("cap%d" % i, cs[i], rough=0.4, coat=0.5, sss=0.08), bez=True, radii=[1.35, 1.1, 0.7, 0.28])
            e = (x0 + dx, -0.02, -0.06 + dz * 0.5) if dx else (0.28, 0, 0.45); ball(0.085, e, m=GOLD())
        torus(0.46, 0.09, (0, 0, 0.0), m=mat("capr", "#fff4d8", rough=0.5, coat=0.4))
    doll((0.30, 0.16, 0), 0.98, arms=[[(-0.50, -0.14, 0.54), (-0.72, -0.42, 0.50), (-1.00, -0.56, 0.46)], [(0.46, -0.30, 0.26), (-0.05, -0.80, 0.12), (-0.86, -0.74, 0.24)]], rot=(0, -7, -10), mood="happy", look=(-1, 0), extra=lambda: put(cap, (0, 0.0, 1.08), (0, 0, 0), 0.92))


@scene("right", pitch=9, lens=44, width=2.95, target=(0.14, 0, 0.78))
def right():
    """Q 右边: the queen, sending a glass to the right"""
    def tiara():
        g = GOLD(); torus(0.40, 0.040, (0, 0, 0), m=g)
        for i, (a, h) in enumerate(((-150, 0.20), (-120, 0.32), (-90, 0.46), (-60, 0.32), (-30, 0.20))):
            x, y = 0.40 * math.cos(R(a)), 0.40 * math.sin(R(a)); tube([(x * 1.0 - 0.09 * math.sin(R(a)) * -1, y, 0.02), (x, y, h), (x * 1.0 + 0.09 * math.sin(R(a)) * -1, y, 0.02)], 0.030, g); ball(0.058, (x, y - 0.01, h + 0.03), m=mat("tj%d" % i, ["aqua", "pink", "#ff2f5f", "pink", "aqua"][i], rough=0.05, coat=1))
    def lashes():
        ink = mat("ink", "ink", rough=0.25, coat=1.0, sss=0)
        for s in (-1, 1):
            for a in (18, 42, 66): capsule((s * (0.25 + 0.085 * math.cos(R(a))) + 0.03, -0.53, 0.60 + 0.10 * math.sin(R(a))), (s * (0.25 + 0.15 * math.cos(R(a))) + 0.03, -0.55, 0.60 + 0.175 * math.sin(R(a))), 0.013, ink)
        put(tiara, (0, -0.02, 1.10), (-8, 0, 0), 0.98)
        for s in (-1, 1): ball(0.055, (s * 0.60, -0.16, 0.46), m=mat("ear", "#ffe9f2", rough=0.1, coat=1, sss=0.2))
    doll((-0.30, 0.16, 0), 0.98, arms=[[(0.50, -0.14, 0.54), (0.74, -0.44, 0.52), (1.02, -0.56, 0.46)], [(-0.55, -0.02, 0.56), (-0.86, -0.10, 0.62), (-0.74, -0.24, 0.92)]], rot=(0, 6, 10), mood="smile+smile", look=(1.0, 0), extra=lashes)


@scene("king", pitch=9, lens=44, width=3.1, target=(0.18, 0, 1.00))
def king_card():
    """K 国王: crown and cape, a whole mug raised"""
    red = mat("cape", "#d81e4a", rough=0.55, coat=0.15, sss=0.05); fur = mat("fur", "#fffaf4", rough=0.7, coat=0, sss=0.3)
    sdf_mesh(lambda X, Y, Z: smax(sd_box(X, Y, Z, (0, 0.16, 0.44), (0.84 - 0.18 * np.clip(Z, 0, 1.0), 0.52, 0.50), 0.26), -(sd_box(X, Y, Z, (0, -0.32, 0.6), (0.60, 0.62, 0.9), 0.3)), 0.04), (-1.0, -0.6, -0.1), (1.0, 0.9, 1.1), 130, red, (-0.10, 0.16, 0))
    for i in range(17):
        a = R(-28 + 236 * i / 16); ball(0.115, (-0.10 + 0.66 * math.cos(a), 0.20 + 0.56 * math.sin(a), 0.93), (1, 1, 0.92), fur, 24)
    doll((-0.10, 0.14, 0), 1.0, arms=[[(0.52, -0.16, 0.56), (0.82, -0.50, 0.60), (0.80, -0.66, 0.94)], [(-0.55, -0.06, 0.50), (-0.82, -0.20, 0.42), (-0.62, -0.42, 0.30)]], mood="happy")
    c = crown(0.80); c.location = (-0.10, 0.16, 1.06); c.rotation_euler = (R(-3), R(-7), 0)
    stein(0.68, (0.74, -0.74, 0.70), (0, 12, 0))
    for x, z, r in ((0.42, 1.66, 0.05), (1.10, 1.62, 0.06), (0.92, 1.80, 0.04)): ball(r, (x, -0.7, z), m=mat("stf", "#fffaf0", rough=0.5, coat=0.2, sss=0.3), seg=20)


# ---------------------------------------------------------------- the other ways a rank can play
@scene("waterfall", pitch=6, lens=44, width=2.95, target=(0.06, 0, 1.06))
def waterfall():
    """瀑布: a mug the size of the moon, poured straight in"""
    doll((-0.22, 0.12, 0), 1.0, arms=[[(-0.55, -0.02, 0.56), (-0.86, -0.12, 0.70), (-0.96, -0.16, 1.00)], [(0.55, -0.02, 0.56), (0.84, -0.12, 0.62), (0.92, -0.16, 0.90)]], mood="happy+shout", look=(0, 0.3))
    b = mat("stb", "#ffab00", rough=0.4, coat=0, sss=0, emit=0.30, spec=0.2); f = mat("stf", "#fffaf0", rough=0.5, coat=0.2, sss=0.3)
    stein(1.02, (0.96, -0.30, 1.40), (0, -62, 0), foam=False)
    tube([(0.16, -0.42, 1.90), (-0.08, -0.50, 1.74), (-0.20, -0.52, 1.30), (-0.22, -0.46, 0.44)], 0.082, b, bez=True, radii=[1.1, 1.1, 1.0, 1.0])
    for i, (x, y, z, r) in enumerate(((-0.32, -0.46, 0.36, 0.055), (-0.12, -0.47, 0.35, 0.06), (0.10, -0.40, 1.96, 0.10), (0.24, -0.40, 2.05, 0.12), (-0.42, -0.50, 0.62, 0.034), (0.02, -0.52, 0.60, 0.04), (-0.52, -0.46, 0.30, 0.03))): ball(r, (x, y, z), m=f, seg=24)


@scene("you", pitch=8, lens=44, width=2.9, target=(-0.10, 0, 0.72))
def you():
    """点名: calling someone's name down a megaphone"""
    doll((0.26, 0.16, 0), 1.0, arms=[[(-0.50, -0.20, 0.44), (-0.62, -0.62, 0.36), (-0.44, -0.84, 0.44)], [(0.55, -0.02, 0.52), (0.86, -0.06, 0.62), (0.98, -0.10, 0.92)]], rot=(0, -5, -14), mood="squeeze+shout", look=(-0.8, 0))
    def horn():
        lathe(round_profile([(0.10, 0.0), (0.13, 0.0), (0.15, 0.20), (0.40, 0.72), (0.44, 0.78), (0.40, 0.80), (0.35, 0.72), (0.10, 0.22)], 0.02), mat("horn", "#ff3d5e", rough=0.22, coat=1, sss=0.05)); torus(0.42, 0.035, (0, 0, 0.785), m=mat("hornr", "#ffffff", rough=0.2, coat=1)); cyl(0.13, 0.10, (0, 0, -0.03), b=0.03, m=INK())
    put(horn, (-0.20, -0.66, 0.50), (0, -72, 16), 1.0)
    for r, a in ((0.34, 26), (0.50, 30), (0.66, 33)): tube([(-0.92 - r * math.cos(R(t)), -0.90, 0.76 + r * math.sin(R(t))) for t in np.linspace(-a, a, 9)], 0.028, mat("wave", "#ffffff", rough=0.3, emit=0.7))


@scene("rhyme", pitch=8, lens=44, width=2.75, target=(0.02, 0, 0.84))
def rhyme():
    """押韵: cap on backwards, a gold chain, a microphone"""
    def cap():
        v = mat("rcap", "#7b4dff", rough=0.5, coat=0.3); sdf_mesh(lambda X, Y, Z: np.maximum(np.sqrt(X ** 2 + (Y * 0.98) ** 2 + (Z * 1.25) ** 2) - 0.60, -Z), (-0.7, -0.7, -0.05), (0.7, 0.7, 0.6), 90, v); ball(0.05, (0, 0, 0.48), m=mat("rb", "#ffd23f", rough=0.3, coat=0.8))
        box((0.70, 0.46, 0.06), (0.10, 0.62, 0.05), (8, 0, 0), 0.03, v); torus(0.585, 0.045, (0, 0, 0.02), m=mat("rband", "#ffd23f", rough=0.4, coat=0.5))
    doll((0, 0.14, 0), 1.0, arms=[[(0.55, -0.04, 0.46), (0.82, -0.40, 0.36), (0.44, -0.80, 0.42)], [(-0.55, -0.02, 0.56), (-0.88, -0.16, 0.66), (-0.92, -0.30, 1.00)]], rot=(0, -6, 4), mood="happy+shout", extra=lambda: put(cap, (0.02, 0.0, 1.00), (-6, 6, 14), 0.96))
    for i in range(13): a = R(200 + 140 * i / 12); ball(0.045, (0.46 * math.cos(a), -0.42, 0.24 + 0.24 * math.sin(a)), m=GOLD(), seg=20)
    put(lambda: (cyl(0.085, 0.50, (0, 0, -0.25), b=0.03, m=INK(), r2=0.10), ball(0.17, (0, 0, 0.12), m=mat("micg", "#d9d4f5", rough=0.35, metal=0.8, coat=0.3, sss=0)), torus(0.155, 0.026, (0, 0, 0.05), m=mat("micr", "#ff4d8d", rough=0.25, coat=1))), (0.32, -0.86, 0.52), (18, -34, 0), 0.98)
    n = note("#ffd23f", 0.34); n.location = (0.92, -0.10, 1.20); n.rotation_euler = (0, R(10), 0); n = note("#ffffff", 0.24); n.location = (-0.94, -0.10, 1.42); n.rotation_euler = (0, R(-12), 0)


@scene("floor", pitch=16, lens=44, width=2.95, target=(0, -0.2, 0.54))
def floor():
    """摸地: both hands slapped flat on the floor"""
    g = doll((0, 0.14, 0), 1.0, arms=[[(-0.52, -0.20, 0.40), (-0.66, -0.62, 0.40), (-0.42, -0.98, 0.13)], [(0.52, -0.20, 0.40), (0.66, -0.62, 0.40), (0.42, -0.98, 0.13)]], rot=(16, 0, 0), mood="stare+laugh", look=(0, -0.9))
    g.scale = (1.08, 1.0, 0.92); m = mat("slap", "#ffffff", rough=0.3, emit=0.9)
    for s in (-1, 1):
        for a in (200, 235, 270, 305, 340): d = Vector((math.cos(R(a)), math.sin(R(a)), 0)); q = Vector((s * 0.45, -0.96, 0.03)); capsule(q + d * 0.20, q + d * 0.36, 0.024, m)


def wings():
    w = mat("wing", "#fff3c9", rough=0.45, coat=0.3, sss=0.3)
    for s in (-1, 1):
        for i, (l, a, z) in enumerate(((0.46, 40, 0.72), (0.42, 14, 0.58), (0.34, -10, 0.46))):
            d = Vector((s * math.cos(R(a)), 0, math.sin(R(a)))); o = ball(1, Vector((s * 0.52, 0.52 - 0.03 * i, z)) + d * l * 0.8, (l, 0.075, 0.155 - 0.018 * i), w); o.rotation_euler = (0, R(-a) if s > 0 else R(a), 0)


@scene("heaven", pitch=8, lens=44, width=3.0, target=(0, 0, 0.92))
def heaven():
    """举手: both hands up, wings, a halo"""
    doll((0, 0.10, 0.10), 1.0, arms=[[(-0.55, 0, 0.66), (-0.84, -0.02, 0.92), (-0.80, -0.04, 1.34)], [(0.55, 0, 0.66), (0.84, -0.02, 0.92), (0.80, -0.04, 1.34)]], mood="happy")
    wings(); t = torus(0.36, 0.055, (0, 0.10, 1.52), (-14, 0, 0), mat("halo", "#ffe27a", rough=0.2, coat=1, emit=1.1))


@scene("truth", pitch=8, lens=44, width=2.6, target=(0, 0, 0.74))
def truth_card():
    """真心话: its heart held out, too shy to look at you"""
    doll((0, 0.16, 0), 1.0, arms=[[(-0.55, -0.06, 0.46), (-0.72, -0.52, 0.34), (-0.36, -0.78, 0.36)], [(0.55, -0.06, 0.46), (0.72, -0.52, 0.34), (0.36, -0.78, 0.36)]], mood="smile+wavy", look=(1.5, 0.5))
    heart(0.36, "#ff2f5f", (0.0, -0.74, 0.27), (0, -6, 0)); heart(0.09, "#ff6fa3", (-0.76, -0.30, 1.16), (0, 14, 0)); heart(0.12, "#ff3d7f", (0.82, -0.25, 1.26), (0, -14, 0))


@scene("sides", pitch=9, lens=44, width=3.1, target=(0, 0, 0.80))
def sides():
    """左右: one to the left, one to the right"""
    doll((0, 0.16, 0), 0.92, arms=[[(-0.52, -0.14, 0.52), (-0.78, -0.40, 0.48), (-1.02, -0.52, 0.44)], [(0.52, -0.14, 0.52), (0.78, -0.40, 0.48), (1.02, -0.52, 0.44)]], mood="happy")
    for s in (-1, 1): stein(0.56, (s * 1.08, -0.42, 0.0), (0, s * -11, 0), side=-s); [capsule((s * a, -0.66, z), (s * (a - l), -0.66, z), 0.022, mat("wind", "#ffffff", rough=0.4, emit=0.5)) for z, a, l in ((0.10, 0.66, 0.34), (0.22, 0.62, 0.46))]


@scene("question", pitch=9, lens=44, width=2.95, target=(0, 0, 0.88))
def question():
    """问题大师: a wizard's hat, a crystal ball with a question in it"""
    def hat():
        m = mat("wiz", "#5a35e0", rough=0.5, coat=0.3, sss=0.05); lathe(round_profile([(0, 0.0), (0.78, 0.0), (0.80, 0.05), (0.44, 0.10), (0.40, 0.14), (0, 0.14)], 0.03), m)
        tube([(0, 0, 0.08), (0.02, 0, 0.42), (0.10, 0, 0.72), (0.34, 0, 0.86)], 0.40, m, bez=True, radii=[1.0, 0.66, 0.34, 0.08]); torus(0.415, 0.05, (0, 0, 0.13), m=mat("wizb", "#ffd23f", rough=0.35, coat=0.7))
        for x, y, z, k in ((-0.16, -0.36, 0.36, 0.085), (0.16, -0.30, 0.52, 0.065)): shape(star(k, k * 0.46), 0.03, 0.008, (x, y, z), (76, 0, 0), mat("wst", "#ffe27a", rough=0.2, coat=1, emit=0.6))
    doll((0, 0.20, 0), 1.0, arms=[[(-0.55, -0.06, 0.46), (-0.82, -0.40, 0.40), (-0.56, -0.74, 0.50)], [(0.55, -0.06, 0.46), (0.82, -0.40, 0.40), (0.56, -0.74, 0.50)]], mood="tipsy+smirk", extra=lambda: put(hat, (0, 0.0, 1.06), (-8, 4, 0), 0.92))
    ball(0.33, (0, -0.80, 0.36), m=mat("orb", "#59d8ff", rough=0.03, coat=1, sss=0.2, emit=0.12)); text("?", 0.42, 0.02, (0, -1.135, 0.37), (90, 0, 0), mat("orbq", "#ffffff", rough=0.2, coat=1, emit=0.6), UNB, b=0.010); lathe(round_profile([(0, 0), (0.28, 0), (0.29, 0.06), (0.20, 0.14), (0, 0.14)], 0.03), GOLD(), loc=(0, -0.80, 0))


@scene("rulemaker", pitch=9, lens=44, width=2.85, target=(0.10, 0, 0.92))
def rulemaker():
    """定规矩: a judge's wig and a gavel coming down"""
    w = mat("wig", "#f3f0ff", rough=0.7, coat=0.05, sss=0.3)
    def wig():
        for i in range(9):
            a = R(180 * i / 8); ball(0.18, (0.50 * math.cos(a), 0.06, 0.92 + 0.30 * math.sin(a)), (1, 1.5, 1), w, 28)
        for s in (-1, 1):
            for i in range(4): cyl(0.115, 0.34, (s * 0.63, -0.02, 0.80 - 0.19 * i), (90, 0, 0), 0.05, w)
    doll((-0.10, 0.16, 0), 1.0, arms=[[(0.55, -0.04, 0.52), (0.92, -0.26, 0.70), (0.86, -0.52, 1.00)], [(-0.55, -0.02, 0.44), (-0.78, -0.30, 0.34), (-0.52, -0.56, 0.24)]], mood="stare+flat", pip="", extra=wig)
    wood = mat("gav", "#c4702e", rough=0.3, coat=0.8); g = lambda: (cyl(0.17, 0.42, (0, 0, 0), (0, 90, 0), 0.05, wood), torus(0.172, 0.022, (-0.12, 0, 0), (0, 90, 0), GOLD()), torus(0.172, 0.022, (0.12, 0, 0), (0, 90, 0), GOLD()), capsule((0, 0, 0), (0.0, 0.0, -0.62), 0.045, wood))
    put(g, (0.90, -0.46, 1.46), (0, 14, 10), 0.98); cyl(0.25, 0.12, (0.74, -0.72, 0.06), b=0.04, m=wood)


@scene("categories", pitch=9, lens=44, width=2.95, target=(0, 0, 1.06))
def categories():
    """分类: keeping a car, a duck and an apple in the air"""
    doll((0, 0.12, 0), 1.0, arms=[[(-0.55, -0.02, 0.60), (-0.86, -0.12, 0.70), (-0.90, -0.18, 1.00)], [(0.55, -0.02, 0.60), (0.86, -0.12, 0.70), (0.90, -0.18, 1.00)]], mood="wow+laugh", look=(0, 1.3))
    def car():
        c = mat("car", "#ff3d5e", rough=0.2, coat=1); box((0.62, 0.34, 0.18), (0, 0, 0.14), r=0.08, m=c); box((0.34, 0.30, 0.17), (-0.02, 0, 0.29), r=0.07, m=mat("carw", "#cfefff", rough=0.1, coat=1)); [cyl(0.085, 0.08, (x, y, 0.07), (90, 0, 0), 0.02, INK()) for x in (-0.18, 0.18) for y in (-0.15, 0.15)]
    def duck():
        y = mat("duck", "#ffd91a", rough=0.25, coat=0.9, sss=0.1); ball(0.21, (0, 0, 0.17), (1.25, 0.95, 0.85), y); ball(0.145, (0.15, 0, 0.40), m=y); ball(0.07, (0.30, 0, 0.38), (1.2, 0.9, 0.45), mat("beak", "#ff8a1f", rough=0.3, coat=0.8)); ball(0.022, (0.20, -0.125, 0.44), m=INK(), seg=16); ball(0.08, (-0.25, 0, 0.27), (1, 0.7, 0.8), y)
    def apple(): sdf_mesh(lambda X, Y, Z: np.sqrt(X ** 2 + Y ** 2 + Z ** 2) - 0.23 + 0.07 * np.exp(-((np.hypot(X, Y)) / 0.09) ** 2) * (Z > 0), (-0.3, -0.3, -0.3), (0.3, 0.3, 0.3), 70, mat("app", "#7be05c", rough=0.2, coat=1, sss=0.1)); capsule((0, 0, 0.14), (0.04, 0, 0.32), 0.022, mat("stem", "#7a4a1e", rough=0.6)); ball(0.075, (0.12, 0, 0.30), (1.3, 0.7, 0.35), mat("lf", "#35c456", rough=0.35, coat=0.7))
    put(car, (-0.88, -0.10, 1.36), (0, -18, 12), 0.86); put(duck, (0.02, -0.06, 1.62), (0, 8, 0), 0.92); put(apple, (0.90, -0.10, 1.48), (0, 14, 0), 0.92)


@scene("round", pitch=8, lens=44, width=3.2, target=(0.20, 0, 1.04))
def round_card():
    """国王请客: the king waits the table, a glass for everyone"""
    doll((-0.22, 0.16, 0), 1.0, arms=[[(0.55, -0.04, 0.58), (0.98, -0.16, 0.66), (0.96, -0.30, 1.08)], [(-0.55, -0.02, 0.50), (-0.84, -0.12, 0.46), (-0.62, -0.42, 0.34)]], mood="happy")
    c = crown(0.80); c.location = (-0.22, 0.18, 1.06); c.rotation_euler = (R(-3), R(-6), 0)
    t = put(lambda: lathe(round_profile([(0, 0), (0.72, 0), (0.78, 0.05), (0.76, 0.09), (0.70, 0.05), (0, 0.05)], 0.02), GOLD()), (0.80, -0.36, 1.24)); t.scale = (1.0, 0.72, 1)
    for x, y in ((-0.40, 0.0), (0.38, 0.06), (0.0, -0.20)): stein(0.40, (0.80 + x, -0.36 + y, 1.28), (0, 0, 8 * x))


@scene("custom", pitch=9, lens=44, width=2.75, target=(0.04, 0, 0.84))
def custom():
    """自己写: a pencil bigger than it is, and a clean sheet"""
    doll((-0.14, 0.18, 0), 1.0, arms=[[(0.55, -0.04, 0.54), (0.88, -0.36, 0.56), (0.68, -0.70, 0.66)], [(-0.55, -0.02, 0.44), (-0.72, -0.46, 0.30), (-0.42, -0.80, 0.16)]], mood="wink+tongue")
    p = put(lambda: pencil("#ffb82e", 1.7), (0.0, 0, 0)); p.matrix_world = Matrix.Translation((0.18, -0.98, 0.10)) @ Matrix.Rotation(R(36), 4, "Y") @ Matrix.Rotation(R(-8), 4, "X")
    box((1.30, 0.80, 0.03), (-0.02, -0.92, 0.02), (0, 0, 6), 0.01, mat("sheet", "#fffdf6", rough=0.6, coat=0.1), 3)
    for i, l in enumerate((0.62, 0.44)): capsule((-0.48, -0.78 - 0.18 * i, 0.045), (-0.48 + l, -0.74 - 0.18 * i, 0.045), 0.020, mat("wline", "#5a35e0" if i == 0 else "#ff4d8d", rough=0.4))


@scene("cup", pitch=10, lens=44, width=2.95, target=(0, 0, 0.98))
def cup():
    """国王杯: the king's own cup, and somebody looking over its rim at how full it is"""
    g = GOLD(); d = mat("stb", "#ffab00", rough=0.4, coat=0, sss=0, emit=0.30, spec=0.2)
    doll((0, 0.62, 0.76), 0.92, arms=[[(-0.55, -0.12, 0.50), (-0.70, -0.52, 0.42), (-0.60, -0.62, 0.34)], [(0.55, -0.12, 0.50), (0.70, -0.52, 0.42), (0.60, -0.62, 0.34)]], mood="wow+o", look=(0, -1.2))
    lathe(round_profile([(0, 0), (0.42, 0), (0.44, 0.07), (0.14, 0.16), (0.10, 0.34), (0.16, 0.40), (0.62, 0.62), (0.76, 1.10), (0.71, 1.10), (0.56, 0.68), (0, 0.50)], 0.04), g, loc=(0, -0.30, 0)); cyl(0.70, 0.02, (0, -0.30, 1.03), b=0.0, m=d)
    for i in range(7): a = R(180 + 30 * i); ball(0.065, (0.715 * math.cos(a), -0.30 + 0.715 * math.sin(a), 0.86), m=mat("cg%d" % i, ["pink", "aqua", "lemon", "#ff2f5f", "lemon", "aqua", "pink"][i], rough=0.05, coat=1))
    rs = random.Random(5); f = mat("stf", "#fffaf0", rough=0.5, coat=0.2, sss=0.3)
    for i in range(16): a = i * 2.39996; r = 0.60 * math.sqrt((i + 0.5) / 16); ball(0.12 + 0.03 * rs.random(), (r * math.cos(a), -0.30 + r * math.sin(a), 1.06), m=f, seg=24)


@scene("cupAll", pitch=8, lens=44, width=2.75, target=(0, 0, 0.98))
def cup_all():
    """国王杯, the deck's last king: all of it gone, and the cup on its head to prove it (干了！)"""
    from rogue_table import BREW, royal
    doll((0, 0.14, 0), 1.0, arms=[[(-0.55, -0.04, 0.54), (-0.92, -0.18, 0.72), (-0.68, -0.34, 1.10)], [(0.55, -0.04, 0.54), (0.96, -0.16, 0.76), (0.72, -0.30, 1.16)]], mood="tipsy+tongue", rot=(0, 3, 0))
    # upside down, a little to one side
    put(lambda: royal(0, 0.86, 0.80), (0.05, 0.10, 1.93), (180, 9, 0))
    wet, lime = mat("brewed", BREW[3][0], rough=0.07, coat=1.0, sss=0, emit=0.42), mat("limey", BREW[3][1], rough=0.12, coat=1, sss=0, emit=0.5)
    # what missed: it runs down the face
    for x, top, end, r in ((-0.44, 1.00, 0.86, 0.050), (-0.26, 1.02, 0.74, 0.060), (0.02, 1.04, 0.92, 0.045), (0.36, 1.06, 0.80, 0.055)):
        capsule((x, -0.375, top), (x, -0.385, end), r * 0.9, wet); ball(r * 1.14, (x, -0.392, end), (1, 0.8, 1.2), wet, 24)
    ball(0.020, (-0.27, -0.45, 0.80), m=lime, seg=16); ball(0.016, (0.35, -0.44, 0.88), m=lime, seg=16)
    # and a hiccup
    for x, z, r in ((0.84, 1.42, 0.046), (0.92, 1.62, 0.068), (0.80, 1.84, 0.040), (-0.80, 1.46, 0.042), (-0.88, 1.66, 0.060)): ball(r, (x, -0.30, z), m=lime, seg=24)


@scene("snatch", pitch=10, lens=44, width=3.25, target=(0.12, 0, 1.06))
def snatch():
    """8 抢票: on the throne with the only ticket, and somebody already has the other end of it"""
    throne(-0.44, (0.52, -0.62, 0))
    doll((-0.44, -0.02, 0.60), 0.90, arms=[[(0.55, -0.04, 0.66), (0.80, -0.16, 0.90), (0.72, -0.30, 1.24)], [(-0.55, -0.04, 0.50), (-0.74, -0.34, 0.36), (-0.50, -0.58, 0.24)]], mood="wow+shout", look=(0.9, 0.7), feet=((-0.26, -0.50, -0.02), (0.26, -0.50, -0.02)))
    wc_ticket((0.56, -0.38, 1.80), -8, 0.62)
    doll((0.86, -0.40, 0.42), 0.72, "#7be36b", (0, 8, -12), [[(-0.52, -0.05, 0.72), (-0.76, -0.08, 1.06), (-0.52, -0.08, 1.52)], [(0.52, -0.05, 0.74), (0.66, -0.12, 1.12), (0.40, -0.16, 1.42), (-0.06, -0.16, 1.60)]], "happy+laugh", (-0.6, 0.6), "white", feet=((-0.32, -0.18, 0.00), (0.36, 0.06, 0.12)))


# ---------------------------------------------------------------- everyone at the table
# the site's own faces' colours, in their order (AV_COLORS in src/account/Avatar.tsx)
COLORS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e", "#8c86ff", "#2ed3d9", "#ff8c42", "#e765f0", "#5b9bff", "#f5df3b", "#22d3a6", "#ff9cc5", "#f6f2ff", "#c07a3a", "#2fb53c", "#b9c6f6", "#2a9797"]
DOWN = [[(-0.55, -0.04, 0.50), (-0.74, -0.14, 0.38), (-0.70, -0.30, 0.22)], [(0.55, -0.04, 0.50), (0.74, -0.14, 0.38), (0.70, -0.30, 0.22)]]
UP = [[(-0.55, 0, 0.66), (-0.82, -0.02, 0.88), (-0.82, -0.04, 1.20)], [(0.55, 0, 0.66), (0.82, -0.02, 0.88), (0.82, -0.04, 1.20)]]
SEATS = {
    "idle": dict(arms=DOWN, mood="smile"),
    "blink": dict(arms=DOWN, mood="blink"),
    "wow": dict(arms=[[(-0.55, -0.04, 0.52), (-0.84, -0.18, 0.50), (-0.92, -0.24, 0.78)], [(0.55, -0.04, 0.52), (0.84, -0.18, 0.50), (0.92, -0.24, 0.78)]], mood="wow+o"),
    "cheer": dict(arms=UP, mood="happy"),
    "tipsy": dict(arms=DOWN, mood="tipsy+smirk", rot=(0, 4, 0)),
    "drunk": dict(arms=[[(-0.55, -0.02, 0.56), (-0.80, -0.06, 0.60), (-0.86, -0.08, 0.86)], [(0.55, -0.02, 0.50), (0.78, -0.12, 0.34), (0.86, -0.20, 0.12)]], mood="dizzy+wavy", rot=(0, -7, 0)),
    "drink": dict(arms=[[(-0.55, -0.10, 0.48), (-0.70, -0.52, 0.40), (-0.30, -0.80, 0.40)], [(0.55, -0.10, 0.48), (0.70, -0.52, 0.40), (0.30, -0.80, 0.40)]], mood="blink+none", glass=True),
    "cup": dict(arms=[[(-0.55, -0.10, 0.46), (-0.76, -0.50, 0.36), (-0.36, -0.86, 0.34)], [(0.55, -0.10, 0.46), (0.76, -0.50, 0.36), (0.36, -0.86, 0.34)]], mood="blink+none", cup=True),
    "nose": dict(arms=[[(0.55, -0.06, 0.48), (0.74, -0.56, 0.40), (0.10, -0.70, 0.44)], DOWN[0]], mood="googly+none", look=((1.0, -0.9), (-1.0, -0.9)), pip="white"),
}


# ---------------------------------------------------------------- drawing
UNIT = 330      # pixels to one unit of the model, in the pictures kept
PLACES = os.path.join(HERE, "../../src/games/roguePlaces.ts")


def look(pitch=9, lens=44, width=2.7, target=(0, 0, 0.75), yaw=0, **_):
    """the eye, and where on its picture the actor stands: (across, up) of the floor under it, and one unit's share"""
    from bpy_extras.object_utils import world_to_camera_view as see
    c = camera(pitch, target=target, dist=width * lens / 36, lens=lens, yaw=yaw); bpy.context.view_layer.update(); sc = bpy.context.scene
    sc.render.resolution_x = sc.render.resolution_y = 1000
    o, x = see(sc, c, Vector((0, 0, 0))), see(sc, c, Vector((1, 0, 0))); return o.x, o.y, x.x - o.x


def webp(im, path, quality=80):
    os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, "WEBP", quality=quality, alpha_quality=85, method=6)


def clear(im):
    """glass is seen through by chance, ray by ray, and comes out as sand: smooth it wherever a patch (not an edge) is half there"""
    from scipy.ndimage import gaussian_filter, median_filter, uniform_filter
    a = np.asarray(im).astype(np.float32) / 255; al = a[:, :, 3]; half = ((al > 0.03) & (al < 0.97)).astype(np.float32)
    patch = gaussian_filter((uniform_filter(half, 11) > 0.55).astype(np.float32), 2.0)[:, :, None]
    if patch.max() < 0.01: return im
    pre = np.dstack([a[:, :, :3] * al[:, :, None], al]); soft = np.dstack([gaussian_filter(median_filter(pre[:, :, i], 7), 2.4) for i in range(4)])
    pre = pre * (1 - patch) + soft * patch; al = pre[:, :, 3:]; rgb = pre[:, :, :3] / np.maximum(al, 1e-4)
    return Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


def trimmed(png, at, floor=6):
    """a picture cut to what is on it, and its place: left, top, width, height in units from the floor under the actor"""
    im = clear(Image.open(png).convert("RGBA")); a = np.asarray(im)[:, :, 3]; ys, xs = np.nonzero(a > floor); n = im.width; u, v, k = at
    l, t, r, b = max(0, xs.min() - 2), max(0, ys.min() - 2), min(n, xs.max() + 3), min(n, ys.max() + 3)
    return im.crop((l, t, r, b)), [round(float(q), 3) for q in ((l / n - u) / k, (1 - t / n - v) / k, (r - l) / n / k, (b - t) / n / k)]


def quick(samples, res, png):
    c = bpy.context.scene.cycles; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 4; c.transparent_max_bounces = 8
    render(png, res, samples)


def draw_card(name, draft):
    """the actor alone, and the shadow it throws, each a picture of its own: on its card the actor leans out over the edge, its shadow doesn't"""
    if name == "buddy" and not draft: return print("the 2 has been 小姐 herself since 2026-12-24: python rogue_lady.py card")
    fn, view = SCENES[name]; reset(); studio(*view.get("rims", ("pink", "cyan")), key=430, rim=480); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0)
    with Collect() as c: fn()
    bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, 0)); floor = bpy.context.object; give(floor, mat("ground", "#a9a2d8", rough=0.9, coat=0, sss=0))
    at = look(**view); res = round(UNIT * view.get("width", 2.7)); res = res // 3 if draft else res; tag = "-draft" if draft else ""
    floor.visible_camera = False; png = f"{OUT}/card-{name}{tag}.png"; quick(12 if draft else 28, res, png); actor, place = trimmed(png, at)
    floor.visible_camera = True; floor.is_shadow_catcher = True
    for o in c.objs: o.visible_camera = False
    dark = f"{OUT}/shade-{name}{tag}.png"; quick(8 if draft else 24, res // 3 if not draft else res // 2, dark); shade, under = trimmed(dark, at, 10)
    webp(actor, os.path.join(ART, "card", name + ".webp"), 60 if draft else 80); webp(shade, os.path.join(ART, "shade", name + ".webp"), 60)
    places(name, place, under)


def places(name, place, under):
    """write where each picture stands into the page's own code"""
    import json, re
    kept = {}
    if os.path.exists(PLACES):
        for n, p, q in re.findall(r"^  (\w+): \[(\[[^\]]*\]), (\[[^\]]*\])\],$", open(PLACES).read(), re.M): kept[n] = (json.loads(p), json.loads(q))
    kept[name] = (place, under)
    with open(PLACES, "w") as f:
        f.write("/** Written by scripts/art/rogue.py: where each card's actor and its shadow stand, [left, top, width, height] in body lengths from the floor under it. */\n")
        f.write("export const PLACES: Record<string, [[number, number, number, number], [number, number, number, number]]> = {\n")
        for n in SCENES:
            if n in kept: f.write(f"  {n}: [{json.dumps(kept[n][0])}, {json.dumps(kept[n][1])}],\n")
        f.write("};\n")


def draw_seat(i, mood, draft):
    pose = dict(SEATS[mood]); glass = pose.pop("glass", False); cup = pose.pop("cup", False)
    reset(); studio(key=430, rim=430); bounce(color="#8f86c8"); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0)
    doll(color=COLORS[i], **{"pip": "white", "shoes": "#f7f5ff", **pose})
    # drinking: the mug tipped up over the mouth, the eyes shut above it
    if glass: stein(0.50, (0.0, -0.66, 0.24), (24, 0, 0), foam=False, side=1)
    # 国王杯, all of it: the king's own cup in both hands
    if cup:
        from rogue_table import royal
        put(lambda: royal(3, 0.52, 0.47), (0.0, -0.82, 0.03), (20, 0, 0))
    camera(24, 2.14, (0, 0, 0.64)); png = f"{OUT}/seat-{i}-{mood}{'-draft' if draft else ''}.png"; quick(12 if draft else 28, 160 if draft else 400, png)
    im = clear(Image.open(png).convert("RGBA")).resize((280, 280), Image.LANCZOS); webp(im, os.path.join(ART, "seat", f"{i}-{mood}.webp"), 60 if draft else 80)


def draw_crown(draft):
    """last deck's king wears it at the table: the crown alone, at the people's own size, its frame .256 of theirs higher up (.rgt-crown)"""
    reset(); studio(key=430, rim=430); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0)
    put(crown, (0.06, 0.02, 1.07), (-4, 9, 0), 0.56)
    camera(24, 2.14, (0, 0, 1.24)); png = f"{OUT}/crown.png"; quick(12 if draft else 40, 160 if draft else 400, png)
    webp(Image.open(png).convert("RGBA").resize((280, 280), Image.LANCZOS), os.path.join(ART, "crown.webp"), 84)


def draw_pass(draft):
    """抢票: the bathroom pass by itself, the prize two people have their hands over (.rgs-pass)"""
    reset(); studio(key=430, rim=430); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0)
    wc_ticket((0, 0, 0.7), 0, 1.0); camera(6, 1.62, (0, 0, 0.7)); png = f"{OUT}/pass.png"; quick(12 if draft else 40, 200 if draft else 640, png)
    im = Image.open(png).convert("RGBA"); webp(im.crop(im.getbbox()), os.path.join(ART, "pass.webp"), 84)


def draw_garden(draft):
    """the three gardens, for the buttons that choose one"""
    for name, fn, w, up in (("fruit", lambda: put(berry, (0, 0, 0.36), (-12, 10, 0), 1.0), 1.15, 0.36), ("veg", lambda: put(carrot, (-0.02, 0, 0), (2, 14, 0), 1.0), 1.55, 0.64), ("zoo", lambda: put(elephant, (0, 0.1, 0), (0, 0, -20), 1.0), 1.25, 0.42)):
        reset(); studio(key=430, rim=430); bounce(color="#8f86c8"); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0); fn()
        camera(12, w, (0, 0, up)); png = f"{OUT}/garden-{name}.png"; quick(12 if draft else 32, 160 if draft else 420, png)
        webp(clear(Image.open(png).convert("RGBA")).resize((256, 256), Image.LANCZOS), os.path.join(ART, "garden", name + ".webp"), 82)


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    os.makedirs(OUT, exist_ok=True)
    CLASSIC = dict(zip(("A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"), SCENES)); names = [CLASSIC.get(n, n) for n in names]
    if "cards" in names or "all" in names: names = [n for n in names if n not in ("cards", "all")] + list(SCENES) + (["seats"] if "all" in names else [])
    for n in names:
        t = time.time()
        if n.startswith("seat"):
            # seats, or seats:3 (one colour), or seats:3:drink
            _, *which = n.split(":"); cs = [int(which[0])] if which and which[0] else range(len(COLORS)); ms = which[1:] or list(SEATS)
            for q in cs:
                for m in ms: draw_seat(q, m, draft)
        elif n == "garden": draw_garden(draft)
        elif n == "crown" and len(names) == 1: draw_crown(draft)
        elif n == "pass": draw_pass(draft)
        else: draw_card(n, draft)
        print("drew", n, round(time.time() - t), "s", flush=True)
