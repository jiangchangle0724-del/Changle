"""骰子团子 as the people at a table (docs/ART.md): one body for each of the 20 seat colours, and what goes on
top of any of them, drawn in the same place under the same light, so the page lays them over one another:

    body   the body alone, without a face                          guest/body-<n>   (n: AV_COLORS, account/Avatar.tsx)
    arm    one arm, straight up from the shoulder: the page turns it  guest/arm-<n>
    face   eyes, mouth and cheeks, as seen on the body               guest/face-<mood>
    hat    what someone wears                                        guest/hat-<name>

The body hides what is behind it (a holdout), so a hat sits down on the head and not in front of it."""
import random
import numpy as np
from kit import *
from models import sdf_mesh, sd_cap, sd_box, sd_ell, smin, smax, INK, W

# the seats' 20 colours, in order (site/src/shared/looks.ts: SEAT_COLORS)
SKINS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e", "#8c86ff", "#2ed3d9", "#ff8c42", "#e765f0", "#5b9bff", "#f5df3b", "#22d3a6", "#ff9cc5", "#f6f2ff", "#c07a3a", "#2fb53c", "#b9c6f6", "#2a9797"]
MOODS = dict(smile=dict(mood="smile"), blink=dict(mood="blink"), left=dict(mood="smile", look=(-1.5, 0.1)), right=dict(mood="smile", look=(1.5, 0.1)), down=dict(mood="smile", look=(0, -1.3)),
             happy=dict(mood="happy"), wow=dict(mood="wow"), dizzy=dict(mood="dizzy"), squeeze=dict(mood="squeeze"))
PX, ORTHO, AIM = 360, 2.14, (0, 0, 0.88)
FACE = 1.17  # bigger than the mascot's: at a table everyone is small


def skin(color): return mat("skin", color, rough=0.32, coat=0.6, sss=0.16)
def eye(): camera(27, ORTHO, AIM)
def body(color="#ffffff", feet=True):
    m = skin(color)
    with Collect() as c:
        box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=m, seg=14)
        if feet:
            for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), m)
    return c.objs
def hidden():
    for o in body(): o.is_holdout = True


