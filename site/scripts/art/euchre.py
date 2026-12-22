"""尤克牌's pictures (docs/ART.md): the card table from your own chair, the four computer players, the court
cards, the aces' suits, the trump coins.

    python euchre.py table            the table (its rail, its cloth); --draft: small and quick, into out/ only
    python euchre.py coins suits      the four trump coins, the four aces' suits
    python euchre.py courts           J Q K of each suit
    python euchre.py bots             everyone's moods, seen from the front and from the side
    python euchre.py mochi:front:idle one picture

They go to site/public/art/v1/euchre/. A picture already live never changes in place (phones keep it a year):
a redrawn one goes in the next folder, and EUCHRE_ART in src/party/euchre/art.ts says which."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
from kit import *
from models import king, sdf_mesh, smax, smin

OUT, ART = os.path.join(HERE, "out", "euchre"), os.path.join(HERE, "../../public/art/v1/euchre")
R = math.radians

# The table's own eye, the same numbers as src/party/euchre/space.ts: the cloth's radius is 1, the eye is EYE away
# from its middle and PITCH degrees up. A card laid on the page's plane lies on the picture's.
PITCH, EYE = 50, 3.3
RAIL = 1.19            # the rail's outer edge
PIC_W, PIC_H, PIC_MID = 2.86, 2.36, 0.10   # the picture, in cloth radii at the table's middle; its middle is PIC_MID below


def eye(w=PIC_W, h=PIC_H, mid=PIC_MID, px=1400):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    d = Vector((0, -math.cos(R(PITCH)), math.sin(R(PITCH)))); o.location = d * EYE; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * EYE / w; c.shift_y = -mid / w
    s.camera = o; s.render.resolution_x = px; s.render.resolution_y = round(px * h / w); s.render.resolution_percentage = 100


def shoot(path, samples=96):
    s = bpy.context.scene
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02
    s.render.filepath = path; bpy.ops.render.render(write_still=True)


def cloth():
    """baize: a short nap that catches the lamp, a shade deeper toward the rail"""
    m = bpy.data.materials.new("cloth"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); ln = nt.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"
    ramp = nt.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, srgb("#12a583"); e[1].position, e[1].color = 1.0, srgb("#06483f")
    k = ramp.color_ramp.elements.new(0.62); k.color = srgb("#0b7c66")
    nt.links.new(tc.outputs["Object"], ln.inputs[0]); nt.links.new(ln.outputs["Value"], ramp.inputs[0])
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 260; n.inputs["Detail"].default_value = 3
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 9; n2.inputs["Detail"].default_value = 4
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 0.34
    nt.links.new(ramp.outputs[0], mix.inputs["A"]); nt.links.new(n.outputs["Fac"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.35; bump.inputs["Distance"].default_value = 0.004
    nt.links.new(n.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs[0], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.92; b.inputs["Coat Weight"].default_value = 0; b.inputs["Specular IOR Level"].default_value = 0.12
    b.inputs["Sheen Weight"].default_value = 0.55; b.inputs["Sheen Roughness"].default_value = 0.4; b.inputs["Sheen Tint"].default_value = srgb("#9ff7de")
    return m


def leather():
    m = mat("leather", "#2b1a63", rough=0.34, coat=0.75, sss=0); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Coat Roughness"].default_value = 0.16
    tc = nt.nodes.new("ShaderNodeTexCoord"); v = nt.nodes.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 62
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.16; bump.inputs["Distance"].default_value = 0.004
    nt.links.new(tc.outputs["Object"], v.inputs["Vector"]); nt.links.new(v.outputs["Distance"], bump.inputs["Height"]); nt.links.new(bump.outputs[0], b.inputs["Normal"])
    return m


BULBS = 32
def card_table():
    gold = mat("lip", "gold", rough=0.17, metal=0.9, coat=0.5, sss=0)
    bpy.ops.mesh.primitive_circle_add(vertices=256, radius=1.0, fill_type="NGON", location=(0, 0, 0)); give(bpy.context.object, cloth())
    # the padded rail between two gold beads, higher than the cloth
    lathe(round_profile([(1.004, -0.02), (1.010, 0.045), (1.045, 0.088), (1.10, 0.098), (1.150, 0.080), (1.176, 0.030), (1.176, -0.10)], 0.03, 8), leather(), 256)
    torus(1.004, 0.0125, (0, 0, 0.012), m=gold, seg=256); torus(1.176, 0.0165, (0, 0, 0.020), m=gold, seg=256)
    lathe(round_profile([(1.172, 0.01), (1.186, -0.02), (1.180, -0.12), (1.10, -0.19), (0, -0.19)], 0.02), mat("side", "#1d1147", rough=0.3, coat=1, sss=0), 256)
    lathe(round_profile([(1.16, -0.105), (1.192, -0.115), (1.16, -0.128)], 0.004), mat("thread", "pink", rough=0.2, coat=1, emit=1.8), 256)
    # little lamps let into the rail
    glass = mat("bulb", "#ffe9bd", rough=0.12, coat=1, emit=0.55); cup = mat("cup", "gold", rough=0.2, metal=0.9, coat=0.4, sss=0)
    for i in range(BULBS):
        a = 2 * math.pi * (i + 0.5) / BULBS; x, y = 1.096 * math.cos(a), 1.096 * math.sin(a)
        torus(0.0205, 0.0055, (x, y, 0.0975), m=cup, seg=32); ball(0.0165, (x, y, 0.1005), (1, 1, 0.8), glass, 20)


def table(draft):
    reset()
    # one warm lamp hung low over the middle, the house's two gels from the sides, a cool sheen from behind
    light("AREA", (0, -0.15, 2.5), (0, 0.02, 0), 62, "#ffe6bd", 0.9)
    light("AREA", (-3.6, 0.9, 1.7), (0, 0, 0), 120, "pink", 2.4, 1.6)
    light("AREA", (3.6, 0.9, 1.7), (0, 0, 0), 120, "cyan", 2.4, 1.6)
    light("AREA", (0, 4.6, 2.3), (0, 0.5, 0), 120, "#cabdff", 5.0, 1.2)
    card_table(); eye(px=700 if draft else 1600)
    shoot(f"{OUT}/table{'-draft' if draft else ''}.png", 40 if draft else 110)
    if not draft: webp(f"{OUT}/table.png", "table", 1600, 74)


# ---------------------------------------------------------------- the computer players
def dough(col, rough=0.34): return mat("dough" + col, col, rough=rough, coat=0.55, sss=0.22)


def look_face(mood, look=(0, 0), dark=False, y=-0.50, z=0.60):
    """a card player's face. Eyes: open, blink, arch (laughing), shut (squeezed), dizzy, half (sure of itself), wide;
    mouth: smile, o, flat, laugh, shout, wavy, smirk. On a dark skin the eyes are white with pupils."""
    eyes, mouth = {"idle": ("open", "smile"), "blink": ("blink", "smile"), "think": ("open", "flat"), "call": ("open", "shout"), "happy": ("arch", "laugh"),
                   "sad": ("dizzy", "wavy"), "wow": ("wide", "o"), "smug": ("half", "smirk")}[mood]
    ink = mat("ink", "ink", rough=0.25, coat=1.0, sss=0); line = mat("line", "#fdf6ff", rough=0.3, coat=0.6) if dark else ink
    glint = mat("glint", "white", rough=0.1, emit=0.6); white = mat("eyew", "white", rough=0.14, coat=1, sss=0.05)
    lx, lz = look[0] * 0.055, look[1] * 0.05
    for sx in (-1, 1):
        ex, ez = sx * 0.25, z
        if eyes == "half":      # half shut, sure of itself: the lower half of the eye under a level lid
            half = lambda rx, rz, dx, dy, m: shape([(rx * math.cos(R(t)), rz * math.sin(R(t))) for t in range(180, 361, 10)], 0.05, 0.014, (ex + dx, y + dy, ez + 0.012), (90, 0, 0), m)
            if dark: half(0.112, 0.105, 0, 0.0, white); half(0.056, 0.070, lx * 0.9, -0.022, ink); ball(0.017, (ex + lx * 0.9 - 0.02, y - 0.052, ez - 0.018), (1, 0.6, 1), glint)
            else: half(0.098, 0.098, lx * 0.3, 0.0, ink); ball(0.022, (ex + lx * 0.3 - 0.028, y - 0.032, ez - 0.022), (1, 0.6, 1), glint)
            capsule((ex - 0.125, y - 0.026, ez + 0.014 + sx * 0.022), (ex + 0.125, y - 0.026, ez + 0.014 - sx * 0.022), 0.019, line)
        if eyes in ("open", "wide"):
            k = 1.16 if eyes == "wide" else 1.0
            if dark:
                ball(0.118 * k, (ex, y + 0.012, ez), (1, 0.50, 1.08), white); ball(0.066, (ex + lx * 1.0, y - 0.045, ez + lz * 1.0), (1, 0.42, 1.12), ink); ball(0.021, (ex + lx - 0.02, y - 0.073, ez + lz + 0.03), (1, 0.6, 1), glint)
            else:
                ball(0.085 * k, (ex + lx, y, ez + lz), (1, 0.45, 1.18), ink); ball(0.030, (ex - 0.025 + lx * 1.3, y - 0.036, ez + lz + 0.04), (1, 0.6, 1), glint)
        elif eyes == "blink": tube([(ex - 0.085, y - 0.01, ez), (ex, y - 0.014, ez - 0.024), (ex + 0.085, y - 0.01, ez)], 0.021, line, bez=True)
        elif eyes == "arch": tube([(ex - 0.09, y - 0.01, ez - 0.03), (ex, y - 0.014, ez + 0.06), (ex + 0.09, y - 0.01, ez - 0.03)], 0.025, line, bez=True)
        elif eyes == "dizzy": tube([(ex + (0.012 + 0.0125 * t) * math.cos(t * sx), y - 0.014, ez + (0.012 + 0.0125 * t) * math.sin(t * sx)) for t in [j * 0.35 for j in range(21)]], 0.014, line)
        ball(0.10, (sx * 0.42 + lx * 0.5, y + 0.02, z - 0.17 + lz * 0.5), (1.15, 0.28, 0.66), mat("cheek", "#ff86b4" if dark else "#ff8fbc", rough=0.5, coat=0.2))
    mx, mz = lx * 0.8, z + lz * 0.8; tongue = mat("tongue", "#ff5c8d", rough=0.3, coat=0.8); hole = mat("hole", "#5a0f33", rough=0.4, coat=0.4) if dark else ink
    if mouth == "smile": tube([(mx + 0.11 * math.cos(R(a)), y - 0.006, mz - 0.10 + 0.09 * math.sin(R(a))) for a in range(200, 341, 14)], 0.022, line)
    elif mouth == "o": ball(0.062, (mx, y - 0.002, mz - 0.17), (1, 0.35, 1.2), hole)
    elif mouth == "flat": tube([(mx - 0.07, y - 0.008, mz - 0.150), (mx + 0.01, y - 0.010, mz - 0.158), (mx + 0.075, y - 0.008, mz - 0.138)], 0.021, line, bez=True)
    elif mouth == "smirk": tube([(mx - 0.09, y - 0.006, mz - 0.165), (mx + 0.02, y - 0.010, mz - 0.185), (mx + 0.12, y - 0.004, mz - 0.115)], 0.022, line, bez=True)
    elif mouth == "wavy": tube([(mx + t * 0.14, y - 0.010, mz - 0.16 + 0.022 * math.sin(t * 6.3)) for t in [i / 7 - 1 for i in range(15)]], 0.021, line)
    else:
        w, h = (0.125, 0.13) if mouth == "laugh" else (0.150, 0.185)
        pts = [(w * math.cos(R(t)), h * math.sin(R(t)) * (1 if mouth == "laugh" or math.sin(R(t)) < 0 else 0.45)) for t in (range(180, 361, 12) if mouth == "laugh" else range(0, 360, 12))]
        shape(pts, 0.05, 0.012, (mx, y - 0.010, mz - 0.115), (90, 0, 0), hole); ball(0.062 if mouth == "laugh" else 0.080, (mx, y - 0.028, mz - (0.198 if mouth == "laugh" else 0.238)), (1, 0.25, 0.62), tongue)


def bow():
    m = mat("bow", "#ff3d86", rough=0.22, coat=1, sss=0.08)
    with Collect() as c:
        for s in (-1, 1): ball(0.17, (s * 0.165, 0, 0), (1.05, 0.55, 0.78), m); ball(0.075, (s * 0.15, 0.03, -0.13), (0.8, 0.5, 1.5), m)
        ball(0.085, (0, -0.03, 0), (1, 0.8, 1.05), mat("knot", "#ff7fb2", rough=0.2, coat=1))
    group(c.objs, (0.30, -0.16, 1.175), (12, 20, -12), 1.05)


def visor():
    """a dealer's green eyeshade: a band round the head and a clear peak"""
    band = mat("band", "#0fae7f", rough=0.3, coat=0.9); peak = mat("peak", "#17d79c", rough=0.08, coat=1.0, sss=0, trans=0.35, ior=1.2, emit=0.10)
    pts = [(0.60 * math.copysign(abs(math.cos(R(a))) ** 0.55, math.cos(R(a))), 0.545 * math.copysign(abs(math.sin(R(a))) ** 0.55, math.sin(R(a))), 0.955) for a in range(0, 360, 6)]
    tube(pts, 0.052, band, cyclic=True)
    outer = [(0.56 * math.cos(R(a)), -0.40 - 0.50 * math.sin(R(a))) for a in range(0, 181, 9)]; inner = [(0.50 * math.cos(R(a)), -0.40 - 0.11 * math.sin(R(a))) for a in range(180, -1, -9)]
    shape(outer + inner, 0.035, 0.012, (0, -0.02, 0.945), (-14, 0, 0), peak)


