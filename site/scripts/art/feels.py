"""How somebody at the table feels (shared/loud.ts, FEELS): the faces, the bodies that change colour with them, and what comes off them.
Drawn in the same place under the same light as the rest of 骰子团子 (guests.py), so the page lays them over one another.

    python feels.py [rage cry …] [--draft]     every picture of these moods (all of them without a name): about ten seconds each on two cores

    guest/face-<mood>            every mood's own face
    guest/body-<mood>, arm-…     rage, rich, frozen, stone and ghost: not the seat's colour any more
    guest/feel-<what>            as big as they are: the fire behind, the ice on the head
    guest/hush                   no mood: two strips of tape over the mouth, for whoever the host keeps quiet (SeatView.quiet)
    feel/<bit>                   small things that fly off: steam, tear, heart, coin, bolt, flake, star, soul, sweat, bubble

A picture already live never changes in place (phones keep it a year): a new one gets a new name."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from guests import FACE as K, PX, body, camera, eye, hidden, skin
from kit import *

ART, OUT = os.path.join(HERE, "../../public/art/v1"), os.path.join(HERE, "out")
args = sys.argv[1:]
draft = "--draft" in args
Y, Z = -0.50, 0.565   # where the face is on the body


# ------------------------------------------------------------------ what a face is made of
def ink(): return mat("ink", "ink", rough=0.25, coat=1.0, sss=0)
def white(e=0.12): return mat("wht", "#ffffff", rough=0.22, coat=0.9, sss=0.1, emit=e)
def dot(x, z, r=0.085, sx=1.0, sz=1.18, m=None, y=0.0, depth=0.45): return ball(r * K, (x * K, Y + y, Z + z * K), (sx, depth, sz), m or ink())
def glint(x, z, r=0.030): dot(x, z, r, 1, 1, mat("glint", "white", rough=0.1, emit=0.6), -0.040 * K, 0.6)
def line(pts, r=0.022, m=None, bez=True, y=0.0): return tube([(x * K, Y - 0.012 + y, Z + z * K) for x, z in pts], r * K, m or ink(), bez=bez)
def flat(pts, x=0.0, z=0.0, m=None, y=0.0, depth=0.05, b=0.012, s=1.0): return shape([(px * K * s, pz * K * s) for px, pz in pts], depth * K, b * K, (x * K, Y - 0.010 + y, Z + z * K), (90, 0, 0), m or ink())
def cheeks(c="#ff9cc5", k=1.0, z=-0.17, x=0.36):
    for s in (-1, 1): ball(0.10 * K * k, (s * x * K, Y + 0.02 * K, Z + z * K), (1.15, 0.28, 0.66), mat("cheek", c, rough=0.5, coat=0.2))
def pip(c="#ffffff"): ball(0.078, (0, -0.505, 0.935), (1, 0.35, 1), mat("pip", c, rough=0.3, coat=1))
def arc(cx, cz, r, a0, a1, ry=None, n=14): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + (ry or r) * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def half(x, z, r=0.095, turn=0.0):
    """an eye half shut: the lower half of it, a heavy lid lying on top"""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); spin = lambda pts: [(c * a - s * b, s * a + c * b) for a, b in pts]
    flat(spin(arc(0, 0, r, 180, 360, r * 1.12)), x, z); line([(x + a, z + b) for a, b in spin([(-r * 1.32, 0.004), (0, 0.016), (r * 1.32, 0.004)])], 0.024)
def soft(pts, turns=2):
    """a closed outline with its corners worn off (each cut twice): a sharp one makes the bevel throw a spike"""
    for _ in range(turns): pts = [q for (ax, az), (bx, bz) in zip(pts, pts[1:] + pts[:1]) for q in ((ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25), (ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75))]
    return pts
def heart_pts(s): return soft([(s * x, s * z) for x, z in ((0, 0.50), (0.20, 0.78), (0.52, 0.86), (0.86, 0.66), (0.94, 0.28), (0.74, -0.14), (0.38, -0.56), (0, -0.92), (-0.38, -0.56), (-0.74, -0.14), (-0.94, 0.28), (-0.86, 0.66), (-0.52, 0.86), (-0.20, 0.78))])
def wail(w, h, z, tongue=True):
    """a mouth wide open, wider at its foot"""
    flat([(-w * 0.62, h * 0.5), (w * 0.62, h * 0.5), (w, -h * 0.28), (w * 0.72, -h * 0.5), (-w * 0.72, -h * 0.5), (-w, -h * 0.28)], 0, z, b=0.022)
    if tongue: dot(0, z - h * 0.27, w * 0.62, 1.05, 0.42, mat("tongue", "#ff5c8d", rough=0.3, coat=0.8), -0.030, 0.3)
def dollar(x, z, r):
    g = mat("gold", "#ffd24a", rough=0.2, metal=0.4, coat=1, sss=0, emit=0.28); d = mat("goldd", "#a35f00", rough=0.3, coat=0.6, sss=0)
    cyl(r * K, 0.06 * K, (x * K, Y - 0.02, Z + z * K), (90, 0, 0), 0.014, g); torus(r * K * 0.88, 0.012 * K, (x * K, Y - 0.055, Z + z * K), (90, 0, 0), g)
    q = r * 0.42; line([(x + q, z + q * 0.80), (x, z + q * 1.15), (x - q * 0.95, z + q * 0.55), (x, z), (x + q * 0.95, z - q * 0.55), (x, z - q * 1.15), (x - q, z - q * 0.80)], 0.016, d, y=-0.045); line([(x, z + q * 1.6), (x, z - q * 1.6)], 0.012, d, bez=False, y=-0.045)


def rage():
    for s in (-1, 1): dot(s * 0.25, -0.01, 0.082, 1.0, 1.0); glint(s * 0.25 - 0.022, 0.025); line([(s * 0.075, 0.055), (s * 0.40, 0.205)], 0.042, bez=False)
    flat(rrect(0.36, 0.175, 0.055), 0, -0.225, b=0.016); flat(rrect(0.30, 0.115, 0.03), 0, -0.225, white(), -0.022, 0.03, 0.008)
    line([(-0.15, -0.225), (0.15, -0.225)], 0.008, bez=False, y=-0.030)
    for x in (-0.09, -0.03, 0.03, 0.09): line([(x, -0.172), (x, -0.278)], 0.008, bez=False, y=-0.030)
    v = mat("vein", "#6d0512", rough=0.3, coat=0.8, sss=0)
    for a in range(4):
        c, s = math.cos(math.pi / 2 * a), math.sin(math.pi / 2 * a); line([(0.345 + c * px - s * pz, 0.315 + s * px + c * pz) for px, pz in ((0.022, 0.078), (0.030, 0.030), (0.078, 0.022))], 0.017, v)
def cry():
    for s in (-1, 1): line([(s * 0.36, 0.00), (s * 0.25, 0.055), (s * 0.14, -0.005)], 0.026); line([(s * 0.15, 0.185), (s * 0.35, 0.115)], 0.022, bez=False); ball(0.075 * K, (s * 0.30 * K, Y - 0.005, Z - 0.065 * K), (1.25, 0.4, 0.72), mat("pool", "#66c8ff", rough=0.05, coat=1, sss=0.1, emit=0.25))
    cheeks("#ff7fa8", 1.0, -0.20); wail(0.17, 0.235, -0.255)
def love():
    h = mat("hrt", "#ff2464", rough=0.12, coat=1, sss=0.1, emit=0.22)
    for s in (-1, 1): flat(heart_pts(0.135), s * 0.255, 0.02, h, b=0.022, depth=0.07); glint(s * 0.255 - 0.055, 0.075, 0.026)
    flat([(0.125 * math.cos(math.radians(t)), 0.13 * math.sin(math.radians(t))) for t in range(180, 361, 12)], 0, -0.135); dot(0, -0.215, 0.062, 1, 0.62, mat("tongue", "#ff5c8d", rough=0.3, coat=0.8), -0.028, 0.25); cheeks("#ff6fa6", 1.15)
def shy():
    for s in (-1, 1): dot(s * 0.25 + 0.035, -0.045, 0.078); glint(s * 0.25 + 0.045, -0.015, 0.026); line([(s * 0.16 + 0.01, 0.150), (s * 0.34 + 0.01, 0.105)], 0.018, bez=False)
    cheeks("#ff5f95", 1.45, -0.175, 0.37); b = mat("blush", "#e8286c", rough=0.4, coat=0.5, sss=0)
    for s in (-1, 1):
        for i in (-1, 0, 1): x = s * 0.375 + i * 0.05; line([(x + 0.016, -0.140), (x - 0.016, -0.205)], 0.011, b, bez=False, y=-0.018)
    line([(-0.075, -0.225), (-0.035, -0.205), (0.0, -0.228), (0.035, -0.205), (0.075, -0.225)], 0.018)
def smug():
    for s in (-1, 1): half(s * 0.25 + 0.01, 0.03, 0.092)
    line([(0.14, 0.165), (0.25, 0.215), (0.37, 0.180)], 0.024); line([(-0.37, 0.120), (-0.25, 0.140), (-0.14, 0.110)], 0.024)
    line([(-0.11, -0.195), (0.0, -0.205), (0.10, -0.170), (0.165, -0.095)], 0.024); line([(0.150, -0.075), (0.185, -0.105)], 0.016, bez=False); cheeks()
def rich():
    for s in (-1, 1): cyl(0.152 * K, 0.05 * K, (s * 0.255 * K, Y - 0.004, Z + 0.015 * K), (90, 0, 0), 0.012, ink()); dollar(s * 0.255, 0.015, 0.125)
    flat([(0.175 * math.cos(math.radians(t)), 0.165 * math.sin(math.radians(t))) for t in range(180, 361, 10)], 0, -0.125, b=0.016)
    flat([(0.140 * math.cos(math.radians(t)), 0.060 * math.sin(math.radians(t))) for t in range(180, 361, 10)], 0, -0.140, white(), -0.024, 0.03, 0.008); flat(rrect(0.045, 0.045, 0.01), 0.06, -0.160, mat("tooth", "gold", rough=0.15, metal=0.8, coat=1, sss=0), -0.040, 0.02, 0.006); cheeks("#ff8f6b")
def drunk():
    half(-0.25, 0.015, 0.092, 7); line([(0.150, 0.00), (0.250, 0.045), (0.350, 0.00)], 0.024); cheeks("#ff4f6e", 1.5, -0.165, 0.36); dot(0, -0.085, 0.070, 1.15, 0.9, mat("nose", "#ff3f5c", rough=0.2, coat=1, sss=0.2), -0.02, 0.6); glint(-0.02, -0.062, 0.018)
    line([(-0.13, -0.215), (-0.065, -0.190), (0.0, -0.220), (0.065, -0.190), (0.13, -0.215)], 0.022); dot(0.05, -0.262, 0.050, 0.95, 1.05, mat("tongue", "#ff5c8d", rough=0.3, coat=0.8), -0.004, 0.32)
def hyped():
    g = mat("starry", "#ffd21f", rough=0.14, coat=1, sss=0.05, emit=0.5)
    for s in (-1, 1): flat(star(0.155, 0.075), s * 0.255, 0.02, ink(), depth=0.05, b=0.02); flat(star(0.120, 0.057), s * 0.255, 0.02, g, -0.028, 0.04, 0.012)
    wail(0.165, 0.225, -0.225); flat(rrect(0.19, 0.045, 0.015), 0, -0.145, white(), -0.026, 0.03, 0.008); cheeks("#ff7a5c", 1.1)
def frozen():
    for s in (-1, 1): dot(s * 0.25, 0.015, 0.108, 1, 1.12, white(), 0, 0.4); dot(s * 0.25, 0.01, 0.034, 1, 1.1, None, -0.045); line([(s * 0.15, 0.205), (s * 0.35, 0.165)], 0.020, bez=False)
    flat(rrect(0.30, 0.125, 0.045), 0, -0.215, b=0.014); flat(rrect(0.245, 0.075, 0.02), 0, -0.215, white(), -0.022, 0.03, 0.008); line([(-0.115 + 0.0383 * i, -0.215 + (0.018 if i % 2 else -0.018)) for i in range(7)], 0.010, bez=False, y=-0.034); cheeks("#6fb7ff", 1.0)
def stone():
    for s in (-1, 1): dot(s * 0.25, 0.0, 0.040, 1, 1.0)
    line([(-0.10, -0.205), (0.10, -0.205)], 0.020, bez=False); b = mat("gloom", "#2b2a45", rough=0.6, coat=0, sss=0)
    for i, L in enumerate((0.20, 0.15, 0.10)): line([(0.235 + 0.075 * i, 0.375), (0.235 + 0.075 * i, 0.375 - L)], 0.014, b, bez=False)
def ghost():
    for s in (-1, 1): line([(s * 0.25 - 0.07, 0.075), (s * 0.25 + 0.07, -0.055)], 0.026, bez=False); line([(s * 0.25 + 0.07, 0.075), (s * 0.25 - 0.07, -0.055)], 0.026, bez=False)
    dot(0, -0.215, 0.085, 0.95, 1.25, None, 0, 0.35)
def sleepy():
    for s in (-1, 1): half(s * 0.25, -0.02, 0.088, -s * 6); line([(s * 0.15, 0.135), (s * 0.35, 0.115)], 0.018, bez=False)
    dot(-0.005, -0.205, 0.048, 1.15, 0.85, None, 0, 0.35); ball(0.032 * K, (0.075 * K, Y - 0.03, Z - 0.275 * K), (0.85, 0.5, 1.35), mat("drool", "#8ddcff", rough=0.04, coat=1, sss=0.1, emit=0.3)); cheeks()


# ------------------------------------------------------------------ bodies that aren't the seat's colour any more
def coloured(name):
    m = dict(rage=lambda: mat("skin", "#e3122c", rough=0.30, coat=0.7, sss=0.14, emit=0.10), rich=lambda: mat("skin", "#ffc62e", rough=0.24, metal=0.45, coat=1.0, sss=0.05, emit=0.16), frozen=lambda: mat("skin", "#8fd8ff", rough=0.06, coat=1.0, sss=0.35, spec=0.8, emit=0.10),
             stone=lambda: mat("skin", "#86849a", rough=0.92, coat=0.0, sss=0), ghost=lambda: mat("skin", "#e9e4ff", rough=0.5, coat=0.3, sss=0.35, emit=0.16))[name]()
    return m
def whole(name):
    m = coloured(name); box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=m, seg=14)
    for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), m)
    if name == "stone":
        c = mat("crack", "#2f2d40", rough=1, coat=0, sss=0); f = lambda pts, r: tube([(x, -0.512 + 0.10 * max(0, abs(x) - 0.36) * 2, z) for x, z in pts], r, c)
        f([(-0.50, 0.98), (-0.40, 0.92), (-0.43, 0.83), (-0.31, 0.78), (-0.33, 0.71)], 0.010); f([(-0.50, 0.42), (-0.41, 0.36), (-0.44, 0.27), (-0.33, 0.22), (-0.35, 0.15)], 0.011); f([(-0.41, 0.36), (-0.31, 0.38)], 0.007); f([(0.14, 0.12), (0.20, 0.20), (0.15, 0.25)], 0.008)
def limb(name): tube([(0, 0, 0.62), (0.015, 0, 0.88), (0, 0, 1.16)], 0.092, coloured(name), bez=True)


# ------------------------------------------------------------------ as big as they are
def flames():
    """the fire behind somebody furious: tongues of it, one before another"""
    def tongue(x, r, h, lean, z0=0.10, n=16):
        mid = lambda t: x + lean * math.sin(t * math.pi * 1.15) * h * 0.30 + x * 0.16 * t; w = lambda t: r * (1 - t) ** 0.75 * (1 + 0.55 * t)
        up = [(mid(i / n) + w(i / n), z0 + h * i / n) for i in range(n + 1)]; all_ = up + [(mid(i / n) - w(i / n), z0 + h * i / n) for i in range(n - 1, -1, -1)]
        return [(px * 0.80, z0 + (pz - z0) * 0.88) for px, pz in all_]   # (inside the picture, tips and all)
    for y, c, e, all_ in ((0.62, "#ff3d14", 0.85, ((-0.72, 0.20, 0.92, -0.9), (-0.52, 0.26, 1.34, 0.7), (-0.20, 0.30, 1.62, -0.8), (0.14, 0.30, 1.78, 0.6), (0.48, 0.27, 1.42, -0.7), (0.72, 0.20, 0.98, 0.9))), (0.56, "#ff8f1a", 1.05, ((-0.60, 0.20, 0.88, 0.8), (-0.34, 0.25, 1.28, -0.7), (0.02, 0.28, 1.48, 0.7), (0.36, 0.24, 1.22, -0.8), (0.62, 0.19, 0.84, 0.7))), (0.50, "#ffe04a", 1.2, ((-0.46, 0.18, 0.94, -0.7), (-0.12, 0.22, 1.20, 0.7), (0.22, 0.21, 1.14, -0.7), (0.50, 0.17, 0.88, 0.8)))):
        m = mat("fl" + c, c, rough=0.5, coat=0, sss=0, emit=e)
        for x, r, h, lean in all_: shape(tongue(x, r, h, lean), 0.05, 0.012, (0, y, 0), (90, 0, 0), m)
def ice():
    """a cap of ice, and what hangs off it"""
    m = mat("ice", "#dff5ff", rough=0.05, coat=1, sss=0.3, emit=0.22, spec=0.9); s = mat("snow", "#ffffff", rough=0.85, coat=0, sss=0.3, emit=0.10)
    for x, y, z, r, q in ((0, 0.0, 1.10, 0.50, 0.24), (-0.28, -0.10, 1.08, 0.27, 0.42), (0.30, -0.08, 1.08, 0.26, 0.42), (0.05, -0.26, 1.09, 0.26, 0.36)): ball(r, (x, y, z), (1, 0.9, q), s)
    for x, L, w in ((-0.47, 0.34, 0.052), (-0.34, 0.20, 0.044), (-0.21, 0.27, 0.050), (-0.06, 0.15, 0.040), (0.09, 0.24, 0.048), (0.24, 0.17, 0.042), (0.37, 0.30, 0.052), (0.49, 0.19, 0.044)):
        top = 1.05 - 0.55 * max(0, abs(x) - 0.30); y = -0.47 + 0.42 * max(0, abs(x) - 0.30); lathe(round_profile([(0, 0.05), (w * 1.5, 0.03), (w, -L * 0.35), (0.006, -L), (0, -L)], 0.004), m, 32, (x, y, top))


# ------------------------------------------------------------------ kept quiet
def hush():
    """two strips of tape across the mouth, torn off by hand"""
    def strip(turn, y, color, L=0.205, w=0.062, n=5):
        end = [(L + (0.024 if i % 2 else 0.0), w - 2 * w * i / n) for i in range(n + 1)]; c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        flat([(c * a - s * b, s * a + c * b) for a, b in end + [(-a, -b) for a, b in end]], 0, -0.172, mat("tape%d" % turn, color, rough=0.55, coat=0.25, sss=0.05, emit=0.10), y, 0.028, 0.006)
    strip(-26, -0.030, "#ffe9b8"); strip(26, -0.058, "#fff6de")


# ------------------------------------------------------------------ small things that fly off
def steam():
    w = mat("steam", "#ffffff", rough=0.9, coat=0, sss=0.4, emit=0.30)
    for x, z, r in ((-0.22, 0.0, 0.24), (0.06, 0.10, 0.31), (0.32, 0.0, 0.21), (0.05, -0.12, 0.24)): ball(r, (x, 0, z), (1, 0.8, 0.95), w)
def tear(): lathe([(0.27 * math.sin(math.pi * t) * math.sin(math.pi * t / 2) ** 1.5 if 0 < t < 1 else 0, 0.44 - 0.80 * t) for t in [i / 40 for i in range(41)]], mat("tear", "#58c4ff", rough=0.04, coat=1, sss=0.2, emit=0.30))
def heart(): shape(heart_pts(0.40), 0.20, 0.09, (0, 0, 0), (90, 0, 0), mat("h", "#ff2f6e", rough=0.12, coat=1, sss=0.12, emit=0.18))
def coin():
    global Y, Z; y, z = Y, Z; Y, Z = 0.0, 0.0; dollar(0, 0, 0.36); Y, Z = y, z
def bolt(): shape([(0.06, 0.46), (-0.26, -0.04), (-0.05, -0.04), (-0.12, -0.46), (0.27, 0.10), (0.05, 0.10), (0.20, 0.46)], 0.14, 0.04, (0, 0, 0), (90, 0, 0), mat("b", "#ffd21f", rough=0.14, coat=1, sss=0.05, emit=0.5))
def flake():
    m = mat("f", "#e8f8ff", rough=0.08, coat=1, sss=0.2, emit=0.45)
    for k in range(6):
        a = math.radians(60 * k + 30); c, s = math.cos(a), math.sin(a); capsule((0, 0, 0), (0.42 * c, 0, 0.42 * s), 0.038, m)
        for d in (-1, 1): b = a + d * math.radians(48); capsule((0.25 * c, 0, 0.25 * s), (0.25 * c + 0.15 * math.cos(b), 0, 0.25 * s + 0.15 * math.sin(b)), 0.030, m)
def shine(): shape(soft([((0.42 if i % 2 == 0 else 0.13) * math.cos(math.radians(45 * i)), (0.42 if i % 2 == 0 else 0.13) * math.sin(math.radians(45 * i))) for i in range(8)], 1), 0.12, 0.030, (0, 0, 0), (90, 0, 0), mat("s", "#ffe35a", rough=0.12, coat=1, sss=0.05, emit=0.6))
def soul():
    m = mat("soul", "#f4f1ff", rough=0.4, coat=0.4, sss=0.4, emit=0.35); k = mat("sk", "ink", rough=0.3, coat=1, sss=0)
    ball(0.27, (0, 0, 0.14), (1, 0.8, 1.05), m); tube([(0, 0, 0.0), (0.03, 0, -0.18), (-0.07, 0, -0.33), (0.05, 0, -0.45)], 0.19, m, bez=True, radii=[1.25, 0.85, 0.42, 0.10])
    for s in (-1, 1): ball(0.034, (s * 0.095, -0.212, 0.17), (1, 0.4, 1.3), k); tube([(s * 0.22, -0.05, 0.03), (s * 0.33, -0.09, 0.10)], 0.055, m)
    ball(0.045, (0, -0.215, 0.065), (0.9, 0.4, 1.15), k)
BITS = dict(steam=(steam, 128), tear=(tear, 96), heart=(heart, 112), coin=(coin, 112), bolt=(bolt, 112), flake=(flake, 112), star=(shine, 96), soul=(soul, 176))

FACES = dict(rage=rage, cry=cry, love=love, shy=shy, smug=smug, rich=rich, drunk=drunk, hyped=hyped, frozen=frozen, stone=stone, ghost=ghost, sleepy=sleepy)
BODIES = ("rage", "rich", "frozen", "stone", "ghost")


def shoot(folder, name, make, size, hold=False, cam=None):
    # (what flies off has nothing under it: the table that throws light back up is further down)
    reset(); studio(); bounce(-1.4 if cam else -0.02, "#8f86c8")
    if hold: hidden()
    make(); (cam or eye)(); os.makedirs(OUT, exist_ok=True); png = f"{OUT}/{folder}-{name}.png"; render(png, size // 2 if draft else size, 16 if draft else 48)
    im = Image.open(png).convert("RGBA")
    if draft: return print("drew", folder, name, flush=True)
    os.makedirs(f"{ART}/{folder}", exist_ok=True); path = f"{ART}/{folder}/{name}.webp"; im.save(path, "WEBP", quality=78, alpha_quality=82, method=6); print("drew", folder, name, os.path.getsize(path), flush=True)


if __name__ == "__main__":
    want = [a for a in args if not a.startswith("--")]
    ok = lambda n: not want or n in want
    for n, f in FACES.items():
        if ok(n): shoot("guest", f"face-{n}", lambda: (f(), pip()), PX, True)
    for n in BODIES:
        if ok(n) or ok("bodies"): shoot("guest", f"body-{n}", lambda: whole(n), PX); shoot("guest", f"arm-{n}", lambda: limb(n), PX)
    if ok("flames"): shoot("guest", "feel-flames", flames, PX, True)
    if ok("ice"): shoot("guest", "feel-ice", ice, PX, True)
    if ok("hush"): shoot("guest", "hush", hush, PX, True)
    for n, (f, px) in BITS.items():
        if ok(n) or ok("bits"): shoot("feel", n, f, px, cam=lambda: camera(6, 1.08, (0, 0, 0)))
