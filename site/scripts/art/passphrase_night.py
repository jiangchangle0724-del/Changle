"""接头暗号's building at night (docs/ART.md): who lives behind the windows, their rooms, the wall, the vans, the parachutes, the rain.

    python passphrase_night.py                   every one, into site/public/art/v1/passphrase
    python passphrase_night.py noodle room1      some of them
    python passphrase_night.py --draft wall      small and quick, into scripts/art/out only
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw
from kit import *
from models import sdf_mesh, sd_box, sd_cap, sd_ell, smin, smax, headphones, W, INK
import numpy as np

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/passphrase")
M = lambda col, rough=0.5, coat=0.3, **k: mat("m" + col, col, rough=rough, coat=coat, **k)
GOLD = lambda: mat("gold", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0)


def who(skin, mood="smile", pip=True, look=(0, 0), arms=()):
    """one of the 团子 in another skin; arms: lists of points"""
    dumpling((0, 0, 0), 1.0, color=skin, arms="none", pip=pip, mood=mood, look=look)
    s = mat("skin2", skin, rough=0.34, coat=0.55, sss=0.2)
    for a in arms: tube(list(a), 0.085, s, bez=True)
    return s


DOWN = lambda s: [(s * 0.55, -0.02, 0.56), (s * 0.74, -0.08, 0.42), (s * 0.74, -0.14, 0.28)]
UP = lambda s: [(s * 0.55, -0.02, 0.62), (s * 0.82, -0.06, 0.80), (s * 0.84, -0.10, 1.10)]
HOLD = lambda s, z=0.42, y=-0.66: [(s * 0.55, -0.05, 0.50), (s * 0.80, -0.25, 0.46), (s * 0.34, y, z)]


# ------------------------------------------------------------------ the neighbours
def mask():  # a face mask, cucumber, a towel round the hair
    who("#fbeedd", "blink", False, arms=[DOWN(1), DOWN(-1)])
    m = mat("clay", "#9fe0b8", rough=0.75, coat=0.1)
    def f(X, Y, Z): return smax(sd_ell(X, Y, Z, (0, -0.40, 0.56), (0.50, 0.15, 0.40)), 0.16 - sd_ell(X, Y, Z, (0, -0.55, 0.44), (0.02, 0.4, 0.01)) - 0.16, 0.02)
    sdf_mesh(f, (-0.6, -0.62, 0.1), (0.6, -0.2, 1.05), 90, m)
    for s in (-1, 1): cyl(0.135, 0.05, (s * 0.24, -0.575, 0.68), (90, 0, 0), 0.015, M("#7ecb5a", 0.4)); cyl(0.105, 0.052, (s * 0.24, -0.58, 0.68), (90, 0, 0), 0.01, M("#d8f2b4", 0.4)); [ball(0.014, (s * 0.24 + 0.05 * math.cos(a), -0.608, 0.68 + 0.05 * math.sin(a)), m=M("#9ccf6e")) for a in (0.4, 2.4, 4.4)]
    tube([(-0.09, -0.585, 0.40), (0, -0.60, 0.385), (0.09, -0.585, 0.40)], 0.02, INK(), bez=True)
    t = mat("towel", "#ff9cc5", rough=0.95, coat=0, sss=0.1); torus(0.46, 0.13, (0, 0.02, 1.08), (-6, 4, 0), t); ball(0.36, (0.03, 0.06, 1.22), (1.1, 1, 0.8), t); tube([(0.10, -0.1, 1.40), (0.30, -0.2, 1.46), (0.40, -0.18, 1.26)], 0.13, t, bez=True)


def noodle():  # instant noodles at midnight
    who("#ffd9a8", "happy", arms=[HOLD(-1, 0.34), [(0.55, -0.05, 0.52), (0.86, -0.28, 0.56), (0.42, -0.72, 0.72)]])
    cyl(0.21, 0.34, (-0.06, -0.84, 0.24), (0, 0, 0), 0.02, M("#e5304a", 0.35, 0.6), r2=0.29); cyl(0.292, 0.05, (-0.06, -0.84, 0.42), b=0.015, m=W()); cyl(0.26, 0.03, (-0.06, -0.84, 0.44), b=0.01, m=M("#c9772a", 0.2, 1))
    n = M("#ffe08a", 0.4, 0.6)
    for i in range(7): tube([(-0.22 + 0.05 * i, -0.86, 0.45), (-0.16 + 0.05 * i, -0.90, 0.60), (0.06 + 0.012 * i, -0.90, 0.80)], 0.016, n, bez=True)
    for d in (0, 0.05): capsule((0.44, -0.78, 0.74 + d), (-0.06, -0.94, 0.86 + d * 1.6), 0.018, M("#8a4b2a"))
    for x, h in ((-0.2, 0.2), (0.12, 0.26)): tube([(x, -0.80, 0.56), (x + 0.05, -0.8, 0.66 + h * 0.4), (x - 0.03, -0.8, 0.66 + h)], 0.012, mat("steam", "#ffffff", rough=1, emit=0.25, alpha=0.35), bez=True)


def gamer():  # up all night
    who("#cfe0ff", "wow", False, arms=[HOLD(1, 0.32), HOLD(-1, 0.32)])
    headphones("violet"); 
    with Collect() as c:
        k = M("#2b2150", 0.3, 0.8); box((0.62, 0.16, 0.22), (0, 0, 0), r=0.08, m=k)
        for s in (-1, 1): ball(0.14, (s * 0.27, 0, -0.05), (0.9, 0.7, 1.2), k)
        for a, col in enumerate(("#ff5a6e", "#4be38f", "#ffd23a", "#31b9ff")): ball(0.026, (0.20 + 0.055 * math.cos(a * 1.57), -0.09, 0.03 + 0.055 * math.sin(a * 1.57)), m=mat("b" + col, col, rough=0.2, emit=0.8))
        box((0.12, 0.03, 0.04), (-0.20, -0.085, 0.03), r=0.01, m=W()); box((0.04, 0.03, 0.12), (-0.20, -0.085, 0.03), r=0.01, m=W())
    group(c.objs, (0, -0.76, 0.32), (18, 0, 0), 1.05)
    light("AREA", (0, -1.6, 0.4), (0, -0.4, 0.7), 24, "#6fb6ff", 0.6)


def catlady():  # and the cat was asleep
    who("#ffe3ee", "happy", arms=[HOLD(1, 0.30), HOLD(-1, 0.30)])
    f = M("#ff9a3c", 0.8, 0.05); d = M("#d8701c", 0.8, 0.05); ball(0.32, (0, -0.74, 0.24), (1.15, 0.72, 0.78), f); ball(0.20, (-0.16, -0.90, 0.44), (1.08, 0.9, 0.92), f)
    for s in (-1, 1): shape([(-0.07, 0), (0.07, 0), (s * 0.02, 0.13)], 0.05, 0.015, (-0.16 + s * 0.12, -0.90, 0.58), (90, 0, 0), f); tube([(-0.16 + s * 0.09 - 0.035, -1.075, 0.46), (-0.16 + s * 0.09, -1.082, 0.445), (-0.16 + s * 0.09 + 0.035, -1.075, 0.46)], 0.011, INK(), bez=True)
    ball(0.018, (-0.16, -1.085, 0.42), m=M("#ff7a9c")); 
    for i in range(3): tube([(0.04 + 0.10 * i, -0.98 + 0.03 * i, 0.42), (0.06 + 0.10 * i, -1.0 + 0.03 * i, 0.30), (0.05 + 0.1 * i, -0.98 + 0.03 * i, 0.18)], 0.02, d, bez=True)
    tube([(0.34, -0.74, 0.20), (0.62, -0.80, 0.30), (0.60, -0.82, 0.56)], 0.055, f, bez=True)
    b = M("#b072ff", 0.6); [torus(0.10, 0.045, (0.34 + 0.02 * s, -0.30, 1.12), (70, 0, 40 * s), b) for s in (-1, 1)]; ball(0.05, (0.34, -0.36, 1.12), m=b)


def singer():  # the shower is a stage
    who("#ffd0c2", "happy", False, arms=[DOWN(-1), [(0.55, -0.05, 0.54), (0.84, -0.30, 0.56), (0.42, -0.70, 0.52)]])
    c = mat("cap", "#8fd8ff", rough=0.25, coat=0.9, sss=0.1); ball(0.52, (0, 0.02, 1.06), (1.08, 1, 0.66), c); torus(0.53, 0.06, (0, 0.0, 1.0), (-5, 0, 0), M("#5b9bff", 0.4)); [ball(0.05, (0.40 * math.cos(a), -0.02 + 0.38 * math.sin(a), 1.30), m=W()) for a in (3.6, 4.4, 5.2)]
    capsule((0.40, -0.76, 0.50), (0.16, -0.80, 0.62), 0.055, M("#3a2f66", 0.3, 0.8)); ball(0.105, (0.08, -0.82, 0.66), m=mat("grille", "#d8d6ea", rough=0.3, metal=0.7))
    for x, z, k in ((-0.72, 1.0, 0.09), (0.86, 1.1, 0.07), (-0.86, 0.72, 0.06), (0.74, 0.86, 0.05)): ball(k, (x, -0.35, z), m=mat("bub", "#eaf8ff", rough=0.03, trans=0.9, ior=1.2, coat=1))


def lifter():  # one more
    s = who("#ffc48a", "squeeze", arms=[UP(1), UP(-1)])
    torus(0.545, 0.075, (0, -0.0, 0.92), m=M("#ff4a3d", 0.9, 0)).scale = (1.10, 0.98, 1.1)
    capsule((-0.95, -0.12, 1.22), (0.95, -0.12, 1.22), 0.035, mat("bar", "#cfd2e6", rough=0.2, metal=0.9))
    for x in (-0.98, 0.98): cyl(0.26, 0.10, (x, -0.12, 1.22), (0, 90, 0), 0.03, M("#2b2150", 0.4, 0.6)); cyl(0.19, 0.10, (x + (0.10 if x > 0 else -0.10), -0.12, 1.22), (0, 90, 0), 0.03, M("#b6e83a", 0.4, 0.6))
    for x, z in ((0.62, 0.98), (-0.64, 0.88)): ball(0.05, (x, -0.42, z), (0.8, 0.8, 1.3), mat("sweat", "#8fe0ff", rough=0.05, coat=1))


def worker():  # the deadline is in the morning
    who("#e6e1f5", "blink", arms=[HOLD(1, 0.24, -0.72), HOLD(-1, 0.24, -0.72)])
    for s in (-1, 1): ball(0.10, (s * 0.25, -0.505, 0.52), (1.1, 0.16, 0.42), M("#a89bd0", 0.8, 0))
    sl = mat("alu", "#c6c8dc", rough=0.25, metal=0.7); box((0.86, 0.50, 0.04), (0, -0.86, 0.06), r=0.02, m=sl); box((0.86, 0.04, 0.50), (0, -1.12, 0.28), (14, 0, 0), 0.02, sl)
    ball(0.05, (0, -1.17, 0.30), (1, 0.3, 1), mat("logo", "#ffffff", rough=0.2, emit=1.5)); light("AREA", (0, -1.0, 0.34), (0, -0.3, 0.7), 22, "#a8c8ff", 0.6)
    cyl(0.12, 0.24, (0.66, -0.80, 0.14), b=0.02, m=W()); cyl(0.105, 0.02, (0.66, -0.80, 0.27), b=0.005, m=M("#4a2412", 0.1, 1)); torus(0.075, 0.022, (0.79, -0.80, 0.14), (90, 0, 0), W())


def cook():  # smells good
    who("#fff0d6", "smile", arms=[DOWN(-1), [(0.55, -0.05, 0.54), (0.84, -0.24, 0.50), (0.62, -0.70, 0.40)]])
    w = W(); cyl(0.40, 0.28, (0, 0.02, 1.16), b=0.04, m=w); 
    for a in range(7): ball(0.22, (0.27 * math.cos(a * 0.9), 0.02 + 0.27 * math.sin(a * 0.9), 1.40), m=w)
    ball(0.26, (0, 0.02, 1.46), m=w)
    k = M("#2b2745", 0.35, 0.5); cyl(0.30, 0.09, (0.16, -0.92, 0.36), b=0.03, m=k, r2=0.36); capsule((0.42, -0.86, 0.38), (0.74, -0.72, 0.42), 0.04, k)
    ball(0.20, (0.14, -0.92, 0.43), (1.1, 1, 0.2), W()); ball(0.085, (0.12, -0.96, 0.47), (1, 1, 0.65), M("#ffb82e", 0.15, 1))


def sleeper():  # it's two in the morning
    who("#d9e6ff", "blink", arms=[HOLD(1, 0.36), HOLD(-1, 0.36)])
    n = M("#5b7cff", 0.8, 0.05); torus(0.47, 0.085, (0, 0.02, 1.05), m=W()); tube([(0, 0.02, 1.08), (0.10, 0.02, 1.44), (0.46, -0.05, 1.50), (0.66, -0.16, 1.16)], 0.2, n, bez=True, radii=[2.1, 1.35, 0.7, 0.3]); ball(0.11, (0.67, -0.18, 1.08), m=W())
    p = M("#fff6e6", 0.9, 0); box((0.86, 0.30, 0.52), (0, -0.74, 0.30), (0, 6, 0), 0.14, p)
    for x, z, k in ((-0.62, 1.12, 0.17), (-0.80, 1.36, 0.23)): text("Z", k * 1.7, 0.02, (x, -0.3, z), (90, 0, 0), M("#ffd23a", 0.3, 0.8), b=0.012)


def nosy():  # looking right back
    who("#ffe08a", "smile", False, arms=[[(0.55, -0.05, 0.56), (0.82, -0.32, 0.70), (0.36, -0.70, 0.72)], [(-0.55, -0.05, 0.56), (-0.82, -0.32, 0.70), (-0.36, -0.70, 0.72)]])
    k = M("#2b2745", 0.35, 0.7); g = mat("glass", "#7fd0ff", rough=0.03, coat=1, emit=0.5)
    for s in (-1, 1): cyl(0.15, 0.36, (s * 0.20, -0.74, 0.68), (90, 0, 0), 0.03, k, r2=0.20); torus(0.185, 0.03, (s * 0.20, -0.93, 0.68), (90, 0, 0), GOLD()); cyl(0.165, 0.02, (s * 0.20, -0.94, 0.68), (90, 0, 0), 0.004, g); ball(0.035, (s * 0.20 - 0.06, -0.965, 0.75), (1, 0.3, 1), mat("gl", "#ffffff", rough=0.1, emit=1.2))
    box((0.20, 0.10, 0.10), (0, -0.72, 0.68), r=0.03, m=k)
    h = M("#ff6b5e", 0.8, 0.05); [cyl(0.115, 0.34, (x, 0.0 + abs(x) * 0.1, 1.18), (90, 0, 0), 0.05, h) for x in (-0.34, 0, 0.34)]


def granny():  # slippers at the ready
    who("#f3d9c9", "squeeze", False, arms=[DOWN(-1), UP(1)])
    c = M("#ff8fbf", 0.5, 0.5); hair = M("#cfc7dd", 0.9, 0); ball(0.52, (0, 0.05, 1.02), (1.08, 1, 0.62), hair)
    for x, y, z in ((-0.36, -0.22, 1.14), (0, -0.30, 1.22), (0.36, -0.22, 1.14), (-0.2, 0.02, 1.34), (0.2, 0.02, 1.34)): cyl(0.115, 0.30, (x, y, z), (0, 90, 0), 0.03, c); torus(0.115, 0.018, (x - 0.1, y, z), (0, 90, 0), M("#d65a94")); torus(0.115, 0.018, (x + 0.1, y, z), (0, 90, 0), M("#d65a94"))
    b = M("#31b9ff", 0.45, 0.5); box((0.24, 0.50, 0.07), (0.86, -0.22, 1.30), (62, 0, 8), 0.03, b); tube([(0.76, -0.26, 1.42), (0.86, -0.36, 1.50), (0.97, -0.24, 1.44)], 0.045, M("#ffffff", 0.4), bez=True)
    for s in (-1, 1): torus(0.125, 0.017, (s * 0.24, -0.565, 0.65), (90, 0, 0), GOLD())


def planter():  # talking to the basil
    who("#d2f2cf", "smile", look=(-0.6, -0.4), arms=[HOLD(-1, 0.30), [(0.55, -0.05, 0.56), (0.86, -0.26, 0.66), (0.60, -0.62, 0.70)]])
    pot = M("#c9683c", 0.7, 0.1); cyl(0.17, 0.28, (-0.30, -0.80, 0.18), b=0.02, m=pot, r2=0.23); torus(0.225, 0.035, (-0.30, -0.80, 0.32), m=pot); cyl(0.2, 0.02, (-0.30, -0.80, 0.33), b=0.004, m=M("#3b2413", 0.95, 0))
    g = M("#38b86a", 0.5, 0.3)
    for a in range(9): tube([(-0.30, -0.80, 0.34), (-0.30 + 0.10 * math.cos(a * 0.7), -0.80 + 0.10 * math.sin(a * 0.7), 0.50), (-0.30 + 0.26 * math.cos(a * 0.7), -0.80 + 0.20 * math.sin(a * 0.7), 0.58 + 0.05 * (a % 3))], 0.03, g, bez=True, radii=[0.4, 0.8, 1.6])
    t = M("#8fd8ff", 0.3, 0.8); cyl(0.17, 0.28, (0.52, -0.74, 0.74), (0, -24, 0), 0.03, t); capsule((0.36, -0.76, 0.66), (0.06, -0.80, 0.82), 0.035, t); torus(0.11, 0.025, (0.70, -0.74, 0.84), (90, 0, 0), t)
    straw = M("#ffcf6b", 0.8, 0); cyl(0.62, 0.05, (0, 0.02, 1.13), (-8, 5, 0), 0.02, straw); ball(0.36, (0, 0.03, 1.18), (1, 1, 0.75), straw); torus(0.36, 0.045, (0, 0.03, 1.17), (-8, 5, 0), M("#ff6b5e"))


# ------------------------------------------------------------------ the guests of the Midnight Motel
def robe():  # room service?
    who("#ffd9e6", "blink", arms=[DOWN(-1), [(0.55, -0.05, 0.54), (0.88, -0.16, 0.62), (0.80, -0.36, 0.86)]])
    m = mat("terry", "#fff3f8", rough=0.95, coat=0, sss=0.1)
    def shell(X, Y, Z):
        front = np.clip(-Y / 0.5, 0, 1); return smax(smax(sd_box(X, Y, Z, (0, 0, 0.5), (0.66, 0.59, 0.56), 0.38), Z - (0.50 - 0.34 * front * np.clip(1 - np.abs(X) / 0.34, 0, 1)), 0.05), 0.02 - Z, 0.04)
    sdf_mesh(shell, (-0.75, -0.68, -0.02), (0.75, 0.68, 0.75), 120, m); torus(0.61, 0.055, (0, 0, 0.20), m=M("#ff5fa2", 0.9, 0)).scale = (1.05, 0.95, 1); tube([(0.02, -0.60, 0.20), (0.14, -0.66, 0.08), (0.10, -0.64, -0.0)], 0.04, M("#ff5fa2", 0.9, 0), bez=True)
    g = mat("wineglass", "#ffffff", rough=0.02, trans=0.95, ior=1.3, coat=1); lathe([(0.0, 0.0), (0.13, 0.0), (0.02, 0.03), (0.018, 0.20), (0.12, 0.28), (0.15, 0.40), (0.12, 0.52)], g, loc=(0.80, -0.44, 0.84)); ball(0.125, (0.80, -0.44, 1.18), (1, 1, 0.55), M("#c2183f", 0.1, 1))
    t = mat("towel2", "#ff9cc5", rough=0.95, coat=0); torus(0.46, 0.12, (0, 0.02, 1.08), (-6, -4, 0), t); ball(0.34, (-0.03, 0.06, 1.22), (1.1, 1, 0.8), t)


def movie():  # two of them, one blanket, a scary film
    with Collect() as a: dumpling((0, 0, 0), 1.0, color="#ffd0dc", arms="none", mood="wow", look=(0.4, 0))
    with Collect() as b: dumpling((0, 0, 0), 1.0, color="#cfe0ff", arms="none", mood="wow", look=(-0.4, 0))
    group([o for o in a.objs if o.parent is None], (-0.42, 0.05, 0.04), (0, -5, 8), 0.76); group([o for o in b.objs if o.parent is None], (0.42, 0.05, 0.04), (0, 5, -8), 0.76)
    q = mat("quilt", "#b0246b", rough=0.9, coat=0.05, sss=0.05)
    def f(X, Y, Z): return smin(sd_box(X, Y, Z, (0, -0.10, 0.10), (0.98, 0.62, 0.20), 0.18), sd_box(X, Y, Z, (0, 0.25, 0.42), (0.98, 0.40, 0.50), 0.3), 0.2) + 0.015 * np.sin(X * 9) * np.sin(Z * 7 + 1) + 0.0 - 0.02
    def cut(X, Y, Z): return smax(f(X, Y, Z), -np.minimum(sd_ell(X, Y, Z, (-0.42, -0.30, 0.52), (0.46, 0.62, 0.40)), sd_ell(X, Y, Z, (0.42, -0.30, 0.52), (0.46, 0.62, 0.40))), 0.05)
    sdf_mesh(cut, (-1.2, -0.95, -0.1), (1.2, 0.8, 1.1), 150, q)
    for i in range(4): shape([(0.055 * math.sin(t) ** 3 * 1.2, 0.055 * (0.8125 * math.cos(t) - 0.3125 * math.cos(2 * t) - 0.125 * math.cos(3 * t) - 0.0625 * math.cos(4 * t))) for t in [k * 0.21 for k in range(30)]], 0.01, 0.003, (-0.72 + 0.48 * i, -0.76, 0.13), (78, 0, 0), M("#ff8fbf", 0.6))
    cyl(0.17, 0.32, (0, -0.86, 0.32), b=0.01, m=M("#e5304a", 0.4), r2=0.23)
    for k in range(5): box((0.045, 0.01, 0.30), (-0.17 + 0.085 * k, -1.06 + 0.03 * abs(k - 2), 0.32), (6, 0, 0), 0.004, W())
    random.seed(4); [ball(0.055, (random.uniform(-0.17, 0.17), -0.86 + random.uniform(-0.14, 0.14), 0.50 + random.uniform(0, 0.07)), (1, 0.9, 0.85), M("#fff0b8", 0.7, 0)) for _ in range(22)]


def hiding():  # nobody here but us lamps
    who("#ffe6c4", "wow", False, look=(0.8, 0), arms=[DOWN(1), DOWN(-1)])
    h = M("#ffffff", 0.7, 0.05)
    def pants(X, Y, Z): return smax(smax(sd_box(X, Y, Z, (0, 0, 0.26), (0.65, 0.58, 0.30), 0.30), Z - 0.40, 0.03), 0.03 - Z, 0.03)
    sdf_mesh(pants, (-0.72, -0.66, -0.02), (0.72, 0.66, 0.5), 110, h); torus(0.60, 0.035, (0, 0, 0.40), m=M("#ff4a3d", 0.6)).scale = (1.05, 0.94, 1)
    heart = [(0.075 * math.sin(t) ** 3 * 1.2, 0.075 * (0.8125 * math.cos(t) - 0.3125 * math.cos(2 * t) - 0.125 * math.cos(3 * t) - 0.0625 * math.cos(4 * t))) for t in [k * 0.21 for k in range(30)]]
    for x, z in ((-0.36, 0.26), (-0.12, 0.14), (0.14, 0.27), (0.38, 0.15)): shape(heart, 0.012, 0.004, (x, -0.595, z), (90, 0, 0), M("#ff4a3d", 0.5))
    lathe([(0.34, 0.52), (0.62, 0.0), (0.60, 0.0), (0.33, 0.50)], mat("shade", "#ffcf8a", rough=0.8, coat=0, emit=0.9), loc=(0, 0.02, 0.92)); torus(0.61, 0.025, (0, 0.02, 0.92), m=GOLD()); torus(0.34, 0.02, (0, 0.02, 1.44), m=GOLD()); tube([(0.40, -0.44, 0.92), (0.40, -0.46, 0.76)], 0.010, GOLD()); ball(0.03, (0.40, -0.46, 0.74), m=GOLD())


def disco():  # the party is in here
    who("#c9b6ff", "happy", arms=[UP(1), DOWN(-1)])
    k = M("#ff5fa2", 0.1, 1)
    for s in (-1, 1): shape([(0.19 * math.sin(t) ** 3 * 1.15, 0.19 * (0.8125 * math.cos(t) - 0.3125 * math.cos(2 * t) - 0.125 * math.cos(3 * t) - 0.0625 * math.cos(4 * t))) for t in [q * 0.21 for q in range(30)]], 0.05, 0.018, (s * 0.235, -0.57, 0.66), (90, 0, 0), k)
    capsule((-0.06, -0.58, 0.70), (0.06, -0.58, 0.70), 0.022, k)
    m = mat("mirror", "#eef2ff", rough=0.06, metal=1.0, coat=0.4, sss=0); bpy.ops.mesh.primitive_uv_sphere_add(radius=0.27, segments=18, ring_count=10, location=(0.86, -0.14, 1.36)); give(bpy.context.object, m); capsule((0.86, -0.14, 1.62), (0.86, -0.14, 1.9), 0.012, GOLD())
    hair = M("#ff8c42", 0.95, 0); random.seed(2); [ball(random.uniform(0.17, 0.24), (0.52 * math.cos(a) * r, 0.05 + 0.45 * math.sin(a) * r, 1.12 + 0.34 * (1 - r)), m=hair) for a, r in [(random.uniform(0, 6.28), random.uniform(0.2, 1)) for _ in range(34)]]
    light("AREA", (0.2, -2.0, 1.8), (0.4, -0.2, 1.0), 60, "#ff5fa2", 0.5); light("AREA", (1.8, -1.6, 1.0), (0.6, -0.2, 1.0), 60, "#31b9ff", 0.5)


def charmer():  # expecting somebody else
    who("#ffdcc9", "smile", False, look=(0.3, 0.1), arms=[DOWN(-1), [(0.55, -0.05, 0.54), (0.80, -0.28, 0.46), (0.40, -0.66, 0.40)]])
    hr = M("#241a45", 0.15, 1); ball(0.54, (0, 0.06, 1.0), (1.06, 1, 0.52), hr); tube([(-0.40, -0.30, 1.12), (0.02, -0.44, 1.30), (0.44, -0.28, 1.12)], 0.14, hr, bez=True)
    tube([(-0.16, -0.565, 0.485), (0, -0.585, 0.52), (0.16, -0.565, 0.485)], 0.028, hr, bez=True)
    b = M("#e5304a", 0.4, 0.6); [shape([(0, 0), (s * 0.20, 0.10), (s * 0.20, -0.10)][:: s], 0.07, 0.03, (0, -0.60, 0.17), (90, 0, 0), b) for s in (-1, 1)]; ball(0.05, (0, -0.63, 0.17), m=b)
    st = M("#38b86a", 0.5); capsule((0.40, -0.74, 0.28), (0.44, -0.74, 0.76), 0.02, st); shape([(0, 0), (0.14, 0.05), (0.20, 0.0), (0.10, -0.05)], 0.02, 0.008, (0.42, -0.74, 0.50), (90, 0, 0), st)
    r = M("#ff2d55", 0.45, 0.5); ball(0.10, (0.44, -0.74, 0.84), m=r); [ball(0.085, (0.44 + 0.075 * math.cos(a), -0.74 + 0.06 * math.sin(a), 0.82), (1, 0.8, 1.1), r) for a in (0, 1.25, 2.5, 3.75, 5.0)]


def cop():  # off duty
    who("#e9d3bd", "smile", arms=[DOWN(1), [(-0.55, -0.05, 0.54), (-0.82, -0.28, 0.52), (-0.50, -0.70, 0.52)]])
    n = M("#1c2f6b", 0.55, 0.3)
    def cap(X, Y, Z): return smin(smax(sd_ell(X, Y, Z, (0, 0, 0.14), (0.60, 0.56, 0.17)), -Z + 0.02, 0.04), sd_box(X, Y, Z, (0, 0, 0.02), (0.46, 0.44, 0.10), 0.2), 0.05)
    sdf_mesh(cap, (-0.7, -0.7, -0.12), (0.7, 0.7, 0.42), 110, n, (0, 0.02, 1.06), (-6, 6, 0)); torus(0.47, 0.03, (0, 0.02, 1.08), (-6, 6, 0), GOLD()); ball(0.42, (0, -0.24, 1.03), (1, 0.75, 0.10), M("#120d28", 0.1, 1)); shape(star(0.10, 0.045), 0.03, 0.01, (0.03, -0.56, 1.20), (80, 0, 0), GOLD())
    d = M("#d99a4e", 0.6, 0.2); torus(0.15, 0.085, (-0.42, -0.80, 0.56), (70, 0, 0), d); torus(0.15, 0.080, (-0.42, -0.825, 0.565), (70, 0, 0), M("#ff7fb0", 0.2, 1)); random.seed(3); [capsule((-0.42 + 0.15 * math.cos(a), -0.905, 0.56 + 0.15 * math.sin(a)), (-0.40 + 0.15 * math.cos(a), -0.908, 0.585 + 0.15 * math.sin(a)), 0.009, M(random.choice(["#ffffff", "#ffd23a", "#31b9ff"]))) for a in [k * 0.6 for k in range(10)]]
    shape(star(0.13, 0.06), 0.03, 0.012, (0.30, -0.575, 0.24), (90, 0, 0), GOLD())


def grump():  # do not disturb
    who("#d5d0f0", "squeeze", False, arms=[DOWN(-1), HOLD(1, 0.34, -0.70)])
    m = M("#5a2fa0", 0.6, 0.3); shape(rrect(0.92, 0.30, 0.14), 0.07, 0.03, (0, -0.545, 0.94), (82, 0, 0), m); torus(0.56, 0.028, (0, 0.0, 0.96), m=M("#3a1d70", 0.8, 0)).scale = (1.08, 0.96, 1)
    for s in (-1, 1): tube([(s * 0.22 - 0.09, -0.60, 0.945), (s * 0.22, -0.61, 0.915), (s * 0.22 + 0.09, -0.60, 0.945)], 0.014, M("#ffd6f0"), bez=True)
    with Collect() as c:
        shape(rrect(0.42, 0.66, 0.08), 0.03, 0.01, (0, 0, 0), (90, 0, 0), M("#ff4a6e", 0.4, 0.6), holes=[[(0.09 * math.cos(-a), 0.20 + 0.09 * math.sin(-a)) for a in [k * 0.4 for k in range(16)]]]); [text("Z", s, 0.006, (x, -0.022, z), (90, 0, 0), W(), b=0.003) for x, z, s in ((-0.08, -0.16, 0.22), (0.05, -0.05, 0.16), (0.12, 0.04, 0.11))]
    group(c.objs, (0.22, -0.80, 0.34), (0, 6, 0), 0.92)
    for s in (-1, 1): capsule((s * 0.34, -0.54, 0.80), (s * 0.13, -0.55, 0.74), 0.024, INK())


def tub():  # the water is lovely
    k = "#ffe0d2"; dumpling((0, 0.02, 0.38), 1.0, color=k, arms="none", pip=False, mood="happy"); tube([(-0.55, 0, 1.0), (-0.84, -0.04, 1.16), (-0.88, -0.08, 1.46)], 0.085, mat("skin2", k, rough=0.34, coat=0.55, sss=0.2), bez=True)
    w = mat("enamel", "#ffffff", rough=0.12, coat=1, sss=0.05)
    def bath(X, Y, Z): return smax(smax(sd_box(X, Y, Z, (0, -0.12, 0.26), (0.98, 0.74, 0.34), 0.32), -sd_box(X, Y, Z, (0, -0.12, 0.46), (0.88, 0.64, 0.44), 0.28), 0.03), Z - 0.52, 0.03)
    sdf_mesh(bath, (-1.1, -1.0, -0.12), (1.1, 0.75, 0.6), 150, w)
    random.seed(8); f = mat("foam", "#fbfdff", rough=0.4, coat=0.4, sss=0.2); [ball(random.uniform(0.09, 0.17), (random.uniform(-0.82, 0.82), random.uniform(-0.70, -0.46), 0.50 + random.uniform(-0.03, 0.05)), m=f) for _ in range(46)]; [ball(random.uniform(0.05, 0.09), (random.uniform(-0.3, 0.3), 0.0 + random.uniform(-0.2, 0.2), 1.54 + random.uniform(0, 0.12)), m=f) for _ in range(16)]
    y = M("#ffd23a", 0.3, 0.9); ball(0.15, (0.58, -0.62, 0.70), (1.15, 0.9, 0.8), y); ball(0.105, (0.50, -0.66, 0.86), m=y); ball(0.045, (0.41, -0.72, 0.85), (1.4, 0.9, 0.5), M("#ff8c42")); ball(0.014, (0.46, -0.755, 0.89), m=INK())
    for x, z in ((0.84, 0.0), (-0.84, 0.0)): ball(0.10, (x, -0.55, z - 0.06), m=GOLD())


TOWN = dict(mask=mask, noodle=noodle, gamer=gamer, catlady=catlady, singer=singer, lifter=lifter, worker=worker, cook=cook, sleeper=sleeper, nosy=nosy, granny=granny, planter=planter)
MOTEL = dict(robe=robe, movie=movie, hiding=hiding, disco=disco, charmer=charmer, cop=cop, grump=grump, tub=tub)


# ------------------------------------------------------------------ things
def chute(col, dark):
    """what brings one of ours down to the van"""
    a, b = M(col, 0.6, 0.2), M("#fff6e6", 0.6, 0.2)
    for i in range(8):
        a0, a1 = [math.radians(180 * k / 8) for k in (i, i + 1)]; vs = []; fs = []; n = 10
        for j in range(n + 1):
            p = math.radians(90 * j / n)
            for t in (a0, (a0 + a1) / 2, a1):
                puff = 1.05 if t not in (a0, a1) else 1.0; vs.append((-math.cos(t) * math.sin(p) * puff, -0.35 * math.sin(t) * math.sin(p) * puff, math.cos(p) * 0.72 * puff))
        for j in range(n):
            for q in range(2): fs.append((j * 3 + q, j * 3 + q + 1, (j + 1) * 3 + q + 1, (j + 1) * 3 + q))
        me = bpy.data.meshes.new("gore"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("gore", me); bpy.context.collection.objects.link(o); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.03; u = o.modifiers.new("u", "SUBSURF"); u.levels = u.render_levels = 2; smooth(o); give(o, a if i % 2 == 0 else b); o.location = (0, 0, 1.1)
    for k in range(5): tube([(-0.96 + 0.48 * k, -0.35 * math.sin(math.radians(45 * k)), 1.12), ((-0.96 + 0.48 * k) * 0.16, -0.05, 0.05)], 0.008, M("#fff6e6"))


def van(col, dark):
    """each side has one, round the corner"""
    p = mat("paint", col, rough=0.22, coat=1.0, sss=0.0); d = mat("paintd", dark, rough=0.3, coat=0.8, sss=0); g = mat("win", "#1b1440", rough=0.05, coat=1, sss=0); k = M("#1a1630", 0.6, 0.2)
    def f(X, Y, Z): return smin(sd_box(X, Y, Z, (0.25, 0, 0.78), (1.35, 0.60, 0.55), 0.24), sd_box(X, Y, Z, (-1.0, 0, 0.58), (0.62, 0.58, 0.36), 0.22), 0.22)
    sdf_mesh(f, (-1.8, -0.75, 0.1), (1.75, 0.75, 1.5), 170, p)
    box((3.25, 1.24, 0.16), (-0.02, 0, 0.30), r=0.07, m=d)
    for x in (-0.95, 0.95): cyl(0.31, 0.26, (x, -0.50, 0.24), (90, 0, 0), 0.06, k); cyl(0.17, 0.28, (x, -0.51, 0.24), (90, 0, 0), 0.03, mat("hub", "#d8d6ea", rough=0.25, metal=0.8)); torus(0.36, 0.05, (x, -0.58, 0.26), (90, 0, 0), d)
    for x, w in ((0.05, 0.52), (0.72, 0.52)): shape(rrect(w, 0.36, 0.09), 0.04, 0.012, (x, -0.605, 0.98), (90, 0, 0), g)
    shape([(-0.60, -0.16), (-0.60, 0.20), (-0.86, 0.20), (-1.16, -0.16)], 0.04, 0.012, (0.02, -0.60, 0.92), (90, 0, 0), g)
    for x in (0.05, 0.72):  # somebody's waiting inside
        ball(0.13, (x, -0.60, 0.90), (1.05, 0.12, 1), mat("sh", "#2f2566", rough=0.6)); shape([(-0.20, 0), (0.20, 0), (0.12, 0.06), (0.09, 0.15), (-0.09, 0.15), (-0.12, 0.06)], 0.01, 0.003, (x, -0.625, 0.98), (90, 0, 0), mat("sh2", "#2f2566", rough=0.6))
    ball(0.10, (-1.60, -0.36, 0.52), (0.5, 1, 1), mat("lamp", "#fff2c2", rough=0.1, emit=6)); ball(0.07, (1.60, -0.44, 0.60), (0.4, 1, 1.3), mat("tail", "#ff2338", rough=0.2, emit=3))
    capsule((0.90, 0.05, 1.32), (0.90, 0.05, 1.62), 0.02, k); torus(0.24, 0.035, (0.90, -0.02, 1.70), (68, 0, 25), W()); ball(0.05, (0.90, -0.08, 1.72), m=mat("dot", "#ffd23a", rough=0.2, emit=2))
    box((0.10, 0.03, 0.035), (-0.42, -0.62, 0.74), r=0.01, m=GOLD()); box((2.7, 0.02, 0.07), (0.1, -0.615, 0.62), r=0.01, m=W())


# ------------------------------------------------------------------ what is behind the glass
def room(kind):
    """a box with its front open: 4 wide, 2.9 high"""
    P = {1: ("#7d5bd0", "#4a2f8f", "#ffcf8a"), 2: ("#e7b45c", "#a8662f", "#ffe2a8"), 3: ("#3f8f86", "#235a58", "#ffd9a0"), 4: ("#8fc7e8", "#4f8fb8", "#fff3da"), 5: ("#c9604f", "#7d2f35", "#ffd08a"), 6: ("#1c1736", "#0e0b20", "#ff3a4a"), 7: ("#b0246b", "#5a1247", "#ff8fc0"), 8: ("#3a1d78", "#1d0f48", "#6fd0ff"), 9: ("#7a0f2c", "#3f0a22", "#ff9a7a")}[kind]
    wall, floor, lampc = P; w = M(wall, 0.9, 0); box((4.6, 0.1, 3.4), (0, 1.3, 1.45), r=0.01, m=w); box((4.6, 3, 0.1), (0, 0, -0.05), r=0.01, m=M(floor, 0.6, 0.2)); box((4.6, 3, 0.1), (0, 0, 2.95), r=0.01, m=w)
    for s in (-1, 1): box((0.1, 3, 3.4), (s * 2.05, 0, 1.45), r=0.01, m=w)
    if kind in (1, 5, 7, 9):
        for i in range(12): box((0.05, 0.02, 3), (-1.9 + 0.345 * i, 1.24, 1.45), r=0.005, m=M(floor, 0.9, 0))
    wood = M("#7a4526", 0.5, 0.3)
    def lamp(x, z=1.3, col=lampc, e=9):
        capsule((x, 0.9, 0), (x, 0.9, z), 0.03, GOLD()); lathe([(0.14, 0.34), (0.30, 0.0), (0.28, 0.0), (0.13, 0.33)], mat("sh", col, rough=0.8, emit=e * 0.35), loc=(x, 0.9, z)); l = light("POINT", (x, 0.7, z + 0.1), (0, 0, 0), e * 12, col)
    if kind == 1: box((2.4, 1.0, 0.45), (0.7, 0.7, 0.25), r=0.12, m=M("#f5e9ff", 0.9, 0)); box((2.5, 0.12, 1.0), (0.7, 1.2, 0.6), r=0.1, m=wood); box((0.8, 0.5, 0.25), (1.3, 0.7, 0.58), r=0.11, m=W()); lamp(-1.35); box((0.8, 0.04, 0.6), (-0.3, 1.22, 2.1), r=0.02, m=GOLD()); box((0.68, 0.05, 0.48), (-0.3, 1.2, 2.1), r=0.01, m=M("#31b9ff"))
    if kind == 2:
        box((4, 0.7, 0.85), (0, 0.95, 0.42), r=0.04, m=M("#fff3dc")); box((4, 0.4, 0.06), (0, 1.05, 1.75), r=0.02, m=wood); box((4, 0.05, 0.6), (0, 1.22, 1.15), r=0.01, m=M("#ffffff", 0.2, 0.8))
        for i, c in enumerate(("#ff6b5e", "#4be38f", "#ffd23a", "#31b9ff", "#ff9cc5", "#b072ff")): cyl(0.13, 0.32, (-1.5 + 0.55 * i, 1.0, 1.95), b=0.03, m=M(c, 0.3, 0.7))
        cyl(0.25, 0.3, (0.9, 0.85, 1.02), b=0.04, m=M("#e5304a", 0.3, 0.8)); lamp(-1.7, 1.2, "#ffd9a0", 8)
    if kind == 3:
        for z in (0.35, 1.0, 1.65, 2.3): box((3.2, 0.4, 0.05), (0.4, 1.05, z), r=0.01, m=wood)
        random.seed(5); x = -1.05
        for z in (0.38, 1.03, 1.68):
            x = -1.1
            while x < 1.9: t = random.uniform(0.07, 0.15); h = random.uniform(0.36, 0.55); box((t, 0.28, h), (x + t / 2, 1.0, z + h / 2), r=0.01, m=M(random.choice(["#ff6b5e", "#ffd23a", "#31b9ff", "#4be38f", "#f5f4fd", "#b072ff", "#ff9cc5"]), 0.6)); x += t + 0.01
        lamp(-1.6, 1.5)
    if kind == 4:
        for i in range(13): box((0.012, 0.01, 3), (-2 + 0.333 * i, 1.245, 1.45), r=0.002, m=W())
        for i in range(9): box((4.2, 0.01, 0.012), (0, 1.245, 0.2 + 0.333 * i), r=0.002, m=W())
        box((0.9, 0.05, 1.1), (-0.9, 1.22, 1.75), r=0.2, m=mat("mir", "#dff2ff", rough=0.03, metal=1)); box((1.1, 0.5, 0.18), (-0.9, 1.0, 0.95), r=0.06, m=W()); capsule((1.2, 1.1, 0.9), (1.2, 1.1, 2.4), 0.04, GOLD()); cyl(0.22, 0.05, (1.2, 0.9, 2.4), b=0.02, m=GOLD()); light("POINT", (0.4, -0.2, 2.6), (0, 0, 0), 90, lampc)
    if kind == 5: box((2.7, 0.9, 0.5), (0.3, 0.75, 0.3), r=0.16, m=M("#2f6f8f", 0.9, 0)); box((2.7, 0.35, 0.95), (0.3, 1.05, 0.6), r=0.16, m=M("#2f6f8f", 0.9, 0)); lamp(-1.6, 1.4); cyl(0.2, 0.3, (1.75, 0.8, 0.15), b=0.03, m=W()); [tube([(1.75, 0.8, 0.3), (1.75 + 0.2 * math.cos(a), 0.8, 0.8), (1.75 + 0.5 * math.cos(a), 0.8, 1.05 + 0.2 * math.sin(a * 3))], 0.06, M("#38b86a"), bez=True, radii=[0.4, 0.8, 1.3]) for a in (0.3, 1.2, 2.0, 2.9)]; [box((0.5, 0.04, 0.6), (-0.3 + 0.75 * i, 1.22, 2.0), r=0.02, m=GOLD()) for i in range(2)]
    if kind == 6: light("AREA", (0, 1.0, 0.1), (0, 1.2, 2.5), 90, lampc, 2.4); box((0.7, 0.05, 1.2), (1.2, 1.2, 0.9), r=0.01, m=M("#2a2150"))
    if kind == 7:
        box((2.8, 1.0, 0.45), (0, 0.6, 0.25), r=0.16, m=M("#ff8fc0", 0.8, 0.1)); shape([(1.15 * math.sin(t) ** 3, 1.0 * (0.8125 * math.cos(t) - 0.3125 * math.cos(2 * t) - 0.125 * math.cos(3 * t) - 0.0625 * math.cos(4 * t))) for t in [k * 0.13 for k in range(48)]], 0.2, 0.08, (0, 1.15, 1.35), (90, 0, 0), M("#ff3f7f", 0.5, 0.4)); lamp(-1.65, 1.2, lampc, 9); lamp(1.65, 1.2, lampc, 9)
    if kind == 8:
        for i in range(6): box((4.2, 0.02, 0.04), (0, 1.22, 0.4 + 0.42 * i), r=0.01, m=mat(f"neon{i}", ("#ff5fa2", "#31b9ff")[i % 2], rough=0.3, emit=7))
        random.seed(6); [ball(0.05, (random.uniform(-1.9, 1.9), 1.2, random.uniform(0.3, 2.7)), (1, 0.2, 1), mat(f"spot{k}", random.choice(["#ffd23a", "#ff5fa2", "#6fd0ff", "#ffffff"]), emit=5)) for k in range(26)]; light("POINT", (0, -0.2, 2.4), (0, 0, 0), 70, "#b072ff")
    if kind == 9:
        r = M("#c2183f", 0.7, 0.2)
        for i in range(15): cyl(0.17, 3, (-2 + 0.285 * i, 1.12, 1.5), b=0, m=r)
        lamp(1.5, 1.35, lampc, 10); cyl(0.34, 0.06, (-1.2, 0.7, 0.75), b=0.02, m=wood); capsule((-1.2, 0.7, 0), (-1.2, 0.7, 0.74), 0.05, wood); lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 0.34), (0.05, 0.46), (0.05, 0.6)], M("#1f5a3a", 0.1, 1), loc=(-1.2, 0.7, 0.78))
    light("AREA", (0, -3, 3.2), (0, 0.6, 1.2), 50 if kind != 6 else 6, "#fff1dc", 3)
    camera(0, 3.9, (0, 0, 1.42), 12); s = bpy.context.scene; s.render.film_transparent = False


def wall(motel=False):
    """what the 25 windows are in: 10.6 wide, 9 high on the big screen's 16 by 9 (a hundred pixels to one)"""
    random.seed(11); top = 7.86
    brick = ["#8a6474", "#9a7080", "#7a5868", "#a97d86"] if not motel else ["#a8557f", "#b9628a", "#944a72", "#c97298"]
    ms = [M(c, 0.85, 0.05) for c in brick]; box((10.4, 0.5, top + 0.4), (5.3, 0.31, top / 2 - 0.2), r=0.01, m=M("#1c1433" if not motel else "#2a0d2c", 0.95, 0))
    me = bpy.data.meshes.new("br"); bpy.ops.mesh.primitive_cube_add(size=1); src = bpy.context.object; src.scale = (0.355, 0.10, 0.128); bpy.ops.object.transform_apply(scale=True); bevel(src, 0.014, 2); bpy.ops.object.convert(target="MESH"); mesh = src.data
    row = 0; z = 0.07
    while z < top - 0.05:
        x = 0.1 + (0.19 if row % 2 else 0)
        while x < 10.55:
            o = bpy.data.objects.new("b", mesh); bpy.context.collection.objects.link(o); o.location = (x + random.uniform(-0.004, 0.004), random.uniform(-0.012, 0.012), z); o.rotation_euler = (random.uniform(-0.03, 0.03), 0, random.uniform(-0.02, 0.02)); o.data = mesh.copy() if False else mesh
            o.material_slots; x += 0.38
        row += 1; z += 0.153
    src.hide_render = True
    mesh.materials.clear(); m = ms[0]; nt = m.node_tree; oi = nt.nodes.new("ShaderNodeObjectInfo"); r = nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.interpolation = "CONSTANT"
    for i, c in enumerate(brick):
        e = r.color_ramp.elements[i] if i < 2 else r.color_ramp.elements.new(i / 4)
        e.position = i / 4; e.color = srgb(c)
    nt.links.new(oi.outputs["Random"], r.inputs[0]); nt.links.new(r.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"]); mesh.materials.append(m)
    st = M("#8f7fc4" if not motel else "#d95a9c", 0.7, 0.1)
    box((10.75, 0.5, 0.20), (5.3, -0.02, top + 0.06), r=0.04, m=st); box((10.6, 0.36, 0.10), (5.3, 0.0, top - 0.12), r=0.03, m=st); [box((0.12, 0.30, 0.16), (0.3 + 0.5 * i, -0.02, top - 0.02), r=0.02, m=st) for i in range(21)]
    k = M("#2a2150", 0.5, 0.4)
    if not motel:  # what a roof has: a water tank, aerials, a chimney
        wd = M("#7a4b34", 0.7, 0.1); cyl(0.36, 0.50, (9.3, 0.5, top + 0.52), b=0.02, m=wd); cyl(0.42, 0.22, (9.3, 0.5, top + 0.87), b=0, m=k, r2=0.02); [torus(0.365, 0.012, (9.3, 0.5, top + q), m=k) for q in (0.36, 0.52, 0.68)]; [capsule((9.3 + s * 0.26, 0.4, top + 0.1), (9.3 + s * 0.26, 0.4, top + 0.3), 0.03, k) for s in (-1, 1)]
        capsule((7.9, 0.4, top), (7.9, 0.4, top + 0.92), 0.02, k); [capsule((7.9 - 0.32 + 0.05 * i, 0.4, top + 0.48 + 0.12 * i), (7.9 + 0.32 - 0.05 * i, 0.4, top + 0.48 + 0.12 * i), 0.012, k) for i in range(4)]; ball(0.035, (7.9, 0.4, top + 0.95), m=mat("red", "#ff2338", emit=8))
        box((0.42, 0.4, 0.56), (0.62, 0.5, top + 0.34), r=0.02, m=M("#4a3676", 0.9, 0)); box((0.52, 0.5, 0.08), (0.62, 0.5, top + 0.64), r=0.02, m=st)
    else:  # an arrow of bulbs, and a palm
        pk = mat("neonp", "#ff4f9a", rough=0.3, emit=9); bl = mat("bulb", "#ffd98a", rough=0.3, emit=9)
        tube([(8.0, 0.3, top + 0.80), (9.7, 0.3, top + 0.80), (9.7, 0.3, top + 0.42), (9.95, 0.3, top + 0.42), (9.60, 0.3, top + 0.14), (9.25, 0.3, top + 0.42), (9.45, 0.3, top + 0.42), (9.45, 0.3, top + 0.58), (8.0, 0.3, top + 0.58)], 0.03, pk, cyclic=True); [ball(0.04, (8.1 + 0.2 * i, 0.26, top + 0.93), m=bl) for i in range(9)]
        tube([(0.7, 0.5, top), (0.80, 0.5, top + 0.35), (0.72, 0.5, top + 0.66)], 0.06, M("#6b3f5a", 0.8, 0), bez=True); [tube([(0.72, 0.5, top + 0.66), (0.72 + 0.35 * math.cos(a), 0.5, top + 0.82 + 0.1 * math.sin(a)), (0.72 + 0.62 * math.cos(a), 0.5, top + 0.60 + 0.22 * math.sin(a))], 0.05, mat("leaf", "#2fd08a", rough=0.4, emit=0.3), bez=True, radii=[0.7, 1.2, 0.3]) for a in (0.1, 0.8, 1.5, 2.2, 3.0)]
        [tube([(0.02, -0.16, top - 0.3 - 0.06 * i), (10.6, -0.16, top - 0.3 - 0.06 * i)], 0.012, mat(f"ln{i}", ("#ff4f9a", "#6fd0ff")[i], emit=7)) for i in range(2)]
    capsule((10.35, -0.10, -0.2), (10.35, -0.10, top - 0.15), 0.06, k); [torus(0.075, 0.02, (10.35, -0.10, q), m=k) for q in (1.0, 2.9, 4.8, 6.7)]
    light("AREA", (-3, -7, 13), (5, 0, 4), 1300, "#a9b8ff" if not motel else "#c9a4ff", 5); light("AREA", (17, -6, 3), (9, 0, 4), 300, "#ff9ac0" if not motel else "#b98cff", 3, 6); light("AREA", (5, -9, -3), (5, 0, 3), 260, "#ffc890" if not motel else "#ff8fbf", 6)
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.35


def bricks():
    """the same wall on a phone: a square that goes on in every direction"""
    random.seed(5)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0.06, 0), rotation=(math.pi / 2, 0, 0)); give(bpy.context.object, M("#191130", 0.95, 0))
    cell = {}
    for row in range(-1, 9):
        for c in range(-1, 5):
            x = -1 + 0.5 * c + (0.25 if row % 2 else 0); z = -1 + 0.25 * row + 0.125; key = (c % 4, row % 8); cell.setdefault(key, (random.uniform(-0.014, 0.014), random.uniform(-0.03, 0.03), random.uniform(-0.02, 0.02), random.choice(["#8a6474", "#9a7080", "#7a5868", "#a97d86"])))
            y, a, b, col = cell[key]; o = box((0.465, 0.12, 0.215), (x + 0.25, y, z), r=0.022, m=M(col, 0.85, 0.05), seg=3); o.rotation_euler = (a, 0, b)
    light("AREA", (-3, -8, 8), (0, 0, 0), 760, "#b4c0ff", 8); light("AREA", (4, -8, -5), (0, 0, 0), 160, "#ffb0c8", 8)


