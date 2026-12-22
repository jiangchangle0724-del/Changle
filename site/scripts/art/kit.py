"""changle's 3D art kit: every game and tool as a glossy vinyl toy, one light, one camera, one plate (docs/ART.md)."""
import bpy, math, os, random, sys
from mathutils import Vector, Matrix, Euler

FONT = {}
GEL = dict(pink="#ff5fa2", coral="#ff6b5e", tangerine="#ff8c42", amber="#ffb82e", lemon="#f5df3b", lime="#b6e83a", mint="#4be38f",
           jade="#22d3a6", aqua="#2ed3d9", cyan="#31b9ff", blue="#5b9bff", periwinkle="#8c86ff", violet="#b072ff", orchid="#e765f0",
           rose="#ff9cc5", vermilion="#ff8a6b", honey="#ffcf6b", moon="#f5f4fd", ink="#17142e", dusk="#2c2955", night="#0e0c22", white="#ffffff", cream="#fff3dc", red="#e5304a", gold="#ffc24a", green="#7be55c")

def srgb(h):
    h = GEL.get(h, h).lstrip("#")
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1.0,)

def reset():
    FONT.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.use_denoising = True
    s.cycles.denoiser = "OPENIMAGEDENOISE"
    s.cycles.max_bounces = 10
    s.cycles.transparent_max_bounces = 12
    s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.color_depth = "8"
    try: s.view_settings.view_transform = "Khronos PBR Neutral"
    except TypeError: s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    w = bpy.data.worlds.new("w"); s.world = w
    w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld"); bg = nt.nodes.new("ShaderNodeBackground")
    # a dim violet room, lighter overhead: what glossy things reflect
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[0].color = srgb("#1a1440")
    ramp.color_ramp.elements[1].position = 0.95; ramp.color_ramp.elements[1].color = srgb("#8f86d8")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.55
    nt.links.new(bg.outputs[0], out.inputs[0])
    return s

def mat(name, color, rough=0.3, coat=0.7, metal=0.0, sss=0.06, emit=0.0, trans=0.0, ior=1.45, spec=0.5, alpha=1.0, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.06
    b.inputs["Subsurface Weight"].default_value = sss
    b.inputs["Subsurface Radius"].default_value = (0.25, 0.12, 0.1)
    b.inputs["Transmission Weight"].default_value = trans
    b.inputs["IOR"].default_value = ior
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Alpha"].default_value = alpha
    if emit:
        b.inputs["Emission Color"].default_value = srgb(color); b.inputs["Emission Strength"].default_value = emit
    return m

def give(o, m):
    o.data.materials.clear(); o.data.materials.append(m); return o

def smooth(o, angle=None):
    for p in o.data.polygons: p.use_smooth = True
    return o

def bevel(o, w, seg=6):
    b = o.modifiers.new("bevel", "BEVEL"); b.width = w; b.segments = seg; b.limit_method = "ANGLE"; b.angle_limit = math.radians(40); b.harden_normals = False
    return o

def box(size, loc=(0, 0, 0), rot=(0, 0, 0), r=0.08, m=None, seg=8):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel(o, min(r, min(size) * 0.499), seg); smooth(o)
    if m: give(o, m)
    return o

def ball(r, loc=(0, 0, 0), scale=(1, 1, 1), m=None, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object; o.scale = scale; smooth(o)
    if m: give(o, m)
    return o

def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), b=0.03, m=None, v=96, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=loc, rotation=[math.radians(a) for a in rot])
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=v, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.object
    if b: bevel(o, b, 5)
    smooth(o)
    if m: give(o, m)
    return o

def torus(R, r, loc=(0, 0, 0), rot=(0, 0, 0), m=None, seg=96):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=24, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.object; smooth(o)
    if m: give(o, m)
    return o

def capsule(a, b, r, m=None):
    """a rounded rod from a to b"""
    return tube([a, b], r, m)

