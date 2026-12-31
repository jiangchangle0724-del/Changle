"""一本正经's own things (docs/ART.md): the dictionary everyone is dealt, the lectern to stand behind, the judge's
gavel, what a face puts on (the judge's wig, the honest one's halo, a bluffer's moustache) and 骰子团子 playing
each part. site/src/party/straightface/things.ts says where each one's middle and edges are.

    python serious.py lectern wig        these; no name: all of them
    python serious.py --draft lectern    small and quick, into scripts/art/out only"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageOps
from kit import *
from fonts import UNB
from models import INK, sd_box, sdf_mesh, smax
from props import down, shiny
import numpy as np

PURPLE = "#7b4dff"
CURL = "#fbf6ea"


def field(x0, x1, y0, y1, f, n, m):
    """a surface that is f(x, y) high"""
    nx, ny = n, round(n * (y1 - y0) / (x1 - x0)); X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)); Z = f(X, Y)
    v = np.stack([X, Y, Z], -1).reshape(-1, 3); i = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)).reshape(-1)
    me = bpy.data.meshes.new("field"); me.from_pydata(v.tolist(), [], np.stack([i, i + 1, i + nx + 1, i + nx], -1).tolist()); me.update()
    o = bpy.data.objects.new("field", me); bpy.context.collection.objects.link(o); smooth(o); give(o, m); return o
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- the dictionary
CW, CH = 1.50, 2.00                      # its cover, from straight above
MX, MY = 0.085, 0.24                     # the middle of the ring on it
def cover_light(k=1.0):
    light("AREA", (-2.6, 3.0, 4.2), (0, 0, 0), 210 * k, "#ffffff", 3.4)
    light("AREA", (2.4, -2.4, 4.4), (0, 0, 0), 50 * k, "#ffffff", 3.0)
    light("AREA", (0, 0.2, 7), (0, 0, 0), 130 * k, "#ffffff", 5.0)
    down(CH)


def cover(gold=False):
    """the front cover, its spine to the left. Grey: the page lays the player's own colour under it. `gold`: only the
    foil on it (a frame, corners, the ring a face sits in), nothing else."""
    cover_light(); g = mat("grey", "#9a9a9a", rough=0.30, coat=0.85, sss=0)
    with Collect() as board:
        # the hinge: a soft groove beside the spine
        f = lambda X, Y, Z: smax(sd_box(X, Y, Z, (0, 0, 0), (CW / 2, CH / 2, 0.075), 0.055), 0.045 - np.hypot(X + CW / 2 - 0.17, Z - 0.085), 0.03)
        sdf_mesh(f, (-CW / 2 - 0.02, -CH / 2 - 0.02, -0.1), (CW / 2 + 0.02, CH / 2 + 0.02, 0.1), 260, g)
        # the panel: rays pressed into it, running out from the ring
        w, h = (CW - 0.46) / 2, (CH - 0.30) / 2
        def rays(X, Y):
            r = np.hypot(X - MX, Y - MY); a = np.arctan2(Y - MY, X - MX); wave = np.sin(a * 32); edge = np.minimum(w - np.abs(X - 0.085), h - np.abs(Y))
            return 0.0705 + 0.012 * step(0.0, 0.03, edge) + 0.011 * step(-0.4, 0.4, wave) * step(0.47, 0.56, r) * step(0.03, 0.09, edge)
        field(0.085 - w, 0.085 + w, -h, h, rays, 700, mat("panel", "#a2a2a2", rough=0.34, coat=0.8, sss=0))
    m = mat("foil", "gold", rough=0.22, metal=0.75, coat=0.8, sss=0, emit=0.10)
    with Collect() as foil:
        for ww, hh, r, t in ((CW - 0.36, CH - 0.20, 0.13, 0.014), (CW - 0.46, CH - 0.30, 0.10, 0.007)):
            pts = [(x + 0.085, y, 0.090) for x, y in rrect(ww, hh, r, 10)]; tube(pts, t, m, cyclic=True)
        torus(0.385, 0.034, (MX, MY, 0.094), m=m); torus(0.450, 0.010, (MX, MY, 0.092), m=m)
        for i in range(24): a = 2 * math.pi * i / 24; ball(0.014, (MX + 0.419 * math.cos(a), MY + 0.419 * math.sin(a), 0.092), m=m, seg=14)
        for sx in (-1, 1):
            for sy in (-1, 1): shape(star(0.055, 0.024), 0.02, 0.007, (0.085 + sx * (CW / 2 - 0.315), sy * (CH / 2 - 0.235), 0.100), m=m)
    if gold:
        light("AREA", (-1.0, 3.6, 2.2), (0, 0, 0), 90, "#fff2d0", 1.2)
        for p in board.objs: p.is_holdout = True
    else:
        # not drawn, but it still throws its shadow on the board
        for p in foil.objs: p.visible_camera = False; p.visible_glossy = False


def sheet():
    """the page on top once it is open: it rolls down into the gutter on its left"""
    cover_light(1.15); w = mat("paper", "#fff8ea", rough=0.85, coat=0, sss=0)
    rs = np.random.RandomState(4)
    def f(X, Y):
        g = rs.normal(size=X.shape); g = (g + np.roll(g, 1, 0) + np.roll(g, 1, 1) + np.roll(g, 2, 0) + np.roll(g, 2, 1)) / 5
        u = (X + CW / 2) / CW
        return 0.26 * (1 - np.exp(-u / 0.075)) - 0.05 * step(0.70, 1.05, u) + 0.0008 * g + 0.006 * np.sin(Y * 2.1 + 0.6) * u
    field(-CW / 2, CW / 2, -CH / 2, CH / 2, f, 620, w)


# ---------------------------------------------------------------- on the stage
def lectern():
    """what the one explaining stands behind: a face shows over its top edge"""
    studio(rimA="orchid", rimB="cyan"); bounce(color="#8f86c8")
    body = mat("lect", PURPLE, rough=0.24, coat=1.0, sss=0.04); dark = mat("lectd", "#4b2bb8", rough=0.3, coat=0.9, sss=0); gold = shiny("gold", 0.2)
    f = lambda X, Y, Z: sd_box(X / (0.72 + 0.14 * Z), Y, Z, (0, 0, 0.52), (1.0, 0.30, 0.50), 0.09) * 0.72
    sdf_mesh(f, (-1.0, -0.45, -0.05), (1.0, 0.45, 1.12), 170, body)
    box((1.96, 0.82, 0.13), (0, -0.05, 1.08), (13, 0, 0), 0.06, dark); box((1.86, 0.74, 0.03), (0, -0.055, 1.155), (13, 0, 0), 0.014, mat("felt", "#2f1b7a", rough=0.8, coat=0, sss=0))
    box((1.98, 0.05, 0.055), (0, -0.455, 1.005), (13, 0, 0), 0.024, gold); box((1.62, 0.70, 0.12), (0, 0, 0.03), r=0.05, m=dark)
    # a gold ring round a dark glass: the page's clock runs in it
    ring = (90, 0, 0); torus(0.315, 0.036, (0, -0.325, 0.55), ring, gold); cyl(0.30, 0.05, (0, -0.315, 0.55), ring, 0.012, mat("glass", "#150c33", rough=0.12, coat=1.0, sss=0))
    for i in range(20): a = 2 * math.pi * i / 20; ball(0.016, (0.378 * math.cos(a), -0.328, 0.55 + 0.378 * math.sin(a)), m=gold, seg=14)
    # two microphones on their necks
    chrome = mat("chrome", "#dfe3ff", rough=0.18, metal=0.9, coat=0.4, sss=0); ink = INK()
    for sx in (-1, 1):
        tube([(sx * 0.58, -0.10, 1.12), (sx * 0.60, -0.20, 1.36), (sx * 0.47, -0.30, 1.50)], 0.026, chrome, bez=True)
        ball(0.105, (sx * 0.42, -0.33, 1.545), (1, 1, 1.12), ink); torus(0.092, 0.018, (sx * 0.455, -0.315, 1.505), (0, sx * -42, 0), gold)
    camera(9, 2.20, (0, 0, 0.80))


def gavel_shape():
    wood = mat("wood", "#b4552c", rough=0.26, coat=1.0, sss=0.03); dark = mat("woodd", "#8a3a1b", rough=0.3, coat=0.9, sss=0); gold = shiny("gold", 0.2)
    with Collect() as c:
        lathe(round_profile([(0, -0.60), (0.30, -0.60), (0.335, -0.54), (0.335, -0.40), (0.255, -0.33), (0.275, -0.10), (0.275, 0.10), (0.255, 0.33), (0.335, 0.40), (0.335, 0.54), (0.30, 0.60), (0, 0.60)], 0.035), wood)
        for z in (-0.365, 0.365): torus(0.262, 0.030, (0, 0, z), m=gold)
        lathe(round_profile([(0.279, -0.085), (0.297, -0.07), (0.297, 0.07), (0.279, 0.085)], 0.01), gold)
        tube([(0.26, 0, 0), (0.70, 0, 0), (1.30, 0, 0), (1.72, 0, 0)], 0.075, dark, bez=True, radii=[0.9, 0.75, 1.05, 1.25]); torus(0.086, 0.022, (1.56, 0, 0), (0, 90, 0), gold)
    return c.objs


def gavel():
    """lying across the picture, its head to the left, its grip to the right: the page swings it about the grip"""
    studio(rimA="amber", rimB="violet"); group(gavel_shape(), (-0.56, 0, 0.62)); bounce(-0.4); camera(6, 2.62, (0, 0, 0.62))


def block():
    """what the gavel comes down on"""
    studio(rimA="amber", rimB="violet"); bounce()
    lathe(round_profile([(0, 0), (0.86, 0), (0.90, 0.05), (0.90, 0.16), (0.80, 0.24), (0.62, 0.27), (0, 0.27)], 0.05), mat("wood", "#9c4522", rough=0.26, coat=1.0, sss=0.03)); torus(0.845, 0.026, (0, 0, 0.205), m=shiny("gold", 0.2)); camera(24, 2.0, (0, 0, 0.12))


def sticker():
    """the judge's one tag: a fat glossy sticker with a question on it, lying flat"""
    with Collect() as c:
        lathe(round_profile([(0, -0.07), (0.80, -0.07), (0.86, 0), (0.80, 0.09), (0, 0.12)], 0.06), mat("rim", "#fffdf6", rough=0.2, coat=1.0, sss=0.1), 160)
        lathe(round_profile([(0, 0.10), (0.68, 0.085), (0.715, 0.105), (0.66, 0.155), (0, 0.185)], 0.04), mat("tag", "#ff7a2f", rough=0.18, coat=1.0, sss=0.08), 160)
        text("?", 1.02, 0.045, (0.0, 0.0, 0.215), m=mat("q", "#fffdf6", rough=0.2, coat=1.0, emit=0.12), face=UNB, b=0.022)
    return c.objs


