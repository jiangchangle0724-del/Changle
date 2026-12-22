"""
两清's little worlds: what every one of them is built with. A world is a small scene standing on
the site's turntable (the same turntable the home page turns), drawn in Blender (`pip install bpy`)
and shipped as pictures. This file is the stage, the lights, the materials and the shapes;
worlds.py is the worlds; render.py takes the pictures.

Colours are the site's own (src/styles/tokens.css): night for the stage, the gels for the light.
"""
import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

GEL = dict(
    night="#0e0c22", night2="#131030", dusk="#181633", dusk2="#221f44", dusk3="#2c2955", line="#35325a",
    moon="#f5f4fd", haze="#b6b4d0", fog="#7f7c9d",
    pink="#ff5fa2", coral="#ff6b5e", tangerine="#ff8c42", amber="#ffb82e", lemon="#f5df3b", lime="#b6e83a",
    mint="#4be38f", jade="#22d3a6", aqua="#2ed3d9", cyan="#31b9ff", blue="#5b9bff", periwinkle="#8c86ff",
    violet="#b072ff", orchid="#e765f0", rose="#ff9cc5", vermilion="#ff8a6b", honey="#ffcf6b",
)


def lin(c):
    """A token's name or a hex colour, as Blender wants it (linear)."""
    h = GEL.get(c, c).lstrip("#")
    v = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


def mix(a, b, t):
    A, B = GEL.get(a, a).lstrip("#"), GEL.get(b, b).lstrip("#")
    return "#" + "".join(f"{round(int(A[i:i+2],16)*(1-t)+int(B[i:i+2],16)*t):02x}" for i in (0, 2, 4))


_mats = {}


def mat(color, rough=0.55, metal=0.0, emit=0.0, coat=0.0, sss=0.0, glass=0.0, alpha=1.0, spec=0.5):
    key = (color, rough, metal, emit, coat, sss, glass, alpha, spec)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(str(key))
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    c = (*lin(color), 1)
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.12
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.12, 0.08, 0.1)
    if glass:
        b.inputs["Transmission Weight"].default_value = glass
        b.inputs["IOR"].default_value = 1.3
    if emit:
        # (what glows keeps its own colour: bright, not burnt out to white. Its spill comes from the
        # light pass, render.py; how much it lights the things round it is a lamp's job)
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = min(1.25, 0.55 + 0.14 * emit) if emit >= 1 else emit
        b.inputs["Base Color"].default_value = (*(x * 0.25 for x in c[:3]), 1)
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    _mats[key] = m
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    global ROOT
    ROOT = bpy.data.objects.new("world", None)
    bpy.context.scene.collection.objects.link(ROOT)
    return ROOT


ROOT = None


def add(mesh, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), bevel=0.0, seg=3, smooth=True, parent=None, angle=40):
    o = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, Euler([math.radians(r) for r in rot]), scale if not isinstance(scale, (int, float)) else (scale,) * 3
    if m is not None:
        for x in m if isinstance(m, (list, tuple)) else [m]:
            mesh.materials.append(x)
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.set_sharp_from_angle(angle=math.radians(angle))
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, "ANGLE", math.radians(35)
        b.harden_normals = True
    o.parent = parent or ROOT
    return o


def _bm(name, build):
    bm = bmesh.new()
    build(bm)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


def box(loc, size, m, bevel=0.03, rot=(0, 0, 0), **k):
    """A box standing on `loc` (its foot's middle)."""
    def b(bm):
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        bmesh.ops.translate(bm, vec=(0, 0, size[2] / 2), verts=bm.verts)
    return add(_bm("box", b), m, loc, rot, bevel=bevel, **k)


def cyl(loc, r, h, m, r2=None, bevel=0.02, n=48, rot=(0, 0, 0), **k):
    """A cylinder (or a cone cut to r2 at its top) standing on `loc`."""
    def b(bm):
        bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else max(r2, 1e-4), depth=h)
        bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    return add(_bm("cyl", b), m, loc, rot, bevel=bevel, **k)


