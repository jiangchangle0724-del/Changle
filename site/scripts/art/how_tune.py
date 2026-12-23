"""猜歌名's three pictures for its card (看图就会, docs/briefs/design.md) and the one its link carries when somebody
shares it (public/og/name-that-tune.png), in 3D: the game's own screens on a phone, its record player, its people.

    python how_tune.py <shots> [--draft] [1 2 3 og cover] [zh en]

<shots>: what tune_shots.py took of the running game. Into public/art/v1/how/tune-<n>.<lang>.webp, about two minutes
a picture on two cores. A picture that is live is never changed in place (docs/ART.md): give the new one a new name.
The link's picture is kept a day at most and may be. `cover` (only when asked for, and it needs no shots) is the scene
for a post's cover, out/cover-tune.png: ../tune_film/pictures.py puts the words on it."""
import os, random, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFont
from fonts import CJK, UNB
from kit import *
from deck import arm_shape, base_shape, vinyl_shape
from guests import FACE, HATS, SKINS, body, skin
from models import hand_glove, note

SHOTS = sys.argv[1]
args = sys.argv[2:]
draft = "--draft" in args
which = [a for a in args if a in ("1", "2", "3", "og", "cover")] or ["1", "2", "3", "og"]
langs = [a for a in args if a in ("zh", "en")] or ["zh", "en"]
OUT, PUBLIC = os.path.join(HERE, "out"), os.path.join(HERE, "../../public")
W, H = 1080, 454


# ---------------------------------------------------------------- flat pictures on solid things
def pictured(path, glow=1.0, base=0.0):
    """a surface that shows a picture, see-through where the picture is: `glow` of it its own light (a screen that is
    on), `base` of it the room's (a card)"""
    m = bpy.data.materials.new("pic"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader"); clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(path); tex.extension = "EXTEND"
    b = nt.nodes.new("ShaderNodeBsdfPrincipled"); b.inputs["Roughness"].default_value = 0.42; b.inputs["Coat Weight"].default_value = 0.5; b.inputs["Coat Roughness"].default_value = 0.12
    dim = nt.nodes.new("ShaderNodeVectorMath"); dim.operation = "SCALE"; dim.inputs["Scale"].default_value = base
    nt.links.new(tex.outputs["Color"], dim.inputs[0]); nt.links.new(dim.outputs[0], b.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = glow
    nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"]); nt.links.new(clear.outputs[0], mix.inputs[1]); nt.links.new(b.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def sheet(w, h, m):
    """a flat picture standing up, facing the eye (-Y), its middle at the origin"""
    me = bpy.data.meshes.new("sheet"); me.from_pydata([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], "uv", p) for i, p in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
    o = bpy.data.objects.new("sheet", me); bpy.context.collection.objects.link(o); give(o, m); return o


def rounded(path, r, name):
    """a picture with round corners, r of its height"""
    im = Image.open(path).convert("RGBA"); big = Image.new("L", (im.width * 2, im.height * 2), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, big.width - 1, big.height - 1), r * im.height * 2, fill=255)
    im.putalpha(big.resize(im.size, Image.LANCZOS)); out = os.path.join(OUT, f"how-{name}.png"); im.save(out); return out


def phone(path, loc, w=2.6, rot=(0, 0, 0)):
    """a phone on its side"""
    h = w * 390 / 844
    with Collect() as c:
        shape(rrect(w + 0.10, h + 0.10, 0.16 * h, 14), 0.13, 0.035, (0, 0.068, 0), (90, 0, 0), mat("phone", "#3a3470", rough=0.2, coat=1, sss=0, metal=0.45))
        sheet(w, h, pictured(rounded(path, 0.13, "screen"), 1.25)).location = (0, -0.003, 0)
    return group(c.objs, loc, rot)


def wax(loc, k, art, rot=(0, 0, 0)):
    """a record with its label, facing the eye"""
    with Collect() as c:
        vinyl_shape(); im = Image.open(os.path.join(PUBLIC, f"art/v1/label/{art[0]}.webp")).convert("RGBA")
        s = im.width; bg = Image.new("RGBA", (s, s), art[1]); toy = im.resize((round(s * 0.84),) * 2, Image.LANCZOS); bg.alpha_composite(toy, (round(s * 0.08), round(s * 0.08)))
        cut = Image.new("L", (s * 4, s * 4), 0); ImageDraw.Draw(cut).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255); bg.putalpha(cut.resize((s, s), Image.LANCZOS))
        png = os.path.join(OUT, f"how-label-{art[0]}.png"); bg.save(png)
        f = sheet(0.76, 0.76, pictured(png, 0.35, 0.8)); f.rotation_euler = (math.radians(-90), 0, 0); f.location = (0, 0, 0.034)
        ball(0.028, (0, 0, 0.036), (1, 1, 0.3), mat("hole", "#07060f", rough=0.6, coat=0, sss=0), 24)
    return group([group([o for o in c.objs if o.parent is None], (0, 0, 0), (90, 0, 0))], loc, rot, k)


