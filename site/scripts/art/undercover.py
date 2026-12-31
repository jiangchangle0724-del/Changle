"""谁是卧底's own pictures: everyone as a 骰子团子, the room, the table, the lamp and the things on it.

    python undercover.py all                 every picture, into site/public/art/undercover/v1
    python undercover.py skins wear          some of them
    python undercover.py skins:15 arms:15    the bodies and arms of the colours from this one on
    python undercover.py --draft wear        small and quick, into scripts/art/out/uc only

They are laid over each other in the page (site/src/party/undercover/), so what stands where is
agreed here and in stage.css and layout.ts: a 团子's picture is FRAME units across, looked down on by PITCH, its
feet at FOOT of the way down; what it wears is WEAR_FRAME across round a middle WEAR_UP higher.

A 团子's colour is put on afterwards: drawn once in white and once in black, the two say how much of
the light is its own colour and how much is gloss, so one drawing makes every colour exactly."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
from kit import *
from models import INK, W, fedora, headphones, sd_box, sd_cap, sd_ell, sdf_mesh, smax, smin

OUT = os.path.join(HERE, "out", "uc")
ART = os.path.join(HERE, "../../public/art/undercover/v1")
# SEAT_COLORS of src/shared/looks.ts, in its order
COLORS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e", "#8c86ff", "#2ed3d9", "#ff8c42", "#e765f0", "#5b9bff", "#f5df3b", "#22d3a6", "#ff9cc5", "#f6f2ff", "#c07a3a", "#2fb53c", "#b9c6f6", "#2a9797"]
PITCH = 24
FRAME, MID = 1.62, 0.56
WEAR_FRAME, WEAR_MID = 2.40, 0.98
WHITE = "#f4f4f4"

args = sys.argv[1:]
draft = "--draft" in args
names = [a for a in args if not a.startswith("--")]
px = (lambda n: n // 2) if draft else (lambda n: n)
spp = (lambda n: max(16, n // 4)) if draft else (lambda n: n)


# ---------------------------------------------------------------- light
def lamp_light():
    """under the hanging lamp: nearly white, so nobody's colour turns; the street's neon stays behind"""
    light("AREA", (0.25, -1.1, 4.4), (0, -0.1, 0.5), 620, "#fff4e2", 0.9)
    light("AREA", (-1.6, -4.4, 1.6), (0, 0, 0.6), 46, "#f6efff", 2.4)
    light("AREA", (-4.0, 3.0, 2.2), (0, 0, 0.7), 260, "pink", 1.4, 3.0)
    light("AREA", (4.2, 2.8, 2.4), (0, 0, 0.7), 290, "cyan", 1.4, 3.0)
    bounce(color="#a79cc8")


def dark_light():
    """away from the lamp: the neon at both sides, and just enough in front to know a face by"""
    light("AREA", (-4.0, 2.2, 2.4), (0, 0, 0.7), 290, "pink", 1.6, 3.0)
    light("AREA", (4.2, 2.0, 2.6), (0, 0, 0.7), 320, "cyan", 1.6, 3.0)
    light("AREA", (0.4, -4.4, 3.6), (0, 0, 0.6), 185, "#e4dcff", 3.6)
    bounce(color="#8f86c8")


# ---------------------------------------------------------------- putting colour on
def _lin(x):
    x = x / 255.0
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def _enc(x):
    x = np.clip(x, 0, 1)
    return (np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055) * 255 + 0.5).astype(np.uint8)


def _hex(h):
    h = GEL.get(h, h).lstrip("#")
    return _lin(np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], float))


def tint(white_png, black_png, color):
    a = np.asarray(Image.open(white_png).convert("RGBA")).astype(float)
    b = np.asarray(Image.open(black_png).convert("RGBA")).astype(float)
    gloss = _lin(b[..., :3])
    own = np.clip(_lin(a[..., :3]) - gloss, 0, None) / _hex(WHITE)
    return Image.fromarray(np.dstack([_enc(gloss + own * _hex(color)), np.minimum(a[..., 3], b[..., 3]).astype(np.uint8)]), "RGBA")


def save(im, name, size=None, quality=82):
    im = Image.open(im).convert("RGBA") if isinstance(im, str) else im
    if size and im.width != size:
        im = im.resize((size, round(im.height * size / im.width)), Image.LANCZOS)
    path = os.path.join(OUT if draft else ART, name + ".webp")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=quality, alpha_quality=88, method=6)
    return path


def shot(name, res, samples, w=None, h=None):
    os.makedirs(OUT, exist_ok=True)
    s = bpy.context.scene
    path = os.path.join(OUT, name + ".png")
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = px(w or res), px(h or res), 100
    s.cycles.samples = spp(samples)
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.02 if not draft else 0.05
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path


# ---------------------------------------------------------------- everyone
def body(skin, cheeks=True):
    b = box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=skin, seg=14)
    for sx in (-1, 1):
        ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), skin)
    if cheeks:
        ball(0.072, (0, -0.505, 0.93), (1, 0.35, 1), mat("pip", "white", rough=0.3, coat=1))
        ck = mat("cheek", "#ff7fae", rough=0.5, coat=0.2)
        for sx in (-1, 1):
            ball(0.10, (sx * 0.42, -0.48, 0.43), (1.15, 0.28, 0.66), ck)
    return b


def skin_of(c):
    return mat("skin", c, rough=0.34, coat=0.55, sss=0.0 if c == "#000000" else 0.18)


def skins(since=0):
    for lit, light_it in (("lit", lamp_light), ("dim", dark_light)):
        got = []
        for c in (WHITE, "#000000"):
            reset(); light_it(); body(skin_of(c)); camera(PITCH, FRAME, (0, 0, MID)); got.append(shot(f"skin-{lit}-{'w' if c == WHITE else 'k'}", 480, 96))
        for i, c in enumerate(COLORS):
            if i >= since: save(tint(*got, c), f"skin/{i}-{lit}", 400 if not draft else 200)


def arms(moods=False, since=0):
    """one arm hanging from its shoulder; the page turns it. ARM units tall, the shoulder ARM_TOP down from its top edge"""
    got = []
    for c in (WHITE, "#000000"):
        reset(); lamp_light(); m = skin_of(c); tube([(0, 0, 0.98), (0, 0, 0.62)], 0.100, m); camera(0, 0.66, (0, 0, 0.80)); got.append(shot(f"arm-{'w' if c == WHITE else 'k'}", 260, 64))
    # (and in the colours a mood turns them, feels.py's: src/online/table/Felt.tsx has the rest of them)
    felt = {"rage": "#e3122c", "rich": "#ffc62e", "frozen": "#8fd8ff", "stone": "#86849a", "ghost": "#e9e4ff"}
    for i, c in felt.items() if moods else [*enumerate(COLORS)][since:]:
        im = tint(*got, c)
        k = im.width / 0.66
        im = im.crop((round(im.width / 2 - 0.12 * k), 0, round(im.width / 2 + 0.12 * k), im.height))
        save(im, f"arm/{i}", 84 if not draft else 42)


# ---------------------------------------------------------------- what they wear
def GOLD(): return mat("gold", "gold", rough=0.18, metal=0.9, coat=0.6, sss=0)


def w_fedora():
    h = fedora("#1b1533", "periwinkle"); h.location = (0.02, 0.02, 1.05); h.rotation_euler = (math.radians(-7), math.radians(8), 0)


def w_mask():
    def f(X, Y, Z):
        ax = np.abs(X); d = np.hypot((ax - 0.25) / 1.25, (Z - 0.02 * ax) / 1.0) - 0.19; d = smin(d, sd_box(X, Y, Z, (0, 0, 0.01), (0.20, 9, 0.075), 0.02), 0.06)
        d = smax(d, -(np.hypot((ax - 0.25) / 1.12, Z / 1.06) - 0.112), 0.02); return smax(d, np.abs(Y) - 0.045, 0.03)
    sdf_mesh(f, (-0.6, -0.1, -0.3), (0.6, 0.1, 0.3), 130, mat("eyem", "#1f1838", rough=0.25, coat=1, sss=0), (0, -0.525, 0.612))


def w_crown():
    g = GOLD(); n = 5; r = 0.36
    with Collect() as c:
        lathe(round_profile([(r * 0.90, 0.0), (r * 1.05, 0.0), (r * 1.08, 0.07), (r * 1.05, 0.13), (r * 0.90, 0.13), (r * 0.90, 0.0)], 0.02), g)
        vs = []; fs = []; N = 200; M = 18
        for i in range(N):
            a = 2 * math.pi * i / N; u = ((a * n / (2 * math.pi) + 0.5 + n / 4) % 1) * 2 - 1; top = 0.17 + 0.34 * (1 - abs(u)) ** 1.35 + 0.03
            for j in range(M):
                z = 0.10 + (top - 0.10) * j / (M - 1); q = r * (0.99 + 0.17 * ((z - 0.10) / 0.45) ** 1.2); vs.append((q * math.cos(a), q * math.sin(a), z))
        for i in range(N):
            k = (i + 1) % N
            for j in range(M - 1): fs.append((i * M + j, k * M + j, k * M + j + 1, i * M + j + 1))
        me = bpy.data.meshes.new("wall"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("wall", me); bpy.context.collection.objects.link(o); smooth(o); give(o, g)
        s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.034; s.offset = 0
        for i in range(n):
            a = 2 * math.pi * (i + 0.25 * 0 + 0.0) / n - math.pi / 2; q = r * 1.16
            ball(0.052, (q * math.cos(a), q * math.sin(a), 0.56), m=mat("gem%d" % i, ["pink", "cyan", "pink", "lemon", "cyan"][i], rough=0.12, coat=1))
        for a in (-90, -40, -140): ball(0.045, (r * 1.07 * math.cos(math.radians(a)), r * 1.07 * math.sin(math.radians(a)), 0.065), (1, 1, 1), mat("j%d" % a, "pink" if a == -90 else "cyan", rough=0.1, coat=1))
    group(c.objs, (0, 0.02, 1.07), (-6, 0, 0))


def w_phones():
    h = headphones("#ff5fa2", 0.92); h.location = (0, 0.02, 0.08); h.scale = (0.93, 0.92, 0.93)


def w_shades():
    # pushed up on the forehead: the eyes say too much in this game to be covered
    m = mat("lens", "#120d28", rough=0.05, coat=1, sss=0); fr = mat("fr", "#ff5fa2", rough=0.2, coat=1, sss=0)
    with Collect() as c:
        for s in (-1, 1):
            def f(X, Y, Z, k=1.0): return smax(np.sqrt((X / (0.215 * k)) ** 2 + (Z / (0.165 * k)) ** 2) * 0.17 - 0.17, np.abs(Y) - 0.035, 0.03)
            sdf_mesh(f, (-0.3, -0.12, -0.25), (0.3, 0.12, 0.25), 110, fr, (s * 0.245, 0, 0), (0, 0, s * 9))
            sdf_mesh(lambda X, Y, Z: f(X, Y, Z, 0.83), (-0.3, -0.12, -0.25), (0.3, 0.12, 0.25), 110, m, (s * 0.245, -0.022, 0), (0, 0, s * 9))
            capsule((s * 0.46, 0.03, 0.05), (s * 0.60, 0.42, 0.05), 0.030, fr)
        capsule((-0.07, 0, 0.03), (0.07, 0, 0.03), 0.032, fr)
    group(c.objs, (0, -0.40, 1.075), (-34, 0, 0))


def w_bow():
    m = mat("bow", "pink", rough=0.3, coat=0.9)
    def f(X, Y, Z):
        ax = np.abs(X); wing = np.sqrt(((ax - 0.21) / 0.205) ** 2 + (Y / 0.13) ** 2 + (Z / (0.05 + 0.62 * np.clip(ax, 0, 0.34) ** 1.05)) ** 2) - 1
        return smin(wing * 0.09, np.sqrt(X ** 2 + (Y * 0.9) ** 2 + (Z * 0.85) ** 2) - 0.085, 0.02)
    sdf_mesh(f, (-0.46, -0.2, -0.32), (0.46, 0.2, 0.32), 120, m, (0.27, -0.18, 1.13), (18, 14, 0))


def w_cat():
    m = mat("ear", "#fbf8ff", rough=0.34, coat=0.55, sss=0.2); pk = mat("in", "#ff8fbe", rough=0.4, coat=0.5)
    for s in (-1, 1):
        def f(X, Y, Z): return sd_cap(X, Y * 1.7, Z, (0, 0, 0), (s * 0.05, 0, 0.26), 0.225, 0.085)
        sdf_mesh(f, (-0.4, -0.3, -0.3), (0.4, 0.3, 0.5), 110, m, (s * 0.35, 0.0, 1.06), (-6, s * 14, 0))
        def g(X, Y, Z): return sd_cap(X, Y * 1.7, Z, (0, 0, 0.0), (s * 0.04, 0, 0.18), 0.125, 0.045)
        sdf_mesh(g, (-0.3, -0.2, -0.2), (0.3, 0.2, 0.4), 100, pk, (s * 0.355, -0.085, 1.075), (-6, s * 14, 0))


def w_bunny():
    m = mat("ear", "#fbf8ff", rough=0.34, coat=0.55, sss=0.2); pk = mat("in", "#ff8fbe", rough=0.4, coat=0.5)
    for s in (-1, 1):
        def f(X, Y, Z, k=1.0): return sd_ell(X, Y, Z, (0, 0, 0.30), (0.150 * k, 0.085, 0.42 * (0.72 + 0.28 * k)))
        sdf_mesh(f, (-0.3, -0.2, -0.2), (0.3, 0.2, 0.85), 110, m, (s * 0.23, 0.02, 1.08), (-4, s * 11, 0))
        sdf_mesh(lambda X, Y, Z: f(X, Y, Z, 0.52), (-0.3, -0.2, -0.2), (0.3, 0.2, 0.85), 110, pk, (s * 0.232, -0.055, 1.08), (-4, s * 11, 0))


def w_cap():
    c = mat("knit", "cyan", rough=0.7, coat=0.1); wh = mat("fold", "#fbf8ff", rough=0.85, coat=0)
    def f(X, Y, Z):
        a = np.arctan2(Y, X); r = np.sqrt((X / 0.575) ** 2 + (Y / 0.52) ** 2 + (np.clip(Z, 0, None) / 0.46) ** 2) - 1 + 0.016 * np.cos(a * 22); return np.maximum(r * 0.45, -Z - 0.02)
    sdf_mesh(f, (-0.7, -0.65, -0.05), (0.7, 0.65, 0.55), 150, c, (0, 0.02, 0.98))
    def g(X, Y, Z):
        a = np.arctan2(Y / 0.54, X / 0.60); q = np.hypot(X / 0.60, Y / 0.545) - 1; return np.sqrt((q * 0.57) ** 2 + (Z * 0.62) ** 2) - 0.058 + 0.007 * np.cos(a * 30)
    sdf_mesh(g, (-0.72, -0.66, -0.14), (0.72, 0.66, 0.14), 190, wh, (0, 0.02, 1.02))
    ball(0.13, (0, 0.02, 1.49), m=wh)


def w_sprout():
    g = mat("leaf", "#6fd13c", rough=0.35, coat=0.8, sss=0.15)
    tube([(0, 0, 1.10), (0.012, 0, 1.22), (0, 0, 1.34)], 0.030, g, bez=True)
    for s in (-1, 1): sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z - 0.35 * X ** 2, (0, 0, 0), (0.215, 0.115, 0.055)), (-0.3, -0.2, -0.12), (0.3, 0.2, 0.16), 90, g, (s * 0.20, -0.01, 1.40), (-22, -s * 26, 0))


def w_star():
    capsule((0, 0.02, 1.10), (0.02, 0.0, 1.42), 0.018, INK())
    shape(star(0.215, 0.10), 0.10, 0.045, (0.02, -0.02, 1.60), (84, 8, 0), mat("star", "lemon", rough=0.25, coat=1, emit=0.35))


def w_hat():
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.27, 0.0), (0.262, 0.03), (0.02, 0.60), (0, 0.61)], 0.012), mat("cone", "cyan", rough=0.35, coat=0.8))
        for z, col in ((0.07, "lemon"), (0.23, "pink"), (0.39, "lemon")): torus(0.262 * (1 - z / 0.615), 0.022, (0, 0, z), m=mat("s%.2f" % z, col, rough=0.35, coat=0.8))
        ball(0.085, (0, 0, 0.62), m=mat("pom", "lemon", rough=0.8, coat=0))
    group(c.objs, (0.15, 0.02, 1.05), (-6, 13, 0))


def w_santa():
    r_ = mat("felt", "#d4142f", rough=0.75, coat=0.05); wh = mat("fur", "#fbf8ff", rough=0.95, coat=0)
    pts = [((0, 0, 0.0), 0.47), ((0.02, 0, 0.16), 0.40), ((0.08, 0, 0.32), 0.28), ((0.24, 0, 0.42), 0.17), ((0.44, -0.02, 0.36), 0.10), ((0.56, -0.05, 0.20), 0.06)]
    def f(X, Y, Z):
        d = None
        for (a, ra), (b, rb) in zip(pts, pts[1:]):
            q = sd_cap(X, Y, Z, a, b, ra, rb); d = q if d is None else smin(d, q, 0.05)
        return np.maximum(d, -Z - 0.02)
    sdf_mesh(f, (-0.55, -0.55, -0.05), (0.75, 0.55, 0.65), 140, r_, (0, 0.02, 1.02))
    def g(X, Y, Z):
        a = np.arctan2(Y, X); q = np.hypot(X / 0.52, Y / 0.49) - 1; return np.sqrt((q * 0.5) ** 2 + (Z * 0.85) ** 2) - 0.088 + 0.010 * np.sin(a * 19) * np.cos(Z * 40)
    sdf_mesh(g, (-0.7, -0.65, -0.14), (0.7, 0.65, 0.14), 160, wh, (0, 0.02, 1.05))
    ball(0.10, (0.60, -0.05, 1.18), m=wh)


def w_wig():
    """自己出题's judge: a court wig, rows of curls over the head and rolls stacked down both sides"""
    curls = []
    for y, z, half, n, r in ((-0.470, 1.015, 0.415, 6, 0.098), (-0.315, 1.130, 0.440, 6, 0.110), (-0.080, 1.195, 0.440, 6, 0.112), (0.160, 1.190, 0.430, 6, 0.112), (0.380, 1.090, 0.400, 6, 0.108)):
        for i in range(n):
            x = -half + 2 * half * i / (n - 1); w = half / (n - 1) * 0.34; low = 0.115 * (abs(x) / half) ** 3
            curls.append(((x - w, y, z - low), (x + w, y, z - low), r))
    rolls = [((s_ * (0.572 + 0.012 * j), -0.33, 0.915 - 0.168 * j), (s_ * (0.572 + 0.012 * j), 0.30, 0.915 - 0.168 * j), 0.096) for s_ in (-1, 1) for j in range(4)]

    def f(X, Y, Z):
        # a thin cap under it all, so no head shows between the curls
        d = smax(smax(sd_box(X, Y, Z, (0, 0.03, 0.66), (0.572, 0.548, 0.470), 0.27), 0.93 - Z - 0.55 * np.clip(Y + 0.2, 0, 1), 0.04), -sd_box(X, Y, Z, (0, -0.70, 0.40), (0.470, 0.62, 0.53), 0.14), 0.04)
        for a, b, r in curls + rolls: d = smin(d, sd_cap(X, Y, Z, a, b, r), 0.012)
        # each side roll is wound: a hole down its middle
        for a, b, r in rolls: d = smax(d, -(np.sqrt((X - a[0]) ** 2 + (Z - a[2]) ** 2 + (np.clip(Y + 0.40, 0, None) * 0.9) ** 2) - 0.040), 0.02)
        return d
    sdf_mesh(f, (-0.74, -0.62, 0.24), (0.74, 0.56, 1.36), 300, mat("wig", "#d3c8b1", rough=0.62, coat=0.12, sss=0.10))


