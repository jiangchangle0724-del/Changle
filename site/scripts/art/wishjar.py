"""The wish page's jar (site/src/home/wish): one table, one open jar, and the folded paper stars that go in it.

The stars in the jar are alive (drawn by the page, jar/gl.ts), so the picture comes in two parts drawn by the same eye:
    scene   the table, the lid, everything of the jar that is behind the stars
    front   the glass in front of them, see-through
and a third for a phone that can't draw them:
    pile    a jar's worth of stars, lying still
plus one star of each colour for the page's own words (star-lemon ... ).

The numbers in SHAPE are the page's too (jar/shape.ts): change both or the stars fall through the glass."""
from kit import *
import numpy as np
import table as lazy_susan

# ---------------------------------------------------------------- what the page knows too (jar/shape.ts)
#: the jar's inside, a (radius, height) outline from the middle of its floor up to the lip
INSIDE = [(0.0, 0.075), (0.44, 0.075), (0.555, 0.20), (0.555, 0.90), (0.44, 1.10), (0.44, 1.36)]
#: how round those corners are
ROUND = 0.12
WALL = 0.042
#: the eye: 25 degrees up, 6 away from a point 0.668 above the middle of the table; the picture is 3.74 x 2.76 there, and that point is 0.22 above its middle
PITCH, FAR, LOOK, WIDE, TALL, DROP = 25, 6.0, 0.668, 3.74, 2.76, 0.22
COLORS = dict(lemon="#ffe14d", amber="#ffb02e", pink="#ff5fa2", aqua="#35d6e6", lime="#aee83a", violet="#a673ff", coral="#ff6f5e")