def suspect():
    studio(rimA="amber", rimB="pink"); bounce(-0.9); group(sticker(), (0, 0, 0.62), (72, 0, -6)); camera(8, 2.0, (0, 0, 0.62))


# ---------------------------------------------------------------- what a face puts on
def curl(loc, r, m, ax=(0, 0, 0)):
    """one roll of a judge's wig: a soft coil seen end on"""
    with Collect() as c:
        torus(r * 0.62, r * 0.42, m=m, seg=48); ball(r * 0.40, (0, 0, 0.0), (1, 1, 0.9), m, 28)
    return group(c.objs, loc, ax)


def wig(R=0.62, y=0.0, z=0.0, k=1.0, side=3):
    """a full-bottomed wig round a head of radius R whose middle is (0, y, z): open at the front"""
    m = mat("wig", CURL, rough=0.42, coat=0.35, sss=0.25)
    with Collect() as c:
        # the crown: two soft rolls behind, dipping at the parting
        for rr, up, dy in ((0.27, 1.13, -0.02), (0.27, 1.08, 0.24)):
            for sx in (-1, 1): tube([(sx * R * 0.04, dy, R * up), (sx * R * 0.46, dy, R * (up - 0.02)), (sx * R * 0.86, dy, R * (up - 0.36))], R * rr, m, bez=True, radii=[0.86, 1.0, 0.9])
        # along the brow: a row of little rolls
        for i in range(7):
            a = math.radians(90 + (i - 3) * 21.5); curl((R * 1.00 * math.cos(a), -0.27, R * (0.02 + 0.93 * math.sin(a))), R * 0.215, m, (90, 0, 0))
        # the sides: rolls down to the chin, two deep
        for sx in (-1, 1):
            for i in range(side):
                zz = R * (0.20 - 0.47 * i); curl((sx * R * (1.13 + 0.05 * i), -0.20, zz), R * 0.27, m, (90, 0, sx * 14)); curl((sx * R * (1.28 + 0.05 * i), 0.12, zz + R * 0.14), R * 0.27, m, (90, 0, sx * 24))
    return group([o for o in c.objs if o.parent is None], (0, y, z), scale=k)


