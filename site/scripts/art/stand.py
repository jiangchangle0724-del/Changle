"""The stands the newer games' people wait on, and what those games put on them (docs/ART.md, stand).

    python stand.py                 everything, into site/public/art/v1/stand
    python stand.py round glass     some of them
    python stand.py --draft glass   small and quick, into scripts/art/out only

    round, round-top   a low drum of plum lacquer with bulbs round its rim, and its top alone: the page lays the team's
                       colour over that (src/party/stand/Stand.tsx)
    glass, bowl, …     worn by anybody at a table (cap-*: the captains, with their dark glasses): drawn in 骰子团子's own place, as the hats are (guests.py), so the
                       page lays it over whoever stands there
    face-*             faces only a game needs (憋住别笑's: stone, hold, burst)
    bang               goes off behind a whole stand (接得上)
"""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *
from guests import eye, hidden, shades, FACE, T

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/stand")
R = 2.0
# the gold laid into the top: it keeps its colour under a team's
LINES = ((R - 0.26, 0.022), (R - 0.36, 0.010), (0.58, 0.014))


def drum(top=False):
    """seen from as high as the people are (guests.py: 27 degrees up)"""
    cap = [(0, 0.0), (R - 0.10, 0.0), (R - 0.02, -0.02), (R, -0.07)]
    if top:
        lathe(cap, mat("top", "#ffffff", rough=1, coat=0, sss=0, emit=1.0))
        for r, w in LINES: torus(r, w, (0, 0, 0.006), m=mat("line", "white")).is_holdout = True
        return
    # the top is pale: the page multiplies the team's colour into it, and the light on it stays
    lathe(cap, mat("top", "#e9e4fb", rough=0.20, coat=1.0, sss=0.0))
    gold = mat("gold", "gold", rough=0.16, metal=0.92, coat=0.6, sss=0)
    for r, w in LINES: torus(r, w, (0, 0, 0.006), m=gold)
    torus(R + 0.005, 0.045, (0, 0, -0.085), m=gold)
    side = [(R - 0.01, -0.10), (R + 0.03, -0.14), (R + 0.03, -0.36), (R - 0.02, -0.40), (R - 0.4, -0.40)]
    lathe(side, mat("side", "#2a1d5c", rough=0.22, coat=1.0, sss=0.02))
    torus(R + 0.02, 0.04, (0, 0, -0.385), m=gold)
    n = 40
    for i in range(n):
        a = 2 * math.pi * i / n + 0.04
        ball(0.062, ((R + 0.05) * math.cos(a), (R + 0.05) * math.sin(a), -0.235), m=mat("bulb", "#fff0c4", rough=0.2, coat=1, emit=2.2), seg=20)


# ---------------------------------------------------------------- worn: the top of the head is at z = T, the body hides what is behind it
def glass():
    """顶住了: a tumbler of mint water, on the head"""
    w = mat("water", "#38e8c4", rough=0.08, coat=1, sss=0.0, trans=0.35, emit=0.12); g = mat("glass", "#eafffb", rough=0.03, coat=1, sss=0, trans=0.92, alpha=0.55)
    with Collect() as c:
        lathe(round_profile([(0, 0.03), (0.225, 0.03), (0.285, 0.44), (0, 0.44)], 0.02), w)
        lathe(round_profile([(0, 0.0), (0.245, 0.0), (0.325, 0.60), (0.300, 0.60), (0.232, 0.03), (0, 0.03)], 0.012), g)
        torus(0.312, 0.014, (0, 0, 0.60), m=mat("lip", "#ffffff", rough=0.05, coat=1, emit=0.25))
        tube([(0.10, 0.05, 0.10), (0.20, 0.05, 0.62), (0.26, 0.05, 0.82), (0.42, 0.05, 0.86)], 0.028, mat("straw", "pink", rough=0.25, coat=1), bez=False)
        for x, y, z, r in ((-0.10, -0.12, 0.36, 0.03), (0.06, -0.16, 0.24, 0.022), (-0.04, -0.17, 0.14, 0.018)): ball(r, (x, y, z), m=mat("bub", "#dffff6", rough=0.1, emit=0.5), seg=16)
    group(c.objs, (0.0, -0.02, T - 0.03), (-3, 4, 0))