# ---------------------------------------------------------------- hats: the top of the head is at z = 1.14
T = 1.14
def crown():
    g = mat("gold", "gold", rough=0.18, metal=0.88, coat=0.6, sss=0); n, R = 5, 0.31
    lathe(round_profile([(R * 0.92, T - 0.05), (R * 1.06, T - 0.05), (R * 1.08, T + 0.02), (R * 1.05, T + 0.08), (R * 0.92, T + 0.08), (R * 0.92, T - 0.05)], 0.02), g)
    vs, fs, N, M = [], [], 200, 18
    for i in range(N):
        a = 2 * math.pi * i / N; u = ((a * n / (2 * math.pi) + 0.5 + n / 4) % 1) * 2 - 1; top = T + 0.13 + 0.27 * (1 - abs(u)) ** 1.3
        for j in range(M): z = T + (top - T) * j / (M - 1); r = R * (0.98 + 0.22 * (z - T) / 0.4); vs.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(N):
        for j in range(M - 1): k = (i + 1) % N; fs.append((i * M + j, k * M + j, k * M + j + 1, i * M + j + 1))
    me = bpy.data.meshes.new("wall"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("wall", me); bpy.context.collection.objects.link(o); smooth(o); give(o, g); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.04; s.offset = 0
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2; d = Vector((math.cos(a), math.sin(a), 0))
        ball(0.055, d * R * 1.20 + Vector((0, 0, T + 0.43)), m=mat("pearl", "#fff3ea", rough=0.12, coat=1, sss=0.25)); ball(0.05, d * R * 1.09 + Vector((0, 0, T + 0.03)), m=mat("gem%d" % i, ["pink", "aqua", "violet", "jade", "coral"][i], rough=0.04, coat=1))
    ball(0.29, (0, 0, T + 0.08), (1, 1, 0.75), mat("velvet", "#d81e4a", rough=0.6, coat=0.05, sss=0.05))
def party():
    with Collect() as c:
        lathe(round_profile([(0.30, 0), (0.31, 0.02), (0.02, 0.66), (0, 0.68)], 0.01), mat("cone", "cyan", rough=0.25, coat=0.9)); torus(0.30, 0.045, (0, 0, 0.02), m=mat("frill", "white", rough=0.7, coat=0))
        for z, col in ((0.17, "lemon"), (0.34, "pink"), (0.50, "lemon")): torus(0.30 * (1 - z / 0.68) + 0.012, 0.026, (0, 0, z), m=mat("r" + str(z), col, rough=0.25, coat=1))
        ball(0.095, (0, 0, 0.70), m=mat("pom", "pink", rough=0.6, coat=0.1))
    group(c.objs, (0.10, -0.02, T - 0.04), (-6, 13, 0))
def chef():
    w = mat("chef", "#ffffff", rough=0.55, coat=0.15, sss=0.2)
    def f(X, Y, Z):
        a = np.arctan2(Y, X); r = np.hypot(X, Y); puff = 0.43 + 0.022 * np.cos(9 * a) * np.clip((Z - 0.1) / 0.2, 0, 1)
        return smin(smax(r - 0.315, np.abs(Z - 0.10) - 0.13, 0.03), np.sqrt((r / puff) ** 2 + ((Z - 0.34) / 0.21) ** 2) * 0.2 - 0.2, 0.06)
    o = sdf_mesh(f, (-0.6, -0.6, -0.1), (0.6, 0.6, 0.7), 120, w, (0.02, 0.02, T - 0.05), (-5, 6, 0)); return o
def steamer():
    # 蒸笼盖: a bamboo steamer's lid, woven, its rope handle on top
    b = mat("bam", "#e9b765", rough=0.45, coat=0.35, sss=0.1); d = mat("bam2", "#c98d3c", rough=0.5, coat=0.3, sss=0.05)
    with Collect() as c:
        lathe(round_profile([(0, 0.10), (0.44, 0.06), (0.52, 0.02), (0.54, -0.06), (0.50, -0.08), (0.48, 0.0), (0, 0.04)], 0.02), b); torus(0.525, 0.036, (0, 0, -0.03), m=d); torus(0.52, 0.018, (0, 0, 0.035), m=d)
        for k in range(5): torus(0.42 - 0.085 * k, 0.012, (0, 0, 0.075 + 0.010 * k), m=d)
        for i in range(16): a = math.pi * 2 * i / 16; capsule((0.06 * math.cos(a), 0.06 * math.sin(a), 0.112), (0.46 * math.cos(a), 0.46 * math.sin(a), 0.068), 0.010, d)
        tube([(-0.12, 0, 0.10), (-0.09, 0, 0.20), (0.09, 0, 0.20), (0.12, 0, 0.10)], 0.032, mat("rope", "#ff5a6e", rough=0.5, coat=0.4), bez=True)
    group(c.objs, (0.0, 0.0, T + 0.02), (-5, 5, 10))
def egg():
    # 荷包蛋, just out of the pan
    w = mat("white", "#fffdf6", rough=0.22, coat=0.9, sss=0.25)
    def f(X, Y, Z):
        a = np.arctan2(Y, X); R = 0.44 + 0.05 * np.sin(3 * a + 0.6) + 0.035 * np.sin(5 * a + 2); r = np.hypot(X, Y); return smax(r - R, np.abs(Z + 0.42 * np.clip(r - 0.22, 0, 1) ** 2) - 0.035, 0.05)
    with Collect() as c: sdf_mesh(f, (-0.62, -0.62, -0.25), (0.62, 0.62, 0.15), 120, w); ball(0.185, (0.02, -0.03, 0.05), (1, 1, 0.62), mat("yolk", "#ff9d1c", rough=0.1, coat=1, sss=0.25))
    group(c.objs, (0.02, -0.04, T + 0.035), (9, 0, 0))
def phones():
    m = mat("hp", "#2c2560", rough=0.22, coat=1); p = mat("hp2", "pink", rough=0.22, coat=1, emit=0.2)
    tube([(-0.66, 0, 0.66), (-0.64, 0, 1.05), (0, 0, 1.33), (0.64, 0, 1.05), (0.66, 0, 0.66)], 0.055, m, bez=True)
    for s in (-1, 1): cyl(0.20, 0.17, (s * 0.67, -0.04, 0.62), (0, 90, 0), 0.06, m); cyl(0.13, 0.04, (s * 0.765, -0.04, 0.62), (0, 90, 0), 0.015, p)
def shades():
    m = mat("lens", "#15102c", rough=0.05, coat=1, sss=0, spec=0.8); fr = mat("frame", "#0f0b22", rough=0.2, coat=1)
    for s in (-1, 1): shape(rrect(0.36, 0.25, 0.10), 0.05, 0.02, (s * 0.235, -0.555, 0.635), (90, 0, s * 7), m)
    capsule((-0.08, -0.575, 0.69), (0.08, -0.575, 0.69), 0.022, fr)
    for s in (-1, 1): shape([(-0.10, 0.045), (-0.055, 0.045), (-0.115, -0.045), (-0.16, -0.045)], 0.006, 0.001, (s * 0.235 + 0.02, -0.590, 0.665), (90, 0, s * 7), mat("shine", "#b9a7ff", rough=0.3, emit=0.6))
def bow():
    p = mat("bow", "pink", rough=0.28, coat=0.8, sss=0.1); d = mat("bowk", "#ff3d8b", rough=0.28, coat=0.8)
    def f(X, Y, Z): ax = np.abs(X); return smax(smax(np.abs(Z) - (0.05 + 0.42 * np.clip(ax, 0, 1)), ax - 0.33, 0.06), np.abs(Y) - 0.085, 0.07)
    with Collect() as c: sdf_mesh(f, (-0.45, -0.2, -0.3), (0.45, 0.2, 0.3), 110, p); ball(0.085, (0, -0.03, 0), (1, 1, 1.05), d)
    group(c.objs, (0.30, -0.20, T + 0.03), (-12, 20, -14), 0.92)
def bunny():
    w = mat("bun", "#ffffff", rough=0.6, coat=0.1, sss=0.2); p = mat("bun2", "rose", rough=0.6, coat=0.1)
    for s, a in ((-1, -9), (1, 15)):
        with Collect() as c: sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z, (0, 0, 0.33), (0.135, 0.075, 0.36)), (-0.2, -0.15, -0.1), (0.2, 0.15, 0.75), 90, w); sdf_mesh(lambda X, Y, Z: sd_ell(X, Y, Z, (0, -0.055, 0.33), (0.075, 0.035, 0.27)), (-0.2, -0.15, -0.1), (0.2, 0.15, 0.75), 90, p)
        group(c.objs, (s * 0.23, -0.02, T - 0.02), (-4, a, 0))