def only(make, ortho=2.0, at=0.0, pitch=4):
    """a thing for a face to wear, alone, seen from straight in front: the picture's middle is the face's"""
    studio(rimA="orchid", rimB="cyan", key=460, rim=260); light("AREA", (0.4, -6.0, 1.2), (0, 0, 0), 150, "#ffffff", 4.0); make(); camera(pitch, ortho, (0, 0, at))


def halo(R=0.62, z=0.0, y=0.0):
    g = mat("halo", "#ffd24a", rough=0.18, metal=0.25, coat=1.0, sss=0, emit=0.55); torus(R * 0.66, R * 0.105, (0, y, z), (20, 0, 0), g)


def moustache(y=0.0, z=0.0, k=1.0):
    """a waxed one, curling up at both ends"""
    m = mat("tache", "#2a1c3e", rough=0.2, coat=1.0, sss=0, spec=0.7)
    with Collect() as c:
        for sx in (-1, 1):
            P = [(0.02, 0, 0.015), (0.17, -0.02, -0.040), (0.36, -0.01, -0.035), (0.53, 0, 0.045), (0.585, 0, 0.165), (0.505, 0, 0.215)]
            tube([(sx * x, yy, zz) for x, yy, zz in P], 0.115, m, bez=True, radii=[0.62, 1.0, 0.74, 0.44, 0.27, 0.16])
    return group(c.objs, (0, y, z), scale=k)