def bowl(gold=False):
    """端稳了: a full bowl held up over the head by both arms (Guest's `cheer` puts them up); `gold`: the one you win"""
    b = mat("bowl", "#7a6bff", rough=0.2, coat=1, sss=0.08); rim = mat("rim", "pink", rough=0.2, coat=1)
    if gold: b = rim = mat("gold", "gold", rough=0.14, metal=0.94, coat=0.6, sss=0)
    s = mat("soup", "#ff9a3d", rough=0.12, coat=1, sss=0.15, emit=0.08)
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.20, 0.0), (0.24, 0.05), (0.44, 0.17), (0.56, 0.36), (0.53, 0.38), (0.42, 0.20), (0, 0.10)], 0.02), b)
        torus(0.548, 0.028, (0, 0, 0.372), m=rim); cyl(0.50, 0.03, (0, 0, 0.315), b=0.012, m=s)
        for x, y in ((-0.22, -0.10), (0.12, -0.26), (0.24, 0.10), (-0.05, 0.16), (-0.30, 0.16)): torus(0.045, 0.016, (x, y, 0.335), m=mat("onion", "#6fe05a", rough=0.3, coat=0.8))
        ball(0.10, (0.02, -0.04, 0.325), (1, 1, 0.55), mat("fish", "#fff4e8", rough=0.35, coat=0.7, sss=0.2))
        for i, (x, z) in enumerate(((-0.16, 0.0), (0.0, 0.05), (0.16, 0.0))): tube([(x, 0, 0.46 + z), (x + 0.05, 0, 0.56 + z), (x - 0.04, 0, 0.66 + z), (x + 0.02, 0, 0.76 + z)], 0.018, mat("steam", "#ffffff", rough=0.6, coat=0, emit=0.5, alpha=0.65), bez=True)
    group(c.objs, (0, -0.06, T + 0.06), (0, 0, 0), 0.92)


def bomb():
    """接得上: the round bomb with its fuse alight, balanced on the head of whoever has to answer"""
    from saynext import spark
    with Collect() as c:
        ball(0.36, (0, 0, 0.33), m=mat("bomb", "#ff6a3d", rough=0.22, coat=1, sss=0.1))
        torus(0.362, 0.024, (0, 0, 0.33), m=mat("band", "#ffd9a8", rough=0.2, coat=1))
        cyl(0.11, 0.11, (0.10, 0, 0.70), (0, 14, 0), b=0.02, m=mat("cap", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0))
        tube([(0.115, 0, 0.74), (0.17, 0, 0.92), (0.33, 0, 0.98), (0.44, 0, 0.88)], 0.034, mat("fuse", "#f4e3c2", rough=0.7, coat=0.1), bez=True)
        spark((0.47, -0.04, 0.86), 0.62)
    group(c.objs, (-0.06, -0.02, T - 0.03), (-2, -6, 0), 0.80)


def runs(where, m, r=0.055, top=0.0):
    """what was in it, running down the front of the head: (x, how far down) from the top edge"""
    y = -0.515
    for x, z in where:
        tube([(x, -0.36, T + 0.005 - top), (x, y + 0.03, T - 0.10 - top), (x, y, T - 0.16 - top), (x, y, z)], r, m, bez=True); ball(r * 1.28, (x, y, z), (1, 0.8, 1.15), m, 24)