def sleeve(lang, rec, loc, s=1.2, rot=(0, 0, 0), out=0.0, art=None):
    """a record in its sleeve; `out`: how far the record looks out of it (of the sleeve's width)"""
    with Collect() as c:
        shape(rrect(s, s, 0.022 * s, 6), 0.05, 0.010, (0, 0.028, 0), (90, 0, 0), mat("card", "#241c50", rough=0.5, coat=0.3, sss=0))
        sheet(s, s, pictured(rounded(f"{SHOTS}/{lang}/sleeve-{rec}.png", 0.024, f"sleeve-{rec}"), 0.42, 0.72)).location = (0, -0.0015, 0)
        if out: wax((s * out, 0.055, 0), s * 0.478, art)
    return group([o for o in c.objs if o.parent is None], loc, rot)


# ---------------------------------------------------------------- people
ARMS = {
    "none": [],
    "cheer": [((0.55, 0, 0.66), (0.80, -0.02, 0.86), (0.84, -0.02, 1.18)), ((-0.55, 0, 0.66), (-0.80, -0.02, 0.86), (-0.84, -0.02, 1.18))],
    "wave": [((0.55, -0.02, 0.62), (0.82, -0.05, 0.80), (0.88, -0.05, 1.12)), ((-0.55, -0.02, 0.56), (-0.75, -0.08, 0.42), (-0.75, -0.14, 0.28))],
    "left": [((-0.55, -0.02, 0.62), (-0.82, -0.05, 0.80), (-0.88, -0.05, 1.12)), ((0.55, -0.02, 0.56), (0.75, -0.08, 0.42), (0.75, -0.14, 0.28))],
    "out": [((0.55, -0.02, 0.62), (0.84, -0.04, 0.68), (1.06, -0.05, 0.86)), ((-0.55, -0.02, 0.62), (-0.84, -0.04, 0.68), (-1.06, -0.05, 0.86))],
}


def guest(n, hat, loc, k=0.5, yaw=0, arms="none", mood="smile", look=(0, 0), tilt=0):
    with Collect() as c:
        body(SKINS[n]); face(0, -0.50, 0.565, FACE, mood=mood, look=look)
        for o in bpy.data.objects:
            if o.active_material and o.active_material.name.startswith("cheek") and o.parent is None: o.location.x *= 0.85
        ball(0.078, (0, -0.505, 0.935), (1, 0.35, 1), mat("pip", "#ffffff", rough=0.3, coat=1))
        if hat: HATS[hat]()
        for a in ARMS[arms]: tube(list(a), 0.092, skin(SKINS[n]), bez=True)
    return group([o for o in c.objs if o.parent is None], loc, (0, tilt, yaw), k)


def confetti(n, x, y, z, seed=3, s=0.05):
    r = random.Random(seed); cols = ["pink", "cyan", "lemon", "mint", "violet", "tangerine"]
    for i in range(n):
        box((s, s * 0.62, 0.008), (r.uniform(*x), r.uniform(*y), r.uniform(*z)), [r.uniform(0, 180) for _ in range(3)], r=0.003, m=mat("cf" + str(i % 6), cols[i % 6], rough=0.35, coat=0.5, sss=0, emit=0.25), seg=1)


