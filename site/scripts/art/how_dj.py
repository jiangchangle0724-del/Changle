"""打碟's three pictures for its card (看图就会, docs/briefs/design.md): the game's own pages on a TV and phones in a dark room.

    python how_dj.py <shots> [--draft] [1 2 3] [zh en]

<shots>: a folder with zh/ and en/, each with tv-idle, tv-song, tv-toss, phone-songs, phone-vibe and cover .png
(taken of the running game). Into public/art/v1/how/dj-<n>.<lang>.webp; about two minutes a picture on two cores."""
import os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw
from kit import *
from models import note
from party import PARTY

SHOTS = sys.argv[1]
args = sys.argv[2:]
draft = "--draft" in args
which = [int(a) for a in args if a.isdigit()] or [1, 2, 3]
langs = [a for a in args if a in ("zh", "en")] or ["zh", "en"]
OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1/how")
W, H = 1080, 454


def rounded(path, r, crop=None, name=None):
    """a picture with round corners, r of its width"""
    im = Image.open(path).convert("RGBA")
    if crop: im = im.crop(crop)
    big = Image.new("L", (im.width * 2, im.height * 2), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, big.width - 1, big.height - 1), r * im.width * 2, fill=255)
    im.putalpha(big.resize(im.size, Image.LANCZOS))
    out = os.path.join(OUT, f"how-{name or os.path.basename(path)[:-4]}.png"); im.save(out); return out


def lit(path, strength=1.18):
    """a surface that shines with a picture: a screen that is on"""
    m = bpy.data.materials.new("lit"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader"); em = nt.nodes.new("ShaderNodeEmission"); clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(path); tex.extension = "EXTEND"
    em.inputs["Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], em.inputs["Color"]); nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    nt.links.new(clear.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def screen(w, h, m, y):
    """a flat picture standing up, facing the camera"""
    me = bpy.data.meshes.new("screen"); me.from_pydata([(-w / 2, y, -h / 2), (w / 2, y, -h / 2), (w / 2, y, h / 2), (-w / 2, y, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], "uv", p) for i, p in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
    o = bpy.data.objects.new("screen", me); bpy.context.collection.objects.link(o); give(o, m); return o


def tv(path, loc, w=3.3, yaw=0.0):
    h = w * 9 / 16
    with Collect() as c:
        box((w + 0.10, 0.09, h + 0.10), (0, 0.05, 0), r=0.045, m=mat("tv", "#0b0918", rough=0.28, coat=1, sss=0))
        screen(w, h, lit(rounded(path, 0.008, name="tv")), 0.0)
    return group(c.objs, loc, (0, 0, yaw))


def phone(path, loc, w=0.8, rot=(0, 0, 0), edge="#2c2955"):
    h = w * 844 / 390
    with Collect() as c:
        shape(rrect(w + 0.075, h + 0.075, 0.135 * w + 0.03, 12), 0.085, 0.022, (0, 0.045, 0), (90, 0, 0), mat("phone", edge, rough=0.22, coat=1, sss=0, metal=0.35))
        screen(w, h, lit(rounded(path, 0.115, name=os.path.basename(path)[:-4])), -0.0025)
    return group(c.objs, loc, rot)


def tile(path, loc, s=0.4, rot=(0, 0, 0), strength=1.18):
    """a song's cover, by itself in the air"""
    with Collect() as c:
        shape(rrect(s + 0.03, s + 0.03, 0.18 * s, 8), 0.05, 0.014, (0, 0.028, 0), (90, 0, 0), mat("tile", "#f5f4fd", rough=0.3, coat=1))
        screen(s, s, lit(rounded(path, 0.16, name="cover"), strength), -0.0025)
    return group(c.objs, loc, rot)


def thrown(name, loc, k, rot=(0, 0, 0)):
    with Collect() as c: PARTY[name][0]()
    inner = group([o for o in c.objs if o.parent is None], (0, 0, -0.75))
    return group([inner], loc, rot, k)


def room(rimA="pink", rimB="cyan"):
    s = reset(); s.render.film_transparent = False
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); give(bpy.context.object, mat("floor", "#120e2a", rough=0.24, coat=0.6, sss=0))
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 2.4, 0), rotation=(math.radians(90), 0, 0)); give(bpy.context.object, mat("wall", "#241a55", rough=0.8, coat=0, sss=0))
    light("AREA", (-4.6, 1.7, 3.4), (-3.2, 2.4, 1.2), 150, rimA, 1.2, 2.4)
    light("AREA", (4.8, 1.7, 3.2), (3.2, 2.4, 1.1), 150, rimB, 1.2, 2.4)
    light("AREA", (-2.6, -5.2, 5.0), (0.8, -1.2, 0.8), 230, "#fff0e0", 2.6)
    light("AREA", (4.4, -3.0, 3.0), (1.0, -1.0, 0.7), 110, rimB, 1.6, 2.4)
    light("AREA", (-4.4, -1.6, 2.6), (-1.0, -1.0, 0.7), 110, rimA, 1.6, 2.4)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    c.lens = 58; c.sensor_width = 36; o.location = (0, -8.2, 1.42)
    o.rotation_euler = (Vector((0, 0, 1.12)) - Vector(o.location)).to_track_quat("-Z", "Y").to_euler()
    c.dof.use_dof = True; c.dof.focus_distance = 7.2; c.dof.aperture_fstop = 5.6
    s.camera = o; return s


