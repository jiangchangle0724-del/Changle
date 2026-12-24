"""纸袋人 (docs/ART.md): whoever did it, in 我从来没有's 谁干的. A paper bag with two eyes in it and nobody's color showing,
drawn in the same place and the same light as the people at a table (guests.py): the page drops it over any of them, and
pulls it off again.

    python bag.py            hero/bag-<look> (640) and thumb/bag-<look> (288), one for each look the eyes have
    python bag.py left       one of them
    python bag.py --draft    small and quick, into scripts/art/out only"""
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from PIL import Image
from kit import *

OUT, ART = os.path.join(HERE, "out"), os.path.join(HERE, "../../public/art/v1")
Z0, Z1 = 0.10, 1.50
#: half as wide and half as deep, at its mouth (on the floor) and at the top
WIDE, DEEP = (0.745, 0.685), (0.63, 0.565)
LOOKS = dict(left=(-1, -0.1), right=(1, -0.1), smug=None, wow=(0, 0.1))


def kraft():
    """brown paper: matte, a few darker fibres in it, a fine grain under the light"""
    m = mat("kraft", "#d8a062", rough=0.78, coat=0.0, sss=0.10, spec=0.25)
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    long = nt.nodes.new("ShaderNodeMapping"); long.inputs["Scale"].default_value = (1.0, 1.0, 0.28)
    fib = nt.nodes.new("ShaderNodeTexNoise"); fib.inputs["Scale"].default_value = 52; fib.inputs["Detail"].default_value = 7
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.30; ramp.color_ramp.elements[0].color = srgb("#cb9255")
    ramp.color_ramp.elements[1].position = 0.62; ramp.color_ramp.elements[1].color = srgb("#dfa968")
    nt.links.new(co.outputs["Object"], long.inputs["Vector"]); nt.links.new(long.outputs["Vector"], fib.inputs["Vector"])
    nt.links.new(fib.outputs["Fac"], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    grain = nt.nodes.new("ShaderNodeTexNoise"); grain.inputs["Scale"].default_value = 90
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.10; bump.inputs["Distance"].default_value = 0.01
    nt.links.new(co.outputs["Object"], grain.inputs["Vector"]); nt.links.new(grain.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def creases(seed=11, n=30):
    """where it has been folded before: planes through it, each a sharp little ridge or valley"""
    rs = random.Random(seed); out = []
    for _ in range(n):
        a, e = rs.uniform(0, math.pi * 2), rs.uniform(-0.9, 0.9)
        d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        out.append((d, rs.uniform(-0.6, 1.3) * 0.8, rs.choice((-1, 1)) * rs.uniform(0.010, 0.026), rs.uniform(0.05, 0.13)))
    return out


def outline(a, b, r, n):
    """n points round a rectangle with its corners rounded, evenly spaced, from the middle of the front"""
    pts = []
    for cx, cy, a0 in ((a - r, -b + r, -90), (a - r, b - r, 0), (-a + r, b - r, 90), (-a + r, -b + r, 180)):
        for i in range(13):
            t = math.radians(a0 + 90 * i / 12); pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    pts = [(0, -b)] + pts + [(0, -b)]
    run = [0.0]
    for p, q in zip(pts, pts[1:]): run.append(run[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    out, k = [], 0
    for i in range(n):
        at = run[-1] * i / n
        while run[k + 1] < at: k += 1
        f = (at - run[k]) / max(1e-9, run[k + 1] - run[k]); out.append((pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f))
    return out


def front(z):
    """how far out the front of it is, at that height"""
    t = (z - Z0) / (Z1 - Z0); return -(DEEP[0] + (DEEP[1] - DEEP[0]) * t)


def bag(m):
    N, M, CAP, TEETH = 336, 110, 26, 28
    folds = creases()
    vs, fs = [], []
    def put(x, y, z, k=1.0):
        p = Vector((x, y, z)); out = Vector((x / 0.75, y / 0.62, 0)); out = out.normalized() if out.length > 1e-6 else Vector((0, 0, 1))
        h = sum(s * math.exp(-abs(d.dot(p) - c) / w) for d, c, s, w in folds)
        # (it hangs a little loose, wider in the middle of each side)
        h += 0.020 * math.sin(3.1 * z + 1.2 * x) + 0.014 * math.cos(4.3 * x - 2.0 * z + y)
        p += out * h * k; vs.append(tuple(p))
    for j in range(M + 1):
        t = j / M
        a, b = WIDE[0] + (WIDE[1] - WIDE[0]) * t, DEEP[0] + (DEEP[1] - DEEP[0]) * t
        ring = outline(a, b, 0.075, N)
        for i, (x, y) in enumerate(ring):
            tooth = abs(((i / N * TEETH) % 1) * 2 - 1)
            z = Z0 + (Z1 - Z0) * t + 0.055 * tooth * max(0, 1 - t / 0.10)
            # the two top corners stand up, as a paper bag's do
            z += 0.085 * t ** 7 * (abs(x) / a) ** 5
            # the sides are folded in along the middle, less and less toward the top
            pinch = 0.10 * (1 - t) ** 1.2 * math.exp(-(y / 0.20) ** 2) * max(0, (abs(x) / a - 0.9) / 0.1)
            put(x * (1 - pinch), y, z, min(1, t * 6))
    for j in range(M):
        for i in range(N): k = (i + 1) % N; fs.append((j * N + i, j * N + k, (j + 1) * N + k, (j + 1) * N + i))
    # its bottom, on top: a flat sheet with a soft edge
    base = M * N
    for s in range(1, CAP + 1):
        f = s / CAP; q = len(vs)
        for i in range(N):
            x, y, z = vs[base + i]; keep = 1 - f
            vs.append((x * keep, y * keep, z + 0.012 * math.sin(math.pi * min(1, f * 5)) - (z - Z1 + 0.012) * (1 - (1 - f) ** 3)))
        for i in range(N): k = (i + 1) % N; p = q - N if s > 1 else base; fs.append((p + i, p + k, q + k, q + i))
    me = bpy.data.meshes.new("bag"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("bag", me); bpy.context.collection.objects.link(o); smooth(o); give(o, m)
    # where the paper is folded over and glued shut
    shape([(-0.36, -0.40), (0.36, -0.40), (0.58, 0.0), (0.36, 0.40), (-0.36, 0.40), (-0.58, 0.0)], 0.016, 0.006, (0.0, 0.02, Z1 + 0.012), (0, 0, 1.5), m)
    return o


def torn(r, seed):
    rs = random.Random(seed); k = [rs.uniform(-0.09, 0.10) for _ in range(15)]
    return [(r * (1 + k[i]) * math.cos(2 * math.pi * i / 15), r * 1.10 * (1 + k[i]) * math.sin(2 * math.pi * i / 15)) for i in range(15)]


def eyes(look):
    dark = mat("dark", "#1d1233", rough=0.9, coat=0, sss=0); edge = mat("edge", "#f0c48c", rough=0.8, coat=0, sss=0.1)
    white = mat("white of it", "#ffffff", rough=0.12, coat=1, sss=0.1, emit=0.22); ink = mat("ink", "ink", rough=0.18, coat=1, sss=0); glint = mat("glint", "white", rough=0.1, emit=1.0)
    for s in (-1, 1):
        x, z = s * 0.265, 0.72; y = front(z) - 0.024
        # a hole torn in the paper: its light edge, and the dark behind
        shape(torn(0.190, 3 + s), 0.016, 0.004, (x, y, z), (90 - 3, 0, 0), edge); shape(torn(0.172, 3 + s), 0.016, 0.003, (x, y - 0.006, z), (90 - 3, 0, 0), dark)
        if look is None:
            tube([(x - 0.105, y - 0.03, z - 0.045), (x, y - 0.035, z + 0.065), (x + 0.105, y - 0.03, z - 0.045)], 0.030, white, bez=True)
            continue
        big = 1.14 if look[0] == 0 else 1.0
        ball(0.125 * big, (x, y - 0.012, z), (1, 0.32, 1.12), white)
        px, pz = x + look[0] * 0.052, z + look[1] * 0.05
        ball(0.066 * (0.82 if look[0] == 0 else 1), (px, y - 0.050, pz), (1, 0.34, 1.14), ink, 40); ball(0.022, (px - 0.022, y - 0.074, pz + 0.030), (1, 0.5, 1), glint, 20)


def marker(look):
    """drawn on it with a marker: a big question mark, and a smile"""
    red = mat("red", "#f0365a", rough=0.55, coat=0.05, sss=0); pen = mat("pen", "#33204a", rough=0.6, coat=0.0, sss=0)
    def line(pts, r, m):
        o = tube([(x, 0, z) for x, z in pts], r, m, bez=True)
        parts = [o] + [b for b in bpy.context.collection.objects if b.type == "MESH" and b.data.name.startswith("Sphere") and b.get("mine") is None and b not in seen]
        for p in parts: seen.add(p)
        return parts
    seen = set(bpy.data.objects)
    q = line([(-0.13, 0.12), (-0.06, 0.235), (0.09, 0.225), (0.135, 0.10), (0.035, -0.005), (0.005, -0.10)], 0.036, red)
    q += [ball(0.045, (0.004, 0, -0.215), m=red, seg=28)]
    g = group(q, (-0.015, front(1.20) - 0.020, 1.20), (-3, 7, 0)); g.scale = (1.0, 0.28, 1.0)
    mouth = [(-0.17, 0.045), (-0.10, -0.035), (0.0, -0.055), (0.10, -0.030), (0.18, 0.055)] if look != LOOKS["wow"] else [(0.072 * math.cos(2 * math.pi * i / 10), 0.066 * math.sin(2 * math.pi * i / 10)) for i in range(11)]
    s = line(mouth, 0.021, pen)
    g = group(s, (0.0, front(0.40) - 0.024, 0.405), (-3, -2, 0)); g.scale = (1.0, 0.28, 1.0)


def scene(look):
    reset(); studio(); bounce(color="#8f86c8")
    bag(kraft()); eyes(look); marker(look)
    camera(27, 2.14, (0, 0, 0.88))


if __name__ == "__main__":
    draft = "--draft" in sys.argv
    names = [a for a in sys.argv[1:] if not a.startswith("--")] or list(LOOKS)
    os.makedirs(OUT, exist_ok=True)
    for n in names:
        scene(LOOKS[n]); png = f"{OUT}/bag-{n}.png"; render(png, 360 if draft else 720, 24 if draft else 72)
        if not draft:
            im = Image.open(png).convert("RGBA")
            for folder, size, q in (("hero", 640, 78), ("thumb", 288, 76)): im.resize((size, size), Image.LANCZOS).save(f"{ART}/{folder}/bag-{n}.webp", "WEBP", quality=q, alpha_quality=84, method=6)
        print("drew bag", n, flush=True)
