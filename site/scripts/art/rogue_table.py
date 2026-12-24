"""流氓十三张's table without its people (docs/ART.md): wine-dark lacquer, a velvet middle for the deck, a gold lip and a
coral light under it, seen by the same eye as the page (src/games/rogueTable.tsx): the rim is 1, the eye EYE from the
middle, LIFT degrees up. The ring of ranks and lamps on it is drawn by the page, since the lamps go out.

    python rogue_table.py [goblet bottle] [--draft]"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image
from kit import *

EYE, LIFT = 4.2, 47
W, H = 2.24, 1.92    # the picture's frame, in rims, at the middle of the table
DROP = 0.10          # how far under the table's middle the picture's own middle is


def table(path, px, samples):
    s = reset(); s.cycles.max_bounces = 6
    studio(rimA="coral", rimB="violet", key=70, rim=150)
    light("AREA", (0, 3.0, 4.4), (0, 0.2, 0), 40, "#ff6fa8", 4.0, 2.0)          # a long soft lamp behind: the sheen across the top
    lamp = light("SPOT", (0.05, 0.15, 3.4), (0, 0.02, 0), 900, "#ffcfae", 0.35); lamp.data.spot_size = math.radians(21); lamp.data.spot_blend = 1.0   # the lamp over the table: a pool on the velvet
    lac = mat("lacquer", "#3d0f33", rough=0.40, coat=1.0, sss=0, spec=0.35); lac.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.30
    felt = mat("felt", "#5e0f34", rough=1.0, coat=0, sss=0, spec=0.1); b = felt.node_tree.nodes["Principled BSDF"]; b.inputs["Sheen Weight"].default_value = 0.7; b.inputs["Sheen Roughness"].default_value = 0.4; b.inputs["Sheen Tint"].default_value = srgb("#ff9a8a")
    gold = mat("lip", "gold", rough=0.22, metal=0.9, coat=0.5, sss=0); side = mat("side", "#2a0c2e", rough=0.3, coat=1.0, sss=0)
    lathe(round_profile([(0.60, 0.0), (0.945, 0.0), (0.945, -0.02), (0.60, -0.02)], 0.004), lac, 256)
    lathe(round_profile([(0, -0.012), (0.605, -0.012), (0.605, -0.03), (0, -0.03)], 0.003), felt, 256)
    torus(0.602, 0.011, (0, 0, 0.001), m=gold, seg=200)
    lathe(round_profile([(0.935, 0.0), (0.965, 0.024), (1.0, 0.006), (0.998, -0.045), (0.945, -0.05)], 0.014), gold, 256)
    lathe(round_profile([(0.98, -0.035), (0.992, -0.06), (0.955, -0.12), (0.80, -0.16), (0, -0.16), (0, -0.05)], 0.03), side, 256)
    lathe(round_profile([(0.94, -0.078), (0.990, -0.088), (0.94, -0.106)], 0.006), mat("neon", "coral", rough=0.2, coat=1, emit=2.6), 256)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(LIFT); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * EYE; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * EYE / W; c.shift_y = -DROP / W; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * H / W); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = path; bpy.ops.render.render(write_still=True)


# 国王杯: the king's own cup, which stands on the table when the kings fill it (src/games/rogueCup.tsx). Its picture is
# CUP_W by CUP_H rims, its middle CUP_AT rims from the table's (across, down), by the same eye as the table's
CUP_X, CUP_Y = 0.285, 0.455        # where it stands: across, and away from whoever is at the front (behind the deck and the pile, clear of the faces at the back)
CUP_W, CUP_H, CUP_AT = 0.56, 0.56, (0.265, -0.415)
WIDE, TALL = 0.21, 0.285
BREW = [None, ("#12b8c4", "#d6fbff"), ("#e0005f", "#ffd3e4"), ("#6f2cf0", "#c6ff5e")]   # what is in it after each king, and its bubbles: less and less like anything anyone would order


def royal(level, wide=WIDE, tall=TALL):
    """the king's own cup, standing at the origin: `wide` and `tall` are what its profile is scaled by"""
    import random
    k = wide / WIDE; gold = mat("cup", "#ffb300", rough=0.17, metal=0.95, coat=0.6, sss=0); at = lambda x, y, z: (x * wide, y * wide, z * tall)
    c = lathe(round_profile([(0, 0), (0.42, 0), (0.44, 0.07), (0.14, 0.16), (0.10, 0.34), (0.16, 0.40), (0.62, 0.62), (0.76, 1.10), (0.71, 1.10), (0.56, 0.68), (0, 0.50)], 0.04), gold, 160); c.scale = (wide, wide, tall)
    for z, r in ((0.70, 0.655), (0.985, 0.735)): torus(r * wide, 0.0052 * k, at(0, 0, z), m=gold, seg=120)
    for i in range(12):
        a = math.radians(30 * i + 15); ball(0.0165 * k, at(0.70 * math.cos(a), 0.70 * math.sin(a), 0.845), m=mat("gem%d" % (i % 4), ["pink", "aqua", "lemon", "#ff2f5f"][i % 4], rough=0.06, coat=1, emit=0.3), seg=24)
    if level < 1: return
    z, r = [None, (0.76, 0.57), (0.90, 0.625), (1.04, 0.68)][level]; wet, froth = BREW[level]
    w = lathe(round_profile([(0, z - 0.03), (r, z - 0.03), (r + 0.015, z), (0, z + 0.006)], 0.004), mat("brew", wet, rough=0.07, coat=1.0, sss=0, emit=0.42), 128); w.scale = (wide, wide, tall)
    rs = random.Random(3 + level); many = [0, 7, 11, 18][level]
    for i in range(many):
        q = r * 0.92 * math.sqrt((i + 0.5) / many); a = i * 2.39996
        ball((0.007 + 0.010 * rs.random()) * k, at(q * math.cos(a), q * math.sin(a), z + 0.01), m=mat("froth", froth, rough=0.12, coat=1, sss=0, emit=0.5), seg=20)


