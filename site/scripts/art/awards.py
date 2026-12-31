"""最佳称号's awards night (docs/ART.md): the little theatre, the lightbox the title hangs on, the gold envelope,
everyone's 团子 with the trophy, and what the house throws.

    python awards.py sign envelope podium      these pieces
    python awards.py stage                     the theatre: tall (a phone), wide (a TV)
    python awards.py who                       everyone's 团子, 20 colours: with the trophy, and from behind (who:15 for one of them)
    python awards.py who:4                     one colour
    python awards.py all
    python awards.py --draft sign              small and quick, into scripts/art/out only

They go to site/public/art/v1/awards/. A picture already live never changes in place (phones keep it a year):
a redrawn one goes in the next folder, and AWARDS in src/party/superlatives/art.ts says which."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageFilter
from models import *

OUT, ART = os.path.join(HERE, "out", "awards"), os.path.join(HERE, "../../public/art/v1/awards")
R = math.radians
COLORS = ["#b072ff", "#4be38f", "#ffb82e", "#31b9ff", "#ff5fa2", "#b6e83a", "#ff6b5e", "#8c86ff", "#2ed3d9", "#ff8c42", "#e765f0", "#5b9bff", "#f5df3b", "#22d3a6", "#ff9cc5", "#f6f2ff", "#c07a3a", "#2fb53c", "#b9c6f6", "#2a9797"]
draft = "--draft" in sys.argv


def webp(im, name, quality=80):
    if draft: return
    path = os.path.join(ART, name + ".webp"); os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=quality, alpha_quality=86, method=6)


def shoot(name, w, h, samples=48, bounces=6):
    """render w by h, and hand the picture back"""
    s = bpy.context.scene; k = 3 if draft else 1
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w // k, h // k, 100
    c = s.cycles; c.samples = 14 if draft else samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
    c.max_bounces = bounces; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 4; c.transparent_max_bounces = 8
    png = f"{OUT}/{name.replace('/', '-')}{'-draft' if draft else ''}.png"; s.render.filepath = png
    bpy.ops.render.render(write_still=True); return Image.open(png).convert("RGBA")


def front(width, height, z=0.0, pitch=0.0):
    """the eye straight in front, no perspective: a flat thing the page writes on"""
    c = camera(pitch, width, (0, 0, z)); c.data.sensor_fit = "HORIZONTAL"; c.data.ortho_scale = width
    return c


GOLD = lambda name="gold", rough=0.20: mat(name, "gold", rough=rough, metal=0.80, coat=0.7, sss=0, emit=0.03)
BULB = lambda on=2.6: mat("bulb", "#ffe2a0", rough=0.2, coat=1.0, sss=0, emit=on)


def ring(w, h, r, gap):
    """points along a rounded rectangle, evenly apart"""
    pts = rrect(w, h, r, 24); pts.append(pts[0]); seg = [math.dist(a, b) for a, b in zip(pts, pts[1:])]; total = sum(seg); n = max(8, round(total / gap / 2) * 2); out = []; i = 0; run = 0
    for k in range(n):
        d = total * k / n
        while run + seg[i] < d: run += seg[i]; i += 1
        t = (d - run) / seg[i]; a, b = pts[i], pts[i + 1]; out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


# ---------------------------------------------------------------- the sign
SIGN = dict(w=4.0, h=2.34, px=1200)   # the box; the picture is a little larger all round (its star stands above it)


def sign():
    """a cinema lightbox: gold frame, a run of bulbs, a glowing panel for the words; and the light of every other bulb, twice, as pictures of their own (the page swaps them, and the light runs)"""
    w, h = SIGN["w"], SIGN["h"]; reset(); studio(key=430, rim=520); light("AREA", (0, -6.0, 1.0), (0, 0, 0), 70, "#fff0d8", 4.0)
    shape(rrect(w, h, 0.34), 0.34, 0.09, (0, 0.10, 0), (90, 0, 0), GOLD("frame"))
    shape(rrect(w - 0.17, h - 0.17, 0.27), 0.10, 0.03, (0, -0.075, 0), (90, 0, 0), mat("enamel", "#7a1038", rough=0.22, coat=1.0, sss=0))
    # the panel sits back in its own gold lip
    shape(rrect(w - 0.62, h - 0.62, 0.13), 0.10, 0.035, (0, -0.105, 0), (90, 0, 0), GOLD("lip", 0.16))
    panel = mat("panel", "#fff4dc", rough=0.55, coat=0.25, sss=0, emit=0.62); shape(rrect(w - 0.74, h - 0.74, 0.08), 0.03, 0.008, (0, -0.158, 0), (90, 0, 0), panel)
    spots = [q for q in ring(w - 0.40, h - 0.40, 0.20, 0.205) if not (q[1] > h / 2 - 0.4 and abs(q[0]) < 0.36)]; lit = BULB(); cup = GOLD("cup", 0.25)
    for x, z in spots: cyl(0.062, 0.03, (x, -0.13, z), (90, 0, 0), 0.008, cup, 20); ball(0.050, (x, -0.165, z), m=lit, seg=18)
    # a star on top, in a gold ring
    up = h / 2 + 0.09
    cyl(0.35, 0.26, (0, -0.03, up), (90, 0, 0), 0.05, GOLD("medal")); cyl(0.268, 0.06, (0, -0.17, up), (90, 0, 0), 0.02, mat("enamel", "#7a1038", rough=0.22, coat=1.0, sss=0))
    shape(star(0.205, 0.098), 0.12, 0.030, (0, -0.22, up - 0.008), (90, 0, 0), mat("star", "#fff1c8", rough=0.2, coat=1, sss=0.1, emit=0.55))
    for s in (-1, 1): torus(0.075, 0.022, (s * w * 0.36, 0.06, h / 2 + 0.05), (90, 0, 0), GOLD("eye"))
    lo, hi = -h / 2 - 0.13, up + 0.35 + 0.05; W2, H2, mid = w + 0.3, hi - lo, (hi + lo) / 2; front(W2, H2, mid)
    px = SIGN["px"]; im = shoot("sign", px, round(px * H2 / W2)); webp(im, "sign", 84)
    pw, ph = w - 0.74, h - 0.74; print("sign", im.size, "panel: left %.2f%% top %.2f%% width %.2f%% height %.2f%%" % (50 - 50 * pw / W2, 100 * (hi - ph / 2) / H2, 100 * pw / W2, 100 * ph / H2))
    n = 600; k = n / W2
    for odd in (0, 1):
        g = np.zeros((round(n * H2 / W2), n), np.float32); yy, xx = np.mgrid[0:g.shape[0], 0:n]
        for i, (x, z) in enumerate(spots):
            if i % 2 == odd: d = np.hypot(xx - (x + W2 / 2) * k, yy - (hi - z) * k) / k; g = np.maximum(g, np.exp(-(d / 0.055) ** 2) * 1.0 + 0.62 * np.exp(-(d / 0.15) ** 1.5))
        a = np.clip(g, 0, 1); rgb = np.dstack([np.full_like(a, 255), 226 + 29 * a ** 3, 150 + 100 * a ** 2]); webp(Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8), "RGBA"), f"sign-{odd}", 70)
    return im


# ---------------------------------------------------------------- the theatre
def cloth(w, h, folds, deep, m, loc=(0, 0, 0), seed=1, hem=0.0, flare=0.0, nx=None, sag=0.0):
    """a velvet drape hanging from its top edge at `loc` (its middle): soft uneven folds that open a little towards the floor"""
    rs = random.Random(seed); nx = nx or int(folds * 16); nz = 40; ph = [rs.random() * 6.28 for _ in range(4)]; vs, fs = [], []
    for j in range(nz + 1):
        t = j / nz
        for i in range(nx + 1):
            u = i / nx; a = 2 * math.pi * folds * (u + 0.018 * math.sin(2 * math.pi * 2.3 * u + ph[0]) + 0.006 * math.sin(5 * t + ph[1] + 9 * u))
            y = -deep * (0.72 + 0.28 * t) * (math.sin(a) + 0.30 * math.sin(2 * a + ph[2]) + 0.22 * math.sin(a * 0.5 + ph[3]))
            x = (u - 0.5) * w * (1 + flare * t) + 0.25 * deep * math.cos(a)
            vs.append((x, y, -h * t - sag * math.sin(math.pi * u) * t))
    for j in range(nz):
        for i in range(nx): k = j * (nx + 1) + i; fs.append((k, k + nx + 1, k + nx + 2, k + 1))
    me = bpy.data.meshes.new("cloth"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("cloth", me); bpy.context.collection.objects.link(o); smooth(o); give(o, m); o.location = loc
    s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = 1
    if hem:
        g = GOLD("hem", 0.35); n = nx + 1; base = nz * (nx + 1)
        for k in range(2):
            pts = [Vector(loc) + Vector((vs[base + i][0], vs[base + i][1] - 0.012, vs[base + i][2] + hem * (0.15 + 0.85 * k))) for i in range(0, n, 2)]; tube([tuple(p) for p in pts], 0.028 if k else 0.045, g, bez=True, res=4)
    return o


def velvet(col, name="velvet"):
    """deep where it faces you, bright along the edges of a fold"""
    m = mat(name + col, col, rough=0.72, coat=0.0, sss=0.0, spec=0.25); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Sheen Weight"].default_value = 0.9; b.inputs["Sheen Roughness"].default_value = 0.35; b.inputs["Sheen Tint"].default_value = srgb("#ff9a6a"); return m


def valance(w, drop, y, z, m, swags):
    """the short curtain along the top, in swags, with a gold fringe"""
    g = GOLD("fringe", 0.35); each = w / swags
    for s in range(swags):
        cx = -w / 2 + each * (s + 0.5); vs, fs = [], []; nu, nv = 46, 26
        for j in range(nv + 1):
            v = j / nv
            for i in range(nu + 1):
                u = i / nu * 2 - 1; arc = math.cos(u * math.pi / 2) ** 0.8
                low = drop * (0.34 + 0.66 * arc); zz = -low * v; pleat = 0.060 * math.sin(v * 22) * (0.25 + 0.75 * arc) * (0.3 + 0.7 * v)
                vs.append((cx + u * each / 2 * 1.015, y - 0.16 * arc * math.sin(math.pi * min(1, v * 0.8)) - pleat, z + zz))
        for j in range(nv):
            for i in range(nu): k = j * (nu + 1) + i; fs.append((k, k + nu + 1, k + nu + 2, k + 1))
        me = bpy.data.meshes.new("swag"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("swag", me); bpy.context.collection.objects.link(o); smooth(o); give(o, m)
        edge = [vs[nv * (nu + 1) + i] for i in range(nu + 1)]; tube([(p[0], p[1] - 0.02, p[2]) for p in edge], 0.032, g, bez=True, res=3)
        for i in range(0, nu + 1, 2): p = edge[i]; capsule((p[0], p[1] - 0.02, p[2] - 0.03), (p[0], p[1] - 0.02, p[2] - 0.15), 0.013, g)
    for s in range(swags + 1):
        x = -w / 2 + each * s; ball(0.10, (x, y - 0.20, z - drop * 0.30), m=g, seg=24); lathe(round_profile([(0, 0), (0.05, 0), (0.085, -0.10), (0.10, -0.42), (0, -0.42)], 0.02), g, 32, (x, y - 0.20, z - drop * 0.36))


def theatre(tall):
    """the stage with its curtains drawn back: velvet behind, a glossy floor, footlights along the front edge"""
    reset(); s = bpy.context.scene; s.render.film_transparent = False
    wide = 5.0 if tall else 17.5; top = 9.4 if tall else 7.4; back = 4.6; lip = -2.2
    red, plum = velvet("#8c1230"), velvet("#3b1050", "wall")
    cloth(wide * 1.7, top + 1.5, 13 if tall else 34, 0.15, plum, (0, back, top + 0.8), seed=4)
    side = 1.05 if tall else 3.3
    for q in (-1, 1): cloth(side, top + 1.2, 4 if tall else 9, 0.15, red, (q * (wide / 2 + 0.06 - (0.02 if tall else 1.15)), 0.9, top + 0.8), seed=7 + q, hem=0.20, flare=0.10)
    valance(wide * 1.35, 1.35 if tall else 1.5, 0.5, top + (0.62 if tall else 0.35), red, 3 if tall else 7)
    floor = mat("floor", "#2a1440", rough=0.22, coat=1.0, sss=0, spec=0.6); box((wide * 2.2, back - lip + 0.6, 0.5), (0, (back + lip) / 2 + 0.36, -0.25), r=0.05, m=floor)
    # the stage's front: a gold lip, plum boards, a bulb every so often
    g = GOLD("lip", 0.2); box((wide * 2.2, 0.16, 0.14), (0, lip - 0.02, -0.03), r=0.05, m=g); box((wide * 2.2, 0.10, 1.2), (0, lip + 0.10, -0.70), r=0.02, m=mat("boards", "#4a1030", rough=0.35, coat=0.8, sss=0))
    n = 11 if tall else 37
    for i in range(n): x = (i - (n - 1) / 2) * (wide * 1.06 / (n - 1)); cyl(0.105, 0.06, (x, lip - 0.02, -0.33), (90, 0, 0), 0.015, GOLD("cup", 0.25), 24); ball(0.082, (x, lip - 0.08, -0.33), m=BULB(5.5), seg=24)
    # the pit before it, dark
    box((wide * 3, 3.0, 0.1), (0, lip - 1.7, -1.65), r=0.01, m=mat("pit", "#0e0c22", rough=0.9, coat=0, sss=0))
    # one warm lamp on the middle of the stage, gels from the wings, a little light on the velvet
    spot = light("SPOT", (0, -4.0, 11.5), (0, 0.9, 0), 9000, "#ffd9a0"); spot.data.spot_size = R(21 if tall else 26); spot.data.spot_blend = 0.75; spot.data.shadow_soft_size = 0.5
    wash = light("SPOT", (0, -7.0, 2.2), (0, back, 2.9), 5200 if tall else 4200, "#ff9a52"); wash.data.spot_size = R(24 if tall else 38); wash.data.spot_blend = 1.0; wash.data.shadow_soft_size = 1.2
    w2 = wide / 2 + 1.2
    light("AREA", (-w2 - 1, -1.0, 5.4), (0.6, 3.4, 2.6), 520 if tall else 1500, "pink", 2.2, 4.0); light("AREA", (w2 + 1, -1.0, 5.4), (-0.6, 3.4, 2.6), 420 if tall else 1200, "violet", 2.2, 4.0)
    light("AREA", (0, -9.0, 5.0), (0, 0, 4.0), 260 if tall else 900, "#ffb27a", 6.0); light("AREA", (0, 2.2, 8.4), (0, 4.4, 2.0), 240 if tall else 700, "#ff8c42", 3.0 if tall else 9.0, 1.0)
    if tall: c = camera(7.0, target=(0, 0.6, 3.42), dist=17.5, lens=52); s.render.resolution_x = 1080; return shoot("stage-tall", 1080, 2220, 72)
    c = camera(6.0, target=(0, 0.6, 2.78), dist=20.5, lens=50); return shoot("stage-wide", 1920, 1080, 72)


def stage():
    for tall in (True, False): im = theatre(tall); webp(im.convert("RGB"), "stage-tall" if tall else "stage-wide", 78)


# ---------------------------------------------------------------- the podium, and the ring of bulbs behind whoever stands on it
def podium():
    """two round steps, ivory and plum, bulbs along the lower one"""
    reset(); studio(key=360, rim=620); light("AREA", (0, -6, 2.4), (0, 0, 0.3), 160, "#ffd9a0", 4.0)
    iv = mat("ivory", "#f7ecff", rough=0.18, coat=1.0, sss=0.08); pl = mat("plum", "#7a1038", rough=0.24, coat=1.0, sss=0); g = GOLD("trim", 0.18)
    lathe(round_profile([(0, 0), (1.62, 0), (1.66, 0.06), (1.66, 0.36), (1.60, 0.42), (0, 0.42)], 0.05), pl, 160); torus(1.63, 0.040, (0, 0, 0.415), m=g, seg=160); torus(1.66, 0.032, (0, 0, 0.03), m=g, seg=160)
    lathe(round_profile([(0, 0.40), (1.26, 0.40), (1.30, 0.45), (1.30, 0.70), (1.25, 0.76), (0, 0.76)], 0.05), iv, 160); torus(1.275, 0.034, (0, 0, 0.75), m=g, seg=160)
    n = 34
    for i in range(n): a = 2 * math.pi * i / n; d = Vector((math.cos(a), math.sin(a), 0)); ball(0.070, d * 1.675 + Vector((0, 0, 0.215)), m=BULB(3.4), seg=20)
    camera(15, 3.62, (0, 0, 0.30)); im = shoot("podium", 900, 420, 56); webp(im, "podium", 82)


def halo():
    """the ring of bulbs: drawn once with every other bulb lit, and once with the others (the page swaps them, and the light runs)"""
    n = 32
    for odd in (0, 1):
        reset(); studio(key=300, rim=520); g = GOLD("ring", 0.2); torus(1.62, 0.115, (0, 0, 0), (90, 0, 0), g, 160); torus(1.62, 0.060, (0, -0.075, 0), (90, 0, 0), mat("enamel", "#7a1038", rough=0.22, coat=1.0, sss=0), 160)
        for i in range(n):
            a = 2 * math.pi * i / n; on = i % 2 == odd; p = (1.62 * math.cos(a), -0.135, 1.62 * math.sin(a)); cyl(0.086, 0.05, (p[0], -0.10, p[2]), (90, 0, 0), 0.01, GOLD("cup", 0.25), 24)
            ball(0.074, p, m=BULB(6.0) if on else mat("off", "#b98a4a", rough=0.2, coat=1, sss=0, emit=0.25), seg=20)
        front(3.75, 3.75); im = shoot(f"halo-{odd}", 760, 760, 40); webp(im, f"halo-{odd}", 80)


# ---------------------------------------------------------------- the envelope, in the pieces a page can move
ENV = dict(w=3.2, h=2.15, px=760)


def paper(name, cols, metal=0.0, rough=0.42, lie=(0.55, 0.0, 1.0)):
    """good card stock: a faint grain, and a sheen that goes slowly through `cols` from its lower corner to its upper one"""
    m = mat(name, cols[0], rough=rough, coat=0.35, metal=metal, sss=0.0, spec=0.4); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    geo = nt.nodes.new("ShaderNodeNewGeometry"); dot = nt.nodes.new("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"; dot.inputs[1].default_value = Vector(lie).normalized(); mp = nt.nodes.new("ShaderNodeMapRange"); mp.inputs["From Min"].default_value = -1.5; mp.inputs["From Max"].default_value = 1.5; ramp = nt.nodes.new("ShaderNodeValToRGB")
    while len(ramp.color_ramp.elements) < len(cols): ramp.color_ramp.elements.new(0.5)
    for i, c in enumerate(cols): ramp.color_ramp.elements[i].position = i / (len(cols) - 1); ramp.color_ramp.elements[i].color = srgb(c)
    nt.links.new(geo.outputs["Position"], dot.inputs[0]); nt.links.new(dot.outputs["Value"], mp.inputs[0]); nt.links.new(mp.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 90; n.inputs["Detail"].default_value = 3; k = nt.nodes.new("ShaderNodeBump"); k.inputs["Strength"].default_value = 0.05; nt.links.new(n.outputs[0], k.inputs["Height"]); nt.links.new(k.outputs[0], b.inputs["Normal"]); return m


def env_light():
    studio(key=400, rim=300); light("AREA", (0, -6, 1.5), (0, 0, 0), 150, "#fff0d8", 4.5)


def liner(w, h, cut=None):
    """the inside: plum, scattered with small gold stars"""
    pts = cut or rrect(w, h, 0.10); shape(pts, 0.02, 0.006, (0, 0.03, 0), (90, 0, 0), mat("liner", "#8c1238", rough=0.5, coat=0.3, sss=0)); g = GOLD("ls", 0.3); rs = random.Random(3)
    for r in range(-8, 9):
        for q in range(-10, 11):
            x, z = q * 0.32 + (0.16 if r % 2 else 0), r * 0.27
            if abs(x) < w / 2 - 0.10 and abs(z) < h / 2 - 0.08 and (cut is None or inside((x, z), cut, 0.09)): shape(star(0.050, 0.022, 4, 45), 0.012, 0.003, (x, 0.012, z), (90, 0, 0), g)


def inside(p, poly, edge=0.0):
    x, y = p; hit = False
    for a, b in zip(poly, poly[1:] + poly[:1]):
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: hit = not hit
        t = max(0, min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + 1e-9)))
        if math.dist(p, (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))) < edge: return False
    return hit


def flap_outline(w, k=1.0):
    """from the top edge down to a soft point"""
    a = [(-w / 2 + 0.02, 0.0), (w / 2 - 0.02, 0.0)]; tip = -1.34 * k; right = []
    for i in range(0, 25):
        t = i / 24; x = (w / 2 - 0.02) * (1 - t); z = tip * (1 - (1 - t) ** 1.0) ; right.append((x, z))
    # a rounded tip and rounded shoulders
    pts = [(-w / 2 + 0.02, 0.0), (w / 2 - 0.02, 0.0)]; r = 0.34; d = Vector((w / 2 - 0.02, -tip)).normalized()
    p1 = Vector((0, tip)) + Vector((d.x, d.y)) * r; p2 = Vector((0, tip)) + Vector((-d.x, d.y)) * r; pts.append(tuple(p1))
    for i in range(1, 12): t = i / 12; q = p1.lerp(Vector((0, tip)), t).lerp(Vector((0, tip)).lerp(p2, t), t); pts.append(tuple(q))
    pts.append(tuple(p2)); return pts


def envelope():
    """back (the liner, seen once it is open), front (the pocket), the flap from outside and from inside, the seal"""
    w, h, px = ENV["w"], ENV["h"], ENV["px"]; gold = lambda: paper("gp", ("#c9781a", "#eaa534", "#ffdf94", "#f2b84a", "#ffe9b4"), metal=0.45, rough=0.32); deep = lambda: paper("gd", ("#b96a16", "#dd9630", "#f4c565"), metal=0.45, rough=0.34); W2, H2 = w + 0.24, h + 0.24
    H = lambda v: round(px * v / W2)
    reset(); env_light(); shape(rrect(w, h, 0.10), 0.05, 0.02, (0, 0.07, 0), (90, 0, 0), deep()); liner(w - 0.10, h - 0.10); front(W2, H2); webp(shoot("env-back", px, H(H2), 40), "env-back", 82)
    # the pocket: its mouth dips in the middle; two side folds and one from below, meeting under the seal
    reset(); env_light(); dip = 0.46; top = [(w / 2 - (w * i / 40), h / 2 - 0.04 - dip * math.sin(math.pi * i / 40) ** 1.6) for i in range(41)]; body = top + [(-w / 2, -h / 2 + 0.10)] + [(-w / 2 + 0.10 - 0.10 * math.cos(R(a)), -h / 2 + 0.10 - 0.10 * math.sin(R(a))) for a in range(0, 91, 15)] + [(w / 2 - 0.10 + 0.10 * math.sin(R(a)), -h / 2 + 0.10 - 0.10 * math.cos(R(a))) for a in range(0, 91, 15)]
    shape(body, 0.05, 0.018, (0, 0, 0), (90, 0, 0), gold()); low = [(-w / 2 + 0.06, -h / 2 + 0.03), (w / 2 - 0.06, -h / 2 + 0.03), (0.20, 0.06), (0.0, 0.14), (-0.20, 0.06)]
    shape(low, 0.035, 0.014, (0, -0.035, 0), (90, 0, 0), gold()); front(W2, H2); webp(shoot("env-front", px, H(H2), 40), "env-front", 82)
    fh = 1.34 + 0.24
    reset(); env_light(); shape(flap_outline(w), 0.045, 0.018, (0, -0.02, fh / 2 - 0.12), (90, 0, 0), gold()); front(W2, fh); webp(shoot("flap-out", px, H(fh), 40), "flap-out", 82)
    reset(); env_light(); up = [(x, -z) for x, z in flap_outline(w)][::-1]; shape(up, 0.045, 0.018, (0, 0.02, -fh / 2 + 0.12), (90, 0, 0), deep())
    small = [(x * 0.94, z * 0.93 + 0.01) for x, z in up]
    with Collect() as c: liner(w, 2.7, small)
    group(c.objs, (0, -0.03, -fh / 2 + 0.12)); front(W2, fh); webp(shoot("flap-in", px, H(fh), 40), "flap-in", 82)
    # the seal: plum wax pressed with a star
    reset(); env_light(); wax = mat("wax", "#b3123f", rough=0.26, coat=0.9, sss=0.12); rs = random.Random(5)
    blob = [((0.36 + 0.030 * math.sin(3 * a + 1) + 0.022 * math.sin(5 * a) + 0.014 * math.sin(8 * a + 2)) * math.cos(a), (0.36 + 0.030 * math.sin(3 * a + 1) + 0.022 * math.sin(5 * a) + 0.014 * math.sin(8 * a + 2)) * math.sin(a)) for a in [2 * math.pi * i / 72 for i in range(72)]]
    shape(blob, 0.16, 0.07, (0, 0, 0), (90, 0, 0), wax); torus(0.255, 0.026, (0, -0.075, 0), (90, 0, 0), wax); cyl(0.235, 0.02, (0, -0.066, 0), (90, 0, 0), 0.004, mat("wax2", "#9c0d35", rough=0.3, coat=0.9, sss=0.12)); shape(star(0.165, 0.076), 0.07, 0.022, (0, -0.095, 0), (90, 0, 0), mat("wax3", "#d42a55", rough=0.24, coat=0.9, sss=0.12))
    front(0.96, 0.96); webp(shoot("seal", 230, 230, 48), "seal", 84)


# ---------------------------------------------------------------- the people: 骰子团子, each in the colour they have all night
def skin(col): return mat("skin" + col, col, rough=0.34, coat=0.55, sss=0.22)


def body(col, mood="happy", arms=(), back=False, look=(0, 0)):
    """the site's 骰子团子 (kit.py dumpling), white pip and white shoes as at every table; `back`: seen from behind"""
    s = skin(col); box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=s, seg=14)
    if not back: face(0, -0.50, 0.60, 1.0, mood=mood, look=look); ball(0.075, (0, -0.505, 0.93), (1, 0.35, 1), mat("pip", "white", rough=0.3, coat=1))
    for a in arms: tube([tuple(p) for p in a], 0.085, s, bez=True)
    for sx in (-1, 1): ball(0.15, (sx * 0.26, 0.10 if back else -0.10, 0.06), (1, 1.25, 0.55), mat("shoe", "#f7f5ff", rough=0.3, coat=0.8))