def mortar(R=0.62):
    """the first in tonight's dictionary: a scholar's cap, its tassel swinging to one side"""
    ink = mat("cap", "#3a2a8c", rough=0.34, coat=0.8, sss=0); gold = shiny("gold", 0.2)
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.44, 0.0), (0.47, 0.05), (0.45, 0.25), (0, 0.25)], 0.03), ink)
        box((1.16, 1.16, 0.075), (0, 0, 0.27), (0, 0, 45), 0.03, ink); ball(0.055, (0, 0, 0.325), (1, 1, 0.7), gold)
        tube([(0, 0, 0.33), (0.36, -0.26, 0.345), (0.60, -0.42, 0.27), (0.63, -0.44, 0.02)], 0.018, gold, bez=True); lathe(round_profile([(0, -0.20), (0.075, -0.20), (0.055, -0.02), (0.035, 0.03), (0, 0.03)], 0.012), gold, loc=(0.63, -0.44, 0.0))
    return group(c.objs, (0, 0, 0), (13, -7, 0))


# ---------------------------------------------------------------- 骰子团子 in each part
SKIN, WARM = "#fbf8ff", "#fff0da"
def skin(tint=SKIN): return mat("skin", tint, rough=0.34, coat=0.55, sss=0.22)
def ink(): return mat("ink", "ink", rough=0.25, coat=1.0, sss=0)