# ---------------------------------------------------------------- the room
def room(rimA="violet", rimB="pink", at=(0, 0, 0.8), pitch=14.0, dist=9.0, lens=62, key=1.0, floor="#130e2c", wall="#2a1c66", left=4.6):
    s = reset(); s.render.film_transparent = False
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0)); give(bpy.context.object, mat("floor", floor, rough=0.22, coat=0.7, sss=0))
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 3.4, 0), rotation=(math.radians(90), 0, 0)); give(bpy.context.object, mat("wall", wall, rough=0.85, coat=0, sss=0))
    light("AREA", (-4.8, 2.2, 3.6), (-3.0, 3.4, 1.4), 170, rimA, 1.2, 2.6); light("AREA", (4.8, 2.2, 3.6), (3.0, 3.4, 1.4), 170, rimB, 1.2, 2.6)
    light("AREA", (-3.0, -5.6, 5.4), (0.2, -0.4, 0.6), 330 * key, "#fff0e0", 2.8); light("AREA", (3.6, -5.0, 3.0), (0.4, -0.4, 0.6), 90 * key, "#cfd6ff", 3.0)
    light("AREA", (-left, 0.6, 2.8), (-0.6, -0.4, 0.6), 200 * (left / 4.6) ** 2, rimA, 1.5, 2.6); light("AREA", (4.6, 0.6, 2.8), (0.6, -0.4, 0.6), 200, rimB, 1.5, 2.6)
    o = camera(pitch, target=at, dist=dist, lens=lens); o.data.sensor_width = 36; return s


# ---------------------------------------------------------------- the pictures
def one(lang):
    """a wall of records, the one that's chosen on its way to the phone in the middle"""
    room("violet", "cyan", at=(0, 0, 0.77), pitch=16, dist=10.4)
    # (the records each language finds first)
    chosen, others = (("hits", "#b072ff"), ("canto", "ktv", "gold", "y2k")) if lang == "zh" else (("en", "#ff8c42"), ("throwback", "kpop", "love", "viral"))
    for rec, (x, y, yaw) in zip(others, ((-2.46, 1.15, 24), (-1.42, 1.55, 12), (1.44, 1.55, -12), (2.48, 1.15, -24))): sleeve(lang, rec, (x, y, 0.66), 1.18, (-7, 0, yaw))
    sleeve(lang, chosen[0], (-0.20, 0.30, 1.20), 1.38, (-4, -5, 5), 0.42, chosen)
    light("AREA", (0, -3.4, 3.6), (0, 0, 1.0), 90, "#ffffff", 1.4)
    phone(f"{SHOTS}/{lang}/play.png", (0, -1.30, 0.33), 1.62, (-48, 0, 0))
    guest(1, "beanie", (-1.36, -1.0, 0), 0.50, 28, "cheer", "happy"); guest(3, "phones", (-2.10, -0.45, 0), 0.50, 32, "left", "smile", (0.8, 0.5))
    guest(2, "bunny", (1.36, -1.0, 0), 0.50, -28, "cheer", "happy"); guest(4, "party", (2.10, -0.45, 0), 0.50, -32, "wave", "smile", (-0.8, 0.5))


def two(lang):
    """the phone in the middle of the table, everyone on their own pad, and a hand on one of them"""
    room("violet", "pink", at=(0.02, 0.0, 0.46), pitch=34, dist=9.1, lens=68, key=1.15)
    w = 3.5; k = w / 844
    phone(f"{SHOTS}/{lang}/play.png", (0, 0, 0.07), w, (-90, 0, 0))
    at = lambda x, y: ((x - 422) * k, (195 - y) * k)                      # where a point of the screen lies on the table
    for i, (n, hat, arms, mood) in enumerate(((0, "shades", "none", "smile"), (1, "party", "cheer", "happy"), (2, "bunny", "none", "wow"))):
        x, y = at((449, 602, 756)[i], 196)
        guest(n, hat, (x, y + (0.16 if i == 1 else 0), 0.09 + (0.44 if i == 1 else 0)), 0.46, 0, arms, mood, ((0.9, 0.9), (0, 0), (-0.9, 0.9))[i], -5 if i == 1 else 0)
    x, y = at(602, 262)
    g = hand_glove("pink"); g.location = (x + 0.07, y - 0.60, 0.36); g.rotation_euler = [math.radians(a) for a in (-104, 180, 7)]; g.scale = (0.55,) * 3
    light("POINT", (x, y + 0.2, 0.30), (0, 0, 0), 10, "mint")
    for col, loc, k, rot in (("pink", (-1.42, 0.30, 0.50), 0.30, (0, -14, 12)), ("cyan", (-0.84, 0.50, 0.72), 0.36, (0, 10, -8)), ("lemon", (-1.74, 0.62, 0.86), 0.28, (0, -6, 10))):
        group([note(col)], loc, rot, k)                                   # (the song)