WEAR = dict(fedora=w_fedora, mask=w_mask, crown=w_crown, phones=w_phones, shades=w_shades, bow=w_bow, cat=w_cat, bunny=w_bunny, cap=w_cap, sprout=w_sprout, star=w_star, hat=w_hat, santa=w_santa, wig=w_wig)


def wear(only=None):
    for n, make in WEAR.items():
        if only and n not in only: continue
        reset(); lamp_light()
        # the 团子 itself cuts out what of it is behind its head, and isn't drawn
        with Collect() as c: body(skin_of(WHITE), False)
        for o in c.objs: o.is_holdout = True
        make(); camera(PITCH, WEAR_FRAME, (0, 0, WEAR_MID)); save(shot(f"wear-{n}", 640, 80), f"wear/{n}", 540 if not draft else 270)
        print("  ", n, flush=True)


# ---------------------------------------------------------------- the table: a lazy Susan with a little stage in the middle
# the ring everyone stands on is R; the eye is EYE rings from the table's middle, TABLE_PITCH up (home/Table.tsx's arithmetic)
R, EYE, TABLE_PITCH = 3.2, 3.2, 30
HUB, HUB_UP = 0.42, 0.085
TABLE_W, TABLE_H, TABLE_LOW = 3.08, 2.16, 0.43