def sprout():
    leaf = mat("leaf", "#3fae3a", rough=0.55, coat=0.15, sss=0.10, spec=0.2); stem = mat("stem", "#7a4a1e", rough=0.5, coat=0.3)
    tube([(0, 0, 1.10), (0.01, 0, 1.22), (0.05, 0, 1.31)], 0.042, stem, bez=True)
    def blade(a, k, tilt):
        pts = [(0.0, 0.0), (0.10, 0.115), (0.26, 0.135), (0.45, 0.0), (0.26, -0.135), (0.10, -0.115)]
        shape(pts, 0.05, 0.02, (0.05, 0, 1.30), (0, 0, 0), leaf, bez=True); o = bpy.context.scene.objects[-1]; o.scale = (k,) * 3; o.rotation_euler = (R(30 * tilt), R(-34), R(a))
    blade(-18, 1.05, 1); blade(196, 0.80, -1)


def specs():
    g = mat("specs", "gold", rough=0.16, metal=0.9, coat=0.5, sss=0); shine = mat("shine", "white", rough=0.2, emit=0.9, alpha=0.75)
    for s in (-1, 1):
        torus(0.168, 0.021, (s * 0.255, -0.560, 0.605), (90, 0, 0), g, 64); capsule((s * 0.425, -0.55, 0.63), (s * 0.605, -0.12, 0.66), 0.017, g)
        capsule((s * 0.255 - 0.105, -0.572, 0.655), (s * 0.255 - 0.045, -0.572, 0.715), 0.009, shine)
    tube([(-0.092, -0.575, 0.625), (0, -0.60, 0.650), (0.092, -0.575, 0.625)], 0.018, g, bez=True)