def people_light():
    studio(key=430, rim=430); bounce(color="#8f86c8"); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 30, "#ffffff", 4.0)


WHO = dict(size=800, width=3.06, at=(0.22, 0, 0.98), pitch=13)
SHOULDER = (0.46, 0.02, 0.60)


def eye():
    camera(WHO["pitch"], WHO["width"], WHO["at"])


def who(i):
    """the winner: the body with one arm up, and the other arm with the trophy as a picture of its own (it waves behind the body); and the same person from behind, arms up, for the house"""
    col = COLORS[i]; n = WHO["size"]
    left = [(-0.52, -0.02, 0.62), (-0.82, -0.06, 0.74), (-0.88, -0.10, 1.04)]
    reset(); people_light(); body(col, "happy", [left]); eye(); webp(shoot(f"win-{i}", n, n, 40), f"who/{i}-win", 80)
    reset(); people_light(); s = skin(col); tube([SHOULDER, (0.84, -0.04, 0.74), (0.93, -0.06, 1.08)], 0.085, s, bez=True); ball(0.115, (0.93, -0.07, 1.12), (1, 1, 0.92), s)
    with Collect() as c:
        trophy_shape("#ffbd45"); shape(star(0.21, 0.095), 0.07, 0.022, (0, -0.50, 1.13), (82, 0, 0), mat("star", "#fff4d8", rough=0.2, coat=1, sss=0.2))
    group([o for o in c.objs if o.parent is None], (0.95, -0.05, 1.08), (0, 7, 0), 0.72); eye(); webp(shoot(f"arm-{i}", n, n, 40), f"who/{i}-arm", 80)
    reset(); people_light(); body(col, arms=[[(-0.52, 0, 0.64), (-0.80, 0, 0.86), (-0.80, 0, 1.18)], [(0.52, 0, 0.64), (0.80, 0, 0.86), (0.80, 0, 1.18)]], back=True)
    camera(18, 2.14, (0, 0, 0.66)); webp(shoot(f"back-{i}", 240, 240, 32), f"who/{i}-back", 76)