def lit():
    studio(rimA="tangerine", rimB="violet", key=190, rim=230)
    lamp = light("SPOT", (0.05, 0.15, 3.4), (CUP_X, CUP_Y, 0), 620, "#ffe9c4", 0.35); lamp.data.spot_size = math.radians(30); lamp.data.spot_blend = 1.0
    light("AREA", (-0.9, -3.0, 2.4), (CUP_X, CUP_Y, 0.2), 9, "#ffffff", 1.0)


def goblet(path, level, px, samples, shade=False):
    """level 0 to 3: how many kings have poured. -1: drunk to the last drop, lying on its side. `shade`: only the shadow it throws"""
    from mathutils import Matrix
    s = reset(); s.cycles.max_bounces = 6; lit()
    before = set(bpy.data.objects); royal(level)
    bpy.context.view_layer.update(); place = Matrix.Translation((CUP_X, CUP_Y, 0))
    if level < 0:
        # it rests on the edge of its foot and the edge of its mouth
        lean = math.atan2((0.76 - 0.44) * WIDE, 1.05 * TALL); place = Matrix.Translation((CUP_X - 0.095, CUP_Y + 0.085, 0)) @ Matrix.Rotation(math.radians(-32), 4, "Z") @ Matrix.Translation((0, 0, 0.44 * WIDE * math.cos(lean))) @ Matrix.Rotation(math.pi / 2 - lean, 4, "Y")
    for o in set(bpy.data.objects) - before: o.matrix_world = place @ o.matrix_world
    if level < 0:
        wet = mat("drop", BREW[3][0], rough=0.06, coat=1.0, sss=0, emit=0.42)
        for x, y, r in ((0.225, -0.085, 0.026), (0.268, -0.115, 0.014), (0.262, -0.060, 0.009)): ball(r, (CUP_X + x, CUP_Y + y, 0.0), (1.25, 1, 0.24), wet, 32)
    cup = set(bpy.data.objects) - before; bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0.001)); floor = bpy.context.object
    if shade:
        for o in cup: o.visible_camera = False
        floor.is_shadow_catcher = True
    else: floor.visible_camera = False      # (not seen, but the gold has something light to shine in)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(LIFT); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * EYE; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * EYE / CUP_W; c.shift_x = CUP_AT[0] / CUP_W; c.shift_y = -CUP_AT[1] / CUP_W; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * CUP_H / CUP_W); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = path; bpy.ops.render.render(write_still=True)