SKIN = [None]
BOTS = {
    "mochi": dict(col="#ffd3e2", hat=bow, pip="#ff3d86"),
    "sesame": dict(col="#4a4a6d", hat=visor, dark=True, pip=None, specks=True),
    "mango": dict(col="#ffb02a", hat=sprout, pip="#ff6b3d"),
    "taro": dict(col="#a07bff", hat=specs, pip="#fbe7ff"),
}
MOODS = ["idle", "blink", "think", "call", "happy", "sad", "wow", "smug"]
# the arms: both hands hold the cards in front (the page draws them); a caller throws one up, a winner both
HOLD = {s: ((s * 0.55, -0.02, 0.52), (s * 0.70, -0.34, 0.36), (s * 0.40, -0.66, 0.30)) for s in (-1, 1)}
UP = {s: ((s * 0.55, 0, 0.66), (s * 0.80, -0.02, 0.86), (s * 0.84, -0.02, 1.16)) for s in (-1, 1)}
LIMP = {s: ((s * 0.55, -0.02, 0.50), (s * 0.76, -0.08, 0.34), (s * 0.78, -0.14, 0.12)) for s in (-1, 1)}
CHIN = {1: ((0.55, -0.04, 0.46), (0.66, -0.44, 0.24), (0.30, -0.66, 0.36)), -1: HOLD[-1]}


