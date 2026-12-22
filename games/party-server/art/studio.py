"""The light everything is looked at in: the same as the site's toys (site/scripts/art/kit.py), a warm
softbox up front on the left, a cool fill, pink and cyan behind for the neon edge."""
import math, os, sys
import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "../../../site/scripts/art"))
import kit  # noqa: E402  (the site's own art kit: its lights, its materials)

# how each kind of surface takes the light: roughness, coat, metal, glow
FINISH = {"skin": (0.34, 0.55, 0, 0), "ink": (0.18, 1.0, 0, 0), "glass": (0.08, 1.0, 0, 0), "metal": (0.16, 0.5, 0.9, 0), "gold": (0.22, 0.6, 0.85, 0), "glow": (0.35, 0.6, 0, 0.55), "top": (0.46, 0.35, 0, 0), "pants": (0.50, 0.25, 0, 0), "white": (0.12, 1.0, 0, 0.5)}


def to_blender(v):
    """three.js's axes (y up, z to the room) to Blender's (z up, -y to the camera)"""
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)


def mesh(name, v, n, t, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(v).tolist(), [], np.asarray(t).tolist())
    me.update()
    me.normals_split_custom_set_from_vertices(to_blender(n).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    return o


def surface(slot, color):
    r, coat, metal, glow = FINISH.get(slot, (0.36, 0.5, 0, 0))
    return kit.mat(slot, color, rough=r, coat=coat, metal=metal, sss=0.18 if slot == "skin" else 0.05, emit=glow)


def look(path, target=(0, 0, 0.95), ortho=2.1, res=(720, 900), yaw=0, pitch=6, samples=32, rimA="pink", rimB="cyan", key=520, rim=420, lens=None, dist=12, floor=True):
    s = bpy.context.scene
    kit.studio(rimA, rimB, key, rim)
    if floor:
        kit.bounce(-0.002)
    kit.camera(pitch, ortho, target, dist, lens, yaw)
    s.render.resolution_x, s.render.resolution_y = res
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.04
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