def eye(w, h, low):
    """a picture w rings wide and h high whose middle is `low` rings under the table's"""
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(TABLE_PITCH); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * EYE * R
    o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * EYE / w; c.shift_y = -low / w; c.clip_end = 300; s.camera = o
    return o


def lamplight(on=True):
    if on:
        # most of it only lights: mirrored whole, the lamp would be a white patch where the front seat is
        for watts, gloss in ((2500, False), (260, True)):
            l = light("SPOT", (0, 0, 1.62 * R), (0, 0, 0), watts, "#ffe3b8", 0.7); l.data.spot_size = math.radians(94); l.data.spot_blend = 0.75; l.visible_glossy = gloss
    light("AREA", (-3.4 * R, 0.9 * R, 1.5 * R), (0, 0, 0), 520 if on else 760, "pink", 4, 5)
    light("AREA", (3.4 * R, 0.9 * R, 1.5 * R), (0, 0, 0), 520 if on else 760, "cyan", 4, 5)
    light("AREA", (0, 2.6 * R, 1.9 * R), (0, 0.4, 0), 90, "#b9a8ff", 7, 3)
    light("AREA", (-0.5 * R, -4.2 * R, 0.75 * R), (0, -1.2 * R, 0), 420, "#ffd9a0", 9, 1.1)  # along the front of the brass