def cat():
    k = mat("cat", "#2b2352", rough=0.4, coat=0.5, sss=0); p = mat("cat2", "pink", rough=0.4, coat=0.5)
    for s in (-1, 1):
        with Collect() as c:
            f = lambda X, Y, Z: smax(smax(np.abs(X) - (0.235 - Z * 0.62), -Z, 0.06), np.abs(Y) - 0.075, 0.07); sdf_mesh(f, (-0.3, -0.16, -0.05), (0.3, 0.16, 0.45), 100, k); g = lambda X, Y, Z: smax(smax(np.abs(X) - (0.15 - Z * 0.62), 0.03 - Z, 0.04), np.abs(Y + 0.06) - 0.03, 0.03); sdf_mesh(g, (-0.3, -0.16, -0.05), (0.3, 0.16, 0.45), 100, p)
        group(c.objs, (s * 0.36, -0.02, T - 0.10), (-4, s * 17, 0))
def sprout():
    g = mat("spr", "#6fd13c", rough=0.3, coat=0.8, sss=0.15); tube([(0, 0, T - 0.03), (0.02, 0, T + 0.12), (0.0, 0, T + 0.24)], 0.032, g, bez=True)
    for s, L in ((-1, 0.9), (1, 1.05)):
        o = sdf_mesh(lambda X, Y, Z: smax(sd_ell(X, Y, Z, (0.19, 0, 0), (0.21, 0.125, 0.10)), np.abs(Z - 0.35 * (X - 0.19) ** 2) - 0.022, 0.02), (-0.1, -0.2, -0.15), (0.5, 0.2, 0.15), 90, g, (0, 0, T + 0.22)); o.scale = (L * s, L, L); o.rotation_euler = (math.radians(24), math.radians(-24 * s), 0)