def glass_over():
    """顶住了: the glass went over, and the water with it"""
    w = mat("water", "#38e8c4", rough=0.06, coat=1, sss=0.0, trans=0.2, emit=0.16); g = mat("glass", "#eafffb", rough=0.03, coat=1, sss=0, trans=0.92, alpha=0.55)
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.245, 0.0), (0.325, 0.60), (0.300, 0.60), (0.232, 0.03), (0, 0.03)], 0.012), g)
        torus(0.312, 0.014, (0, 0, 0.60), m=mat("lip", "#ffffff", rough=0.05, coat=1, emit=0.25))
    group(c.objs, (-0.18, 0.02, T + 0.27), (0, 82, 0))
    ball(0.40, (0.16, -0.10, T - 0.01), (1.15, 0.95, 0.16), w)
    runs(((-0.20, 0.92), (0.02, 0.98), (0.24, 0.80), (0.42, 0.96)), w)
    for x, y, z, r in ((0.62, -0.2, 1.42, 0.065), (0.78, -0.15, 1.20, 0.05), (0.52, -0.25, 1.62, 0.045), (0.88, -0.1, 1.48, 0.035)): ball(r, (x, y, z), (1, 1, 1.2), w, 24)


def bowl_over():
    """端稳了: the bowl on the head the wrong way up, and the soup running down"""
    b = mat("bowl", "#7a6bff", rough=0.2, coat=1, sss=0.08); rim = mat("rim", "pink", rough=0.2, coat=1); s = mat("soup", "#ff9a3d", rough=0.10, coat=1, sss=0.15, emit=0.10)
    with Collect() as c:
        lathe(round_profile([(0, 0.0), (0.24, 0.0), (0.28, 0.06), (0.52, 0.20), (0.66, 0.42), (0.63, 0.44), (0.50, 0.24), (0, 0.12)], 0.02), b)
        torus(0.645, 0.032, (0, 0, 0.432), m=rim)
    group(c.objs, (0.0, 0.0, T + 0.36), (176, 8, 0))
    runs(((-0.40, 0.80), (-0.17, 0.92), (0.10, 0.84), (0.36, 0.70)), s, 0.062, 0.10)
    green = mat("onion", "#6fe05a", rough=0.3, coat=0.8)
    for x, z in ((-0.29, 0.87), (0.22, 0.94), (0.36, 0.58)): torus(0.05, 0.018, (x, -0.545, z), (78, 0, 20), green)
    for x, y, z, r in ((0.74, -0.2, 0.86, 0.06), (-0.74, -0.2, 0.80, 0.05), (0.86, -0.15, 0.66, 0.04)): ball(r, (x, y, z), (1, 1, 1.2), s, 24)


def bang():
    """接得上: what goes off behind the ones who had nothing to say"""
    shape(star(0.93, 0.64, 13), 0.12, 0.05, (0, 0, 0.88), (90, 0, 0), mat("bang", "#ff6a3d", rough=0.35, coat=0.8, emit=0.25))
    shape(star(0.78, 0.51, 13, 76), 0.12, 0.05, (0, -0.10, 0.88), (90, 0, 0), mat("puff", "#ffcf6b", rough=0.5, coat=0.2, emit=0.25))


