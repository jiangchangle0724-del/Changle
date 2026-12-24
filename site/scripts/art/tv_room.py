"""The big screen's private room (docs/ART.md, tv): a booth round the table, tall windows, a lit strip that takes the
game's colour. Drawn round the page's own table (online/table/RoundTable.tsx): the page's eye is close to the table, this
one stands further back with a longer lens, set so that the table's rim is the same ellipse in both."""
from kit import *

LEFT, TOP, WIDE, HIGH = -280, -160, 2160, 1220     # the part of the 1600x900 stage it covers
HUB, U = (580, 520), 236                           # where the table's middle is on the stage; px to one R there
PITCH, EYE = math.radians(37.25), 8.0
RIM, RIM_Y = 1.535, -0.45                          # the page's table, seen by this eye
SEAT_Y = -0.58                                     # the middle of the ring people sit on
FLOOR = -1.10
WALL = 2.45                                        # the window's line
# what is covered in cloth, each with the colour its edges catch, and the floor's planks (xmas.py dresses the room again)
CLOTH = dict(velvet=("#4a1f86", "#c79bff"), curtain=("#5a1f7e", "#ffb0e0"), rug="#3b1c6e", planks=("#2a1a4c", "#22153f", "#120b26"))


def cam(px, left=LEFT, top=TOP, wide=WIDE, high=HIGH):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    d = Vector((0, -math.cos(PITCH), math.sin(PITCH))); o.location = d * EYE; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * EYE * U / wide
    c.shift_x = (left + wide / 2 - HUB[0]) / wide; c.shift_y = (HUB[1] - (top + high / 2)) / wide
    s.camera = o; s.render.resolution_x = px; s.render.resolution_y = round(px * high / wide); s.render.resolution_percentage = 100


def on_stage(x, y, z=0.0):
    """where a point of the room is on the stage"""
    k = EYE / (EYE + y * math.cos(PITCH) - z * math.sin(PITCH)); return HUB[0] + x * U * k, HUB[1] - (y * math.sin(PITCH) + z * math.cos(PITCH)) * U * k


def ray(sx, sy):
    """the line of sight through a point of the stage: a function of the distance along it"""
    f = EYE * U; e = Vector((0, -math.cos(PITCH), math.sin(PITCH))) * EYE
    fw = Vector((0, math.cos(PITCH), -math.sin(PITCH))); up = Vector((0, math.sin(PITCH), math.cos(PITCH))); rt = Vector((1, 0, 0))
    d = fw + rt * ((sx - HUB[0]) / f) + up * ((HUB[1] - sy) / f); return lambda t: e + d * t


def at_height(sx, sy, z):
    r = ray(sx, sy); a, b = r(0), r(1); return r((z - a.z) / (b.z - a.z))


def at_wall(sx, sy, y=WALL):
    r = ray(sx, sy); a, b = r(0), r(1); return r((y - a.y) / (b.y - a.y))


def velvet(name, color, sheen):
    m = mat(name, color, rough=0.62, coat=0.0, sss=0.0, spec=0.3); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Sheen Weight"].default_value = 1.0; b.inputs["Sheen Tint"].default_value = srgb(sheen); b.inputs["Sheen Roughness"].default_value = 0.35
    return m


def ring(profile, a0, a1, m, steps=160, y=SEAT_Y, caps=True):
    """sweep a (radius, z) outline part of the way round the table; 0 is the far side, clockwise to the right"""
    me = bpy.data.meshes.new("ring"); vs, fs = [], []; n = len(profile)
    for s in range(steps + 1):
        a = math.radians(a0 + (a1 - a0) * s / steps)
        for r, z in profile: vs.append((r * math.sin(a), y + r * math.cos(a), z))
    for s in range(steps):
        for i in range(n): fs.append((s * n + i, s * n + (i + 1) % n, (s + 1) * n + (i + 1) % n, (s + 1) * n + i))
    if caps: fs.append(tuple(range(n))); fs.append(tuple(reversed(range(steps * n, steps * n + n))))
    me.from_pydata(vs, [], fs); me.update(); me.validate(); o = bpy.data.objects.new("ring", me); bpy.context.collection.objects.link(o); smooth(o)
    e = o.modifiers.new("edge", "EDGE_SPLIT"); e.split_angle = math.radians(62)
    give(o, m); return o


def pill(r0, r1, z0, z1, k, n=8):
    """a rounded rectangle as a (radius, z) outline"""
    return [(r0 + (r1 - r0) / 2 + x, z0 + (z1 - z0) / 2 + y) for x, y in rrect(r1 - r0, z1 - z0, min(k, (r1 - r0) / 2.01, (z1 - z0) / 2.01), n)]


A0, A1 = -84, 84        # how far round the booth goes, either side of the far end


