"""One of Vancouver Harbour's seaplanes, as a toy, seen from a high window on its way in (site/src/tv/Outside.tsx)."""
import math
from kit import *


def seaplane(path, px=600, samples=48):
    s = reset(); s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
    white, red, blue, dark, yellow = mat("w", "#fffaf2"), mat("r", "coral"), mat("b", "#1c4f9e", rough=0.12), mat("d", "#2c2955", rough=0.4), mat("y", "amber")
    # it flies to the left; x along it, y across it
    lathe(round_profile([(0, 0), (0.20, 0.02), (0.31, 0.24), (0.34, 0.62), (0.31, 1.15), (0.20, 1.78), (0.09, 2.18), (0, 2.22)], 0.05), white, 48, (0, 0, 0))
    o = [k for k in bpy.data.objects if k.type == "MESH"][-1]; o.rotation_euler = (0, math.radians(90), 0); o.location = (-1.05, 0, 0); o.scale = (1.0, 0.92, 1.0)
    box((1.70, 0.02, 0.10), (0.10, -0.305, -0.03), r=0.01, m=red)                              # the stripe
    for i in range(4): box((0.17, 0.03, 0.17), (-0.50 + i * 0.24, -0.300 + 0.004 * i, 0.13), r=0.035, m=blue)
    box((0.22, 0.44, 0.17), (-0.77, 0, 0.18), r=0.06, m=blue)                                 # the windscreen
    box((0.56, 3.5, 0.075), (-0.28, 0, 0.42), r=0.035, m=white); box((0.56, 0.42, 0.08), (-0.28, -1.56, 0.42), r=0.035, m=red); box((0.56, 0.42, 0.08), (-0.28, 1.56, 0.42), r=0.035, m=red)
    for y in (-1, 1): capsule((-0.28, y * 0.24, -0.16), (-0.28, y * 1.02, 0.39), 0.022, white)
    box((0.36, 0.055, 0.56), (1.02, 0, 0.36), r=0.03, m=red); box((0.32, 1.06, 0.05), (1.02, 0, 0.08), r=0.022, m=white)
    for y in (-0.42, 0.42):                                                                    # the floats
        capsule((-1.02, y, -0.60), (0.66, y, -0.56), 0.115, yellow)
        for x in (-0.62, 0.22): capsule((x, y * 0.5, -0.24), (x - 0.03, y, -0.50), 0.020, dark)
    ball(0.10, (-1.12, 0, 0), m=yellow)
    m = bpy.data.materials.new("prop"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Alpha"].default_value = 0.30; b.inputs["Roughness"].default_value = 0.6
    cyl(0.44, 0.012, (-1.15, 0, 0), (0, 90, 0), m=m, v=64)
    c = bpy.data.cameras.new("c"); k = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(k); c.type = "ORTHO"; c.ortho_scale = 3.05
    yaw, up = math.radians(-24), math.radians(9); d = Vector((math.sin(yaw) * math.cos(up), -math.cos(yaw) * math.cos(up), math.sin(up))); k.location = d * 12 + Vector((-0.02, 0, -0.04)); k.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler(); s.camera = k
    light("SUN", (-6, -5, 8), (0, 0, 0), 3.4, "#fff0d6").data.angle = 0.1; light("AREA", (3, -6, -2), (0, 0, 0), 120, "#8fc4ff", 4)
    s.render.resolution_x = px; s.render.resolution_y = round(px * 160 / 300); s.cycles.samples = samples; s.render.filepath = path; bpy.ops.render.render(write_still=True)