def tube(pts, r, m=None, bez=False, cyclic=False, res=24, radii=None):
    cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.resolution_u = res; cu.use_fill_caps = True
    if bez:
        sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
        for p, q in zip(sp.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
        if radii:
            for p, k in zip(sp.bezier_points, radii): p.radius = k
    else:
        sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
        for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_cyclic_u = cyclic
    o = bpy.data.objects.new("tube", cu); bpy.context.collection.objects.link(o)
    if m: cu.materials.append(m)
    if not cyclic:
        for i in (0, -1): 
            k = radii[i] if radii else 1
            ball(r * k * 0.999, pts[i], m=m, seg=32)
    return o

def lathe(profile, m=None, steps=128, loc=(0, 0, 0), sub=0):
    """spin a (radius, z) outline round Z"""
    me = bpy.data.meshes.new("lathe"); vs = []; fs = []
    n = len(profile)
    for s in range(steps):
        a = 2 * math.pi * s / steps
        for r, z in profile: vs.append((r * math.cos(a), r * math.sin(a), z))
    for s in range(steps):
        t = (s + 1) % steps
        for i in range(n - 1): fs.append((s * n + i, t * n + i, t * n + i + 1, s * n + i + 1))
    me.from_pydata(vs, [], fs); me.update(); me.validate()
    o = bpy.data.objects.new("lathe", me); bpy.context.collection.objects.link(o); o.location = loc
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    w = o.modifiers.new("weld", "WELD"); w.merge_threshold = 0.0005
    smooth(o)
    if m: give(o, m)
    o.select_set(False)
    return o

def round_profile(pts, r=0.04, n=5):
    """round the corners of a (radius, z) outline"""
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1])
        d0, d2 = (p0 - p1), (p2 - p1)
        k = min(r, d0.length * 0.49, d2.length * 0.49)
        a, b = p1 + d0.normalized() * k, p1 + d2.normalized() * k
        for j in range(n + 1):
            t = j / n; q = a.lerp(p1, t).lerp(p1.lerp(b, t), t); out.append((q.x, q.y))
    out.append(pts[-1]); return out

def font(path):
    if path not in FONT: FONT[path] = bpy.data.fonts.load(path)
    return FONT[path]

def text(s, size=0.5, depth=0.04, loc=(0, 0, 0), rot=(0, 0, 0), m=None, face=None, b=0.008, align="CENTER"):
    cu = bpy.data.curves.new("text", "FONT"); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = b; cu.bevel_resolution = 3
    cu.align_x = align; cu.align_y = "CENTER"
    if face: cu.font = font(face)
    o = bpy.data.objects.new("text", cu); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if m: cu.materials.append(m)
    return o

def shape(points, depth=0.1, b=0.03, loc=(0, 0, 0), rot=(0, 0, 0), m=None, holes=(), bez=False, res=16):
    """extrude a flat outline (XY) with rounded edges"""
    cu = bpy.data.curves.new("shape", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = max(0.001, depth / 2 - b); cu.bevel_depth = b; cu.bevel_resolution = 6; cu.resolution_u = res
    for ring in (points, *holes):
        if bez:
            sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(ring) - 1)
            for p, q in zip(sp.bezier_points, ring):
                p.co = (q[0], q[1], 0)
                if len(q) > 2: p.handle_left_type = p.handle_right_type = "FREE"; p.handle_left = (q[2], q[3], 0); p.handle_right = (q[4], q[5], 0)
                else: p.handle_left_type = p.handle_right_type = "AUTO"
        else:
            sp = cu.splines.new("POLY"); sp.points.add(len(ring) - 1)
            for p, q in zip(sp.points, ring): p.co = (q[0], q[1], 0, 1)
        sp.use_cyclic_u = True
    o = bpy.data.objects.new("shape", cu); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if m: cu.materials.append(m)
    return o

def rrect(w, h, r, n=8):
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def star(R, r, k=5, rot=90):
    return [((R if i % 2 == 0 else r) * math.cos(math.radians(rot + 180 * i / k)), (R if i % 2 == 0 else r) * math.sin(math.radians(rot + 180 * i / k))) for i in range(2 * k)]

def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    e = bpy.data.objects.new("g", None); bpy.context.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent = e
    e.location = loc; e.rotation_euler = [math.radians(a) for a in rot]; e.scale = (scale,) * 3
    return e

class Collect:
    """with Collect() as c: ... → c.objs has everything made inside"""
    def __enter__(self): self.before = set(bpy.data.objects); return self
    def __exit__(self, *a): self.objs = [o for o in bpy.data.objects if o not in self.before]

def light(kind, loc, target, energy, color="white", size=2.0, size_y=None):
    l = bpy.data.lights.new("l", kind); l.energy = energy; l.color = srgb(color)[:3]
    if kind == "AREA":
        l.shape = "RECTANGLE" if size_y else "DISK"; l.size = size
        if size_y: l.size_y = size_y
    o = bpy.data.objects.new("l", l); bpy.context.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o