# ---------------------------------------------------------------- what the house throws (roses, hearts and claps are the party's own: party.py)
def tomato():
    reset(); people_light(); red = mat("tom", "#ff3b30", rough=0.16, coat=1.0, sss=0.14); gr = mat("tomg", "#2fb457", rough=0.4, coat=0.6)
    sdf_mesh(lambda X, Y, Z: np.sqrt(X ** 2 + Y ** 2 + (Z * 1.16) ** 2) - 0.74 * (1 + 0.035 * np.cos(5 * np.arctan2(Y, X)) * np.clip(1.1 - np.abs(Z), 0, 1)) + 0.16 * np.exp(-((X ** 2 + Y ** 2) / 0.05)) * (Z > 0), (-0.95, -0.95, -0.8), (0.95, 0.95, 0.8), 120, red, (0, 0, 0.66))
    for i in range(6):
        a = 2 * math.pi * i / 6 + 0.3; tube([(0, 0, 1.24), (0.20 * math.cos(a), 0.20 * math.sin(a), 1.30), (0.46 * math.cos(a), 0.46 * math.sin(a), 1.17)], 0.055, gr, bez=True, radii=[1.2, 1.0, 0.25])
    tube([(0, 0, 1.22), (0.02, 0, 1.40), (0.10, 0, 1.52)], 0.055, gr, bez=True); camera(26, 2.0, (0, 0, 0.72)); webp(shoot("tomato", 240, 240, 48), "tomato", 80)