def booth(strips=None):
    vel, dark = velvet("velvet", *CLOTH["velvet"]), mat("plinth", "#150f30", rough=0.4, coat=0.6, sss=0)
    gold = mat("gold", "gold", rough=0.22, metal=0.9, coat=0.5, sss=0)
    ring(pill(1.80, 2.18, FLOOR, -0.42, 0.03), A0 + 1, A1 - 1, dark)
    ring(pill(1.70, 2.16, -0.42, -0.12, 0.12), A0, A1, vel)                              # the seat
    n = round((A1 - A0) / 10.6); w = (A1 - A0) / n
    for i in range(n):                                                                    # the back, in soft channels
        a = math.radians(A0 + w * (i + 0.5)); o = box((2 * 2.14 * math.sin(math.radians(w / 2)) * 1.045, 0.24, 0.98), (0, 0, 0), r=0.115, m=vel, seg=10)
        o.location = (2.17 * math.sin(a), SEAT_Y + 2.17 * math.cos(a), -0.14); o.rotation_euler = (math.radians(-6), 0, -a)
    ring(pill(2.225, 2.30, FLOOR, 0.34, 0.03), A0, A1, dark)                              # its shell
    ring(pill(2.20, 2.315, 0.335, 0.372, 0.018), A0 - 0.4, A1 + 0.4, gold)
    ring(pill(1.775, 1.80, -0.475, -0.445, 0.010), A0, A1, gold)


def windows():
    """tall panes with thin dark frames, a sill, a cove above"""
    fr, gold = mat("frame", "#171131", rough=0.32, metal=0.5, coat=0.6, sss=0), mat("wgold", "gold", rough=0.25, metal=0.9, coat=0.4, sss=0)
    for sx in (-230, 20, 270, 520, 770, 1020, 1270, 1520, 1770):
        p = at_wall(sx, 330); box((0.045, 0.10, 4.2), (p.x, WALL, FLOOR + 2.1), r=0.012, m=fr); box((0.012, 0.012, 4.2), (p.x, WALL - 0.056, FLOOR + 2.1), r=0.004, m=gold)
    box((14, 0.26, 0.10), (2, WALL, FLOOR + 0.05), r=0.03, m=fr); box((14, 0.02, 0.018), (2, WALL - 0.135, FLOOR + 0.105), r=0.006, m=gold)