def bottle(path, px, samples):
    """the bottle that tips over the cup, mid-pour: its own mouth is where the drink leaves it (the page draws that)"""
    from mathutils import Matrix
    s = reset(); s.cycles.max_bounces = 6; lit()
    before = set(bpy.data.objects)
    glass = mat("bottle", "#2348ee", rough=0.10, coat=1.0, sss=0, spec=0.6); paper = mat("label", "#fff6df", rough=0.5, coat=0.2, sss=0); red = mat("stripe", "coral", rough=0.35, coat=0.6)
    lathe(round_profile([(0, 0), (0.30, 0), (0.335, 0.05), (0.335, 0.92), (0.27, 1.12), (0.125, 1.32), (0.115, 1.62), (0.150, 1.64), (0.150, 1.73), (0.095, 1.73), (0.085, 1.60), (0, 1.55)], 0.03), glass, 128)
    lathe(round_profile([(0.338, 0.24), (0.343, 0.24), (0.343, 0.80), (0.338, 0.80)], 0.002), paper, 128)
    for z in (0.29, 0.75): lathe(round_profile([(0.340, z - 0.022), (0.347, z - 0.022), (0.347, z + 0.022), (0.340, z + 0.022)], 0.002), red, 128)
    for x, z in ((0, 0), (-0.12, 0.12), (0.12, 0.12), (-0.12, -0.12), (0.12, -0.12)): ball(0.042, (x, -math.sqrt(0.343 ** 2 - x * x), 0.52 + z), (1, 0.25, 1), red, 24)   # a five on the label: it is 骰子团子's own brand
    bpy.context.view_layer.update()
    # on its way over: base up to the right, mouth down to the left
    place = Matrix.Translation((CUP_X, CUP_Y, 0.35)) @ Matrix.Scale(0.26, 4) @ Matrix.Rotation(math.radians(-122), 4, "Y") @ Matrix.Translation((0, 0, -1.73))
    for o in set(bpy.data.objects) - before: o.matrix_world = place @ o.matrix_world
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    at = Vector((CUP_X + 0.19, CUP_Y, 0.47)); d = Vector((0, -math.cos(math.radians(14)), math.sin(math.radians(14)))); o.location = at + d * EYE; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_width = 36; c.lens = 36 * EYE / 0.62; s.camera = o; s.render.resolution_x = s.render.resolution_y = px; s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = path; bpy.ops.render.render(write_still=True)
    from bpy_extras.object_utils import world_to_camera_view as see
    m = see(s, o, Vector((CUP_X, CUP_Y, 0.35))); return m.x, 1 - m.y


def shaded(cup, shade, dark=0.62, soft=0.016):
    """the cup over its own shadow, softened, and gone before the picture's edge (a square of shade would show on the felt)"""
    import numpy as np
    from scipy.ndimage import gaussian_filter
    top = Image.open(cup).convert("RGBA"); w, h = top.size; k = 0.10
    a = gaussian_filter(np.asarray(Image.open(shade).convert("RGBA").resize((w, h), Image.LANCZOS))[:, :, 3].astype(np.float32) / 255, w * soft) * dark
    way = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * k), 0, 1); m = np.minimum.outer(way(h), way(w)); a *= m * m * (3 - 2 * m)
    under = np.zeros((h, w, 4), np.uint8); under[:, :, 0], under[:, :, 1], under[:, :, 2] = 18, 2, 20; under[:, :, 3] = (a * 255 + 0.5).astype(np.uint8)
    out = Image.fromarray(under, "RGBA"); out.alpha_composite(top); return out