def body(tint=SKIN):
    """the mascot's own shape (models.dumpling), without a face: each part puts on its own"""
    s = skin(tint); box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=s, seg=14)
    for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), s)
    for sx in (-1, 1): ball(0.10, (sx * 0.42, -0.48, 0.43), (1.15, 0.28, 0.66), mat("cheek", "#ff9cc5", rough=0.5, coat=0.2))


def eyes(look=(0, 0), lid=0.0, tint=SKIN, z=0.60):
    """round ones; `lid`: how far the upper lid is down (0 to 1)"""
    k = ink(); lx, lz = look[0] * 0.055, look[1] * 0.05
    for sx in (-1, 1):
        ex, ez = sx * 0.25 + lx, z + lz; ball(0.088, (ex, -0.50, ez), (1, 0.45, 1.18), k); ball(0.030, (ex - 0.025 + lx * 0.3, -0.537, ez + 0.035 - 0.04 * lid), (1, 0.6, 1), mat("glint", "white", rough=0.1, emit=0.6))
        if lid: box((0.25, 0.10, 0.12), (ex, -0.515, ez + 0.145 - 0.10 * lid), (0, 0, 0), 0.045, skin(tint)); tube([(ex - 0.11, -0.565, ez + 0.092 - 0.10 * lid), (ex + 0.11, -0.565, ez + 0.092 - 0.10 * lid)], 0.017, k)


def arcs(z=0.60):
    """laughing eyes"""
    for sx in (-1, 1): tube([(sx * 0.25 - 0.095, -0.51, z - 0.035), (sx * 0.25, -0.512, z + 0.065), (sx * 0.25 + 0.095, -0.51, z - 0.035)], 0.027, ink(), bez=True)


def spirals(z=0.60):
    for sx in (-1, 1): tube([(sx * 0.25 + (0.014 + 0.0165 * t) * math.cos(t * sx), -0.516, z + (0.014 + 0.0165 * t) * math.sin(t * sx)) for t in [i * 0.3 for i in range(23)]], 0.021, ink())


def brows(l, r):
    """each one: (outer end, inner end), up or down from level"""
    for sx, (a, b) in ((-1, l), (1, r)): tube([(sx * 0.37, -0.512, 0.79 + a), (sx * 0.25, -0.520, 0.80 + (a + b) / 2 + 0.014), (sx * 0.13, -0.518, 0.79 + b)], 0.026, ink(), bez=True)


def mouth(kind, z=0.60):
    k = ink()
    if kind == "flat": tube([(-0.095, -0.513, z - 0.185), (0.095, -0.513, z - 0.185)], 0.022, k)
    elif kind == "smile": tube([(0.12 * math.cos(math.radians(a)), -0.51, z - 0.10 + 0.095 * math.sin(math.radians(a))) for a in range(200, 341, 14)], 0.023, k)
    elif kind == "laugh":
        shape([(0.14 * math.cos(math.radians(t)), 0.15 * math.sin(math.radians(t))) for t in range(180, 361, 12)], 0.05, 0.012, (0, -0.512, z - 0.115), (90, 0, 0), k); ball(0.066, (0, -0.532, z - 0.215), (1, 0.25, 0.62), mat("tongue", "#ff5c8d", rough=0.3, coat=0.8))
    elif kind == "oh": ball(0.068, (0, -0.505, z - 0.185), (1, 0.35, 1.05), k)


def paw(pts, tint=SKIN, r=0.085): return tube(pts, r, skin(tint), bez=True)
CHEER = [[(sx * 0.55, 0, 0.66), (sx * 0.82, -0.02, 0.84), (sx * 0.86, -0.02, 1.16)] for sx in (1, -1)]


def robe():
    """the judge's collar: a dark gown and two white bands"""
    f = lambda X, Y, Z: smax(sd_box(X, Y, Z, (0, 0, 0.20), (0.655, 0.585, 0.26), 0.24), Z - 0.33 - 0.12 * np.abs(X), 0.04)
    sdf_mesh(f, (-0.8, -0.7, -0.1), (0.8, 0.7, 0.6), 130, mat("gown", "#3a2a78", rough=0.42, coat=0.5, sss=0))
    for sx in (-1, 1): box((0.115, 0.035, 0.25), (sx * 0.062, -0.612, 0.22), (6, sx * 7, 0), 0.016, mat("band", "#ffffff", rough=0.45, coat=0.3, sss=0.1))