def the_table():
    T = 1.30 * R
    lac = mat("lacquer", "#241650", rough=0.5, coat=0.75, sss=0, spec=0.3); lac.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.42
    side = mat("side", "#2a1a5e", rough=0.3, coat=1.0, sss=0); brass = mat("brass", "#e8a94c", rough=0.24, metal=0.95, coat=0.4, sss=0)
    lathe(round_profile([(0, -0.06), (T - 0.10, -0.06), (T - 0.10, 0.0), (0, 0.0)], 0.015), lac, 256)
    lathe(round_profile([(T - 0.13, 0.0), (T + 0.0, 0.10), (T + 0.19, 0.0), (T + 0.17, -0.20), (T - 0.06, -0.24)], 0.065), brass, 256)
    lathe(round_profile([(T + 0.10, -0.17), (T + 0.165, -0.28), (T + 0.03, -0.46), (T - 0.62, -0.58), (0, -0.58), (0, -0.17)], 0.12), side, 256)
    h = HUB * R; u = HUB_UP * R
    lathe(round_profile([(0, 0), (h + 0.03, 0), (h + 0.05, 0.08), (h, u - 0.02), (0, u)], 0.06), mat("hub", "#34257a", rough=0.32, coat=1, sss=0), 160); torus(h - 0.015, 0.05, (0, 0, u - 0.035), m=brass)