def bot(name, mood, view="front"):
    b = BOTS[name]; dark = b.get("dark", False)
    with Collect() as c:
        s = SKIN[0] = dough(b["col"], 0.30 if dark else 0.34); box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=s, seg=14)
        look = {"idle": (0, -0.5), "think": (0.9, 1.5), "wow": (0, -0.4), "smug": (0.5, -0.2), "call": (0, 0)}.get(mood, (0, 0))
        look_face(mood, look, dark)
        if b.get("pip"): ball(0.066, (0, -0.505, 0.93), (1, 0.35, 1), mat("pip" + name, b["pip"], rough=0.3, coat=1))
        if b.get("specks"):
            rng = random.Random(4); m = mat("speck", "#fff6e0", rough=0.4, coat=0.5)
            for x, z in ((-0.44, 0.40), (0.47, 0.34), (-0.36, 0.23), (0.33, 0.20), (0.53, 0.62), (-0.54, 0.66), (0.10, 0.185), (-0.14, 0.17)): ball(0.026, (x, -0.50 + 0.10 * (abs(x) / 0.55) ** 3, z), (1, 0.4, 1.5), m, 16).rotation_euler = (0, rng.uniform(-1, 1), 0)
        arms = {"call": {-1: HOLD[-1], 1: UP[1]}, "happy": UP, "sad": LIMP, "wow": {k: ((k * 0.55, -0.02, 0.58), (k * 0.78, -0.10, 0.62), (k * 0.76, -0.16, 0.88)) for k in (-1, 1)}, "think": CHIN}.get(mood, HOLD)
        for a in arms.values(): tube(list(a), 0.085, s, bez=True)
        for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), s)
        b["hat"]()
    return group([o for o in c.objs if o.parent is None], (0, 0, 0), {"front": (0, 0, 0), "side": (0, 0, 36)}[view], 1.0)