def judge(mood="stern"):
    body(); robe(); w = wig(0.60, -0.02, 0.62, side=2)
    if mood == "stern":
        # one eye narrowed, one brow up: go on, then
        eyes((0.35, 0.05), 0.55); brows((0.035, -0.02), (0.10, 0.075)); mouth("flat")
        paw([(-0.56, -0.05, 0.50), (-0.74, -0.24, 0.40), (-0.62, -0.46, 0.36)]); group(gavel_shape(), (0.86, -0.46, 0.98), (0, 116, -14), 0.46); paw([(0.56, -0.06, 0.50), (0.80, -0.26, 0.46), (0.74, -0.46, 0.62)])
    elif mood == "right":
        arcs(); mouth("laugh"); group(gavel_shape(), (0.90, -0.30, 1.36), (0, 102, -10), 0.46); paw([(0.55, 0, 0.64), (0.82, -0.12, 0.78), (0.84, -0.24, 1.02)]); paw(CHEER[1])
    else:
        spirals(); mouth("oh"); w.rotation_euler = (math.radians(4), math.radians(-17), 0); w.location.x -= 0.10; w.location.z += 0.05
        for sx in (-1, 1): paw([(sx * 0.55, 0, 0.60), (sx * 0.82, -0.04, 0.62), (sx * 1.02, -0.06, 0.80)])
        group(gavel_shape(), (0.40, -0.80, 0.10), (0, 0, -20), 0.38)


def open_book(col=PURPLE, w=0.62, h=0.80):
    """an open book standing up in someone's paws, its covers to the eye"""
    cv = mat("cov2", col, rough=0.3, coat=0.8); pg = mat("pg2", "#fff6e2", rough=0.7, coat=0); gold = shiny("gold2", 0.2)
    with Collect() as c:
        for sx in (-1, 1):
            with Collect() as half:
                box((w, 0.045, h), (sx * w / 2, 0, 0), r=0.02, m=cv); box((w - 0.05, 0.07, h - 0.07), (sx * (w / 2 - 0.01), 0.05, 0), r=0.014, m=pg, seg=3)
                tube([(x + sx * w / 2, -0.026, y) for x, y in rrect(w - 0.12, h - 0.12, 0.05, 6)], 0.009, gold, cyclic=True)
            group(half.objs, rot=(0, 0, sx * 16))
        capsule((0, -0.004, -h / 2 + 0.03), (0, -0.004, h / 2 - 0.03), 0.034, cv)
    return group([o for o in c.objs if o.parent is None])


def honest():
    body(); arcs(0.64); halo(0.60, 1.44, 0.06); b = open_book(); b.location = (0, -0.80, 0.27); b.rotation_euler = (math.radians(-14), 0, 0); b.scale = (0.82,) * 3
    for sx in (-1, 1): paw([(sx * 0.55, -0.04, 0.50), (sx * 0.72, -0.40, 0.38), (sx * 0.50, -0.74, 0.27)])