def tables():
    for on in (True, False):
        reset(); the_table(); lamplight(on); eye(TABLE_W, TABLE_H, TABLE_LOW)
        save(shot(f"table-{'on' if on else 'off'}", 0, 128, 1240, round(1240 * TABLE_H / TABLE_W)), "table" if on else "table-off", None, 80)


# ---------------------------------------------------------------- the lamp, seen from a little below so its light shows
LAMP_FRAME = 3.0


def the_lamp(on):
    enamel = mat("enamel", "#5a51d6", rough=0.2, coat=1, sss=0); inner = mat("inner", "#fff3dc", rough=0.6, coat=0, sss=0, emit=0.16 if on else 0); brass = mat("brass2", "#e8a94c", rough=0.2, metal=0.95, coat=0.4, sss=0)
    lathe(round_profile([(0.16, 0.92), (0.24, 0.90), (0.34, 0.74), (0.62, 0.52), (1.02, 0.26), (1.24, 0.02), (1.27, -0.03), (1.24, -0.05), (1.21, 0.0), (0.98, 0.22), (0.58, 0.47), (0.30, 0.68), (0.16, 0.80)], 0.04), enamel, 200)
    lathe(round_profile([(1.205, -0.005), (0.97, 0.21), (0.57, 0.455), (0.0, 0.62)], 0.05), inner, 160); torus(1.255, 0.04, (0, 0, -0.03), m=brass)
    lathe(round_profile([(0, 0.86), (0.20, 0.86), (0.20, 1.02), (0.11, 1.16), (0.07, 1.30), (0, 1.32)], 0.03), brass)
    ball(0.25, (0, 0, 0.06), (1, 1, 1.12), mat("bulb", "#fff1cf", rough=0.35, emit=26 if on else 0.0, coat=0.5, sss=0))


