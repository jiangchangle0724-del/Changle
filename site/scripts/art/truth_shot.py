"""真心话大冒险's stage for a question card kept as a picture (src/games/truthPicture.ts): the lazy Susan with its
bulbs lit, the card standing on it, the bottle lying along the card's top edge with its mouth at whoever it
picked. The card itself is left blank and lights the table in its own color: the phone draws the words, the
person and the code over this picture, so everything here has to stay where PLACE says.

    python truth_shot.py             both kinds, into public/art/v1/truth/shot-{truth,dare}.webp
    python truth_shot.py dare        one of them
    python truth_shot.py --draft     small and quick, into scripts/art/out/shot only

Besides what the other pictures need, rsvg-convert (librsvg2-bin) has to be here, for the table's gold lines.
A picture already live never changes in place (docs/ART.md)."""
import os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import inlay as gold_lines
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from kit import *
from table import RD, disc

OUT, ART = os.path.join(HERE, "out", "shot"), os.path.join(HERE, "../../public/art/v1/truth")
W, H = 1080, 1440
# in the picture's pixels: the card's box and how round it is (the same numbers are in src/games/truthPicture.ts)
PLACE = dict(x=90, y=250, w=900, h=670, r=54)
PX = 380                 # pixels to a unit, where the card stands
D = 8.0                  # the eye's distance from the card
EYE = 1.16               # ...and how high it is over the table
BIG = 1.26               # the table, next to the site's own
LOOK = {
    "truth": dict(card="cyan", a="violet", b="cyan", glow="#1d3f8f", haze="#3a2a86"),
    "dare": dict(card="amber", a="pink", b="amber", glow="#5c3024", haze="#43236e"),
}
at = lambda x, y: ((x - W / 2) / PX, (PLACE["y"] + PLACE["h"] - y) / PX)


def backdrop(kind, path, px=1024):
    """the room behind: dark, the light of the two gels in it, and lamps far away, out of focus"""
    look = LOOK[kind]; rng = random.Random(8 if kind == "truth" else 21)
    rgb = lambda h: np.array([int(GEL.get(h, h).lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)], float)
    y, x = np.mgrid[0:px, 0:px] / px
    im = np.zeros((px, px, 3)) + rgb("#0e0c22")
    for cx, cy, r, c, k in ((0.5, 0.46, 0.34, look["glow"], 0.85), (0.22, 0.30, 0.30, look["haze"], 0.75), (0.80, 0.34, 0.28, look["haze"], 0.6)):
        g = np.exp(-(((x - cx) / r) ** 2 + ((y - cy) / r) ** 2))[..., None]
        im = im * (1 - g * k) + rgb(c) * g * k
    pic = Image.fromarray(np.clip(im, 0, 255).astype("uint8")).convert("RGB")
    lamps = Image.new("RGB", (px * 2, px * 2)); d = ImageDraw.Draw(lamps)
    for _ in range(46):
        # (a ring of them, off the middle where the card stands)
        a = rng.uniform(0, 2 * math.pi); far = rng.uniform(0.16, 0.36); cx, cy = 0.5 + far * math.cos(a) * 0.95, 0.40 + far * math.sin(a) * 0.62
        r = rng.uniform(0.008, 0.026) * px * 2; c = rgb(rng.choice([look["a"], look["b"], "#fff1c9", look["a"], "violet"])) * rng.uniform(0.16, 0.52)
        spot = Image.new("RGB", lamps.size); ImageDraw.Draw(spot).ellipse([cx * px * 2 - r, cy * px * 2 - r, cx * px * 2 + r, cy * px * 2 + r], fill=tuple(int(v) for v in c), outline=tuple(int(min(255, v * 1.5)) for v in c), width=3)
        lamps = Image.fromarray(np.minimum(255, np.asarray(lamps, int) + np.asarray(spot, int)).astype("uint8"))
    lamps = lamps.filter(ImageFilter.GaussianBlur(3)).resize((px, px), Image.LANCZOS)
    Image.fromarray(np.minimum(255, np.asarray(pic, int) + np.asarray(lamps, int)).astype("uint8")).save(path)


def picture_mat(name, path, strength, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); im = nt.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(path); em = nt.nodes.new("ShaderNodeEmission"); em.inputs[1].default_value = strength
    nt.links.new(im.outputs[0], em.inputs[0])
    if not alpha: nt.links.new(em.outputs[0], out.inputs[0]); return m
    mix = nt.nodes.new("ShaderNodeMixShader"); clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    nt.links.new(im.outputs[1], mix.inputs[0]); nt.links.new(clear.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0]); return m


def flat(size, loc, rot, m):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=[math.radians(a) for a in rot]); o = bpy.context.object; o.scale = (*size, 1); give(o, m); return o


def table():
    with Collect() as c:
        disc(hub=False)
        lines = os.path.join(OUT, "inlay.png")
        if not os.path.exists(lines):
            gold_lines.inlay(OUT); subprocess.run(["rsvg-convert", "-w", "3000", "-h", "3000", "-o", lines, os.path.join(OUT, "inlay.svg")], check=True)
        flat((2 * RD, 2 * RD), (0, 0, 0.002), (0, 0, 0), picture_mat("lines", lines, 0.62, alpha=True))
        colors = [mat("bulb" + str(i), col, rough=0.2, coat=0, sss=0, emit=e) for i, (col, e) in enumerate((("#ff8dbf", 9), ("#fff1c9", 8), ("#7fdcff", 9)))]
        for i in range(35):
            a = 2 * math.pi * i / 35 + 0.05
            ball(0.024, (1.315 * math.sin(a), 1.315 * math.cos(a), 0.016), (1, 1, 0.8), colors[i % 3], 24)
    group(c.objs, scale=BIG)