def draw_bot(name, view, mood, draft):
    reset(); studio(rimA="pink", rimB="cyan"); bounce(color="#8fd9c4"); light("AREA", (0.4, -6.0, 1.8), (0, 0, 0.7), 110, "#ffffff", 4.0)
    bot(name, mood, view); camera(24, 2.16, (0, 0, 0.70))
    png = f"{OUT}/{name}-{view}-{mood}.png"; render(png, 240 if draft else 380, 24 if draft else 40)
    if not draft: webp(png, f"bot/{name}-{view}-{mood}", 300)


# ---------------------------------------------------------------- the suits
def outline(suit):
    """a suit as a distance: under 0 inside; about 1 tall, centred"""
    def heart(x, y):
        x = np.abs(x) * 0.98; y = y + 0.55
        d1 = np.hypot(x - 0.25, y - 0.75) - math.sqrt(2) / 4
        q = 0.5 * np.maximum(x + y, 0); d2 = np.sqrt(np.minimum(x ** 2 + (y - 1) ** 2, (x - q) ** 2 + (y - q) ** 2)) * np.sign(x - y)
        return np.where(y + x > 1, d1, d2)
    def stem(x, y, top=-0.10, foot=-0.52): return np.maximum(np.abs(x) - (0.035 + np.clip(-(y - top), 0, 1) ** 1.7 * 0.52), np.maximum(y - top, foot - y))
    if suit == "H": return heart
    if suit == "S": return lambda x, y: smin(heart(x * 1.06, -(y - 0.03) * 1.10) / 1.08, stem(x, y), 0.05)
    if suit == "D":
        def diamond(x, y):      # a lozenge with sides that curve in a little
            ax, ay = np.abs(x) / 0.44, np.abs(y) / 0.56
            return (np.maximum(ax ** 0.88 + ay ** 0.88, 1e-6) ** (1 / 0.88) - 1) * 0.36
        return diamond
    return lambda x, y: smin(smin(smin(np.hypot(x, y - 0.245) - 0.235, np.hypot(x - 0.262, y + 0.115) - 0.235, 0.05), np.hypot(x + 0.262, y + 0.115) - 0.235, 0.05), stem(x, y, 0.02), 0.05)


RED, INK_SUIT = "#e8002f", "#17103f"
def suit(s, k=1.0, m=None, loc=(0, 0, 0), rot=(90, 0, 0), thick=0.13, soft=0.20, n=150):
    """a suit as a fat glossy sweet, standing and facing us"""
    d = outline(s); m = m or mat("suit" + s, RED if s in "HD" else INK_SUIT, rough=0.13, coat=1.0, sss=0.10 if s in "HD" else 0.02)
    f = lambda X, Y, Z: smax(d(X, Y), np.abs(Z) - thick, soft)
    o = sdf_mesh(f, (-0.66, -0.66, -0.28), (0.66, 0.66, 0.28), n, m, loc, rot); o.scale = (k,) * 3
    return o


def draw_suit(s, draft):
    reset(); studio(key=430, rim=300); bounce(-0.6); light("AREA", (0.6, -6.0, 1.0), (0, 0, 0), 120, "#ffffff", 4.0); light("AREA", (-1.4, -2.2, 2.6), (0, 0, 0.1), 60, "#ffffff", 0.5)
    suit(s, 1.0, rot=(82, 0, -7)); camera(6, 1.30, (0, 0, -0.01))
    png = f"{OUT}/suit-{s}.png"; render(png, 280 if draft else 460, 24 if draft else 48)
    if not draft: webp(png, f"suit/{s}", 300)