def studio(rimA="pink", rimB="cyan", key=520, rim=420):
    """one warm softbox up front on the left, a cool fill, two gels behind for the neon edge"""
    light("AREA", (-3.2, -4.2, 5.2), (0, 0, 0.6), key, "#fff4e6", 2.6)
    light("AREA", (4.2, -3.6, 2.4), (0, 0, 0.6), key * 0.18, "#cfd6ff", 3.0)
    light("AREA", (-4.0, 3.4, 2.6), (0, 0, 0.7), rim, rimA, 1.6, 3.0)
    light("AREA", (4.2, 3.0, 2.8), (0, 0, 0.7), rim, rimB, 1.6, 3.0)
    light("AREA", (0, 0.6, 6.2), (0, 0, 0), key * 0.25, "#ffffff", 3.4)

def bounce(z=-0.02, color="#cfc6ff", s=6):
    """a pale table nobody sees: it throws light back up at things that stand on nothing"""
    bpy.ops.mesh.primitive_plane_add(size=s, location=(0, 0, z)); o = bpy.context.object; give(o, mat("bounce", color, rough=0.9, coat=0, sss=0)); o.visible_camera = False; return o

def camera(pitch=35, ortho=3.2, target=(0, 0, 0.55), dist=12, lens=None, yaw=0):
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p, y = math.radians(pitch), math.radians(yaw)
    d = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    o.location = Vector(target) + d * dist
    o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    if lens: c.type = "PERSP"; c.lens = lens
    else: c.type = "ORTHO"; c.ortho_scale = ortho
    bpy.context.scene.camera = o
    return o

def plate(color="#f4f1ff", rim="pink", R=1.28):
    """a small porcelain dish with a glazed coloured rim"""
    body = [(0, 0.05), (R * 0.62, 0.05), (R * 0.80, 0.085), (R * 0.95, 0.165), (R, 0.20), (R * 0.985, 0.225), (R * 0.93, 0.205), (R * 0.78, 0.13), (R * 0.62, 0.10), (0, 0.10)]
    lathe([(0, 0.0), (R * 0.55, 0.0), (R * 0.60, 0.05)] + body[2:], mat("plate", color, rough=0.16, coat=1.0, sss=0.12))
    torus(R * 0.985, 0.022, (0, 0, 0.216), m=mat("rim", rim, rough=0.2, coat=1.0))
    torus(R * 0.70, 0.010, (0, 0, 0.112), m=mat("ring", rim, rough=0.3, coat=1.0))

def render(path, res=512, samples=96):
    s = bpy.context.scene
    s.render.resolution_x = s.render.resolution_y = res
    s.render.resolution_percentage = 100
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