def splat():
    """where the tomato landed: a glossy blot with arms and drops, pulp and seeds in the middle"""
    reset(); people_light(); red = mat("spl", "#f0301f", rough=0.14, coat=1.0, sss=0.12); pulp = mat("pulp", "#ff6a45", rough=0.2, coat=1.0, sss=0.25); seed = mat("seed", "#ffe2a0", rough=0.3, coat=0.8)
    rng = np.random.default_rng(12); arms = []; n = 11
    for i in range(n):
        a = 2 * math.pi * (i + 0.5 * rng.random()) / n; far = (0.62, 0.86, 0.70, 0.95)[i % 4] * (0.9 + 0.2 * rng.random()); arms.append((math.cos(a) * far, math.sin(a) * far, 0.055 + 0.05 * rng.random()))
    drops = [(1.04, 0.42, 0.06), (-0.98, 0.62, 0.05), (0.62, -0.98, 0.07), (-0.72, -0.86, 0.045), (0.16, 1.05, 0.05)]

    def blot(k, core, reach, r0):
        def f(X, Y, Z):
            soft = np.exp(-(np.sqrt(X ** 2 + Z ** 2) - core) / 0.075)
            for x, z, r in arms:
                x, z = x * reach, z * reach; t = np.clip((X * x + Z * z) / (x * x + z * z), 0, 1); d = np.sqrt((X - t * x) ** 2 + (Z - t * z) ** 2)
                soft = soft + np.exp(-(d - (0.15 * (1 - t) + 0.045 * t)) / 0.05) + np.exp(-(np.sqrt((X - x) ** 2 + (Z - z) ** 2) - r * k) / 0.05)
            flat = -0.06 * np.log(soft)
            if k == 1.0:
                for x, z, r in drops: flat = np.minimum(flat, np.sqrt((X - x) ** 2 + (Z - z) ** 2) - r)
            return np.sqrt(np.maximum(flat + r0, 0) ** 2 + Y ** 2) - r0
        return f
    sdf_mesh(blot(1.0, 0.40, 1.0, 0.09), (-1.25, -0.2, -1.25), (1.25, 0.2, 1.25), 190, red, (0, 0, 1.5))
    sdf_mesh(blot(0.4, 0.27, 0.50, 0.06), (-1.0, -0.12, -1.0), (1.0, 0.12, 1.0), 150, pulp, (0, -0.075, 1.5))
    for i in range(7):
        a = 2 * math.pi * i / 7 + 0.4; d = 0.13 + 0.14 * (i % 2); ball(0.036, (d * math.cos(a), -0.14, 1.5 + d * math.sin(a)), (0.8, 0.5, 1.35), seed)
    front(2.5, 2.5, 1.5); webp(shoot("splat", 240, 240, 48), "splat", 82)