def three(lang):
    """four titles; the right one, and how much it's worth"""
    room("jade", "violet", at=(0, 0, 0.98), pitch=6, dist=9.4, lens=62)
    for i, (x, z, yaw) in enumerate(((-1.72, 1.36, 10), (-0.12, 1.36, 4), (-1.72, 0.64, 10), (-0.12, 0.62, 4))):
        name = "title-right" if i == 1 else f"title-{i}"
        with Collect() as c:
            w, h = (1.66, 1.66 * 92 / 340) if i == 1 else (1.48, 1.48 * 92 / 340)
            shape(rrect(w - 0.01, h - 0.01, 0.215 * h, 12), 0.10, 0.03, (0, 0.056, 0), (90, 0, 0), mat("slab", "#2fbf74" if i == 1 else "#2a2352", rough=0.3, coat=0.9, sss=0))
            sheet(w, h, pictured(f"{SHOTS}/{lang}/{name}.png", 0.9 if i == 1 else 0.62, 0.3)).location = (0, -0.002, 0)
        group([o for o in c.objs if o.parent is None], (x, -0.55 if i == 1 else 0, z), (0, 0, yaw))
    guest(1, "party", (1.72, -0.5, -0.05), 0.92, -10, "cheer", "happy")
    text("+3", 0.62, 0.07, (0.90, -1.0, 1.80), (90, 0, -8), mat("gold", "gold", rough=0.2, metal=0.55, coat=1, sss=0, emit=0.25), UNB, 0.022)
    confetti(46, (-2.6, 2.6), (0.2, 1.6), (0.9, 2.3), 5, 0.062)


def og():
    """everyone dancing on the record while it turns"""
    room("violet", "pink", at=(-0.72, 0.0, 0.46), pitch=24, dist=11.8, lens=60, wall="#2b1c6a", floor="#1a1242", key=1.1, left=7.5)
    bpy.data.materials["floor"].node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.42
    K, mid = 1.62, (1.08, 0.0, 0.17)
    with Collect() as c:
        base_shape(); wax((0, 0, 0.012), 1, ("hits", "#b072ff"), (-90, 0, 0))
        with Collect() as a: arm_shape()
        group([o for o in a.objs if o.parent is None], (0.98, 0.98, 0.05), (0, 0, -31), 0.86)
    group([o for o in c.objs if o.parent is None], mid, (0, 0, 0), K)
    bulb = bpy.data.materials["bulb"].node_tree.nodes["Principled BSDF"]; bulb.inputs["Emission Color"].default_value = srgb("#d9b8ff"); bulb.inputs["Emission Strength"].default_value = 5.0
    on = lambda deg, r: (mid[0] + r * K * math.cos(math.radians(deg)), mid[1] + r * K * math.sin(math.radians(deg)), mid[2] + 0.05)
    for deg, r, n, hat, up, yaw, arms, mood, tilt in ((134, 0.78, 3, "phones", 0.34, 10, "cheer", "happy", 6), (42, 0.80, 4, "bow", 0.40, -10, "cheer", "wow", -5), (198, 0.70, 0, "shades", 0.0, 18, "left", "smile", 8), (-18, 0.72, 1, "cat", 0.0, -16, "cheer", "happy", -7), (268, 0.62, 2, "bunny", 0.14, 0, "cheer", "happy", 5)):
        x, y, z = on(deg, r); guest(n, hat, (x, y, z + up), 0.64, yaw, arms, mood, tilt=tilt)
    for col, loc, k, rot in (("pink", (-0.98, 0.4, 1.18), 0.46, (0, -12, 10)), ("cyan", (2.50, 0.9, 1.52), 0.40, (0, 14, -12)), ("lemon", (-0.30, 1.2, 1.56), 0.34, (0, 8, 4))):
        o = note(col); group([o], loc, rot, k)