def draw_coin(s, draft):
    """a trump coin lying on the cloth, seen by the table's own eye: gold, a porcelain face, the suit in enamel (P: the dealer's, blank)"""
    reset(); light("AREA", (0, -0.6, 4.4), (0, 0, 0), 210, "#fff0d8", 1.6); light("AREA", (-3.6, 0.9, 1.7), (0, 0, 0), 130, "pink", 2.0, 1.6); light("AREA", (3.6, 0.9, 1.7), (0, 0, 0), 130, "cyan", 2.0, 1.6); light("AREA", (0, 4.6, 2.3), (0, 0, 0), 120, "#ffffff", 4.0, 1.2)
    gold = mat("gold", "gold", rough=0.17, metal=0.9, coat=0.5, sss=0); face = mat("face", "#fffaf2", rough=0.14, coat=1.0, sss=0.08)
    lathe(round_profile([(0, -0.10), (0.98, -0.10), (1.0, 0.0), (0.98, 0.10), (0.84, 0.11), (0.82, 0.07), (0, 0.07)], 0.03, 6), gold, 160); lathe([(0, 0.075), (0.80, 0.075), (0.815, 0.06)], face, 160)
    for i in range(48): a = 2 * math.pi * i / 48; ball(0.022, (0.905 * math.cos(a), 0.905 * math.sin(a), 0.108), (1, 1, 0.6), gold, 12)
    if s != "P": suit(s, 1.02, loc=(0, 0.0, 0.10), rot=(0, 0, 0), thick=0.06, soft=0.09)
    camera(PITCH, 2.16, (0, 0, 0))
    png = f"{OUT}/coin-{s}.png"; render(png, 220 if draft else 340, 24 if draft else 56)
    if not draft: webp(png, f"coin/{s}", 200)


# ---------------------------------------------------------------- the court cards: 骰子团子 dressed as each suit's jack, queen and king
CLOTH = {"H": "#e60f3c", "D": "#ff4d17", "S": "#2f2494", "C": "#0f3a72"}
TRIM = {"H": "#ffd1dc", "D": "#ffe0b0", "S": "#c9c2ff", "C": "#a9dcff"}


def put(objs, loc=(0, 0, 0), rot=(0, 0, 0), k=1.0): return group([o for o in objs if o.parent is None], loc, rot, k)


def sceptre(s, at, tilt=0, k=0.40, rod=0.62):
    gold = mat("gold", "gold", rough=0.17, metal=0.88, coat=0.6, sss=0)
    with Collect() as c:
        capsule((0, 0, -0.34), (0, 0, rod - 0.30), 0.036, gold); ball(0.060, (0, 0, rod - 0.28), m=gold); suit(s, k, loc=(0, -0.02, rod - 0.28 + 0.27 * k / 0.40), n=110); ball(0.055, (0, 0, -0.36), m=gold)
    return put(c.objs, at, (0, tilt, 0))