def fedora(band, felt):
    """接头暗号: an agent's hat"""
    m = mat("felt", felt, rough=0.62, coat=0.12, sss=0.04); b = mat("band", band, rough=0.3, coat=0.8)
    with Collect() as c:
        n, k = 96, 7; vs, fs = [], []
        for j in range(k):  # the brim, turned down in front
            r = 0.36 + 0.32 * j / (k - 1)
            for i in range(n): a = 2 * math.pi * i / n; vs.append((r * math.cos(a), r * math.sin(a), 0.02 + (0.10 * math.cos(2 * a) * (j / (k - 1)) ** 1.5) * -0.55 - (0.10 * max(0, -math.sin(a)) * (j / (k - 1)) ** 2)))
        for j in range(k - 1):
            for i in range(n): h = (i + 1) % n; fs.append((j * n + i, j * n + h, (j + 1) * n + h, (j + 1) * n + i))
        me = bpy.data.meshes.new("brim"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("brim", me); bpy.context.collection.objects.link(o); smooth(o); give(o, m); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.045; s.offset = 0
        import numpy as np
        from models import sdf_mesh, smax
        def crown(X, Y, Z):
            r = np.sqrt((X / 1.0) ** 2 + (Y / 1.06) ** 2); wall = r - (0.395 - 0.10 * np.clip(Z / 0.42, 0, 1) ** 1.6)
            lid = Z - (0.42 - 0.13 * np.exp(-(X / 0.09) ** 2) * np.clip(0.9 - (Y / 0.5) ** 2, 0, 1) - 0.05 * np.exp(-((np.abs(X) - 0.27) / 0.08) ** 2) * np.clip(-Y / 0.3, 0, 1))
            return smax(smax(wall, lid, 0.07), -Z - 0.02, 0.02)
        sdf_mesh(crown, (-0.5, -0.5, -0.05), (0.5, 0.5, 0.55), 120, m)
        lathe([(0.402, 0.03), (0.398, 0.125), (0.392, 0.13)], b); lathe([(0.404, 0.03), (0.400, 0.128)], b)
    group(c.objs, (0.0, 0.0, T - 0.055), (-7, 5, 0), 1.0)


def camera_():
    """追着镜头跑: a phone filming, held up beside the head (Guest's `wave` has that arm up)"""
    body = mat("case", "#5a4bff", rough=0.2, coat=1); lens = mat("lens", "#120d2c", rough=0.04, coat=1, spec=0.8); r = mat("rec", "#ff3b52", rough=0.2, emit=1.8)
    with Collect() as c:
        shape(rrect(0.40, 0.70, 0.09), 0.07, 0.025, (0, 0, 0), (90, 0, 0), body)
        shape(rrect(0.20, 0.20, 0.06), 0.05, 0.015, (-0.06, -0.05, 0.20), (90, 0, 0), mat("bump", "#7f74ff", rough=0.2, coat=1))
        for x, z in ((-0.10, 0.24), (-0.02, 0.16)): cyl(0.045, 0.05, (x, -0.085, z), (90, 0, 0), 0.01, lens)
        ball(0.028, (0.10, -0.055, 0.25), m=r, seg=16)
    group(c.objs, (0.80, -0.10, 1.34), (6, 12, -14), 1.0)


# ---------------------------------------------------------------- faces: on the body, as the others are (guests.py)
def look_(kind):
    ink = mat("ink", "ink", rough=0.25, coat=1.0, sss=0); k = FACE; cy, cz = -0.50, 0.565
    cheek = lambda c, big=1.0: [ball(0.10 * k * big, (sx * 0.42 * k * 0.85, cy + 0.02 * k, cz - 0.17 * k), (1.15, 0.28, 0.66), mat("cheek", c, rough=0.5, coat=0.2)) for sx in (-1, 1)]
    if kind == "stone":  # not a muscle moves
        for sx in (-1, 1):
            ball(0.080 * k, (sx * 0.25 * k, cy, cz - 0.005), (1, 0.45, 0.62), ink)
            capsule((sx * 0.25 * k - 0.115 * k, cy - 0.012, cz + 0.062 * k), (sx * 0.25 * k + 0.115 * k, cy - 0.012, cz + 0.062 * k), 0.021 * k, ink)
            ball(0.018 * k, (sx * 0.25 * k - 0.02 * k, cy - 0.036 * k, cz + 0.006 * k), (1, 0.6, 1), mat("glint", "white", rough=0.1, emit=0.6), 16)
        capsule((-0.105 * k, cy - 0.008, cz - 0.185 * k), (0.105 * k, cy - 0.008, cz - 0.185 * k), 0.021 * k, ink); cheek("#ff9cc5", 0.86)
    if kind == "hold":  # about to go
        for sx in (-1, 1): tube([(sx * (0.25 * k + 0.075 * k), cy - 0.01, cz + 0.07 * k), (sx * (0.25 * k - 0.055 * k), cy - 0.012, cz), (sx * (0.25 * k + 0.075 * k), cy - 0.01, cz - 0.07 * k)], 0.022 * k, ink)
        tube([(-0.10 * k, cy - 0.006, cz - 0.175 * k), (-0.05 * k, cy - 0.01, cz - 0.150 * k), (0.0, cy - 0.01, cz - 0.185 * k), (0.05 * k, cy - 0.01, cz - 0.150 * k), (0.10 * k, cy - 0.006, cz - 0.175 * k)], 0.020 * k, ink, bez=True); cheek("#ff5f8f", 1.42)
    if kind == "burst":  # gone
        for sx in (-1, 1):
            tube([(sx * 0.25 * k - 0.095 * k, cy - 0.01, cz - 0.025 * k), (sx * 0.25 * k, cy - 0.012, cz + 0.070 * k), (sx * 0.25 * k + 0.095 * k, cy - 0.01, cz - 0.025 * k)], 0.024 * k, ink, bez=True)
            ball(0.055 * k, (sx * 0.43 * k, cy - 0.02, cz + 0.01 * k), (0.72, 0.5, 1.15), mat("tear", "#8fe3ff", rough=0.05, coat=1, emit=0.35))
        shape([(0.170 * k * math.cos(math.radians(t)), 0.205 * k * math.sin(math.radians(t))) for t in range(180, 361, 12)], 0.05 * k, 0.012 * k, (0, cy - 0.012, cz - 0.090 * k), (90, 0, 0), ink)
        ball(0.095 * k, (0, cy - 0.034 * k, cz - 0.235 * k), (1, 0.25, 0.55), mat("tongue", "#ff5c8d", rough=0.3, coat=0.8)); cheek("#ff7fae", 1.05)
    ball(0.078, (0, -0.505, 0.935), (1, 0.35, 1), mat("pip", "#ffffff", rough=0.3, coat=1))


WORN = {"glass": glass, "glass-over": glass_over, "bowl": bowl, "bowl-over": bowl_over, "bowl-gold": lambda: bowl(True), "bomb": bomb, "bang": bang, "camera": camera_, "hat-red": lambda: fedora("#ffffff", "#e8404c"), "hat-blue": lambda: fedora("#ffffff", "#2b7bff"),
        "cap-red": lambda: (fedora("#ffffff", "#e8404c"), shades()), "cap-blue": lambda: (fedora("#ffffff", "#2b7bff"), shades()),
        "face-stone": lambda: look_("stone"), "face-hold": lambda: look_("hold"), "face-burst": lambda: look_("burst")}

if __name__ == "__main__":
    args = sys.argv[1:]; draft = "--draft" in args; names = [a for a in args if not a.startswith("--")]
    os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
    for name in names or ["round", "round-top", *WORN]:
        start = time.time(); reset(); studio(); png = f"{OUT}/stand-{name}.png"
        if name.startswith("round"):
            drum(name == "round-top"); camera(27, 4.5, (0, 0, -0.30)); px = 400 if draft else 1200
            render(png, px, 16 if draft else 96); im = Image.open(png).convert("RGBA")
            box_ = (0, round(px * 0.236), px, round(px * 0.736)); im = im.crop(box_)
            if name == "round-top": im.paste("#ffffff", (0, 0, *im.size), None); im.putalpha(Image.open(png).convert("RGBA").crop(box_).getchannel("A"))
            if not draft: im.resize((960, 480), Image.LANCZOS).save(f"{ART}/{name}.webp", "WEBP", quality=20 if name == "round-top" else 82, alpha_quality=86, method=6)
            im.save(png)
        else:
            bounce(color="#8f86c8")
            if name != "bang": hidden()
            WORN[name](); eye(); render(png, 220 if draft else 360, 16 if draft else 64)
            if not draft: Image.open(png).convert("RGBA").save(f"{ART}/{name}.webp", "WEBP", quality=80, alpha_quality=84, method=6)
        print("drew", name, round(time.time() - start), "s", flush=True)