def cover():
    """everyone dancing on the record while it turns"""
    room("violet", "pink", at=(0.0, 0.0, 1.38), pitch=27, dist=10.7, lens=62, wall="#2b1c6a", floor="#1a1242", key=1.15, left=7.5)
    bpy.data.materials["floor"].node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.42
    K, mid = 1.72, (0.0, 0.0, 0.17)
    with Collect() as c:
        base_shape(); wax((0, 0, 0.012), 1, ("hits", "#b072ff"), (-90, 0, 0))
        with Collect() as a: arm_shape()
        group([o for o in a.objs if o.parent is None], (0.98, 0.98, 0.05), (0, 0, -31), 0.86)
    group([o for o in c.objs if o.parent is None], mid, (0, 0, 0), K)
    bulb = bpy.data.materials["bulb"].node_tree.nodes["Principled BSDF"]; bulb.inputs["Emission Color"].default_value = srgb("#d9b8ff"); bulb.inputs["Emission Strength"].default_value = 5.0
    on = lambda deg, r: (mid[0] + r * K * math.cos(math.radians(deg)), mid[1] + r * K * math.sin(math.radians(deg)), mid[2] + 0.05)
    for deg, r, n, hat, up, yaw, arms, mood, tilt in ((128, 0.80, 3, "phones", 0.30, 12, "cheer", "happy", 6), (52, 0.80, 4, "party", 0.44, -12, "cheer", "wow", -5), (196, 0.74, 0, "shades", 0.0, 18, "left", "smile", 8), (-16, 0.76, 1, "cat", 0.04, -16, "cheer", "happy", -7), (268, 0.60, 2, "party", 0.20, 0, "cheer", "happy", 5)):
        x, y, z = on(deg, r); guest(n, hat, (x, y, z + up), 0.76, yaw, arms, mood, tilt=tilt)
    for col, loc, k, rot in (("pink", (-1.70, 0.6, 2.16), 0.48, (0, -12, 10)), ("cyan", (1.74, 0.9, 2.26), 0.44, (0, 14, -12)), ("lemon", (0.10, 1.4, 2.42), 0.36, (0, 8, 4))):
        o = note(col); group([o], loc, rot, k)
    confetti(70, (-2.5, 2.5), (-0.8, 1.8), (0.8, 3.0), 11, 0.075)


def lettered(png):
    """the link's picture, with the game's name on it"""
    im = Image.open(png).convert("RGB").resize((1200, 630), Image.LANCZOS)
    dim = Image.linear_gradient("L").rotate(-90).resize((620, 630)).point(lambda v: round(v * 0.62)); im.paste("#0e0a26", (0, 0), dim)      # (darker behind the words)
    d = ImageDraw.Draw(im)
    big, small, tiny = ImageFont.truetype(CJK, 138, index=2), ImageFont.truetype(UNB, 37), ImageFont.truetype(UNB, 24)
    d.text((66, 196), "猜歌名", font=big, fill="#ffffff", anchor="lt"); d.text((70, 356), "Name That Tune", font=small, fill="#d9a8ff", anchor="lt"); d.text((70, 540), "changle.ca", font=tiny, fill="#b9aee0", anchor="lt")
    return im


# ---------------------------------------------------------------- go
def shoot(name, size, samples=96):
    s = bpy.context.scene; k = 0.5 if draft else 1
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = round(size[0] * k), round(size[1] * k), 100
    s.cycles.samples = 24 if draft else samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.03
    s.render.image_settings.color_mode = "RGB"; s.render.filepath = os.path.join(OUT, name + ".png"); bpy.ops.render.render(write_still=True); return s.render.filepath


os.makedirs(OUT, exist_ok=True); os.makedirs(os.path.join(PUBLIC, "art/v1/how"), exist_ok=True)
if "og" in which:
    og(); im = lettered(shoot("og-tune", (1200, 630), 128)); im.save(os.path.join(OUT, "og-tune-lettered.png"))
    # (256 colours, scattered where one runs into the next: a quarter of the size, and no steps to see)
    if not draft: im.quantize(palette=im.quantize(256, method=Image.Quantize.MEDIANCUT), dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(PUBLIC, "og/name-that-tune.png"), optimize=True)
    print("drew the link's picture", flush=True)
if "cover" in which: cover(); print(shoot("cover-tune", (1080, 1440), 80), flush=True)
for n in which:
    if n in ("og", "cover"): continue
    for lang in langs:
        t = time.time(); {"1": one, "2": two, "3": three}[n](lang); png = shoot(f"how-tune-{n}.{lang}", (W, H))
        if not draft: Image.open(png).convert("RGB").save(os.path.join(PUBLIC, f"art/v1/how/tune-{n}.{lang}.webp"), "WEBP", quality=82, method=6)
        print("drew", n, lang, round(time.time() - t), "s", flush=True)