def bluffer(kind=""):
    body(WARM); tache = moustache(-0.555, 0.435, 0.62)
    if kind == "caught":
        # the tag is on its forehead, half the moustache has come off, and both paws are up
        eyes((0, 0.7), 0, WARM); brows((-0.03, 0.085), (-0.03, 0.085)); mouth("oh", 0.575); tache.rotation_euler = (0, math.radians(47), 0); tache.location = (0.245, -0.585, 0.262); tache.scale = (0.54,) * 3
        group(sticker(), (0.02, -0.565, 1.02), (80, -13, 0), 0.29)
        for sx in (-1, 1): paw([(sx * 0.55, 0, 0.60), (sx * 0.80, -0.08, 0.70), (sx * 0.84, -0.14, 1.00)], WARM)
    elif kind == "master":
        arcs(0.63); hat = mat("hat", "#2a1c4e", rough=0.3, coat=0.9, sss=0)
        for p in CHEER: paw(p, WARM)
        with Collect() as c: lathe(round_profile([(0, 0.0), (0.56, 0.0), (0.58, 0.03), (0.56, 0.06), (0.36, 0.06), (0.33, 0.12), (0.36, 0.56), (0.33, 0.60), (0, 0.60)], 0.03), hat); lathe(round_profile([(0.335, 0.10), (0.362, 0.11), (0.372, 0.22), (0.345, 0.23)], 0.01), mat("hb", "pink", rough=0.25, coat=1))
        group(c.objs, (0.06, 0.04, 1.08), (-4, 9, 0))
    else:
        eyes((1.25, 0.10), 0.30, WARM); brows((0.02, 0.01), (0.075, 0.125)); tie = mat("tie", "coral", rough=0.3, coat=0.8)
        for s in (-1, 1): shape([(0.02, 0.05), (0.19, 0.13), (0.19, -0.13), (0.02, -0.05)] if s > 0 else [(-0.02, 0.05), (-0.02, -0.05), (-0.19, -0.13), (-0.19, 0.13)], 0.08, 0.034, (0, -0.53, 0.19), (90, 0, 0), tie)
        ball(0.058, (0, -0.57, 0.19), m=tie)
        # one paw up, finger out: "as everybody knows"
        paw([(0.55, -0.04, 0.60), (0.82, -0.16, 0.66), (0.86, -0.22, 0.94)], WARM); paw([(0.86, -0.22, 0.94), (0.875, -0.235, 1.18)], WARM, 0.052); paw([(-0.55, -0.02, 0.56), (-0.72, -0.16, 0.44), (-0.58, -0.42, 0.38)], WARM)


def team(make, *a):
    studio(rimA="orchid", rimB="cyan"); bounce(color="#8f86c8"); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 90, "#ffffff", 4.0); make(*a); camera(18, 2.45, (0, 0, 0.82))


def newyear():
    """the New Year's pack of words, a picture among the ones ChatGPT drew (src/party/straightface/art/README.md): a firecracker, its fuse lit, and stars"""
    studio(rimA="orchid", rimB="cyan"); bounce(color="#8f86c8")
    paper = mat("paper", "#e01f38", rough=0.42, coat=0.5); gold = mat("gilt", "#ffc24a", rough=0.24, metal=0.7, coat=0.7, sss=0, emit=0.12); line = mat("line", "#a50d20", rough=0.6, coat=0)
    with Collect() as c:
        cyl(0.44, 1.42, (0, 0, 0), b=0.05, m=paper, v=72)
        for z in (0.60, -0.60): cyl(0.462, 0.20, (0, 0, z), b=0.03, m=gold, v=72)
        for z in (0.24, 0.0, -0.24): cyl(0.449, 0.02, (0, 0, z), b=0.004, m=line, v=72)
        shape(star(0.24, 0.11), 0.05, 0.02, (0, -0.47, 0), (90, 0, 0), gold)
        tube([(0, 0, 0.70), (0.05, 0.0, 0.90), (0.20, 0, 1.02)], 0.042, mat("fuse", "#f4e2bd", rough=0.9, coat=0), bez=True)
        hot = mat("hot", "#fff1b8", rough=1, coat=0, sss=0, emit=5); fire = mat("fire", "#ffb02e", rough=1, coat=0, sss=0, emit=2.6)
        shape(star(0.30, 0.10, 8, 80), 0.05, 0.02, (0.25, -0.02, 1.06), (90, 0, 0), fire); shape(star(0.17, 0.07, 8, 60), 0.09, 0.02, (0.25, -0.04, 1.06), (90, 0, 0), hot)
    group([o for o in c.objs if o.parent is None], (-0.08, 0, 1.12), (0, -17, 0), 1.12)
    # (all of it over the floor the light comes back from)
    for x, z, r, turn, colour in ((-0.98, 2.02, 0.22, 10, "#ff7eb6"), (0.90, 1.66, 0.25, -14, "#ffe066"), (0.98, 0.78, 0.18, 20, "#5ee6ff"), (-0.98, 0.98, 0.17, -8, "#b18cff")):
        shape(star(r, r * 0.46), 0.07, 0.03, (x, 0.1, z), (90, turn, 0), mat("star" + colour, colour, rough=0.25, coat=0.9, sss=0, emit=0.8))
    camera(6, 2.76, (0, 0, 1.44))


