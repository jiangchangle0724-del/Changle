"""The lazy Susan without its dishes: a lacquer disc with a gold lip, seen by the same eye as the page's CSS (home/Table.tsx).
R, the ring the dishes stand on, is 1; the eye is 2.8 R from the middle, 35 degrees up."""
from kit import *

RD = 1.42


def disc(hub=True):
    """the disc itself: lacquer, a gold lip, a lit pink thread under the edge"""
    lac = mat("lacquer", "#22154c", rough=0.42, coat=1.0, sss=0, spec=0.35); lac.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.34
    side = mat("side", "#2a1a5e", rough=0.25, coat=1.0, sss=0)
    gold = mat("lip", "gold", rough=0.2, metal=0.9, coat=0.5, sss=0)
    lathe(round_profile([(0, -0.02), (RD - 0.03, -0.02), (RD - 0.03, 0.0), (0, 0.0)], 0.005), lac, 256)
    lathe(round_profile([(RD - 0.04, 0.0), (RD + 0.0, 0.03), (RD + 0.055, 0.0), (RD + 0.05, -0.06), (RD - 0.02, -0.07)], 0.02), gold, 256)
    lathe(round_profile([(RD + 0.03, -0.05), (RD + 0.05, -0.08), (RD + 0.01, -0.135), (RD - 0.2, -0.17), (0, -0.17), (0, -0.05)], 0.04), side, 256)
    lathe(round_profile([(RD - 0.02, -0.105), (RD + 0.042, -0.117), (RD - 0.02, -0.142)], 0.008), mat("thin", "pink", rough=0.2, coat=1, emit=1.6), 256)
    if hub:  # the step the mascot stands on
        lathe(round_profile([(0, 0), (0.30, 0), (0.31, 0.03), (0.29, 0.075), (0, 0.08)], 0.02), mat("hub", "#3a2a86", rough=0.2, coat=1), 128); torus(0.295, 0.016, (0, 0, 0.06), m=gold)


def table(path, px, samples):
    s = reset()
    studio(key=46, rim=210)
    light("AREA", (0, 3.4, 4.6), (0, 0.2, 0), 60, "#cfc2ff", 4.5, 2.2)      # a long soft lamp behind: the sheen across the top
    disc()
    P, W, H = 2.8, 3.24, 2.46
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(35); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * P; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * P / W; mid = 0.46      # the picture's middle is this far below the disc's (in R)
    c.shift_y = -mid / W; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * H / W); s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.render.filepath = path; bpy.ops.render.render(write_still=True)