def court(rank, s):
    red = s in "HD"; col, trim = CLOTH[s], TRIM[s]
    gold = mat("gold", "gold", rough=0.17, metal=0.88, coat=0.6, sss=0); main = mat("main", col, rough=0.30, coat=0.8, sss=0.05); pale = mat("pale", trim, rough=0.35, coat=0.6, sss=0.08)
    with Collect() as c:
        skin = SKIN[0] = dough("#fdf9ff"); box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=skin, seg=14)
        ball(0.070, (0, -0.505, 0.90), (1, 0.35, 1), mat("pip", "pink", rough=0.3, coat=1))
        for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), skin)
        if rank == "J":
            look_face("smug", (0.6, 0.1))
            # a jester's cap: three horns, a bell on each, a band of gold
            for x0, x1, z1, y1, m in ((-0.30, -0.86, 1.20, 0.02, main), (0.30, 0.86, 1.20, 0.02, main), (0.0, 0.10, 1.86, 0.10, pale)):
                pts = [(x0 * 0.9, 0.0, 1.02), (x0 * 1.5 + (x1 - x0) * 0.18, 0.02, 1.42 if x0 else 1.40), ((x0 + x1) * 0.62 + (0.02 if not x0 else 0), y1, 1.52 if x0 else 1.66), (x1, y1 - 0.04, z1)]
                tube(pts, 0.20, m, bez=True, radii=[1.5, 1.15, 0.75, 0.36]); ball(0.098, (x1, y1 - 0.05, z1 - 0.05 if x0 else z1 + 0.06), m=gold); ball(0.030, (x1, y1 - 0.14, z1 - 0.09 if x0 else z1 + 0.02), m=mat("slot", "ink", rough=0.4))
            tube([(0.565 * math.copysign(abs(math.cos(R(a))) ** 0.6, math.cos(R(a))), 0.50 * math.copysign(abs(math.sin(R(a))) ** 0.6, math.sin(R(a))), 1.035) for a in range(0, 360, 6)], 0.060, gold, cyclic=True)
            # a pointed collar with little bells
            for i in range(7):
                a = R(205 + i * 21.6); x, yy = 0.64 * math.cos(a), 0.58 * math.sin(a)
                shape([(-0.15, 0), (0.15, 0), (0.0, -0.27)], 0.06, 0.02, (x, yy, 0.27), (90 - 24, 0, math.degrees(a) + 90), main if i % 2 else pale); ball(0.042, (x * 1.20, yy * 1.20, 0.055), m=gold, seg=20)
            for sx, a in ((1, UP[1]), (-1, HOLD[-1])): tube(list(a), 0.085, skin, bez=True)
            sceptre(s, (0.88, -0.10, 1.12), 8, 0.42, 0.46)
        elif rank == "Q":
            look_face("idle", (-0.25, 0.4)); hair = mat("hair", "#2a1c4d" if not red else "#5a1230", rough=0.28, coat=0.9, sss=0.02)
            for sx in (-1, 1):
                for i, (dx, dz) in enumerate(((-0.075, 0.105), (0.0, 0.130), (0.075, 0.108))): capsule((sx * (0.25 + 0.02) + dx * 0.9, -0.545, 0.615 + 0.075), (sx * (0.25 + 0.035) + dx * 1.55 + sx * 0.02, -0.580, 0.625 + dz), 0.012, mat("ink", "ink", rough=0.3))
                ball(0.052, (sx * 0.605, -0.20, 0.44), m=gold); ball(0.066, (sx * 0.612, -0.215, 0.335), (1, 1, 1.25), mat("ear", col, rough=0.1, coat=1))
                # a lock down each side of her face, tied at the end
                tube([(sx * 0.47, -0.36, 1.03), (sx * 0.625, -0.33, 0.86), (sx * 0.655, -0.31, 0.66)], 0.085, hair, bez=True, radii=[1.1, 1.0, 0.6]); torus(0.062, 0.020, (sx * 0.655, -0.31, 0.665), (0, 0, 0), gold, 32)
            # one high knot, two pins through it
            ball(0.50, (0, 0.10, 0.97), (1.12, 0.92, 0.52), hair); ball(0.27, (0, 0.10, 1.40), (1.08, 1, 0.92), hair); torus(0.185, 0.036, (0, 0.10, 1.215), (0, 0, 0), gold, 48)
            for sx in (-1, 1): capsule((-sx * 0.34, 0.02, 1.30), (sx * 0.40, 0.02, 1.53), 0.020, gold); ball(0.060, (sx * 0.42, 0.02, 1.535), m=mat("pin", col, rough=0.1, coat=1))
            # the fringe, and a tiara with the suit at its peak
            box((1.02, 0.30, 0.16), (0, -0.33, 1.075), (14, 0, 0), 0.075, hair)
            for i, x in enumerate((-0.30, -0.155, 0, 0.155, 0.30)):
                h = 0.12 + 0.17 * (1 - abs(x) / 0.40); shape([(-0.075, 0), (0.075, 0), (0, h)], 0.045, 0.016, (x, -0.475 + 0.10 * abs(x), 1.125), (84, 0, 0), gold)
                if x: ball(0.034, (x, -0.49 + 0.10 * abs(x), 1.135 + h), m=mat("pearl", "#fff3ea", rough=0.12, coat=1), seg=20)
            tube([(x, -0.485 + 0.32 * x * x, 1.115) for x in [i / 10 - 0.42 for i in range(9)]] + [(0.42, -0.43, 1.115)], 0.036, gold); suit(s, 0.25, loc=(0, -0.52, 1.455), n=100)
            # a high collar, and a round silk fan
            for i in range(9): a = R(196 + i * 18.5); ball(0.155, (0.60 * math.cos(a), 0.54 * math.sin(a), 0.245), (1, 1, 0.62), pale if i % 2 else main, 28)
            for sx, a in ((1, HOLD[1]), (-1, ((-0.55, -0.02, 0.50), (-0.82, -0.20, 0.42), (-0.80, -0.42, 0.62)))): tube(list(a), 0.085, skin, bez=True)
            with Collect() as f:
                capsule((0, 0, -0.52), (0, 0, -0.22), 0.026, gold); torus(0.285, 0.028, (0, 0, 0.06), (90, 0, 0), gold, 64); cyl(0.275, 0.03, (0, 0, 0.06), (90, 0, 0), 0.01, pale, 64); suit(s, 0.34, loc=(0, -0.045, 0.06), thick=0.06, soft=0.09, n=100)
            put(f.objs, (-0.80, -0.50, 0.92), (0, -14, 0), 0.94)
        else:
            look_face("idle", (0, 0.1)); fur = mat("fur", "#fffaf4", rough=0.7, coat=0, sss=0.2); spot = mat("spot", "ink", rough=0.6, coat=0)
            # moustache and brows
            for sx in (-1, 1): tube([(sx * 0.015, -0.550, 0.470), (sx * 0.12, -0.575, 0.448), (sx * 0.235, -0.560, 0.490), (sx * 0.285, -0.535, 0.560)], 0.052, mat("tash", "#3a2a5e" if not red else "#6b2a18", rough=0.4, coat=0.5), bez=True, radii=[0.9, 1.15, 0.7, 0.25]); capsule((sx * 0.16, -0.535, 0.765), (sx * 0.335, -0.520, 0.785 - 0.02), 0.026, mat("tash2", "#3a2a5e" if not red else "#6b2a18", rough=0.4, coat=0.5))
            with Collect() as cr: king()
            put(cr.objs, (0, 0.03, 0.985), (0, 0, 0), 0.76)
            # a mantle with an ermine collar
            for i in range(11):
                a = R(188 + i * 16.4); ball(0.165, (0.62 * math.cos(a), 0.56 * math.sin(a), 0.255), (1, 1, 0.78), fur, 28)
                if i % 2: ball(0.026, (0.755 * math.cos(a), 0.70 * math.sin(a), 0.275), (0.8, 0.8, 1.6), spot, 14)
            lathe(round_profile([(0.60, 0.26), (0.74, 0.16), (0.80, -0.01), (0.70, -0.02), (0.56, 0.2)], 0.03), main, 96)
            for sx, a in ((1, ((0.55, -0.02, 0.56), (0.84, -0.12, 0.62), (0.90, -0.22, 0.86))), (-1, HOLD[-1])): tube(list(a), 0.085, skin, bez=True)
            sceptre(s, (0.93, -0.24, 0.90), 6, 0.42, 0.60)
    return put(c.objs)


