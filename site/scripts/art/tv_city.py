"""Vancouver, as the toys would build it: what the big screen's private room looks out on (tv.py), by night, by
day and with the sun going down behind West Vancouver.

Landmarks from left to right: Lions Gate Bridge, Canada Place's sails, Harbour Centre, BC Place, Science World;
the North Shore mountains behind them with the lit ski runs, the water in front. One unit is 100 px of the
1600x900 stage; the shore line is at WATER_Y down the stage."""
import numpy as np
from kit import *

LEFT, TOP, WIDE = -280, -160, 2160     # the part of the stage it covers, and a bit past every edge of it
CITY_H = 640
WATER_Y = 322
PITCH, DIST = 7.0, 50.0
rnd = random.Random(1886)              # the year the city got its name

# ---------------------------------------------------------------- the hour: the same city, painted and lit for it
HOUR = "night"
#        how bright its lamps are, and its windows
LAMPS = dict(night=1.0, dusk=0.62, day=0.0)
PANES = dict(night=1.0, dusk=0.80, day=0.0)
PAINT = dict(
    dusk={"roof": "#5a4596", "cap": "#6a52a8", "ant": "#8f78c8", "hill": "#33296e", "park": "#23505f", "parkland": "#2a3f62", "steel": "#4a8f8c", "con": "#7a66bc",
          "land": "#33265f", "fir": "#2b7467", "pier": "#ffe3ec", "bowl": "#ffe6f0", "deck": "#ffe6f0"},
    day={"roof": "#efecfa", "cap": "#dcd7f0", "ant": "#cbc6e6", "hill": "#4f9c86", "park": "#2f8f6b", "parkland": "#62ac80", "steel": "#3f9a86", "con": "#d6d0ee",
         "land": "#c4bedb", "fir": "#2fa078", "pier": "#ffffff", "bowl": "#ffffff", "deck": "#ffffff"},
)
paint = mat


def mat(name, color, **k):
    """kit's, in this hour's colour; what shines, as bright as it is at this hour"""
    if k.get("emit"): k["emit"] *= LAMPS[HOUR]
    return paint(name, PAINT.get(HOUR, {}).get(name, color), **k)


def cam(px):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(PITCH); d = Vector((0, -math.cos(p), math.sin(p))); o.location = d * DIST
    o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * DIST * 100 / WIDE
    c.shift_x = ((LEFT + WIDE / 2) - 800) / WIDE
    c.shift_y = (WATER_Y - (TOP + CITY_H / 2)) / WIDE
    c.clip_end = 500
    s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * CITY_H / WIDE); s.render.resolution_percentage = 100


def windows(name, on=0.42, warm=0.72, cells=48, px=8, gap=2, seed=1):
    """a wall of windows, some lit: warm rooms, a few cold offices"""
    r = np.random.default_rng(seed)
    im = np.zeros((cells * px, cells * px, 4), np.float32); im[..., 3] = 1
    lit = r.random((cells, cells)) < on
    # whole floors left on, whole stacks dark
    for row in range(cells):
        if r.random() < 0.10: lit[row] = r.random(cells) < 0.85
        if r.random() < 0.10: lit[row] = False
    wm = np.array([[1.0, 0.72, 0.36], [1.0, 0.84, 0.56], [1.0, 0.58, 0.30]]); cl = np.array([[0.55, 0.80, 1.0], [0.72, 0.70, 1.0]])
    for y in range(cells):
        for x in range(cells):
            if not lit[y, x]: continue
            c = wm[r.integers(3)] if r.random() < warm else cl[r.integers(2)]
            im[y * px + gap:(y + 1) * px - 1, x * px + 1:(x + 1) * px - gap + 1, :3] = c * (0.10 + 1.15 * r.random() ** 2.2)
    b = bpy.data.images.new(name, cells * px, cells * px, float_buffer=True); b.pixels = im.ravel().tolist(); b.pack(); b.colorspace_settings.name = "Linear Rec.709"
    return b


