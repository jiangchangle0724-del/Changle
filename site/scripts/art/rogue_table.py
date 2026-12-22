"""流氓十三张's table without its people (docs/ART.md): wine-dark lacquer, a velvet middle for the deck, a gold lip and a
coral light under it, seen by the same eye as the page (src/games/rogueTable.tsx): the rim is 1, the eye EYE from the
middle, LIFT degrees up. The ring of ranks and lamps on it is drawn by the page, since the lamps go out.

    python rogue_table.py [--draft]"""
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


if __name__ == "__main__":
    draft = "--draft" in sys.argv; out = os.path.join(HERE, "out", "rogue"); os.makedirs(out, exist_ok=True)
    png = f"{out}/table{'-draft' if draft else ''}.png"; table(png, 520 if draft else 1160, 24 if draft else 72)
    im = Image.open(png).convert("RGBA"); path = os.path.join(HERE, "../../public/art/v1/rogue/round-table.webp"); os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, "WEBP", quality=70 if draft else 82, alpha_quality=85, method=6); print("drew the table", im.size, os.path.getsize(path))