def ball(loc, r, m, scale=(1, 1, 1), n=32, rot=(0, 0, 0), **k):
    def b(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n // 2, radius=r)
    return add(_bm("ball", b), m, loc, rot, scale=scale, **k)


def rock(loc, r, m, scale=(1, 1, 1), rough=0.18, seed=0, sub=2, smooth=False, rot=(0, 0, 0), **k):
    rnd = random.Random(seed)
    def b(bm):
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        for v in bm.verts:
            v.co *= 1 + rnd.uniform(-rough, rough)
    return add(_bm("rock", b), m, loc, rot, scale=scale, smooth=smooth, **k)


def ring(loc, R, r, m, n=96, rn=16, rot=(0, 0, 0), arc=360, scale=(1, 1, 1), **k):
    """A torus (or an arc of one)."""
    full = arc >= 360
    def b(bm):
        rows = []
        count = n if full else n + 1
        for i in range(count):
            a = math.radians(arc) * i / n
            c = Vector((math.cos(a), math.sin(a), 0))
            rows.append([bm.verts.new(c * (R + r * math.cos(2 * math.pi * j / rn)) + Vector((0, 0, r * math.sin(2 * math.pi * j / rn)))) for j in range(rn)])
        for i in range(n):
            A, B = rows[i], rows[(i + 1) % count]
            for j in range(rn):
                bm.faces.new((A[j], B[j], B[(j + 1) % rn], A[(j + 1) % rn]))
        if not full:
            bm.faces.new(rows[0][::-1])
            bm.faces.new(rows[-1])
    return add(_bm("ring", b), m, loc, rot, scale=scale, **k)


def tube(points, r, m, closed=False, res=10, smooth=True, taper=None, **k):
    """A round tube through points."""
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u, cu.use_fill_caps = "3D", r, 4, res, True
    s = cu.splines.new("NURBS" if smooth else "POLY")
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points):
        p.co = (*q, 1)
    if smooth:
        s.order_u, s.use_endpoint_u = min(4, len(points)), not closed
    s.use_cyclic_u = closed
    o = bpy.data.objects.new("tube", cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    o.parent = k.get("parent") or ROOT
    return o


def poly(points, h, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, **k):
    """A flat shape (points in x, y) given a thickness h upwards."""
    def b(bm):
        low = [bm.verts.new((x, y, 0)) for x, y in points]
        f = bm.faces.new(low)
        ex = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in ex["geom"] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(_bm("poly", b), m, loc, rot, bevel=bevel, **k)


def prism(loc, w, d, h, m, bevel=0.02, rot=(0, 0, 0), over=0.0, **k):
    """A roof or a tent: a triangle w wide and h high, d deep, its foot on `loc`."""
    def b(bm):
        a = [bm.verts.new(p) for p in ((-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (0, -d / 2 - over, h))]
        c = [bm.verts.new(p) for p in ((-w / 2, d / 2, 0), (w / 2, d / 2, 0), (0, d / 2 + over, h))]
        bm.faces.new(a), bm.faces.new(c[::-1])
        for i in range(3):
            bm.faces.new((a[i], c[i], c[(i + 1) % 3], a[(i + 1) % 3]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(_bm("prism", b), m, loc, rot, bevel=bevel, **k)


def text(s, loc, size, m, depth=0.01, rot=(90, 0, 0), font=None, bevel=0.0, parent=None):
    cu = bpy.data.curves.new("text", "FONT")
    cu.body, cu.size, cu.extrude, cu.bevel_depth, cu.align_x, cu.align_y = s, size, depth, bevel, "CENTER", "CENTER"
    if font:
        cu.font = bpy.data.fonts.load(font)
    o = bpy.data.objects.new("text", cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    o.location, o.rotation_euler = loc, Euler([math.radians(r) for r in rot])
    o.parent = parent or ROOT
    return o


def group(loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    g = bpy.data.objects.new("group", None)
    bpy.context.scene.collection.objects.link(g)
    g.location, g.rotation_euler, g.scale = loc, Euler([math.radians(r) for r in rot]), (scale,) * 3
    g.parent = ROOT
    return g


def sky(o):
    """Something up in the sky (a sun, a moon): it stays there while the world turns under it (spin.py)."""
    o.parent = None
    return o


def lamp(loc, color, watts, size=0.15, parent=None):
    """A warm (or any) light inside a world."""
    d = bpy.data.lights.new("lamp", "POINT")
    d.color, d.energy, d.shadow_soft_size = lin(color), watts, size
    o = bpy.data.objects.new("lamp", d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.parent = parent or ROOT
    return o


def area(loc, to, color, watts, size):
    d = bpy.data.lights.new("area", "AREA")
    d.color, d.energy, d.size, d.shape = lin(color), watts, size, "DISK"
    o = bpy.data.objects.new("area", d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), n=40, scale=(1, 1, 1), smooth=True, **k):
    """A shape turned on a wheel: (radius, height) from its foot up."""
    def b(bm):
        rows = [[bm.verts.new((max(r, 1e-4) * math.cos(2 * math.pi * i / n), max(r, 1e-4) * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in profile]
        for A, B in zip(rows, rows[1:]):
            for i in range(n):
                bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
        bm.faces.new(rows[0][::-1]), bm.faces.new(rows[-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(_bm("lathe", b), m, loc, rot, scale=scale, smooth=smooth, angle=60, **k)


def flame(loc, h, parent=None):
    """A flame: three skins, the hottest inside."""
    prof = [(0.0, 0.0), (0.20, 0.03), (0.29, 0.12), (0.30, 0.24), (0.245, 0.40), (0.165, 0.58), (0.085, 0.78), (0.0, 1.0)]
    for f, c, d in ((1.0, "#ff5a26", 0.0), (0.74, "#ff9f2e", -0.05), (0.46, "#fff0a8", -0.10)):
        lathe([(r * h * f, z * h * f) for r, z in prof], mat(c, 0.6, emit=8), (loc[0], loc[1] + d * h, loc[2]), n=22, parent=parent)


def glowmat(color, power, fade, soft=1.0):
    """Light in the air: thinner toward its far end and its edges."""
    m = bpy.data.materials.new("air")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out, mixs, tr, em = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*lin(color), 1)
    em.inputs[1].default_value = 1.0
    co, sep, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeMapRange")
    l.new(co.outputs["Generated"], sep.inputs[0])
    l.new(sep.outputs["Z"], ramp.inputs[0])
    ramp.inputs[3].default_value, ramp.inputs[4].default_value = power, power * fade
    lay, inv, pw, mul = n.new("ShaderNodeLayerWeight"), n.new("ShaderNodeMath"), n.new("ShaderNodeMath"), n.new("ShaderNodeMath")
    lay.inputs[0].default_value = 0.5
    inv.operation, pw.operation, mul.operation = "SUBTRACT", "POWER", "MULTIPLY"
    inv.inputs[0].default_value = 1.0
    l.new(lay.outputs["Facing"], inv.inputs[1])
    l.new(inv.outputs[0], pw.inputs[0])
    pw.inputs[1].default_value = 1.6 * soft
    l.new(pw.outputs[0], mul.inputs[0]), l.new(ramp.outputs[0], mul.inputs[1])
    l.new(mul.outputs[0], mixs.inputs[0]), l.new(tr.outputs[0], mixs.inputs[1]), l.new(em.outputs[0], mixs.inputs[2])
    l.new(mixs.outputs[0], out.inputs[0])
    return m


def pine(loc, h=0.6, green="#1f7a66", snow=False, seed=0, lean=0):
    rnd = random.Random(seed)
    g = group(loc, (lean, lean, rnd.uniform(0, 360)))
    cyl((0, 0, 0), h * 0.06, h * 0.25, mat("#5a3d3a", 0.8), bevel=0, n=10, parent=g)
    for i, (z, r, s) in enumerate(((0.16, 0.30, 0.42), (0.40, 0.235, 0.36), (0.62, 0.165, 0.38))):
        cyl((0, 0, z * h), r * h, s * h, mat(mix(green, "mint", 0.05 * i), 0.75), r2=0.012 * h, bevel=0.012 * h, n=9, smooth=False, parent=g)
        if snow:
            cyl((0, 0, (z + s * 0.47) * h), r * h * 0.58, s * h * 0.55, mat("#eef0ff", 0.6), r2=0.01 * h, bevel=0.01 * h, n=9, smooth=False, parent=g)
    return g


# ---------- the stage ----------
TOP = 0.36  # the height worlds stand on


def ground(x, y, k):
    """How high the ground is there, on a ground drawn as ball((0, 0, TOP - 0.03), 1.70, …, scale=(1, 1, k))."""
    return TOP - 0.03 + 1.70 * k * math.sqrt(max(0.0, 1 - (x * x + y * y) / 1.70**2))


def turntable(gel, plate="#2f2b5c"):
    """The site's turntable: a dark lacquered base with a line of light round it, and the plate that turns."""
    base = mat("#262350", 0.32, coat=0.6)
    cyl((0, 0, 0), 2.0, 0.24, base, bevel=0.07, n=160, seg=5)
    ring((0, 0, 0.235), 1.905, 0.02, mat(gel, 0.4, emit=5.0), n=200)
    for i in range(60):
        a = 2 * math.pi * i / 60
        ball((1.905 * math.cos(a), 1.905 * math.sin(a), 0.10), 0.0, base) if False else None
    cyl((0, 0, 0.22), 1.80, 0.14, mat(plate, 0.38, coat=0.5), bevel=0.05, n=160, seg=4)


def stage(gel="violet", rim="pink", rim2="cyan", size=960, samples=96, key=1.0, look=(0, 0, 1.02), dist=11.5, elev=27, lens=96):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces, sc.cycles.transmission_bounces = 6, 3, 3, 6
    sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    sc.cycles.sample_clamp_indirect = 4
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.view_layers[0].use_pass_emit = True
    sc.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
    sc.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    sc.render.image_settings.color_depth = "16"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.render.threads_mode = "AUTO"
    w = bpy.data.worlds.new("sky")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*lin("#4a45a0"), 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.28
    sc.world = w
    # the key: cool and soft, high on the left; two coloured rims behind; a low fill in front
    area((-4.2, -4.6, 6.4), (0, 0, 0.6), "#dfe2ff", 520 * key, 3.2)
    area((4.6, 3.4, 3.6), (0, 0, 0.9), rim, 620, 2.4)
    area((-4.8, 3.8, 3.0), (0, 0, 0.9), rim2, 420, 2.4)
    area((2.6, -6.2, 1.8), (0, 0, 0.7), gel, 60, 3.0)
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    c = bpy.data.objects.new("cam", cam)
    sc.collection.objects.link(c)
    e = math.radians(elev)
    c.location = Vector(look) + Vector((0, -math.cos(e), math.sin(e))) * dist
    c.rotation_euler = (Vector(look) - c.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = c
    return c
