"""Clouds for the big screen's window: puffs of clay, drawn once in plain light. How bright each spot is becomes the
colour of a cloud at that hour (tv.py, pack), so the three hours need no pictures of their own.

`puffs` are three clouds side by side; `bank` is the ceiling of a grey day."""
import math, random
from kit import *


def puff(balls, m, loc=(0, 0, 0), voxel=0.028, soften=5, flat=0.10):
    """a cloud: balls of clay pressed together, their seams rubbed with a thumb, sat on a table while they dried"""
    bpy.ops.object.select_all(action="DESELECT"); made = []
    for x, y, z, r in balls:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=r, location=(x, y, z)); made.append(bpy.context.object)
    for o in made: o.select_set(True)
    bpy.context.view_layer.objects.active = made[0]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    k = o.modifiers.new("r", "REMESH"); k.mode = "VOXEL"; k.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier="r")
    k = o.modifiers.new("s", "SMOOTH"); k.factor = 0.5; k.iterations = soften; bpy.ops.object.modifier_apply(modifier="s")
    for v in o.data.vertices:
        if v.co.z < flat: v.co.z = flat + (v.co.z - flat) * 0.22
    o.data.materials.clear(); o.data.materials.append(m); smooth(o); o.location = loc
    return o


#        x, how far up, radius (the depth is the drawing's own)
SHAPES = [
    [(-1.80, .28, .34), (-1.30, .46, .52), (-.66, .74, .70), (.12, .98, .86), (.86, .72, .66), (1.40, .44, .48), (1.86, .27, .30), (-.2, .4, .6), (.5, .4, .6), (-.95, 1.10, .34), (.72, 1.26, .36)],
    [(-1.12, .24, .28), (-.70, .40, .44), (-.10, .62, .60), (.50, .44, .46), (.98, .26, .30), (.1, .3, .44), (.34, .92, .28)],
    [(-1.70, .20, .24), (-1.22, .32, .36), (-.62, .44, .46), (.02, .36, .40), (.58, .50, .48), (1.14, .34, .36), (1.62, .21, .24), (-.2, .25, .34), (.9, .25, .34)],
]


def stage(width, height, px, samples):
    s = reset(); s.cycles.max_bounces = 6
    w = s.world.node_tree; w.nodes["Background"].inputs[1].default_value = 0.42
    for l in list(w.nodes["Background"].inputs[0].links): w.links.remove(l)
    w.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o); c.type = "ORTHO"; c.ortho_scale = width
    o.location = (0, -20, height / 2); o.rotation_euler = (math.radians(90), 0, 0); s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * height / width); s.cycles.samples = samples
    light("SUN", (-6, -5, 9), (0, 0, 0.6), 2.4).data.angle = 0.35
    return s


def clay(): return mat("cloud", "#d8d8d8", rough=0.85, coat=0, sss=0.35)


def puffs(path, px, samples):
    s = stage(12.0, 2.2, px, samples); r = random.Random(4); m = clay()
    for x, balls in zip((-3.75, 0.45, 4.05), SHAPES): puff([(bx, r.uniform(-.16, .16), bz, br) for bx, bz, br in balls], m, (x, 0, 0.02))
    s.render.filepath = path; bpy.ops.render.render(write_still=True)


def bank(path, px, samples):
    s = stage(21.6, 3.2, px, samples); r = random.Random(23); m = clay(); balls = []
    for z, n, lo, hi, y in ((3.25, 17, 1.05, 1.40, 0.9), (2.45, 15, 0.78, 1.12, 0.45), (1.72, 12, 0.50, 0.82, 0.0)):
        for i in range(n): balls.append(((i + 0.5 + r.uniform(-.28, .28)) / n * 24.4 - 12.2, y + r.uniform(-.2, .2), z + r.uniform(-.22, .22), r.uniform(lo, hi)))
    puff(balls, m, voxel=0.05, soften=10, flat=-9)
    s.render.filepath = path; bpy.ops.render.render(write_still=True)