def face(cx, cy, cz, k=1.0, front=-1, mood="smile", ink=None, cheek=None, look=(0, 0)):
    """the mascot's face on a surface facing -Y at y=cy: two eyes, a mouth, cheeks.
    mood: smile, blink, happy (eyes like arches), wow, dizzy, squeeze; look: where the eyes point (-1..1)"""
    ink = ink or mat("ink", "ink", rough=0.25, coat=1.0, sss=0)
    cheek = cheek or mat("cheek", "#ff9cc5", rough=0.5, coat=0.2)
    lx, lz = look[0] * 0.055 * k, look[1] * 0.05 * k
    for sx in (-1, 1):
        ex, ez = cx + sx * 0.25 * k + lx, cz + lz
        if mood in ("smile", "wow"):
            r = 0.085 * k * (1.12 if mood == "wow" else 1)
            ball(r, (ex, cy, ez), (1, 0.45, 1.18), ink)
            ball(0.030 * k, (ex - 0.025 * k + lx * 0.3, cy - 0.036 * k, ez + 0.04 * k), (1, 0.6, 1), mat("glint", "white", rough=0.1, emit=0.6))
        elif mood == "blink": tube([(ex - 0.085 * k, cy - 0.01, ez), (ex, cy - 0.012, ez - 0.022 * k), (ex + 0.085 * k, cy - 0.01, ez)], 0.020 * k, ink, bez=True)
        elif mood == "happy": tube([(ex - 0.085 * k, cy - 0.01, ez - 0.03 * k), (ex, cy - 0.012, ez + 0.055 * k), (ex + 0.085 * k, cy - 0.01, ez - 0.03 * k)], 0.023 * k, ink, bez=True)
        elif mood == "squeeze": tube([(ex - sx * 0.07 * k, cy - 0.01, ez + 0.06 * k), (ex + sx * 0.05 * k, cy - 0.012, ez), (ex - sx * 0.07 * k, cy - 0.01, ez - 0.06 * k)] if False else [(ex + sx * 0.07 * k, cy - 0.01, ez + 0.065 * k), (ex - sx * 0.05 * k, cy - 0.012, ez), (ex + sx * 0.07 * k, cy - 0.01, ez - 0.065 * k)], 0.022 * k, ink)
        elif mood == "dizzy": tube([(ex + (0.012 + 0.0125 * t) * k * math.cos(t * 1.0 * sx), cy - 0.012, ez + (0.012 + 0.0125 * t) * k * math.sin(t * 1.0 * sx)) for t in [i * 0.35 for i in range(21)]], 0.013 * k, ink)
        ball(0.10 * k, (cx + sx * 0.42 * k + lx * 0.5, cy + 0.02 * k, cz - 0.17 * k + lz * 0.5), (1.15, 0.28, 0.66), cheek)
    mx, mz = cx + lx * 0.8, cz + lz * 0.8
    if mood in ("wow", "dizzy"): ball(0.062 * k, (mx, cy - 0.002, mz - 0.17 * k), (1, 0.35, 1.2 if mood == "wow" else 0.8), ink)
    elif mood == "happy":
        shape([(0.125 * k * math.cos(math.radians(t)), 0.13 * k * math.sin(math.radians(t))) for t in range(180, 361, 12)], 0.05 * k, 0.012 * k, (mx, cy - 0.010, mz - 0.115 * k), (90, 0, 0), ink); ball(0.062 * k, (mx, cy - 0.028 * k, mz - 0.198 * k), (1, 0.25, 0.62), mat("tongue", "#ff5c8d", rough=0.3, coat=0.8))
    else:
        pts = [(mx + 0.11 * k * math.cos(math.radians(a)), cy - 0.005, mz - 0.10 * k + 0.09 * k * math.sin(math.radians(a))) for a in range(200, 341, 14)]
        tube(pts, 0.021 * k, ink)

def dumpling(loc=(0, 0, 0), k=1.0, color="#fbf8ff", rot=(0, 0, 0), arms="wave", pip=True, mood="smile", tint=None, look=(0, 0)):
    """骰子团子: a soft rounded die with a pink pip on its forehead"""
    with Collect() as c:
        skin = mat("skin", tint or color, rough=0.34, coat=0.55, sss=0.22)
        b = box((1.18, 1.04, 1.12), (0, 0, 0.58), r=0.36, m=skin, seg=14)
        face(0, -0.50, 0.60, 1.0, mood=mood, look=look)
        if pip: ball(0.075, (0, -0.505, 0.93), (1, 0.35, 1), mat("pip", "pink", rough=0.3, coat=1))
        A = {"wave": [((0.55, -0.02, 0.62), (0.80, -0.05, 0.78), (0.86, -0.05, 1.06)), ((-0.55, -0.02, 0.56), (-0.74, -0.08, 0.42), (-0.74, -0.14, 0.28))],
             "cheer": [((0.55, 0, 0.66), (0.80, -0.02, 0.86), (0.84, -0.02, 1.16)), ((-0.55, 0, 0.66), (-0.80, -0.02, 0.86), (-0.84, -0.02, 1.16))],
             "point": [((0.55, -0.05, 0.60), (0.80, -0.18, 0.62), (1.02, -0.22, 0.70)), ((-0.55, -0.02, 0.56), (-0.72, -0.10, 0.44), (-0.66, -0.26, 0.36))],
             "sway": [((0.55, -0.02, 0.62), (0.82, -0.04, 0.66), (1.04, -0.05, 0.80)), ((-0.55, -0.02, 0.62), (-0.82, -0.04, 0.66), (-1.04, -0.05, 0.80))],
             "none": []}[arms]
        for a in A: tube(list(a), 0.085, skin, bez=True)
        for sx in (-1, 1): ball(0.15, (sx * 0.26, -0.10, 0.06), (1, 1.25, 0.55), skin)
    return group(c.objs, loc, rot, k)