def beanie():
    k = mat("knit", "#ff5a6e", rough=0.75, coat=0.05, sss=0.12); w = mat("knit2", "#fff2ec", rough=0.8, coat=0, sss=0.2)
    def f(X, Y, Z):
        a = np.arctan2(Y, X); rib = 0.012 * np.cos(26 * a); r = np.hypot(X, Y)
        dome = np.sqrt((r / (0.47 + rib)) ** 2 + (np.clip(Z, 0, 9) / 0.44) ** 2) * 0.42 - 0.42; return np.maximum(dome, -Z)
    def cuff(X, Y, Z): a = np.arctan2(Y, X); return smax(np.abs(np.hypot(X, Y) - 0.475) - 0.05 - 0.014 * np.cos(30 * a), np.abs(Z - 0.05) - 0.085, 0.045)
    with Collect() as c: sdf_mesh(f, (-0.6, -0.6, -0.02), (0.6, 0.6, 0.55), 130, k); sdf_mesh(cuff, (-0.62, -0.62, -0.12), (0.62, 0.62, 0.2), 150, w); ball(0.125, (0, 0, 0.50), m=w)
    group(c.objs, (0, 0.03, T - 0.13), (-7, 4, 0))
def halo():
    g = mat("halo", "#ffd84a", rough=0.2, metal=0.3, coat=1, sss=0, emit=0.75); torus(0.30, 0.045, (0.0, 0.0, T + 0.34), (-6, 5, 0), g)
def horns():
    m = mat("horn", "#ff3b52", rough=0.2, coat=1, sss=0.08)
    for s in (-1, 1): sdf_mesh(lambda X, Y, Z, s=s: smin(sd_cap(X, Y, Z, (0, 0, -0.06), (s * 0.09, 0, 0.14), 0.115, 0.085), sd_cap(X, Y, Z, (s * 0.09, 0, 0.14), (s * 0.06, 0, 0.36), 0.085, 0.018), 0.05), (-0.35, -0.2, -0.2), (0.35, 0.2, 0.5), 100, m, (s * 0.33, -0.05, T - 0.02))
def ram():
    # 羊年: a woolly fringe and two curled horns
    w = mat("wool", "#fffaf2", rough=0.9, coat=0, sss=0.3); h = mat("ramh", "#e0a458", rough=0.35, coat=0.6, sss=0.08)
    rs = random.Random(7)
    for x, y, z, r in [(0, -0.20, 0.10, 0.19), (-0.22, -0.16, 0.06, 0.16), (0.22, -0.16, 0.06, 0.16), (-0.12, 0.06, 0.14, 0.19), (0.14, 0.06, 0.14, 0.19), (0, -0.34, 0.01, 0.13), (-0.16, -0.32, -0.01, 0.11), (0.16, -0.32, -0.01, 0.11), (0, 0.22, 0.10, 0.18)]: ball(r, (x, y, T + z - 0.02), (1, 1, 0.9), w, 36)
    for s in (-1, 1):
        pts, n = [], 30
        for i in range(n): t = i / (n - 1); a = math.radians(100 - 400 * t); R = 0.225 * (1 - 0.62 * t); pts.append((s * (0.56 + R * math.cos(a) + 0.10 * t), -0.16 - 0.10 * t, T - 0.16 + R * math.sin(a)))
        for i in range(n - 1): t = i / (n - 1); r = 0.088 * (1 - 0.72 * t); capsule(pts[i], pts[i + 1], r, h)
def flower():
    pe = mat("pet", "#ffffff", rough=0.35, coat=0.6, sss=0.25); y = mat("mid", "amber", rough=0.3, coat=0.8)
    with Collect() as c:
        for i in range(6): a = 2 * math.pi * i / 6; ball(0.115, (0.155 * math.cos(a), 0, 0.155 * math.sin(a)), (1, 0.42, 1), pe, 36)
        ball(0.105, (0, -0.045, 0), (1, 0.6, 1), y, 36)
    group(c.objs, (0.40, -0.30, T - 0.04), (-24, 0, 16))