def rain(to):
    """drops falling straight, on a tile that goes on up and down (the page leans it): drawn, not lit"""
    W_, H_, k = 256, 384, 4; px = Image.new("L", (W_ * k, H_ * k), 0); dr = ImageDraw.Draw(px); random.seed(5)
    for _ in range(30):
        x = random.uniform(4, W_ - 4) * k; y = random.uniform(0, H_) * k; l = random.uniform(16, 44) * k; a = int(random.uniform(50, 150))
        for s in range(60): yy = (y + l * s / 60) % (H_ * k); dr.line([(x, yy), (x, min(H_ * k - 1, yy + l / 60 + 1))], fill=int(a * (s / 60) ** 1.2), width=random.choice([3, 4]))
    im = Image.new("RGBA", (W_, H_), (206, 214, 255, 0)); im.putalpha(px.resize((W_, H_), Image.LANCZOS)); im.save(to, quality=70, method=6)


THINGS = {"chute-red": lambda: chute("#ff4a3d", "#c91f1b"), "chute-blue": lambda: chute("#2fa8ff", "#1261d6"), "van-red": lambda: van("#ff4a3d", "#a81616"), "van-blue": lambda: van("#2fa8ff", "#0f4fae")}
ROOMS = {f"room{k}": (lambda k=k: room(k)) for k in range(1, 10)}
WALLS = {"wall": lambda: wall(), "wall-motel": lambda: wall(True), "bricks": bricks}