def draw_court(rank, s, draft):
    reset(); studio(rimA="pink", rimB="cyan", key=470, rim=300); bounce(-0.02, "#fff4ea"); light("AREA", (0.4, -6.0, 1.8), (0, 0, 0.7), 130, "#ffffff", 4.0)
    court(rank, s); camera(12, 2.42, ({"J": 0.06, "Q": -0.06, "K": 0.10}[rank], 0, {"J": 0.95, "Q": 0.86, "K": 0.98}[rank]))
    png = f"{OUT}/court-{rank}{s}.png"; render(png, 300 if draft else 540, 24 if draft else 44)
    if not draft: webp(png, f"court/{rank}{s}", 360)


def webp(png, name, size, quality=78):
    im = Image.open(png).convert("RGBA")
    if im.width != size: im = im.resize((size, round(im.height * size / im.width)), Image.LANCZOS)
    path = os.path.join(ART, name + ".webp"); os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, "WEBP", quality=quality, alpha_quality=84, method=6)


args = sys.argv[1:]
draft = "--draft" in args
os.makedirs(OUT, exist_ok=True)
if __name__ == "__main__":
    for name in [a for a in args if not a.startswith("--")]:
        t0 = time.time()
        if name == "table": table(draft)
        elif name == "suits": [draw_suit(k, draft) for k in "SHDC"]
        elif name == "coins": [draw_coin(k, draft) for k in "SHDCP"]
        elif name == "courts": [draw_court(r, k, draft) for k in "SHDC" for r in "JQK"]
        elif name.startswith("court:"): draw_court(name[6], name[7], draft)
        elif name == "bots":
            for b in BOTS:
                for v in ("front", "side"):
                    for m in MOODS: draw_bot(b, v, m, draft)
        elif ":" in name: draw_bot(*name.split(":"), draft)
        print("drew", name, round(time.time() - t0), "s", flush=True)