def santa():
    r = mat("snt", "#e8304a", rough=0.6, coat=0.1, sss=0.08); w = mat("flf", "#ffffff", rough=0.85, coat=0, sss=0.25)
    def f(X, Y, Z):
        pts = [((0, 0, 0.0), 0.40), ((0.03, 0, 0.26), 0.31), ((0.16, 0, 0.46), 0.20), ((0.36, 0, 0.50), 0.13), ((0.52, 0, 0.36), 0.075)]; d = None
        for (a, ra), (b, rb) in zip(pts, pts[1:]): e = sd_cap(X, Y, Z, a, b, ra, rb); d = e if d is None else smin(d, e, 0.05)
        return np.maximum(d, -Z)
    with Collect() as c: sdf_mesh(f, (-0.5, -0.5, -0.05), (0.75, 0.5, 0.8), 120, r); torus(0.40, 0.085, (0, 0, 0.03), m=w); ball(0.105, (0.55, -0.01, 0.30), m=w)
    group(c.objs, (-0.02, 0.0, T - 0.09), (-5, -3, 0))
HATS = dict(crown=crown, party=party, chef=chef, steamer=steamer, egg=egg, phones=phones, shades=shades, bow=bow, bunny=bunny, cat=cat, sprout=sprout, flower=flower, beanie=beanie, halo=halo, horns=horns, santa=santa, ram=ram)


def sign():
    """桌号牌: the table's number, standing on the hub. Its face looks straight at the eye (35 degrees up), so what the page writes on it is a plain rectangle."""
    g = mat("gold", "gold", rough=0.18, metal=0.9, coat=0.5, sss=0); w = mat("plq", "#fffaf4", rough=0.22, coat=0.9, sss=0.12)
    cyl(0.40, 0.07, (0, 0, 0.035), b=0.03, m=g); capsule((0, 0.02, 0.05), (0, 0.06, 0.24), 0.05, g)
    with Collect() as c:
        shape(rrect(1.86, 1.02, 0.22), 0.09, 0.035, (0, 0, -0.03), m=g); shape(rrect(1.72, 0.88, 0.16), 0.05, 0.015, (0, 0, 0.035), m=w)
    group(c.objs, (0, 0, 0.66), (55, 0, 0))


def guests(out, webp, draft=False, only=()):
    """every picture, or only those whose name starts with one of `only` (body-3, face, hat-egg …)"""
    def want(n): return not only or any(n == o or n.startswith(o + "-") for o in only)
    px, samples = (180, 16) if draft else (PX, 48)
    def shoot(n, make, hold=True):
        if not want(n): return
        reset(); studio(); bounce(color="#8f86c8")
        if hold: hidden()
        make(); eye(); png = f"{out}/guest-{n}.png"; render(png, px, samples); webp(png, f"guest/{n}", PX, 78); print("drew guest", n, flush=True)
    for i, c in enumerate(SKINS):
        shoot(f"body-{i}", lambda: body(c), hold=False)
        shoot(f"arm-{i}", lambda: tube([(0, 0, 0.62), (0.015, 0, 0.88), (0, 0, 1.16)], 0.092, skin(c), bez=True), hold=False)
    for n, kw in MOODS.items():
        def make(kw=kw):
            face(0, -0.50, 0.565, FACE, **kw)
            for o in bpy.data.objects:  # the cheeks stay where the body is still flat
                if o.active_material and o.active_material.name.startswith("cheek"): o.location.x *= 0.85
            ball(0.078, (0, -0.505, 0.935), (1, 0.35, 1), mat("pip", "#ffffff", rough=0.3, coat=1))
        shoot(f"face-{n}", make)
    for n, fn in HATS.items(): shoot(f"hat-{n}", fn)
    if want("sign"):
        reset(); studio(); bounce(color="#8f86c8"); sign(); camera(35, 2.1, (0, 0, 0.60)); png = f"{out}/sign.png"; render(png, 256 if draft else 512, samples); webp(png, "table/sign", 384, 82); print("drew the sign", flush=True)