# name: (what to build, how large the picture is drawn, how large it goes to the page)
THINGS = {
    "dict-cover": (cover, 1360, 1000), "dict-foil": ((lambda: cover(True)), 1360, 1000), "dict-page": (sheet, 1000, 800),
    "lectern": (lectern, 760, 640), "gavel": (gavel, 760, 600), "block": (block, 480, 360), "suspect": (suspect, 360, 256),
    "wig": ((lambda: only(lambda: wig(0.62), 2.5)), 480, 360), "halo": ((lambda: only(halo, 1.3)), 360, 256), "moustache": ((lambda: only(moustache, 1.5)), 360, 256),
    "mortar": ((lambda: only(mortar, 1.9, 0.08, 9)), 360, 300),
    "part-judge": ((lambda: team(judge)), 720, 480), "part-honest": ((lambda: team(honest)), 720, 480), "part-bluffer": ((lambda: team(bluffer)), 720, 480),
    "judge-right": ((lambda: team(judge, "right")), 720, 480), "judge-fooled": ((lambda: team(judge, "fooled")), 720, 480), "bluffer-master": ((lambda: team(bluffer, "master")), 720, 480),
    "bluffer-caught": ((lambda: team(bluffer, "caught")), 720, 480), "pack-newyear": (newyear, 768, 256),
    # (the reveal's book fills the screen, and they stand out of it: half as wide again as a phone, at three dots a point)
    "part-honest-big": ((lambda: team(honest)), 1600, 1200), "part-bluffer-big": ((lambda: team(bluffer)), 1600, 1200),
}


def finish(im, name, size):
    """crop what isn't square, and make the cover a true grey round one half (the page's `hard-light` leaves that as the colour itself)"""
    if name.startswith("dict-"):
        w = round(im.height * CW / CH); x = (im.width - w) // 2; im = im.crop((x, 0, x + w, im.height))
    if name == "dict-cover":
        a = im.getchannel("A"); g = np.asarray(im.convert("L"), float); mid = np.median(g[np.asarray(a) > 250]); g = np.clip(np.where(g < mid, g / mid * 128, 128 + (g - mid) / (255 - mid) * 127), 0, 255)
        im = Image.merge("LA", (Image.fromarray(g.astype("uint8")), a)).convert("RGBA")
    if name == "dict-page":
        # lightest where it is flat, warm in the shade
        g = np.asarray(im.convert("L"), float); g = np.clip(g / np.percentile(g, 96), 0, 1); im = Image.fromarray(np.stack([255 * g ** k for k in (0.95, 1.12, 1.5)], -1).astype("uint8"), "RGB")
    return im.resize((round(im.width * size / im.height), size), Image.LANCZOS)


if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")] or list(THINGS)
    OUT, TO = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/prop"); os.makedirs(OUT, exist_ok=True)
    for name in names:
        start = time.time(); make, big, small = THINGS[name]; png = f"{OUT}/prop-{name}.png"; reset(); make(); render(png, big // 2 if draft else big, 20 if draft else 48)
        if name.startswith("dict-") and draft: finish(Image.open(png).convert("RGBA"), name, big // 2).save(png)
        if name.startswith("pack-"):
            # (on the night the other packs' pictures are drawn on)
            im = finish(Image.open(png).convert("RGBA"), name, small); night = Image.new("RGBA", im.size, "#0f071c"); night.alpha_composite(im)
            night.convert("RGB").save(os.path.join(HERE, "../../src/party/straightface/art/packs", name[5:] + ".webp"), "WEBP", quality=84, method=6)
        elif not draft: finish(Image.open(png).convert("RGBA"), name, small).save(os.path.join(TO, name + ".webp"), "WEBP", quality=78, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