def slipper():
    """a plastic house slipper, as thrown by mothers"""
    reset(); people_light(); sole = [(0.02, -1.02), (0.32, -0.92), (0.42, -0.62), (0.36, -0.20), (0.42, 0.22), (0.50, 0.62), (0.36, 0.96), (0.04, 1.06), (-0.29, 0.94), (-0.42, 0.58), (-0.38, 0.18), (-0.30, -0.22), (-0.34, -0.62), (-0.26, -0.92)]
    with Collect() as c:
        shape(sole, 0.22, 0.09, (0, 0, 0.11), m=mat("sole", "#ff5fa2", rough=0.32, coat=0.7, sss=0.1), bez=True); shape([(x * 0.84, y * 0.90) for x, y in sole], 0.05, 0.02, (0, 0, 0.232), m=mat("bed", "#ffd1e4", rough=0.6, coat=0.1), bez=True)
        # the band over the foot: one wide arch, open at both ends
        vs, fs = [], []; nu, nv = 40, 14
        for j in range(nv + 1):
            v = j / nv; y = -0.02 + 0.74 * v; wide = 0.47 + 0.05 * math.sin(math.pi * v); high = 0.40 + 0.10 * v
            for i in range(nu + 1): t = math.pi * i / nu; vs.append((0.03 - wide * math.cos(t), y + 0.06 * math.sin(t), 0.12 + high * math.sin(t) ** 0.72))
        for j in range(nv):
            for i in range(nu): k = j * (nu + 1) + i; fs.append((k, k + 1, k + nu + 2, k + nu + 1))
        me = bpy.data.meshes.new("band"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("band", me); bpy.context.collection.objects.link(o); smooth(o); give(o, mat("strap", "#2ed3d9", rough=0.26, coat=0.95, sss=0.1))
        sd = o.modifiers.new("s", "SOLIDIFY"); sd.thickness = 0.10; sd.offset = 0; bv = o.modifiers.new("b", "BEVEL"); bv.width = 0.035; bv.segments = 4; bv.angle_limit = R(50)
        shape(star(0.15, 0.068), 0.05, 0.018, (0.03, 0.36, 0.655), (-6, 0, 0), mat("sst", "#fff4d8", rough=0.25, coat=0.9))
    group([o for o in c.objs if o.parent is None], (0, 0.1, 0.62), (38, 14, 32)); camera(20, 2.30, (0, 0, 0.72)); webp(shoot("slipper", 240, 240, 48), "slipper", 80)


def drape():
    """half of the house curtain, closed (the page mirrors it for the other half, and draws them apart)"""
    reset(); red = velvet("#9c1434"); cloth(4.5, 7.0, 10, 0.19, red, (0, 0, 3.4), seed=11, hem=0.26, nx=300)
    light("AREA", (-5.6, -2.6, 3.4), (0.4, 0, 0.6), 760, "#ff9a62", 2.0, 5.0); light("AREA", (5.6, -2.8, 0.2), (-0.4, 0, -0.4), 360, "pink", 2.0, 5.0); light("AREA", (0, -5, -5.0), (0, 0, -3.2), 170, "#ffd9a0", 4.0); light("AREA", (0, -8, 2.0), (0, 0, 0), 210, "#ffb27a", 5.0)
    front(4.3, 6.9, 0.02); webp(shoot("drape", 860, 1380, 48), "drape", 78)


DRAWN = {"tomato": tomato, "splat": splat, "slipper": slipper, "drape": drape, "sign": sign, "podium": podium, "halo": halo, "envelope": envelope, "stage": stage, "tall": lambda: theatre(True), "wide": lambda: theatre(False)}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    for n in names:
        if n.startswith("who"):
            for i in ([int(n.split(":")[1])] if ":" in n else range(len(COLORS))): t = time.time(); who(i); print("drew who", i, round(time.time() - t), "s", flush=True)
            continue
        t = time.time(); DRAWN[n](); print("drew", n, round(time.time() - t), "s", flush=True)