def bottle(k=0.66):
    """green glass with something left in it, and the label it has on the table; lying along the card's top, its mouth to the left"""
    green = mat("green", "#1fd38a", rough=0.03, coat=1.0, sss=0, trans=1.0, ior=1.45, spec=0.7)
    inner = mat("wine", "#ffcf6b", rough=0.02, coat=0, sss=0, trans=1.0, ior=1.33)
    outline = [(0, 0), (0.30, 0), (0.31, 0.10), (0.31, 0.98), (0.235, 1.18), (0.115, 1.36), (0.105, 1.70), (0.13, 1.70), (0.13, 1.78), (0.085, 1.78), (0.08, 1.38), (0.205, 1.16), (0.28, 0.96), (0.28, 0.06), (0, 0.05)]
    with Collect() as c:
        lathe(round_profile(outline, 0.05), green, 160)
        lathe([(0.3135, 0.30), (0.319, 0.31), (0.319, 0.84), (0.3135, 0.85)], mat("label", "#ff5fa2", rough=0.45, coat=0.3))
        lathe([(0.3195, 0.345), (0.3215, 0.35), (0.3215, 0.365), (0.3195, 0.37)], mat("stripe", "#fff8f0", rough=0.4)); lathe([(0.3195, 0.775), (0.3215, 0.78), (0.3215, 0.795), (0.3195, 0.80)], mat("stripe2", "#fff8f0", rough=0.4))
        shape(star(0.155, 0.070), 0.012, 0.004, (0, -0.322, 0.575), (90, 90, 0), mat("st", "#fff8f0", rough=0.6, coat=0.1, emit=0.35))
    top = PLACE["h"] / PX; right = at(956, 0)[0]
    g = group(c.objs, (right, 0.02, top + 0.31 * k), (0, 0, 0), k)
    # on its side, its mouth to the left and a little to us
    g.rotation_euler = (Matrix.Rotation(math.radians(7), 4, "Z") @ Matrix.Rotation(math.radians(-90), 4, "Y")).to_euler()
    return g


def scene(kind, draft):
    look = LOOK[kind]; s = reset(); s.render.film_transparent = False
    room = os.path.join(OUT, f"room-{kind}.png"); backdrop(kind, room)
    x0, z1 = at(PLACE["x"], PLACE["y"]); w, h = PLACE["w"] / PX, PLACE["h"] / PX
    flat((9, 9), (0, 3.2, 0.9), (90, 0, 0), picture_mat("room", room, 1.0))
    table(); bottle()
    # the card: only its light counts, the phone draws over it
    shape(rrect(w - 0.02, h - 0.02, PLACE["r"] / PX), 0.05, 0.01, (0, 0.03, h / 2), (90, 0, 0), mat("card", look["card"], rough=0.5, coat=0.2, sss=0, emit=1.5))
    light("AREA", (-3.4, -3.8, 5.0), (0, 0, 0.8), 210, "#fff4e6", 2.4)
    light("AREA", (-3.6, 2.4, 2.8), (0, 0, 1.2), 330, look["a"], 1.4, 3.0)
    light("AREA", (3.8, 2.2, 2.8), (0, 0, 1.2), 330, look["b"], 1.4, 3.0)
    light("AREA", (0.6, -0.4, 5.2), (0.4, 0, 1.8), 110, "#ffffff", 2.0, 0.5)
    c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); bpy.context.collection.objects.link(o)
    o.location = (0, -D, EYE); o.rotation_euler = (math.radians(90), 0, 0)
    wide = W / PX; c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; c.lens = 36 * D / wide
    c.shift_y = (at(0, H / 2)[1] - EYE) / wide; s.camera = o
    s.render.resolution_x, s.render.resolution_y = W, H; s.render.resolution_percentage = 45 if draft else 100
    s.cycles.samples = 24 if draft else 160; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.05 if draft else 0.015
    s.render.image_settings.color_mode = "RGB"
    png = os.path.join(OUT, f"{kind}{'-draft' if draft else ''}.png"); s.render.filepath = png; bpy.ops.render.render(write_still=True); return png


def glow(png):
    """what shines spills over a little: the lamps round the table, the lit thread under it, the glint on the glass"""
    im = Image.open(png).convert("RGB"); k = im.width / W
    x0, y0, x1, y1 = (round(v * k) for v in (PLACE["x"], PLACE["y"], PLACE["x"] + PLACE["w"], PLACE["y"] + PLACE["h"]))
    a = np.asarray(im, np.float32) / 255; lit = np.clip((a.max(-1, keepdims=True) - 0.72) / 0.28, 0, 1) ** 1.5 * a
    # (not the card: the phone draws that one over)
    lit[y0:y1, x0:x1] = 0
    spill = np.zeros_like(a)
    for r, w in ((5, 0.55), (18, 0.55), (52, 0.7)):
        soft = Image.fromarray((np.clip(lit, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r * k)); spill += np.asarray(soft, np.float32) / 255 * w
    return Image.fromarray((np.clip(1 - (1 - a) * (1 - np.clip(spill, 0, 1)), 0, 1) * 255).astype("uint8"))


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]; draft = "--draft" in sys.argv
    os.makedirs(OUT, exist_ok=True)
    for kind in args or LOOK:
        t = time.time(); png = scene(kind, draft); print("drew", kind, round(time.time() - t), "s", flush=True)
        pic = glow(png)
        pic.save(os.path.join(OUT, f"{kind}-draft-lit.png")) if draft else pic.save(os.path.join(ART, f"shot-{kind}.webp"), quality=90, method=6)