def lamps():
    for on in (True, False):
        reset(); the_lamp(on)
        light("AREA", (-3.6, -2.2, 2.6), (0, 0, 0.4), 230, "pink", 1.6, 3); light("AREA", (3.8, -2.0, 2.8), (0, 0, 0.4), 230, "cyan", 1.6, 3); light("AREA", (-1.0, -4.0, 4.0), (0, 0, 0.5), 130, "#fff0e2", 2.0)
        camera(-13, LAMP_FRAME, (0, 0, 0.52)); save(shot(f"lamp-{'on' if on else 'off'}", 560, 96), "lamp" if on else "lamp-off", 480 if not draft else 240)


# ---------------------------------------------------------------- the room behind: a detective's office at night, the street's neon through the blinds
ROOM_W, ROOM_H, ROOM_UP = 5.2, 6.0, 0.3


def the_room():
    y = 2.6 * R; rnd = random.Random(11)
    box((400, 0.1, 240), (0, y + 24, 0), r=0.01, m=mat("sky", "#1b1450", emit=0.55, coat=0, sss=0), seg=1)
    wallm = mat("wall", "#4a3c8c", rough=0.92, coat=0, sss=0); frame = mat("frame", "#2f2560", rough=0.45, coat=0.5, sss=0); slat = mat("slat", "#4a3f86", rough=0.45, coat=0.4, sss=0)
    wx, wz, ww, wh = -1.02 * R, 1.90 * R, 1.95 * R, 2.30 * R
    # the wall, with a hole where the window is
    for size, at in (((60, 0.3, 40), (wx - ww / 2 - 30, y, 6)), ((60, 0.3, 40), (wx + ww / 2 + 30, y, 6)), ((ww, 0.3, 30), (wx, y, wz - wh / 2 - 15)), ((ww, 0.3, 30), (wx, y, wz + wh / 2 + 15))): box(size, at, r=0.01, m=wallm, seg=1)
    for sx in (-1, 1): box((0.30, 0.7, wh + 0.5), (wx + sx * ww / 2, y - 0.15, wz), r=0.08, m=frame, seg=3)
    for sz in (-1, 1): box((ww + 0.5, 0.7, 0.30), (wx, y - 0.15, wz + sz * wh / 2), r=0.08, m=frame, seg=3)
    box((0.14, 0.4, wh), (wx, y + 0.1, wz), r=0.04, m=frame, seg=3)
    n = int(wh / 0.42)
    for i in range(n): box((ww - 0.35, 0.40, 0.03), (wx, y - 0.35, wz - wh / 2 + 0.25 + i * 0.42), (26, 0, 0), 0.012, slat, 1)
    # the street: signs a long way off, which the lens turns into beads of light
    cols = ["pink", "cyan", "amber", "violet", "#ff4d6d", "aqua", "#ffcf6b", "pink", "cyan"]
    for i in range(74):
        a = 0.10 + rnd.random() ** 2 * 0.55; tall = rnd.random() < 0.35
        box((a, 0.05, a * (2.6 if tall else 0.6 + rnd.random() * 0.7)), (wx + (rnd.random() - 0.5) * ww * 2.1, y + 9 + rnd.random() * 9, wz - 0.2 * R + (rnd.random() - 0.62) * wh * 1.7), r=0.02, m=mat("sign%d" % i, cols[i % len(cols)], emit=11 + rnd.random() * 20, coat=0, sss=0), seg=1)
    # a cork board: photographs, and the red thread between them
    bx, bz, bw, bh = 1.34 * R, 1.72 * R, 1.75 * R, 1.42 * R
    box((bw, 0.16, bh), (bx, y - 0.22, bz), r=0.05, m=mat("cork", "#8a5a34", rough=0.95, coat=0, sss=0), seg=3)
    for sx in (-1, 1): box((0.16, 0.30, bh + 0.16), (bx + sx * bw / 2, y - 0.25, bz), r=0.05, m=frame, seg=3)
    for sz in (-1, 1): box((bw + 0.16, 0.30, 0.16), (bx, y - 0.25, bz + sz * bh / 2), r=0.05, m=frame, seg=3)
    pins = []
    for i, (u, v, c) in enumerate([(-0.36, 0.27, "pink"), (-0.05, 0.34, "cyan"), (0.30, 0.24, "lemon"), (-0.27, -0.12, "mint"), (0.07, 0.00, "violet"), (0.36, -0.14, "coral"), (0.02, -0.34, "amber"), (-0.38, -0.36, "blue")]):
        x, z = bx + u * bw, bz + v * bh; t = rnd.uniform(-9, 9)
        box((0.62, 0.03, 0.76), (x, y - 0.33, z), (0, t, 0), 0.02, mat("photo%d" % i, "#f3ecff", rough=0.6, coat=0.3), 2); box((0.50, 0.03, 0.50), (x, y - 0.35, z + 0.07), (0, t, 0), 0.10, mat("face%d" % i, c, rough=0.4, coat=0.5), 4)
        pins.append((x, y - 0.42, z + 0.34)); ball(0.05, pins[-1], m=mat("pin%d" % i, "#ff3b52", rough=0.2, coat=1))
    yarn = mat("yarn", "#ff3b52", rough=0.6, coat=0, emit=0.35)
    for a, b in ((0, 1), (1, 4), (2, 4), (3, 4), (4, 5), (4, 6), (7, 3)): tube([pins[a], pins[b]], 0.018, yarn)
    # a cabinet under the board, a plant on it
    box((2.1 * R, 1.6, 2.35 * R), (1.5 * R, y - 1.0, -0.53 * R), r=0.08, m=mat("cab", "#3a2f74", rough=0.4, coat=0.7, sss=0), seg=4)
    for j in range(3):
        for i in range(3):
            x, z = 0.80 * R + i * 0.68 * R, 0.30 * R - j * 0.52 * R
            box((0.62 * R, 0.06, 0.45 * R), (x, y - 1.82, z), r=0.05, m=mat("dr%d%d" % (i, j), "#4a3d90", rough=0.4, coat=0.7, sss=0), seg=3); capsule((x - 0.16, y - 1.90, z + 0.30), (x + 0.16, y - 1.90, z + 0.30), 0.035, mat("kn%d%d" % (i, j), "gold", rough=0.2, metal=0.9))
    box((90, 60, 0.3), (0, 0, -1.7 * R), r=0.01, m=mat("floor", "#1c1540", rough=0.35, coat=0.5, sss=0), seg=1)
    # the light: neon in through the window, a violet night everywhere, the lamp's own warmth on the wall
    light("AREA", (wx - 0.3 * R, y + 2.4, wz + 0.3 * R), (1.1 * R, -0.4 * R, -0.4 * R), 2600, "pink", 5, 6)
    light("AREA", (wx + 0.9 * R, y + 3.0, wz + 0.8 * R), (1.7 * R, 0.6 * R, 0.6 * R), 1300, "cyan", 4, 5)
    light("AREA", (0, -1.0 * R, 4.2 * R), (0.4 * R, y, 1.2 * R), 900, "#8f7dff", 8)
    light("SPOT", (0, 0, 1.62 * R), (0.55 * R, y, 0.5 * R), 1500, "#ffd59a", 1.0).data.spot_size = math.radians(120)
    # and the blinds' shadow across the wall and the board, from a sign over the road: the slats that cast it aren't in the picture
    a, b = Vector((-1.7 * R, -0.9 * R, 3.1 * R)), Vector((1.35 * R, y, 1.25 * R)); d = (b - a).normalized(); at = a + d * 2.0
    l = light("SPOT", a, b, 5200, "#ff86c4", 0.05); l.data.spot_size = math.radians(42); l.data.spot_blend = 0.3
    turn = (-d).to_track_quat("-Y", "Z").to_euler(); black = mat("gobo", "#000000", rough=1, coat=0, sss=0, spec=0)
    for i in range(-9, 10):
        o = box((3.2, 0.02, 0.075), (0, 0, 0), r=0.001, m=black, seg=1); o.rotation_euler = turn; o.location = at + (turn.to_matrix() @ Vector((0, 0, 1))) * (i * 0.135); o.visible_camera = False; o.visible_glossy = False


