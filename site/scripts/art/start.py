"""开局's pictures (home/StartSheet.tsx): the two ways to play, and the two ways onto a TV. A first-timer reads these, not the words.

    python start.py [one own cast web] [--draft]     into public/art/v1/start/<name>.webp, about two minutes each on two cores

    one    everybody round one phone          own    everybody with a phone of their own
    cast   this phone's picture on the TV      web    a TV with the site open, and a phone looking at its code

A picture already live never changes in place (phones keep it a year): a new one gets a new name."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from PIL import Image, ImageDraw, ImageFilter
from kit import *
import telly as tele

ART = os.path.join(HERE, "../../public/art/v1")
OUT = os.path.join(HERE, "out")
args = sys.argv[1:]
draft = "--draft" in args
WIDE = 460


# ------------------------------------------------------------------ what is on the screens
def grad(w, h, a, b):
    """a gel's light, brighter at the top"""
    rgb = lambda c: tuple(int(GEL.get(c, c).lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
    a, b = rgb(a), rgb(b); im = Image.new("RGB", (1, h)); im.putdata([tuple(round(a[k] + (b[k] - a[k]) * y / (h - 1)) for k in range(3)) for y in range(h)])
    return im.resize((w, h))


def toy(name): return Image.open(f"{ART}/thumb/{name}.webp").convert("RGBA")
def lay(im, pic, cx, cy, w):
    pic = pic.resize((round(w), round(pic.height * w / pic.width)), Image.LANCZOS); im.paste(pic, (round(cx - pic.width / 2), round(cy - pic.height / 2)), pic)


def code(px, cells=21, seed=5):
    """what looks like a QR code, and is none: three corners and noise"""
    import random
    r = random.Random(seed); im = Image.new("RGB", (cells, cells), "#ffffff"); p = im.load()
    for y in range(cells):
        for x in range(cells):
            if r.random() < 0.48: p[x, y] = (23, 20, 46)
    for ox, oy in ((0, 0), (cells - 7, 0), (0, cells - 7)):
        for y in range(-1, 8):
            for x in range(-1, 8):
                if 0 <= ox + x < cells and 0 <= oy + y < cells:
                    ring = max(abs(x - 3), abs(y - 3)); p[ox + x, oy + y] = (23, 20, 46) if ring in (0, 1, 3) else (255, 255, 255)
    return im.resize((px, px), Image.NEAREST)


def paper(im, box, r): ImageDraw.Draw(im).rounded_rectangle(box, r, fill="#ffffff")
def game(name, a, b, w=390, h=844):
    """one game on a phone: its toy, and a big button under it"""
    im = grad(w, h, a, b); lay(im, toy(name), w / 2, h * 0.40, w * 0.92); d = ImageDraw.Draw(im); d.rounded_rectangle((w * 0.14, h * 0.76, w * 0.86, h * 0.87), h * 0.055, fill="#ffffff"); return im
def table(w=1280, h=720):
    """the table as a TV has it, without a word on it"""
    im = grad(w, h, "#3a1f86", "#1a1040"); d = ImageDraw.Draw(im); cx, cy, rx, ry = w * 0.5, h * 0.60, w * 0.38, h * 0.36
    for k, c in ((1.0, "#ffc24a"), (0.955, "#5a2fb8"), (0.93, "#6f3fd0")): d.ellipse((cx - rx * k, cy - ry * k, cx + rx * k, cy + ry * k), fill=c)
    for n, x, y, s in (("king", 0.5, 0.36, 0.15), ("undercover", 0.71, 0.50, 0.17), ("dice", 0.29, 0.50, 0.17), ("truth", 0.5, 0.74, 0.24)): lay(im, toy(n), w * x, h * y, w * s)
    return im
def site(w=1280, h=720):
    """a browser with changle.ca/tv open: its address, and the code to look at"""
    im = grad(w, h, "#3a1f86", "#1a1040"); d = ImageDraw.Draw(im); d.rectangle((0, 0, w, h * 0.185), fill="#ece9f8")
    for i, c in enumerate(("#ff6b5e", "#ffb82e", "#4be38f")): d.ellipse((w * (0.025 + 0.033 * i), h * 0.068, w * (0.025 + 0.033 * i) + h * 0.05, h * 0.118), fill=c)
    d.rounded_rectangle((w * 0.15, h * 0.03, w * 0.97, h * 0.155), h * 0.0625, fill="#ffffff")
    from PIL import ImageFont
    f = os.path.join(HERE, "../../public/fonts"); face = next((os.path.join(r, n) for r, _, ns in os.walk(f) for n in ns if n.endswith((".ttf", ".otf"))), None)
    d.text((w * 0.185, h * 0.092), "changle.ca/tv", fill="#17142e", font=ImageFont.truetype(face or "DejaVuSans-Bold.ttf", round(h * 0.098)), anchor="lm")
    s = round(h * 0.62); x, y = round(w * 0.5 - s / 2), round(h * 0.265); paper(im, (x - 26, y - 26, x + s + 26, y + s + 26), 34); im.paste(code(s), (x, y)); return im
def looking(w=390, h=844):
    """a phone's camera on that code, four corners round it"""
    im = grad(w, h, "#2c2955", "#0e0c22"); s = round(w * 0.56); x, y = (w - s) // 2, round(h * 0.33); paper(im, (x - 16, y - 16, x + s + 16, y + s + 16), 20); im.paste(code(s), (x, y)); d = ImageDraw.Draw(im)
    a, b, L, t = x - 44, y - 44, s + 88, 62
    for sx in (0, 1):
        for sy in (0, 1):
            px, py = a + sx * L, b + sy * L; d.line([(px + (t if not sx else -t), py), (px, py), (px, py + (t if not sy else -t))], fill="#f5df3b", width=17, joint="curve")
    d.ellipse((w * 0.39, h * 0.80, w * 0.61, h * 0.80 + w * 0.22), fill="#ffffff"); return im


def lit(im, name, r, strength=1.15):
    """a surface that shines with a picture, r of its width round at the corners"""
    big = Image.new("L", (im.width * 2, im.height * 2), 0); ImageDraw.Draw(big).rounded_rectangle((0, 0, big.width - 1, big.height - 1), r * im.width * 2, fill=255)
    im = im.convert("RGBA"); im.putalpha(big.resize(im.size, Image.LANCZOS)); os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, f"start-screen-{name}.png"); im.save(path)
    m = bpy.data.materials.new("lit"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial"); mix = nt.nodes.new("ShaderNodeMixShader"); em = nt.nodes.new("ShaderNodeEmission"); clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(path); tex.extension = "EXTEND"; em.inputs["Strength"].default_value = strength
    nt.links.new(tex.outputs["Color"], em.inputs["Color"]); nt.links.new(tex.outputs["Alpha"], mix.inputs["Fac"]); nt.links.new(clear.outputs[0], mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def screen(w, h, m, y):
    me = bpy.data.meshes.new("screen"); me.from_pydata([(-w / 2, y, -h / 2), (w / 2, y, -h / 2), (w / 2, y, h / 2), (-w / 2, y, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], "uv", p) for i, p in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
    o = bpy.data.objects.new("screen", me); bpy.context.collection.objects.link(o); give(o, m); return o


def phone(im, name, loc, w=0.6, rot=(0, 0, 0), edge="#2c2955"):
    """a phone, standing up and facing the eye before it is turned"""
    h = w * im.height / im.width
    with Collect() as c:
        shape(rrect(w + 0.09, h + 0.09, 0.14 * w + 0.04, 12), 0.10, 0.028, (0, 0.052, 0), (90, 0, 0), mat("phone" + name, edge, rough=0.2, coat=1, sss=0, metal=0.3)); screen(w, h, lit(im, name, 0.12), -0.003)
    return group(c.objs, loc, rot)


# ------------------------------------------------------------------ the pictures
def crowd(look):
    """the same three in the same places: what they hold is all that is different"""
    for x, y, c, turn, (mood, eyes, arms) in ((-1.16, 0.02, "violet", 20, look[0]), (1.16, 0.02, "amber", -20, look[1]), (0, 1.05, "mint", 0, look[2])): dumpling((x, y, 0), 0.98, c, (0, 0, turn), arms=arms, mood=mood, look=eyes)


def one():
    # (it lies on the table between them, its head a little up: everybody looks at the same thing)
    crowd((("happy", (0, 0), "none"), ("wow", (-1.0, -0.9), "none"), ("smile", (0, -1.5), "none")))
    phone(game("truth", "pink", "violet"), "one", (0, -0.86, 0.14), 0.80, (-74, 0, 0), "#fbf8ff")
    camera(30, 3.75, (0, 0.12, 0.42))


def held(im, name, at, w, rot, c, hand):
    phone(im, name, at, w, rot, "#fbf8ff"); ball(0.12, hand, m=mat("skin" + c, c, rough=0.34, coat=0.55, sss=0.22))


def own():
    crowd((("smile", (1.1, -0.9), "none"), ("happy", (0, 0), "none"), ("wow", (0.9, 1.0), "none")))
    held(game("undercover", "periwinkle", "violet"), "a", (-0.44, -0.86, 0.46), 0.42, (-14, 0, -7), "violet", (-0.71, -0.95, 0.30))
    held(game("draw", "cyan", "blue"), "b", (0.44, -0.86, 0.46), 0.42, (-14, 0, 7), "amber", (0.71, -0.95, 0.30))
    held(game("king", "coral", "pink"), "c", (0.74, 0.86, 1.36), 0.42, (-8, 8, -6), "mint", (0.56, 0.78, 1.02))
    camera(30, 3.75, (0, 0.12, 0.50))


def waves(at, turn, n=3, r0=0.20, step=0.17, c="cyan"):
    """what goes through the air from one screen to the other"""
    with Collect() as k:
        for i in range(n): r = r0 + step * i; tube([(r * math.cos(math.radians(t)), 0, r * math.sin(math.radians(t))) for t in range(-42, 43, 7)], 0.040, mat("wave", c, rough=0.25, coat=0.8, emit=0.9))
    return group(k.objs, at, (0, turn, 0))


def set_on(im, name, loc=(0, 0, 0), k=1.0, rot=(0, 0, 0)):
    with Collect() as c:
        tele.telly(); o = screen(tele.W, tele.H, lit(im, name, 0.02), -0.066); o.location.z = tele.Z
    return group([o for o in c.objs if o.parent is None], loc, rot, k)


def cast():
    # (on its side, as it has to be, and with the very picture the TV has)
    set_on(table(), "table", (0.46, 0.35, 0), 1.0, (0, 0, -5))
    phone(table(1280, 640), "cast", (-1.12, -1.15, 0.44), 1.24, (-8, 0, 8), "#fbf8ff")
    waves((-1.12, -1.02, 0.94), -72, 3, 0.17, 0.155)
    camera(9, 4.1, (-0.10, 0, 1.12))


def web():
    set_on(site(), "site", (-0.34, 0.35, 0), 1.0, (0, 0, 4))
    phone(looking(), "looking", (1.34, -1.0, 0.80), 0.74, (-6, 0, -12), "#fbf8ff")
    camera(9, 4.25, (0.12, 0, 1.12))


PICS = dict(one=one, own=own, cast=cast, web=web)
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); os.makedirs(f"{ART}/start", exist_ok=True)
    for n in [a for a in args if a in PICS] or list(PICS):
        reset(); studio(); PICS[n](); bounce(); png = f"{OUT}/start-{n}.png"; render(png, 380 if draft else 1040, 16 if draft else 64)
        im = Image.open(png).convert("RGBA"); x0, y0, x1, y1 = im.getbbox(); pad = round(im.width * 0.008); im = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad))); im.save(png)
        if not draft: im = im.resize((WIDE, round(im.height * WIDE / im.width)), Image.LANCZOS); path = f"{ART}/start/{n}.webp"; im.save(path, "WEBP", quality=80, alpha_quality=84, method=6); print(n, im.size, os.path.getsize(path), flush=True)
        else: print("drew", n, im.size, flush=True)