def halo(x, color, z=1.2, power=260):
    """the light a TV throws on the wall behind it"""
    light("AREA", (x, 1.0, z), (x, 2.4, z), power, color, 3.0, 1.5)


def trail(pts, color, r=0.02, power=2.2):
    """a streak of light: nothing at its start, full where the thing it follows is now"""
    n = len(pts); tube(pts, r, mat("trail", color, rough=0.4, coat=0, sss=0, emit=power), bez=True, radii=[0.02 + 0.98 * (i / (n - 1)) ** 1.4 for i in range(n)])


def scan(lang):
    """a phone's camera on the TV's code: what everyone does first"""
    im = Image.open(f"{SHOTS}/{lang}/tv-idle.png").convert("RGB")
    k = im.width / 1600
    side = 500 * k; cx, cy = 702 * k, 364 * k                       # the record's middle on the TV
    v = Image.new("RGB", (780, 1688), "#0e0c22"); z = 780 / side
    part = im.resize((round(im.width * z), round(im.height * z)), Image.LANCZOS)
    v.paste(part, (round(390 - cx * z), round(700 - cy * z)))
    q, L, t = 322, 110, 20; x0, y0, x1, y1 = 390 - q, 700 - q, 390 + q, 700 + q
    dim = Image.new("L", v.size, 130); ImageDraw.Draw(dim).rounded_rectangle((x0, y0, x1, y1), 50, fill=0)      # (darker round what it looks at)
    v.paste("#07040c", (0, 0), dim)
    d = ImageDraw.Draw(v, "RGBA"); a = (255, 184, 46, 255)
    for x, y, sx, sy in ((x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)):
        d.line([(x + sx * L, y), (x + sx * 40, y)], a, t); d.line([(x, y + sy * 40), (x, y + sy * L)], a, t)
        c = (x + sx * 40, y + sy * 40); start = {(1, 1): 180, (-1, 1): 270, (1, -1): 90, (-1, -1): 0}[(sx, sy)]
        d.arc((c[0] - 40 - t / 2, c[1] - 40 - t / 2, c[0] + 40 + t / 2, c[1] + 40 + t / 2), start, start + 90, a, t)
        for px_, py_ in ((x + sx * L, y), (x, y + sy * L)): d.ellipse((px_ - t / 2, py_ - t / 2, px_ + t / 2, py_ + t / 2), fill=a)
    out = os.path.join(OUT, f"how-scan-{lang}.png"); v.save(out); return out