def outline(n=360, tip=1.0, valley=0.60, soft=6.0):
    """how far the edge of a five-pointed star is from its middle, every 360/n degrees from a tip, its corners rounded"""
    g = math.pi / 5
    r = np.empty(n)
    for i in range(n):
        a = (2 * math.pi * i / n) % (2 * g); f = min(a, 2 * g - a)
        r[i] = tip * valley * math.sin(g) / (tip * math.sin(f) + valley * math.sin(g - f))
    k = np.exp(-0.5 * ((np.arange(n) - n // 2) / (soft * n / 360)) ** 2); k /= k.sum()
    r = np.real(np.fft.ifft(np.fft.fft(r) * np.fft.fft(np.roll(k, -(n // 2)))))
    return r / r.max()


def paper_star(R=0.2, h=0.40, m=None, turns=180, rings=22):
    """a puffy folded star, a unit star `h` thick each way: as high as it is far from its edge, so a ridge runs out to every tip"""
    edge = outline()
    n = len(edge); a = np.arange(n) * 2 * math.pi / n
    rim = np.stack([edge * np.cos(a), edge * np.sin(a)], 1)
    d = np.roll(rim, -1, 0) - rim; dd = (d * d).sum(1)
    def far(x, y):
        """from a point inside to the edge"""
        t = np.clip(((x - rim[:, 0]) * d[:, 0] + (y - rim[:, 1]) * d[:, 1]) / dd, 0, 1)
        return np.hypot(x - rim[:, 0] - t * d[:, 0], y - rim[:, 1] - t * d[:, 1]).min()
    top = far(0, 0)
    ts = np.sin(np.linspace(0, math.pi / 2, rings)) # closer together near the edge, where it turns under
    vs, fs = [(0, 0, h)], []
    for t in ts[1:]:
        for i in range(turns):
            k = i * n // turns; x, y = t * rim[k]
            s = far(x, y) / top if t < 1 else 0
            vs.append((x, y, h * math.sqrt(max(0, 1 - (1 - min(1, s)) ** 2))))
    for i in range(turns): fs.append((0, 1 + i, 1 + (i + 1) % turns))
    for j in range(rings - 2):
        a0, b0 = 1 + j * turns, 1 + (j + 1) * turns
        for i in range(turns): fs.append((a0 + i, b0 + i, b0 + (i + 1) % turns, a0 + (i + 1) % turns))
    # the other side: the same, and they share the edge
    up = len(vs); last = 1 + (rings - 2) * turns
    under = {}
    for k in range(up):
        if k >= last: under[k] = k
        else: under[k] = len(vs); x, y, z = vs[k]; vs.append((x, y, -z))
    fs += [tuple(under[k] for k in reversed(f)) for f in list(fs)]
    me = bpy.data.meshes.new("star"); me.from_pydata([tuple(R * c for c in v) for v in vs], [], fs); me.update()
    o = bpy.data.objects.new("star", me); bpy.context.collection.objects.link(o); smooth(o)
    s = o.modifiers.new("s", "SMOOTH"); s.factor = 0.5; s.iterations = 3
    if m: give(o, m)
    return o


def paper(col, emit=0.28):
    return mat("paper-" + col, COLORS.get(col, col), rough=0.26, coat=0.9, sss=0.10, emit=emit)


# ---------------------------------------------------------------- the jar
def rounded(pts, r, n=8): return round_profile(pts, r, n)


def walls():
    """the jar's section, closed: up the inside, over a round lip, down the outside, back under the floor"""
    inn = rounded(INSIDE, ROUND)
    out = rounded([(0.0, 0.0), (0.52, 0.0), (0.555 + WALL, 0.15), (0.555 + WALL, 0.915), (0.44 + WALL, 1.115), (0.44 + WALL, 1.36)], ROUND + 0.02)
    lip = [(0.44 + WALL / 2 + 0.056 * math.cos(math.radians(t)), 1.385 + 0.046 * math.sin(math.radians(t))) for t in range(215, -36, -14)]
    return inn + lip + list(reversed(out))


def glass(name="glass"):
    """clear where you look straight at it, bright where it turns away (the light it carries round inside), and glossy all over: the softbox and the two gels"""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    out, mix, clear, shine, add, glow = N("ShaderNodeOutputMaterial"), N("ShaderNodeMixShader"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeBsdfGlossy"), N("ShaderNodeAddShader"), N("ShaderNodeEmission")
    shine.inputs["Roughness"].default_value = 0.04
    w = N("ShaderNodeLayerWeight"); w.inputs["Blend"].default_value = 0.5
    def ramp(stops):
        r = N("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (stops[0][1],) * 3 + (1,); e[1].position, e[1].color = stops[-1][0], (stops[-1][1],) * 3 + (1,)
        for at, v in stops[1:-1]: k = r.color_ramp.elements.new(at); k.color = (v,) * 3 + (1,)
        L(w.outputs["Facing"], r.inputs[0]); return r
    L(ramp([(0, 0.03), (0.6, 0.05), (0.88, 0.16), (1, 0.40)]).outputs[0], mix.inputs[0])
    L(clear.outputs[0], mix.inputs[1]); L(shine.outputs[0], mix.inputs[2])
    glow.inputs["Color"].default_value = srgb("#cdd4ff")
    L(ramp([(0, 0.006), (0.55, 0.012), (0.80, 0.07), (0.93, 0.26), (1, 0.62)]).outputs[0], glow.inputs["Strength"])
    L(mix.outputs[0], add.inputs[0]); L(glow.outputs[0], add.inputs[1]); L(add.outputs[0], out.inputs[0])
    return m


def half(profile, m, front, steps=96):
    """one half of a lathe: the side towards the eye, or the side away"""
    me = bpy.data.meshes.new("half"); n = len(profile); vs, fs = [], []
    a0 = -math.pi if front else 0
    for s in range(steps + 1):
        a = a0 + math.pi * s / steps
        for r, z in profile: vs.append((r * math.cos(a), r * math.sin(a), z))
    for s in range(steps):
        for i in range(n - 1): fs.append((s * n + i, (s + 1) * n + i, (s + 1) * n + i + 1, s * n + i + 1))
    me.from_pydata(vs, [], fs); me.update(); me.validate()
    o = bpy.data.objects.new("half", me); bpy.context.collection.objects.link(o); smooth(o)
    w = o.modifiers.new("weld", "WELD"); w.merge_threshold = 0.0004
    give(o, m)
    return o


def lid(loc, rot):
    with Collect() as c:
        p = mat("lid", "#ff5fa2", rough=0.22, coat=1)
        lathe(round_profile([(0, 0.0), (0.47, 0.0), (0.515, 0.03), (0.515, 0.13), (0.46, 0.185), (0, 0.20)], 0.05), p, 128)
        torus(0.515, 0.014, (0, 0, 0.045), m=mat("lidg", "gold", rough=0.2, metal=0.85, coat=0.5, sss=0))
        o = paper_star(0.26, 0.10, mat("lids", "#ffe3ee", rough=0.25, coat=1)); o.location = (0, 0, 0.19)
    return group(c.objs, loc, rot)


# ---------------------------------------------------------------- the eye and the picture
def eye(px):
    s = bpy.context.scene
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    p = math.radians(PITCH); d = Vector((0, -math.cos(p), math.sin(p)))
    o.location = Vector((0, 0, LOOK)) + d * FAR; o.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * FAR / WIDE; c.shift_y = -DROP / WIDE; s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = round(px * TALL / WIDE); s.render.resolution_percentage = 100


def neutral(c):
    """Khronos PBR Neutral, as the other toys are drawn through"""
    c = np.maximum(c, 0); x = c.min(-1, keepdims=True); off = np.where(x < 0.08, x - 6.25 * x * x, 0.04); c = c - off
    peak = c.max(-1, keepdims=True); start = 0.8 - 0.04; d = 1 - start
    new = 1 - d * d / (peak + d - start); hot = c * new / np.maximum(peak, 1e-6); g = 1 - 1 / (0.15 * (peak - new) + 1)
    return np.where(peak < start, c, hot * (1 - g) + new * g)


def shown(c): c = np.clip(neutral(c), 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - 0.055)


def shoot(png, samples):
    """render, and keep what glass does: a highlight on clear glass is light added, which a plain cut-out loses"""
    from PIL import Image
    s = bpy.context.scene; exr = png[:-4] + ".exr"
    s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"; s.render.image_settings.color_mode = "RGBA"
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.02
    s.render.filepath = exr; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(exr); im.colorspace_settings.name = "Non-Color" if False else im.colorspace_settings.name
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1]
    lin, alpha = a[..., :3], np.clip(a[..., 3:], 0, 1)
    black, white = shown(lin), shown(lin + (1 - alpha))
    al = np.clip(1 - (white - black).mean(-1, keepdims=True), 0, 1); al = np.maximum(al, black.max(-1, keepdims=True)); al[alpha <= 0.0005] = 0
    rgb = np.where(al > 0, black / np.maximum(al, 1e-4), 0)
    Image.fromarray((np.clip(np.concatenate([rgb, al], -1), 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(png)


def room():
    """the studio's softbox and gels, and a lamp behind for the sheen on the lacquer"""
    studio(key=210, rim=330)
    light("AREA", (0, 3.6, 4.4), (0, 0.2, 0), 55, "#cfc2ff", 4.5, 2.2)
    strips()


def strips():
    """two tall lamps only the glass sees: a jar without them looks like a drawing of one"""
    for at, power, w, h, col in (((-3.9, -1.7, 1.05), 150, 0.50, 3.1, "#ffffff"), ((4.0, 0.2, 1.0), 26, 0.30, 2.6, "#cfe6ff")):
        o = light("AREA", at, (0, 0, 0.62), power, col, w, h); o.visible_diffuse = False; o.visible_transmission = False; o.visible_volume_scatter = False


def bulbs(R, n=30):
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n; col = ("#ffffff", "#ff8ec2", "#8fe9ff")[i % 3]
        ball(0.0165, (R * math.cos(a), R * math.sin(a), 0.006), (1, 1, 0.7), mat("blb" + str(i % 3), col, rough=0.3, coat=0.4, emit=2.6), 14)


def table():
    """the lazy Susan the games stand on at home, a little smaller, and what lies on it round the jar"""
    lazy_susan.RD = 1.30; lazy_susan.disc(hub=False)
    gold = mat("ring", "gold", rough=0.25, metal=0.9, coat=0.4, sss=0)
    torus(0.80, 0.006, (0, 0, 0.002), m=gold); torus(1.10, 0.004, (0, 0, 0.002), m=gold); bulbs(1.195)
    # the light the stars give: warm, from the middle of the pile, on the table and the lid
    lamp = light("POINT", (0, 0, 0.42), (0, 0, 0), 10, "#ffbf5e"); lamp.data.shadow_soft_size = 0.42; lamp.visible_glossy = False; lamp.visible_transmission = False
    lid((-0.80, 0.26, 0.02), (0, 3, 24))
    for x, y, k, col, rx, rz in ((-0.42, -0.86, 0.105, "aqua", 6, 20), (0.36, -0.94, 0.085, "lime", -5, 50), (0.62, -0.80, 0.115, "coral", 4, 8)):
        o = paper_star(k, 0.40, paper(col)); o.location = (x, y, k * 0.42); o.rotation_euler = (math.radians(rx), 0, math.radians(rz))


def scene(png, px, samples):
    """everything behind the stars: they are drawn over it"""
    reset(); room(); table(); half(walls(), glass(), False)
    f = half(walls(), glass("glassf"), True); f.visible_camera = False
    eye(px); shoot(png, samples)


def front(png, px, samples):
    """the glass between the stars and the eye, by itself"""
    reset(); room(); half(walls(), glass(), True); eye(px); shoot(png, samples)


def heap(stars):
    """the stars where the page's own physics laid them (tests/support/wish-pile.ts writes the list)"""
    for x, y, z, r, qx, qy, qz, qw, col in stars:
        o = paper_star(r, 0.40, paper(col), turns=90, rings=12); o.location = (x, y, z); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (qw, qx, qy, qz)


def whole(png, px, samples, stars, shot=None):
    """the jar and its stars in one picture: for a phone that can't draw them live, and (with a `shot`) for the picture a shared link shows"""
    reset(); room(); table(); half(walls(), glass(), False); half(walls(), glass("glassf"), True); heap(stars)
    eye(px)
    if shot: shot()
    shoot(png, samples)


def one(png, col, px, samples, tilt=(62, 0, 14)):
    """a single star, a little turned, as it hangs over the page's words"""
    reset(); studio(); bounce(); light("AREA", (0.6, -6.0, 1.6), (0, 0, 0.7), 120, "#ffffff", 4.0)
    o = paper_star(0.86, 0.40, paper(col, 0.15)); o.location = (0, 0, 0.8); o.rotation_euler = [math.radians(a) for a in tilt]
    camera(20, 2.05, (0, 0, 0.80)); render(png, px, samples)