def shoot(png, w, h, samples):
    s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = png; bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    every = {**TOWN, **MOTEL, **THINGS, **ROOMS, **WALLS}
    for name in [a for a in args if not a.startswith("--")] or [*every, "rain"]:
        if name == "rain": rain(f"{ART}/rain.webp"); continue
        start = time.time(); reset(); png = f"{OUT}/passphrase-{name}.png"; k = 0.5 if draft else 1; n = 14 if draft else 48; size = None
        if name in ROOMS: every[name](); w, h, size = 520, 390, (400, 300)
        elif name in WALLS:
            every[name]()
            if name == "bricks": camera(0, 2, (0, 0, 0), 12); bpy.context.scene.render.film_transparent = False; w, h, size = 512, 512, (384, 384)
            else: camera(0, 10.6, (5.3, 0, 4.5), 20); w, h, size = 1272, 1080, (1060, 900); n = 14 if draft else 40
        elif name in THINGS:
            studio(); bounce(color="#8f86c8"); every[name]()
            if name.startswith("van"): camera(8, 3.9, (0, 0, 0.86)); w, h, size = 760, 440, (640, 370)
            else: camera(6, 2.3, (0, 0, 0.96)); w, h, size = 480, 480, (320, 320)
        else: studio(); bounce(color="#8f86c8"); every[name](); camera(20, 2.28, (0, 0, 0.72)); w, h, size = 480, 480, (288, 288)
        shoot(png, int(w * k), int(h * k), n)
        if not draft: im = Image.open(png); im.convert("RGB" if name in ROOMS or name == "bricks" else "RGBA").resize(size, Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