def tapped(lang):
    """the phone's songs, a finger on the first"""
    im = Image.open(f"{SHOTS}/{lang}/phone-songs.png").convert("RGBA"); over = Image.new("RGBA", im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(over)
    d.rounded_rectangle((20, 520, 760, 652), 36, fill=(255, 255, 255, 34))
    for r, fill, line in ((92, (255, 255, 255, 26), 5), (54, (255, 255, 255, 120), 0)): d.ellipse((470 - r, 586 - r, 470 + r, 586 + r), fill=fill, outline=(255, 255, 255, 190) if line else None, width=line)
    out = os.path.join(OUT, f"how-tapped-{lang}.png"); Image.alpha_composite(im, over).save(out); return out


def one(lang):
    """the TV asks, phones scan"""
    room("tangerine", "violet"); halo(-0.9, "tangerine")
    tv(f"{SHOTS}/{lang}/tv-idle.png", (-0.93, 0.5, 1.14), 3.2, yaw=3)
    phone(scan(lang), (1.02, -1.5, 0.86), 0.90, (-5, 5, -10))
    light("AREA", (2.6, -4.6, 2.6), (1.9, -1.0, 0.6), 60, "#ffffff", 1.4)
    dumpling((1.88, -1.0, 0.30), 0.58, arms="wave", mood="happy", rot=(0, 0, -14))


def two(lang):
    """a tap on a phone, the song on the TV"""
    room("blue", "lemon"); halo(0.95, "blue")
    tv(f"{SHOTS}/{lang}/tv-song.png", (0.95, 0.5, 1.14), 3.2, yaw=-3)
    phone(tapped(lang), (-1.40, -1.5, 0.72), 0.98, (-5, -5, 12))
    cov = f"{SHOTS}/{lang}/cover.png"
    trail([(-1.31, -1.66, 1.06), (-1.02, -1.70, 1.20), (-0.66, -1.62, 1.44), (-0.10, -1.3, 1.60), (0.34, -0.9, 1.50)], "lemon")
    tile(cov, (-0.72, -1.78, 1.40), 0.27, (0, -16, 10)); tile(cov, (0.42, -1.05, 1.46), 0.50, (0, 8, 4))


def three(lang):
    """faces flicked off a phone onto the TV"""
    room("pink", "cyan"); halo(0.95, "violet")
    tv(f"{SHOTS}/{lang}/tv-toss.png", (0.95, 0.5, 1.14), 3.2, yaw=-3)
    phone(f"{SHOTS}/{lang}/phone-vibe.png", (-1.40, -1.5, 0.72), 0.98, (-5, -5, 12))
    start = (-1.42, -1.66, 1.10)
    for name, to, k, tilt, col, up in (("fire", (-0.64, -1.7, 1.50), 0.38, -14, "tangerine", 1.48), ("heart", (0.24, -1.2, 1.56), 0.27, 12, "pink", 1.62), ("rose", (1.16, -0.7, 1.62), 0.22, 20, "coral", 1.90)):
        trail([start, ((start[0] + to[0]) / 2 - 0.05, (start[1] + to[1]) / 2 + 0.1, up), (to[0], to[1] + 0.14, to[2])], col, 0.016); thrown(name, to, k, (0, tilt, 0))


os.makedirs(OUT, exist_ok=True); os.makedirs(ART, exist_ok=True)
for n in which:
    for lang in langs:
        t = time.time(); (one, two, three)[n - 1](lang)
        s = bpy.context.scene; k = 0.5 if draft else 1
        s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = round(W * k), round(H * k), 100
        s.cycles.samples = 24 if draft else 96; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03
        s.render.image_settings.color_mode = "RGB"
        s.render.filepath = os.path.join(OUT, f"how-dj-{n}.{lang}.png"); bpy.ops.render.render(write_still=True)
        if not draft: Image.open(s.render.filepath).convert("RGB").save(os.path.join(ART, f"dj-{n}.{lang}.webp"), "WEBP", quality=82, method=6)
        print("drew", n, lang, round(time.time() - t), "s", flush=True)