def room():
    reset(); the_room(); c = eye(ROOM_W, ROOM_H, -ROOM_UP); c.data.dof.use_dof = True; c.data.dof.focus_distance = EYE * R; c.data.dof.aperture_fstop = 0.055
    k = 260
    png = shot("room", 0, 96, round(ROOM_W * k), round(ROOM_H * k)); im = Image.open(png).convert("RGB"); k = im.width / ROOM_W; mid = im.width / 2; top = (ROOM_H / 2 + ROOM_UP) * k  # where the table's middle is, down from the top
    for name, w, up, down in (("room-tall", 3.1, 3.3, 2.7), ("room-wide", 5.2, 2.5, 1.4)):
        a = im.crop((round(mid - w * k / 2), max(0, round(top - up * k)), round(mid + w * k / 2), round(top + down * k))); print(name, a.size); save(a.convert("RGBA"), name, None, 78)


# ---------------------------------------------------------------- the word card: lacquer and gold outside, paper inside; and the cage for whoever's out
CARD_W, CARD_H = 2.0, 2.72


def flat_card(name, face, gilt, more=None):
    reset(); face = mat("face", *face[:1], **face[1]); edge = mat("edge", "#e8a94c", rough=0.24, metal=0.95, coat=0.4, sss=0); gold = mat("gold", "#ffcf6b", rough=0.34, metal=0.75, coat=0.4, sss=0, emit=0.22)
    def outline(X, Z, w, h, r): return np.hypot(np.maximum(np.abs(X) - w / 2 + r, 0), np.maximum(np.abs(Z) - h / 2 + r, 0)) + np.minimum(np.maximum(np.abs(X) - w / 2 + r, np.abs(Z) - h / 2 + r), 0) - r
    B = ((-1.1, -0.12, -1.46), (1.1, 0.12, 1.46))
    sdf_mesh(lambda X, Y, Z: smax(outline(X, Z, CARD_W, CARD_H, 0.20), np.abs(Y) - 0.055, 0.045), *B, 210, edge)
    sdf_mesh(lambda X, Y, Z: smax(outline(X, Z, CARD_W - 0.10, CARD_H - 0.10, 0.16), np.abs(Y) - 0.035, 0.02), *B, 210, face, (0, -0.030, 0))
    if gilt:
        sdf_mesh(lambda X, Y, Z: smax(np.abs(outline(X, Z, CARD_W - 0.30, CARD_H - 0.30, 0.10)) - 0.016, np.abs(Y) - 0.014, 0.010), *B, 260, gold, (0, -0.068, 0))
        sdf_mesh(lambda X, Y, Z: smax(np.abs(outline(X, Z, CARD_W - 0.40, CARD_H - 0.40, 0.06)) - 0.006, np.abs(Y) - 0.012, 0.006), *B, 260, gold, (0, -0.068, 0))
    if more: more(gold)
    light("AREA", (-0.6, -3.6, 3.2), (0, 0, 0), 330, "#fff1dc", 2.6); light("AREA", (-3.4, -0.7, 0.4), (0, 0, 0), 60, "pink", 1.0, 3.0); light("AREA", (3.4, -0.7, 0.6), (0, 0, 0), 60, "cyan", 1.0, 3.0)
    camera(0, CARD_H * 1.04, (0, 0, 0)); im = Image.open(shot(name, 900, 96)); k = im.height / (CARD_H * 1.04); w = CARD_W * 1.055 * k
    save(im.crop((round(im.width / 2 - w / 2), 0, round(im.width / 2 + w / 2), im.height)), name, None, 82)