def floor():
    bpy.ops.mesh.primitive_plane_add(size=1, location=(2, -3.0, FLOOR)); o = bpy.context.object; o.scale = (24, 11.0, 1)
    m = bpy.data.materials.new("floor"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.16; b.inputs["Coat Weight"].default_value = 0.8; b.inputs["Coat Roughness"].default_value = 0.07
    tc = nt.nodes.new("ShaderNodeTexCoord"); br = nt.nodes.new("ShaderNodeTexBrick"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, math.radians(90)); mp.inputs["Scale"].default_value = (24, 11, 1)
    a, c, gap = CLOTH["planks"]; br.inputs["Color1"].default_value = srgb(a); br.inputs["Color2"].default_value = srgb(c); br.inputs["Mortar"].default_value = srgb(gap)
    br.inputs["Scale"].default_value = 1.0; br.inputs["Mortar Size"].default_value = 0.006; br.inputs["Brick Width"].default_value = 1.9; br.inputs["Row Height"].default_value = 0.24
    tc2 = nt.nodes.new("ShaderNodeNewGeometry"); nt.links.new(tc2.outputs["Position"], mp.inputs[0]); mp.inputs["Scale"].default_value = (1, 1, 1); nt.links.new(mp.outputs[0], br.inputs[0]); nt.links.new(br.outputs["Color"], b.inputs["Base Color"])
    give(o, m)
    rug = mat("rug", CLOTH["rug"], rough=0.95, coat=0, sss=0); lathe(round_profile([(0, FLOOR), (2.62, FLOOR), (2.62, FLOOR + 0.03), (0, FLOOR + 0.03)], 0.012), rug, 128, (0, SEAT_Y, 0))
    for r in (2.50, 2.40): torus(r, 0.012, (0, SEAT_Y, FLOOR + 0.03), m=mat("rugline", "#d9a441", rough=0.6, coat=0, sss=0), seg=128)


def table_stand():
    """the page draws the table itself: here it only throws its shadow and stands on its foot"""
    gold = mat("foot", "gold", rough=0.25, metal=0.9, coat=0.4, sss=0)
    lathe(round_profile([(0, 0.0), (RIM, 0.0), (RIM, -0.12), (RIM - 0.2, -0.17), (0, -0.17)], 0.03), mat("top", "#22154c", rough=0.3, coat=1, sss=0), 160, (0, RIM_Y, 0))
    lathe(round_profile([(0, -0.17), (0.34, -0.17), (0.22, -0.5), (0.26, FLOOR + 0.12), (0.72, FLOOR + 0.05), (0.72, FLOOR), (0, FLOOR)], 0.06), gold, 96, (0, RIM_Y, 0))


def curtains():
    vel = velvet("curtain", *CLOTH["curtain"])
    for x0, x1 in ((-5.6, -3.45), (6.35, 8.4)):
        me = bpy.data.meshes.new("cur"); vs, fs = [], []; n = 220
        for i in range(n + 1):
            t = i / n; x = x0 + (x1 - x0) * t; yy = WALL - 0.22 + 0.10 * math.sin(t * 58) + 0.035 * math.sin(t * 23 + 1)
            vs += [(x, yy, FLOOR + 0.02), (x, yy * 1.0 + 0.02, 3.4)]
        for i in range(n): fs.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("cur", me); bpy.context.collection.objects.link(o); smooth(o); give(o, vel)


#           how bright the city shines in, the air in the room, the lamp over the table, the big soft one and its colour
LIGHT = dict(night=(2.2, 0.22, 72, 120, "#ffd9b8"), dusk=(2.0, 0.26, 72, 120, "#ffd0b8"), day=(1.30, 0.62, 36, 230, "#f3eeff"))


def outside(img, k):
    """the city as the glass and the floor see it: lit, but not in the picture (the page puts it behind the panes)"""
    nx, ny = 24, 10; me = bpy.data.meshes.new("city"); vs, fs, uvs = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            sx, sy = LEFT + WIDE * i / nx, TOP + 640 * j / ny; p = at_wall(sx, sy, WALL + 0.25); vs.append(tuple(p)); uvs.append((i / nx, 1 - j / ny))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me.from_pydata(vs, [], fs); uv = me.uv_layers.new()
    for l in me.loops: uv.data[l.index].uv = uvs[l.vertex_index]
    me.update(); o = bpy.data.objects.new("city", me); bpy.context.collection.objects.link(o)
    m = bpy.data.materials.new("cityglow"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new("ShaderNodeOutputMaterial"); e = nt.nodes.new("ShaderNodeEmission"); t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(img)
    nt.links.new(t.outputs[0], e.inputs[0]); e.inputs[1].default_value = k; nt.links.new(e.outputs[0], out.inputs[0]); give(o, m); o.visible_camera = False


def furnish(img, hour="night"):
    s = reset(); s.cycles.max_bounces = 6
    s.world.node_tree.nodes["Background"].inputs[1].default_value = LIGHT[hour][1]
    floor(); table_stand(); booth(); windows(); curtains(); outside(img, LIGHT[hour][0])
    return s


def shoot(path, samples):
    s = bpy.context.scene; s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = path; bpy.ops.render.render(write_still=True)


def draw_room(path, img, px, samples, hour="night", more=None):
    """`more`: what else stands in it"""
    _, _, lamp, soft, tint = LIGHT[hour]; furnish(img, hour)
    if more: more()
    light("AREA", (0, -0.4, 3.6), (0, -0.4, 0), lamp, "#ffe2c0", 1.6)                     # the lamp over the table
    light("AREA", (-2.6, -4.6, 4.6), (0, 0.8, 0), soft, tint, 2.0)
    light("AREA", (4.6, -3.2, 4.2), (4.0, 0.4, FLOOR), 60, "#d9ccff", 2.6)
    cam(px); shoot(path, samples)


def draw_gel(path, img, px, samples):
    """only the light strips, in white: the page tints this with the game's colour"""
    s = furnish(img); s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
    bpy.data.objects["city"].hide_render = True
    L = mat("strip", "#ffffff", rough=0.5, coat=0, sss=0, emit=9)
    ring(pill(1.815, 1.835, -0.50, -0.475, 0.008), A0 + 1, A1 - 1, L)                     # under the seat
    ring(pill(2.32, 2.345, 0.24, 0.27, 0.010), A0, A1, L)                                 # behind the back
    ring(pill(2.30, 2.325, FLOOR + 0.05, FLOOR + 0.08, 0.010), A0, A1, L)
    lathe(round_profile([(RIM - 0.30, -0.175), (RIM - 0.24, -0.175), (RIM - 0.24, -0.195), (RIM - 0.30, -0.195)], 0.004), L, 128, (0, RIM_Y, 0))
    box((14, 0.012, 0.012), (2, WALL - 0.20, FLOOR + 0.012), r=0.004, m=mat("sillstrip", "#ffffff", rough=0.5, coat=0, sss=0, emit=5))
    light("AREA", (0, -0.9, 4.2), (0, -0.5, 0), 26, "#ffffff", 1.2)
    cam(px); shoot(path, samples)