def bottle(path, px, samples):
    """the bottle that tips over the cup, mid-pour: its own mouth is where the drink leaves it (the page draws that)"""
    from mathutils import Matrix
    s = reset(); s.cycles.max_bounces = 6; lit()
    before = set(bpy.data.objects)
    glass = mat("bottle", "#2348ee", rough=0.10, coat=1.0, sss=0, spec=0.6); paper = mat("label", "#fff6df", rough=0.5, coat=0.2, sss=0); red = mat("stripe", "coral", rough=0.35, coat=0.6)
    lathe(round_profile([(0, 0), (0.30, 0), (0.335, 0.05), (0.335, 0.92), (0.27, 1.12), (0.125, 1.32), (0.115, 1.62), (0.150, 1.64), (0.150, 1.73), (0.095, 1.73), (0.085, 1.60), (0, 1.55)], 0.03), glass, 128)
    lathe(round_profile([(0.338, 0.24), (0.343, 0.24), (0.343, 0.80), (0.338, 0.80)], 0.002), paper, 128)
    for z in (0.29, 0.75): lathe(round_profile([(0.340, z - 0.022), (0.347, z - 0.022), (0.347, z + 0.022), (0.340, z + 0.022)], 0.002), red, 128)
    for x, z in ((0, 0), (-0.12, 0.12), (0.12, 0.12), (-0.12, -0.12), (0.12, -0.12)): ball(0.042, (x, -math.sqrt(0.343 ** 2 - x * x), 0.52 + z), (1, 0.25, 1), red, 24)   # a five on the label: it is 骰子团子's own brand
    bpy.context.view_layer.update()
    # on its way over: base up to the right, mouth down to the left
    place = Matrix.Translation((CUP_X, CUP_Y, 0.35)) @ Matrix.Scale(0.26, 4) @ Matrix.Rotation(math.radians(-122), 4, "Y") @ Matrix.Translation((0, 0, -1.73))
    for o in set(bpy.data.objects) - before: o.matrix_world = place @ o.matrix_world
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    at = Vector((CUP_X + 0.19, CUP_Y, 0.47)); d = Vector((0, -math.cos(math.radians(14)), math.sin(math.radians(14)))); o.location = at + d * EYE; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_width = 36; c.lens = 36 * EYE / 0.62; s.camera = o; s.render.resolution_x = s.render.resolution_y = px; s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = path; bpy.ops.render.render(write_still=True)
    from bpy_extras.object_utils import world_to_camera_view as see
    m = see(s, o, Vector((CUP_X, CUP_Y, 0.35))); return m.x, 1 - m.y


def edgeless(png):
    """the shadow fades out before the picture's edge: a square of shade on the felt would show where the picture ends"""
    import numpy as np
    a = np.asarray(Image.open(png).convert("RGBA")).astype(np.float32); h, w = a.shape[:2]; k = 0.11
    way = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * k), 0, 1); m = np.minimum.outer(way(h), way(w)); a[:, :, 3] *= m * m * (3 - 2 * m)
    return Image.fromarray((a + 0.5).astype(np.uint8), "RGBA")


if __name__ == "__main__":
    if "goblet" in sys.argv or "bottle" in sys.argv:
        draft = "--draft" in sys.argv; out = os.path.join(HERE, "out", "rogue"); os.makedirs(out, exist_ok=True)
        for level in (0, 1, 2, 3, -1) if "goblet" in sys.argv else ():
            name = f"goblet-{level if level >= 0 else 'over'}"; png = f"{out}/{name}{'-draft' if draft else ''}.png"; goblet(png, level, 200 if draft else 420, 24 if draft else 96); im = Image.open(png).convert("RGBA")
            # (the page lays the fuller cups over the empty one, whose shadow does for them all)
            if level < 1: dark = f"{out}/{name}-shade.png"; goblet(dark, level, 160, 32, shade=True); im = shaded(png, dark)
            im.save(f"{out}/{name}-draft.webp" if draft else os.path.join(HERE, f"../../public/art/v1/rogue/{name}.webp"), "WEBP", quality=84, alpha_quality=85, method=6)
            print("drew", name, flush=True)
        png = f"{out}/pour{'-draft' if draft else ''}.png"; x, y = bottle(png, 200 if draft else 360, 24 if draft else 72); im = Image.open(png).convert("RGBA"); l, t, r, b = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
        if not draft: im.crop((l, t, r, b)).save(os.path.join(HERE, "../../public/art/v1/rogue/pour.webp"), "WEBP", quality=84, alpha_quality=85, method=6)
        # (for src/styles/rogue-cup.css: how big it is in cups, and where in it the mouth is)
        n = im.width; print(f"drew the bottle: {(r - l) / n * 0.62 / CUP_W:.3f} of the cup's picture wide, {(b - t) / (r - l):.3f} as tall; its mouth {(x * n - l) / (r - l):.3f} across, {(y * n - t) / (b - t):.3f} down", flush=True)
        sys.exit()
    draft = "--draft" in sys.argv; out = os.path.join(HERE, "out", "rogue"); os.makedirs(out, exist_ok=True)
    png = f"{out}/table{'-draft' if draft else ''}.png"; table(png, 520 if draft else 1160, 24 if draft else 72)
    im = Image.open(png).convert("RGBA"); path = os.path.join(HERE, "../../public/art/v1/rogue/round-table.webp"); os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=70 if draft else 82, alpha_quality=85, method=6); print("drew the table", im.size, os.path.getsize(path))