def panes(name, frame, pane, cells=48, px=8, gap=1, seed=1):
    """the same wall by day: glass that has the sky in it, set in pale frames"""
    r = np.random.default_rng(seed); f, g = np.array(srgb(frame)[:3]), np.array(srgb(pane)[:3])
    im = np.ones((cells * px, cells * px, 4), np.float32); im[..., :3] = f
    for y in range(cells):
        for x in range(cells):
            k = 0.60 + 0.70 * r.random() ** 1.6; c = g * k if r.random() > 0.06 else g * 0.3 + 0.7
            im[y * px + gap:(y + 1) * px - 1, x * px + 1:(x + 1) * px - gap + 1, :3] = np.clip(c, 0, 1)
    b = bpy.data.images.new(name, cells * px, cells * px, float_buffer=True); b.pixels = im.ravel().tolist(); b.pack(); b.colorspace_settings.name = "Linear Rec.709"
    return b


def wall(i, on, warm, tint, glow, frame, pane, seed):
    """a tower's glass at this hour"""
    if HOUR != "day": return glass(windows(f"w{seed}", on * (1 if HOUR == "night" else 0.86), warm, seed=seed), tint if HOUR == "night" else lighter(tint, 0.30), glow * PANES[HOUR])
    m = bpy.data.materials.new("glass"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.16; b.inputs["Coat Weight"].default_value = 0.5; b.inputs["Coat Roughness"].default_value = 0.05
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = panes(f"p{seed}", frame, pane, seed=seed); nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    return m


def lighter(h, k):
    """a hex colour, part of the way to a rosy violet"""
    a = [int(h[i:i + 2], 16) for i in (1, 3, 5)]; b = (150, 96, 190); return "#" + "".join(f"{round(x + (y - x) * k):02x}" for x, y in zip(a, b))


def glass(img, tint="#1a1546", glow=1.0):
    m = bpy.data.materials.new("glass"); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = srgb(tint); b.inputs["Roughness"].default_value = 0.28; b.inputs["Coat Weight"].default_value = 0.6
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; t.interpolation = "Linear"
    nt.links.new(t.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = glow
    return m


def tower(x, y, w, d, h, m, roof=None, cell=(0.062, 0.080), r=0.045, z=0.0, rot=0):
    """a block with its windows on every side, counted in rooms"""
    me = bpy.data.meshes.new("t"); X, Y = w / 2, d / 2
    v = [(-X, -Y, 0), (X, -Y, 0), (X, Y, 0), (-X, Y, 0), (-X, -Y, h), (X, -Y, h), (X, Y, h), (-X, Y, h)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]
    me.from_pydata(v, [], f); uv = me.uv_layers.new()
    ou, ov = rnd.randrange(48) / 48, rnd.randrange(48) / 48
    for i, p in enumerate(me.polygons):
        L = (w, d, w, d, 0)[i]
        nx, nz = max(1, round(L / cell[0])), max(1, round(h / cell[1]))
        for li, (a, b) in zip(p.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[li].uv = (ou + a * nx / 48, ov + b * nz / 48) if i < 4 else (0, 0)
    me.update(); o = bpy.data.objects.new("t", me); bpy.context.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (0, 0, math.radians(rot))
    top = roof or mat("roof", "#2a2160", rough=0.5, coat=0.2)
    o.data.materials.append(m); o.data.materials.append(top); me.polygons[4].material_index = 1
    return o


def lamp(name, color, k): return mat(name, color, rough=0.3, coat=0, sss=0, emit=k)


def mountains():
    """the North Shore: ridges with snow, blue in the moonlight, the ski runs lit"""
    n = 260; me = bpy.data.meshes.new("m"); vs, fs = [], []
    from mathutils import noise
    peaks = [(-10.4, 1.7, 1.9), (-7.7, 2.35, 1.5), (-5.6, 2.0, 1.3), (-3.2, 2.7, 1.35), (-1.2, 2.45, 1.2), (0.9, 3.05, 1.25), (2.9, 2.5, 1.2), (5.0, 2.95, 1.4), (7.4, 2.45, 1.3), (9.4, 2.85, 1.5), (12.2, 2.5, 1.9)]
    rows = 60
    for j in range(rows + 1):
        for i in range(n + 1):
            x = -12.5 + 27 * i / n; t = j / rows
            ridge = max(h * math.exp(-((x - c) / w) ** 2) ** 0.8 for c, h, w in peaks)
            f = noise.fractal(Vector((x * 0.9, t * 3.2, 3.7)), 1.0, 2.1, 6)
            cut = noise.ridged_multi_fractal(Vector((x * 0.8, t * 2.0, 1.3)), 1.0, 2.0, 5, 1.0, 2.0)
            z = ridge * (1 - (1 - t) ** 1.25) * (0.86 + 0.11 * cut) + 0.13 * f * (0.3 + t)
            vs.append((x, 11 + 5.0 * t, -0.8 + z))
    for j in range(rows):
        for i in range(n):
            a = j * (n + 1) + i; fs.append((a, a + 1, a + n + 2, a + n + 1))
    me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("m", me); bpy.context.collection.objects.link(o); smooth(o)
    m = bpy.data.materials.new("rock"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.75
    g = nt.nodes.new("ShaderNodeNewGeometry"); s = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(g.outputs["Position"], s.inputs[0])
    noi = nt.nodes.new("ShaderNodeTexNoise"); noi.inputs["Scale"].default_value = 2.2; noi.inputs["Detail"].default_value = 8
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "MULTIPLY_ADD"; add.inputs[1].default_value = 0.9; nt.links.new(noi.outputs[0], add.inputs[0]); nt.links.new(s.outputs["Z"], add.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; rock, snow = dict(night=("#262468", "#e6e9ff"), dusk=("#4b3f96", "#ffc9cf"), day=("#6a8fb8", "#ffffff"))[HOUR]
    e[0].position = 0.60; e[0].color = srgb(rock); e[1].position = 0.80; e[1].color = srgb(snow)
    if HOUR == "day":                                          # by day the woods below the rock can be seen
        e[0].position = 0.68; e[1].position = 0.79
        for at, c in ((0.60, "#3d7f97"), (0.40, "#2a7480")): ramp.color_ramp.elements.new(at).color = srgb(c)
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = -0.8; mr.inputs[2].default_value = 2.5; nt.links.new(add.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    o.data.materials.append(m)
    if HOUR == "day": return
    # Grouse: a zigzag of lamps down its face
    dg = bpy.context.evaluated_depsgraph_get(); L = lamp("ski", "#fff0c8", 9)
    for line in ([(1.0, .93), (0.72, .80), (1.02, .68), (0.70, .56)], [(1.05, .90), (1.34, .77), (1.16, .64)]):
        for (x0, t0), (x1, t1) in zip(line, line[1:]):
            for k in range(8):
                x, y = x0 + (x1 - x0) * k / 8, 11 + 5 * (t0 + (t1 - t0) * k / 8)
                hit, loc, *_ = bpy.context.scene.ray_cast(dg, Vector((x, y, 9)), Vector((0, 0, -1)))
                if hit: ball(0.016, (loc.x, loc.y - 0.03, loc.z + 0.03), m=L, seg=8)


def far_shore():
    """West Vancouver across the inlet, climbing its hill; Stanley Park's trees where the bridge lands"""
    hill = mat("hill", "#1a1850", rough=0.9, coat=0); ls = [lamp(f"fs{i}", c, k) for i, (c, k) in enumerate((("#ffcf8a", 9), ("#ffe6bd", 6), ("#ffb35c", 9), ("#bcd4ff", 6)))]
    for i in range(16):
        x = -13.5 + i * 0.62; ball(1.0, (x, 10.6, -0.35), (0.75, 1.2, 0.62 + 0.22 * math.sin(i * 1.7)), hill, 24)
    for i in range(330):
        x = rnd.uniform(-12.8, -4.6); t = rnd.random() ** 1.9; ball(0.013, (x, 9.35 + 0.5 * t, 0.05 + 0.46 * t), m=rnd.choice(ls), seg=6)
    fir = mat("park", "#123f45", rough=0.8, coat=0)
    for i in range(150):
        x = rnd.uniform(-6.6, -4.5); y = rnd.uniform(0.6, 3.6); k = rnd.uniform(0.75, 1.35) * (1.0 if x > -5.9 else 0.7)
        cyl(0.13 * k, 0.42 * k, (x, y, 0.21 * k), b=0, m=fir, v=9, r2=0.01)
    box((2.4, 3.6, 0.08), (-5.5, 2.2, 0.0), r=0.02, m=mat("parkland", "#0f2a35", rough=0.9, coat=0))


def bridge(x0=-10.2, x1=-5.4, y=1.2, z=0.62):
    """Lions Gate: two towers, the deck, the main cables with their string of lamps"""
    steel = mat("steel", "#2f6d6a", rough=0.4, coat=0.4, emit=0.10); lampm = lamp("pearl", "#fff1cf", 12); g = lamp("green", "#56ffc0", 2.2)
    a, b = x0 + 1.15, x1 - 1.15
    box((x1 - x0 + 3, 0.10, 0.05), ((x0 + x1) / 2, y, z), r=0.01, m=steel)
    for t in (a, b):
        for sy in (-0.09, 0.09): box((0.075, 0.05, 1.75), (t, y + sy, 0.86), r=0.015, m=steel)
        for zz in (0.98, 1.32, 1.68): box((0.06, 0.20, 0.05), (t, y, zz), r=0.01, m=steel)
        box((0.05, 0.02, 1.6), (t, y - 0.125, 0.9), r=0.005, m=g); ball(0.034, (t, y - 0.1, 1.79), m=lamp("red", "#ff4f64", 14), seg=12)
    def sag(p, q, zp, zq, d, n):
        out = []
        for i in range(n + 1):
            t = i / n; out.append((p + (q - p) * t, y - 0.12, zp + (zq - zp) * t - d * 4 * t * (1 - t)))
        return out
    for pts in (sag(a, b, 1.74, 1.74, 1.0, 26), sag(x0 - 0.6, a, 0.70, 1.74, 0.20, 13), sag(b, x1 + 0.6, 1.74, 0.70, 0.20, 13)):
        tube(pts, 0.010, steel)
        for p in pts[::1]: ball(0.019, p, m=lampm, seg=10); capsule(p, (p[0], p[1], z), 0.0035, steel)
    for i in range(30): ball(0.011, (x0 - 1 + i * (x1 - x0 + 2.5) / 29, y - 0.07, z + 0.05), m=lamp("road", "#ffc06a", 9), seg=8)


def sails(x=-3.35, y=-0.35):
    """Canada Place: a white pier with five sails, lit from inside"""
    pier = mat("pier", "#efeaff", rough=0.4, emit=0.15)
    box((2.0, 0.55, 0.16), (x, y, 0.09), r=0.04, m=pier)
    for i in range(12): box((0.09, 0.02, 0.05), (x - 0.9 + i * 0.163, y - 0.28, 0.10), r=0.005, m=lamp("port", "#ffd79a", 6))
    for i in range(5):
        cx = x - 0.76 + i * 0.38
        c = ["#ff8cc4", "#d79aff", "#a7b4ff", "#8fdcff", "#9ff0df"][i]
        m = mat("sail", c, rough=0.5, coat=0, sss=0, emit=1.15)
        prof = [(0.215 * (1 - t) ** 1.9 + 0.004, 0.17 + 0.62 * t) for t in [k / 14 for k in range(15)]]
        o = lathe(prof, m, 28, (cx, y, 0)); o.scale = (1.0, 0.95, 1.0); capsule((cx, y, 0.78), (cx, y, 0.92), 0.006, pier)


def lookout(x=-1.45, y=2.2):
    """Harbour Centre: the shaft and the round Lookout on it"""
    con = mat("con", "#4a3f8f", rough=0.5, coat=0.3); w = wall(0, 0.8, 0.9, "#1a1546", 2.0, "#efeafc", "#6d8fe0", 9)
    tower(x, y, 0.62, 0.5, 1.55, w); box((0.20, 0.2, 1.1), (x, y, 1.75), r=0.03, m=con)
    lathe(round_profile([(0, 1.98), (0.20, 1.98), (0.40, 2.08), (0.42, 2.18), (0.36, 2.26), (0, 2.30)], 0.03), con, 48, (x, y, 0))
    torus(0.412, 0.022, (x, y, 2.13), m=lamp("ring", "#ffcf6b", 7), seg=48); torus(0.37, 0.010, (x, y, 2.25), m=lamp("ring2", "#ff5fa2", 9), seg=48)
    capsule((x, y, 2.3), (x, y, 2.82), 0.014, con); ball(0.028, (x, y, 2.84), m=lamp("tip", "#ff4f64", 16), seg=12)


def stadium(x=3.55, y=0.7):
    """BC Place: the ring of masts and the lit crown of its roof"""
    lathe(round_profile([(0, 0.0), (1.12, 0.0), (1.16, 0.28), (1.02, 0.40), (0, 0.52)], 0.04), mat("bowl", "#e8e4ff", rough=0.35, emit=0.10), 72, (x, y, 0))
    for zz, c, k in ((0.10, "#31b9ff", 4), (0.19, "#b072ff", 4), (0.28, "#ff5fa2", 5)): torus(1.165, 0.020, (x, y, zz), m=lamp("band" + c, c, k), seg=72)
    mast = mat("mast", "#ffffff", rough=0.4, emit=0.5)
    for i in range(26):
        a = 2 * math.pi * i / 26; p = (x + 1.03 * math.cos(a), y + 1.03 * math.sin(a), 0.38); q = (x + 1.13 * math.cos(a), y + 1.13 * math.sin(a), 0.74); capsule(p, q, 0.011, mast); ball(0.017, q, m=lamp("tipw", "#ffffff", 8), seg=8)


def dome(x=6.35, y=-0.30, r=0.52):
    """Science World: the mirror ball with a lamp at every joint"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=r, location=(x, y, 0.26 + r * 0.82)); o = bpy.context.object
    give(o, mat("facet", "#a9b4ff", rough=0.12, metal=0.85, coat=1, sss=0, emit=0.05))
    L = lamp("joint", "#ffffff", 11); seen = [o.matrix_world @ v.co for v in o.data.vertices]
    for p in seen:
        if p.y < y + 0.1: ball(0.0125, p, m=L, seg=8)
    lathe(round_profile([(0, 0), (0.80, 0), (0.80, 0.20), (0.62, 0.26), (0, 0.27)], 0.03), mat("deck", "#e8e4ff", rough=0.4, emit=0.12), 48, (x, y, 0)); torus(0.80, 0.014, (x, y, 0.21), m=lamp("dk", "#2ed3d9", 7), seg=48)
    for i in range(14): box((0.07, 0.02, 0.09), (x - 0.72 + i * 0.111, y - math.sqrt(max(0, 0.80 ** 2 - (-0.72 + i * 0.111) ** 2)) - 0.005, 0.09), r=0.004, m=lamp("dw", "#ffd79a", 5))


def city():
    #                share of windows lit, how many of them warm, the glass and its glow by night; the frames and the glass by day
    pal = [wall(i, *k, seed=20 + i) for i, k in enumerate([(0.46, 0.8, "#1d1750", 1.5, "#fff8f0", "#2f7fd6"), (0.36, 0.6, "#15204f", 1.4, "#cfeaff", "#1f8fc4"), (0.55, 0.9, "#2a1a5a", 1.35, "#ffa98c", "#3f6fd0"), (0.40, 0.3, "#122a55", 1.5, "#bff0e2", "#158ea6"), (0.30, 0.75, "#2b1550", 1.7, "#ffd79a", "#5a6fd8")])]
    far = [wall(i, *k, seed=40 + i) for i, k in enumerate([(0.42 * 0.8, 0.7, "#2c2a78", 0.62, "#cfe0f8", "#6ea4e2"), (0.34 * 0.8, 0.5, "#2a3480", 0.55, "#c2dcf6", "#64a6dc"), (0.46 * 0.8, 0.8, "#3a2a7c", 0.6, "#ddd8fa", "#7f98e4")])]
    mid = [wall(i, *k, seed=60 + i) for i, k in enumerate([(0.44 * 0.9, 0.75, "#241f64", 0.98, "#e9effe", "#4a92de"), (0.36 * 0.9, 0.5, "#1f2a68", 0.9, "#ffd9c8", "#4fa2d2"), (0.48 * 0.9, 0.85, "#30206a", 0.95, "#e6dcfb", "#6684e0")])]
    neon = [lamp("n" + c, c, 5) for c in ("#ff5fa2", "#31b9ff", "#b072ff", "#2ed3d9", "#ffb82e")]
    busy = [(-4.5, -2.25), (2.3, 4.8), (5.5, 7.2)]           # the shore the landmarks stand on
    def free(x, w): return all(x + w / 2 < a or x - w / 2 > b for a, b in busy)
    def height(x):  # downtown is a hill of glass
        return 0.55 + 1.35 * math.exp(-((x + 0.4) / 2.6) ** 2) + 0.75 * math.exp(-((x - 5.4) / 1.6) ** 2) + 0.55 * math.exp(-((x - 9.5) / 2.0) ** 2)
    for y, lo, hi, step in ((8.2, 0.75, 1.25, 0.50), (5.4, 0.60, 1.10, 0.46), (2.9, 0.42, 0.92, 0.44)):
        x = -5.2 - rnd.random()
        while x < 13.4:
            w = rnd.uniform(0.28, 0.52); h = height(x) * rnd.uniform(lo, hi) + 0.12
            if abs(x + 1.45) > 0.42 or y > 3:
                m = rnd.choice(far if y > 7 else mid if y > 4 else pal); tower(x, y + rnd.uniform(-.5, .5), w, w * rnd.uniform(.8, 1.2), h, m, rot=rnd.uniform(-16, 16))
                if rnd.random() < 0.34: box((w * 0.55, w * 0.5, 0.13), (x, y, h + 0.06), r=0.02, m=mat("cap", "#352a78", rough=0.5))
                if y < 7 and rnd.random() < 0.20: box((w * 1.02, 0.02, 0.03), (x, y - w * 0.62, h - 0.02), r=0.005, m=rnd.choice(neon))
                if rnd.random() < 0.16: capsule((x, y, h), (x, y, h + 0.34), 0.008, mat("ant", "#6a5fb8")); ball(0.022, (x, y, h + 0.35), m=lamp("al", "#ff4f64", 14), seg=8)
            x += w + step * rnd.uniform(0.15, 0.65)
    x = -5.0
    while x < 13.4:                                            # the low houses on the shore
        w = rnd.uniform(0.34, 0.62); h = rnd.uniform(0.22, 0.52) + 0.18 * (x > 8)
        if free(x, w): tower(x, 0.35, w, 0.4, h, rnd.choice(pal), cell=(0.060, 0.072))
        x += w + rnd.uniform(0.03, 0.14)
    box((20, 14, 0.06), (4.4, 7.0, 0.0), r=0.02, m=mat("land", "#141033", rough=0.8, coat=0))
    for i in range(120): ball(0.010, (-5.1 + i * 0.155, -0.02 - 0.05 * (i % 2), 0.06), m=lamp("walk", "#ffc88a", 10), seg=8)
    for i in range(9): # trees along the seawall, with their winter lights
        tx = [-4.75, -2.0, -0.4, 0.35, 1.1, 1.75, 5.0, 7.7, 8.6][i]; k = rnd.uniform(0.7, 1.0)
        for j, (rr, zz) in enumerate(((0.15, 0.12), (0.115, 0.23), (0.075, 0.33))): cyl(rr * k, 0.16 * k, (tx, -0.10, zz * k + 0.03), b=0.008, m=mat("fir", "#1d5b52", rough=0.6), v=20, r2=0.012)
        for j in range(16): a = j * 2.4; hh = j / 16; ball(0.0085, (tx + (0.15 - 0.13 * hh) * k * math.cos(a), -0.10 - abs((0.15 - 0.13 * hh) * k * math.sin(a)) - 0.01, (0.07 + 0.34 * hh) * k + 0.03), m=lamp("fl", rnd.choice(["#ffd36b", "#ff7ab5", "#8fe3ff"]), 12), seg=8)


def water():
    bpy.ops.mesh.primitive_plane_add(size=1, location=(1.5, -2.0, 0.0)); o = bpy.context.object; o.scale = (40, 29, 1)
    m = bpy.data.materials.new("water"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(dict(night="#0a0a26", dusk="#2b1f58", day="#0f64b6")[HOUR]); b.inputs["Roughness"].default_value = 0.09; b.inputs["Specular IOR Level"].default_value = 0.9; b.inputs["IOR"].default_value = 1.6
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (30, 168, 1)
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.6; n.inputs["Detail"].default_value = 3
    bu = nt.nodes.new("ShaderNodeBump"); bu.inputs["Strength"].default_value = 0.20; bu.inputs["Distance"].default_value = 0.05
    nt.links.new(tc.outputs["Object"], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs[0]); nt.links.new(n.outputs[0], bu.inputs["Height"]); nt.links.new(bu.outputs[0], b.inputs["Normal"])
    give(o, m)


def heavens(stops, k):
    """what the water and the glass see over them: (how far up, colour); 0.5 is the horizon"""
    nt = bpy.context.scene.world.node_tree; ramp = next(n for n in nt.nodes if n.type == "VALTORGB").color_ramp
    while len(ramp.elements) > 2: ramp.elements.remove(ramp.elements[-1])
    for e, (at, c) in zip(ramp.elements, (stops[0], stops[-1])): e.position = at; e.color = srgb(c)
    for at, c in stops[1:-1]: ramp.elements.new(at).color = srgb(c)
    nt.nodes["Background"].inputs[1].default_value = k


def draw_city(path, px, samples, hour="night"):
    global HOUR
    HOUR = hour; rnd.seed(1886)
    s = reset()
    s.cycles.max_bounces = 5
    if hour == "night":
        s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
        light("SUN", (-7, -7, 12), (0, 4, 0), 2.3, "#aebcff"); light("AREA", (2, 9.4, 0.4), (2, 14, 1.0), 420, "#ff7ac0", 18, 1.0)   # the moon; the glow the city throws on the mountains
    elif hour == "dusk":
        # the sun is down behind the bridge; the whole sky is still lit
        heavens([(0.0, "#3a2a6a"), (0.5, "#ff9d7c"), (0.60, "#d772a8"), (0.76, "#6b52b4"), (1.0, "#29307e")], 0.95)
        light("SUN", (-15, 1.5, 3.6), (0, 4, 0.4), 3.4, "#ff9058").data.angle = 0.12; light("AREA", (2, 9.4, 0.4), (2, 14, 1.0), 300, "#ff8a8f", 18, 1.0)
    else:
        heavens([(0.0, "#6f8fc0"), (0.5, "#bfe0fb"), (0.60, "#8fc4f4"), (0.78, "#4f97e6"), (1.0, "#2467c8")], 0.74)
        light("SUN", (-13, -9, 10), (0, 4, 0), 5.5, "#ffebca").data.angle = 0.02
    mountains(); far_shore(); city(); bridge(); sails(); lookout(); stadium(); dome(); water(); cam(px)
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03; s.render.filepath = path; bpy.ops.render.render(write_still=True)