def cards():
    def corners(g):
        for x in (-1, 1):
            for z in (-1, 1):
                cx, cz = x * (CARD_W / 2 - 0.205), z * (CARD_H / 2 - 0.205)
                for i in range(4): tube([(cx - x * math.cos(t) * (0.10 + i * 0.075), -0.072, cz - z * math.sin(t) * (0.10 + i * 0.075)) for t in np.linspace(0, math.pi / 2, 24)], 0.013 if i == 3 else 0.007, g)
                ball(0.036, (cx - x * 0.045, -0.072, cz - z * 0.045), m=g)
    flat_card("card-back", ("#3a1f96", dict(rough=0.26, coat=1, sss=0)), True, corners)
    flat_card("card-front", ("#fff3df", dict(rough=0.72, coat=0.08, sss=0.1)), False)


def cage():
    """bars behind and bars in front, in what's worn's frame, so it goes over anybody"""
    for front in (False, True):
        reset(); iron = mat("iron", "#8f86c8", rough=0.28, metal=0.85, coat=0.6, sss=0); n = 14; r, top = 0.80, 1.62
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n; x, y = math.cos(a) * r, math.sin(a) * r
            if (y < 0) != front: continue
            tube([(x, y, 0.03), (x, y, top - 0.22), (x * 0.86, y * 0.86, top - 0.04), (x * 0.46, y * 0.46, top + 0.10), (x * 0.10, y * 0.10, top + 0.15)], 0.030, iron, bez=True)
        for z, rr, t in ((0.05, r, 0.045), (0.92, r, 0.026)):
            pts = [(math.cos(a) * rr, math.sin(a) * rr, z) for a in np.linspace(math.pi if front else 0, 2 * math.pi if front else math.pi, 40)]; tube(pts, t, iron)
        if front: torus(0.11, 0.030, (0, 0, top + 0.27), (90, 0, 0), iron); ball(0.075, (0, 0, top + 0.15), m=iron)
        lamp_light(); camera(PITCH, WEAR_FRAME, (0, 0, WEAR_MID)); save(shot(f"cage-{'front' if front else 'back'}", 480, 96), f"wear/cage-{'front' if front else 'back'}", None, 82)


JOBS = dict(skins=skins, arms=arms, felt=lambda: arms(True), wear=wear, table=tables, lamp=lamps, room=room, cards=cards, cage=cage)

if __name__ == "__main__":
    for n in list(JOBS) if "all" in names else names:
        t = time.time()
        if n in WEAR: wear([n])
        elif ":" in n: {"skins": lambda k: skins(k), "arms": lambda k: arms(since=k)}[n.split(":")[0]](int(n.split(":")[1]))
        else: JOBS[n]()
        print("drew", n, round(time.time() - t), "s", flush=True)
