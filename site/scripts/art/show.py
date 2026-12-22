"""神回复's own stage (site/src/party/punchline/show): the two comedians nobody can put a name to, the hook that
pulls the loser off, the golden mic, the big words, the curtain. Same toys, same light as the rest (kit.py).
A comedian is a white speech bubble: on any answer's color it reads, and nobody can tell who wrote it.
Each is drawn alone; SHOW says how (make, frame, pixels, saved width)."""
from kit import *
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fonts import CJK, UNB
from models import INK, sd_box, sd_cap, sdf_mesh, smax, smin
from pathops import LineCap, LineJoin, Path
import numpy as np

FACES = {}

SKIN = lambda: mat("bubble", "#fbf8ff", rough=0.26, coat=0.9, sss=0.16)
GLOVE = lambda: mat("glove", "#ffffff", rough=0.32, coat=0.6, sss=0.2)


def little_mic(at, lean=(0, 0, 0), k=1.0):
    """a stage mic: `at` is where the hand holds it"""
    with Collect() as c:
        cyl(0.052, 0.46, (0, 0, 0), b=0.02, m=mat("mh", "ink", rough=0.25, coat=1), r2=0.064)
        torus(0.078, 0.022, (0, 0, 0.25), m=mat("mr", "amber", rough=0.2, coat=1), seg=48)
        ball(0.135, (0, 0, 0.36), m=mat("mg", "#8f8ab4", rough=0.42, metal=0.55, coat=0.4))
        w = mat("mw", "#f0edff", rough=0.25, metal=0.5, coat=0.6)
        for i in range(1, 6):
            z = -0.138 + 0.276 * i / 6; torus(math.sqrt(max(0.0004, 0.138 ** 2 - z * z)), 0.0075, (0, 0, 0.36 + z), m=w, seg=40)
        for i in range(6): torus(0.138, 0.0075, (0, 0, 0.36), (90, 0, 30 * i), w, 40)
    return group(c.objs, at, lean, k)


def open_mouth(at, k=1.0, wide=1.0):
    """a laughing mouth, tongue and all (the game's own toy has it)"""
    ink = INK()
    mo = lambda X, Y, Z: smax(smax(np.hypot(X / wide, Z - 0.10) - 0.30, Z - 0.06, 0.05), np.abs(Y) - 0.05, 0.03)
    a = sdf_mesh(mo, (-0.42, -0.12, -0.3), (0.42, 0.12, 0.2), 80, ink)
    b = sdf_mesh(lambda X, Y, Z: smax(smax(np.hypot(X, Z + 0.20) - 0.16, np.hypot(X, Z - 0.10) - 0.27, 0.03), np.abs(Y) - 0.05, 0.03), (-0.4, -0.12, -0.4), (0.4, 0.12, 0.2), 70, mat("tng", "#ff5c8d", rough=0.3, coat=0.8), (0, -0.02, 0))
    return group([a, b], at, (0, 0, 0), k)


def eyes(at, mood, k=1.0, look=(0, 0)):
    x0, y, z = at; ink = INK(); cheek = mat("cheek", "#ff9cc5", rough=0.5, coat=0.2)
    lx, lz = look[0] * 0.05 * k, look[1] * 0.05 * k
    for s in (-1, 1):
        ex, ez = x0 + s * 0.27 * k + lx, z + lz
        if mood in ("open", "wow"):
            r = (0.098 if mood == "open" else 0.125) * k
            ball(r, (ex, y, ez), (1, 0.45, 1.2), ink)
            ball(0.036 * k, (ex - 0.03 * k + lx * 0.4, y - 0.042 * k, ez + 0.05 * k), (1, 0.6, 1), mat("glint", "white", rough=0.1, emit=0.6))
        elif mood == "arch": tube([(ex - 0.12 * k, y, ez - 0.04 * k), (ex, y - 0.012, ez + 0.075 * k), (ex + 0.12 * k, y, ez - 0.04 * k)], 0.032 * k, ink, bez=True)
        elif mood == "squeeze": tube([(ex + s * 0.10 * k, y, ez + 0.09 * k), (ex - s * 0.07 * k, y - 0.012, ez), (ex + s * 0.10 * k, y, ez - 0.09 * k)], 0.030 * k, ink)
        ball(0.115 * k, (x0 + s * 0.47 * k + lx * 0.4, y + 0.02 * k, z - 0.18 * k), (1.15, 0.28, 0.66), cheek)


def comedian(side=-1, pose="idle"):
    """a speech bubble with arms, legs and a mic. `side`: which way its tail points (-1: A, on the left)"""
    s = side; skin, glove = SKIN(), GLOVE(); F = -0.33
    with Collect() as c:
        def f(X, Y, Z):
            d = sd_box(X, Y, Z, (0, 0, 1.04), (0.72, 0.31, 0.56), 0.29)
            return smin(d, sd_cap(X, Y, Z, (s * 0.36, 0.02, 0.62), (s * 0.70, 0.02, 0.24), 0.17, 0.035), 0.12)
        sdf_mesh(f, (-1.0, -0.5, 0.1), (1.0, 0.5, 1.75), 130, skin)
        for k in (-1, 1):  # legs and shoes
            tube([(k * 0.20 - s * 0.06, -0.02, 0.60), (k * 0.23 - s * 0.06, -0.05, 0.34), (k * 0.24 - s * 0.06, -0.06, 0.14)], 0.072, skin, bez=True)
            ball(0.15, (k * 0.25 - s * 0.06, -0.14, 0.085), (0.95, 1.35, 0.62), mat("shoe", "amber", rough=0.22, coat=1))
        if s < 0:  # A: a bow tie
            m = mat("tie", "#ff3f8e", rough=0.24, coat=1)
            for k in (-1, 1): shape([(0, 0.03), (k * 0.20, 0.13), (k * 0.23, 0), (k * 0.20, -0.13), (0, -0.03)][::k], 0.09, 0.03, (0, F - 0.03, 0.56), (90, 0, 0), m)
            ball(0.062, (0, F - 0.07, 0.56), (1, 0.8, 1.05), m, 24)
        else:  # B: a small hat, on one side
            h = mat("hat", "ink", rough=0.28, coat=0.9, sss=0)
            with Collect() as t:
                lathe(round_profile([(0, 0), (0.34, 0), (0.35, 0.03), (0.225, 0.055), (0.205, 0.34), (0, 0.35)], 0.025), h, 96); torus(0.222, 0.036, (0, 0, 0.085), m=mat("band", "amber", rough=0.25, coat=1), seg=64)
            group(t.objs, (0.30, -0.02, 1.545), (4, 15, 0), 0.92)
        z = 1.20; hold = -s  # the hand with the mic is on the inside, away from the tail
        arm = lambda *p: tube([(x * 1.0, y, q) for x, y, q in p], 0.066, skin, bez=True)
        hand = lambda x, y, q: ball(0.115, (x, y, q), (1, 0.95, 1.05), glove, 32)
        look = (hold * 0.0, 0)
        if pose in ("idle", "talk"):
            up = pose == "talk"
            arm((hold * 0.66, -0.06, 0.90), (hold * 0.96, -0.40, 0.62), (hold * 0.56, -0.66, 0.56)); hand(hold * 0.56, -0.68, 0.56)
            little_mic((hold * 0.55, -0.72, 0.58), (-6, -hold * 34, 0), 1.0)
            if up:
                arm((s * 0.66, -0.02, 1.04), (s * 0.94, -0.10, 1.06), (s * 1.10, -0.16, 1.34)); hand(s * 1.11, -0.17, 1.38)
                eyes((0, F, z + 0.10), "open", 1.0, (hold * 0.5, 0.2)); open_mouth((0, F + 0.02, 0.96), 0.86)
            else:
                arm((s * 0.66, -0.02, 0.98), (s * 1.00, -0.06, 0.86), (s * 0.74, -0.22, 0.66)); hand(s * 0.74, -0.24, 0.66)
                eyes((0, F, z + 0.04), "open", 1.0, (hold * 0.6, 0)); m0 = 0.13
                tube([(m0 * math.cos(math.radians(a)), F - 0.005, 1.03 + 0.10 * math.sin(math.radians(a))) for a in range(200, 341, 14)], 0.028, INK())
        elif pose == "wow":
            for k in (-1, 1): arm((k * 0.66, 0, 1.06), (k * 0.96, -0.04, 1.16), (k * 0.98, -0.08, 1.50)); hand(k * 0.98, -0.09, 1.55)
            little_mic((hold * 0.98, -0.12, 1.58), (0, hold * 14, 0), 0.95)
            eyes((0, F, z + 0.06), "wow", 1.0); ball(0.105, (0, F, 0.93), (0.9, 0.35, 1.25), INK())
        elif pose == "win":
            for k in (-1, 1): arm((k * 0.66, 0, 1.06), (k * 0.98, -0.04, 1.20), (k * 1.04, -0.08, 1.62)); hand(k * 1.04, -0.09, 1.67)
            little_mic((hold * 1.04, -0.12, 1.70), (0, hold * 18, 0), 0.95)
            eyes((0, F, z + 0.10), "arch", 1.08); open_mouth((0, F + 0.02, 0.97), 0.96, 1.05)
        else:  # lose
            arm((hold * 0.66, -0.04, 0.96), (hold * 0.92, -0.10, 0.78), (hold * 0.86, -0.16, 0.50)); hand(hold * 0.86, -0.17, 0.46)
            arm((s * 0.66, -0.04, 0.96), (s * 0.95, -0.10, 0.84), (s * 0.98, -0.16, 0.58)); hand(s * 0.98, -0.17, 0.54)
            little_mic((hold * 0.60, -0.46, 0.08), (0, hold * 82, 14), 0.95)
            eyes((0, F, z + 0.04), "squeeze", 1.0)
            tube([(-0.17, F - 0.005, 0.90), (-0.085, F - 0.012, 0.965), (0, F - 0.012, 0.915), (0.085, F - 0.012, 0.965), (0.17, F - 0.005, 0.90)], 0.028, INK(), bez=True)
            t = mat("tear", "#37bdff", rough=0.06, coat=1.0, sss=0.05, emit=0.18)
            for k, (x, q, r) in enumerate(((-0.86, 1.50, 0.075), (0.90, 1.62, 0.06), (-0.70, 1.76, 0.05))): ball(r, (x, -0.25, q), (0.85, 0.7, 1.3), t, 24)
    lean = {"talk": -s * 4, "win": s * 3, "lose": s * 9, "wow": 0, "idle": -s * 2}[pose]
    g = group(c.objs, (0, 0.05, 0.02)); g.rotation_euler = (math.radians(-4), math.radians(lean), math.radians(-s * 9)); return g


def swept(path, r, k=9.0, colors=("#ff2f55", "#fffdfb"), around=48):
    """a rod along `path`, striped like a stick of rock"""
    P = [Vector(p) for p in path]; n = len(P); vs, fs, ids = [], [], []
    up = Vector((0, 1, 0)); L = 0; run = [0]
    for i in range(1, n): L += (P[i] - P[i - 1]).length; run.append(L)
    for i in range(n):
        t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); a = up.cross(t).normalized(); b = t.cross(a)
        for j in range(around): w = 2 * math.pi * j / around; vs.append(P[i] + (a * math.cos(w) + b * math.sin(w)) * r)
    for i in range(n - 1):
        for j in range(around):
            q = (j + 1) % around; fs.append((i * around + j, i * around + q, (i + 1) * around + q, (i + 1) * around + j))
            ids.append(int(math.floor((run[i] * k / 2 + j / around) * 2)) % 2)
    me = bpy.data.meshes.new("rod"); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
    o = bpy.data.objects.new("rod", me); bpy.context.collection.objects.link(o); smooth(o)
    for h in colors: me.materials.append(mat("rod" + h, h, rough=0.16, coat=1.0, sss=0.08))
    for p, m in zip(me.polygons, ids): p.material_index = m
    for e in (0, -1): ball(r * 0.999, P[e], m=me.materials[0], seg=48)
    return o


def hook():
    """the stage hook: it comes in from the right and takes the loser off by the middle"""
    R, r = 0.46, 0.105; pts = [(4.6 - 0.02 * i, 0, 0) for i in range(231)]
    pts += [(R * math.cos(math.radians(a)) * 0 + (-R * math.sin(math.radians(a))), 0, -R + R * math.cos(math.radians(a))) for a in range(2, 205, 2)]
    swept(pts, r, 2.6)


def gold(name="goldm", rough=0.2): return mat(name, "#ffbf3a", rough=rough, metal=0.55, coat=1.0, sss=0, emit=0.10)


def golden_mic():
    """金话筒: what the night's sharpest wit takes home"""
    g = gold()
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.62, 0), (0.62, 0.20), (0.50, 0.24), (0, 0.24)], 0.04), mat("base", "#2a1a5e", rough=0.22, coat=1, sss=0), 128)
        torus(0.545, 0.030, (0, 0, 0.235), m=g); box((0.62, 0.05, 0.13), (0, -0.60, 0.11), (0, 0, 0), 0.02, g, 4)
        lathe(round_profile([(0, 0.24), (0.20, 0.24), (0.17, 0.30), (0.115, 0.36), (0.13, 0.46), (0.225, 1.26), (0.255, 1.33), (0.255, 1.39), (0, 1.39)], 0.03), g, 128)
        torus(0.285, 0.062, (0, 0, 1.44), m=mat("ring", "#ff5fa2", rough=0.2, coat=1)); ball(0.37, (0, 0, 1.74), m=gold("goldin", 0.42)); G = gold("goldw", 0.16); R = 0.378
        for k in range(1, 9): z = -R + 2 * R * k / 9; torus(math.sqrt(R * R - z * z), 0.0155, (0, 0, 1.74 + z), m=G, seg=64)
        for k in range(9): torus(R, 0.0155, (0, 0, 1.74), (90, 0, 20 * k), G, 72)
        torus(R + 0.004, 0.036, (0, 0, 1.74), m=G)
        shape(star(0.15, 0.072), 0.06, 0.02, (0, -0.225, 0.92), (84, 0, 0), mat("st", "white", rough=0.2, coat=1, emit=0.25))
    group(c.objs, (0, 0, 0), (0, 0, -14), 0.92)


def crown(n=5, A=200):
    """for the best answer of the last round: it sits on whoever wrote it"""
    g = gold(); vs, fs = [], []; tip = lambda w: 0.36 + 0.52 * abs(2 * ((w * n / (2 * math.pi)) % 1) - 1) ** 1.1; wide = lambda z: 0.60 + 0.20 * z
    for i in range(A):
        w = 2 * math.pi * i / A
        for z in (0, tip(w)): vs.append((wide(z) * math.cos(w), wide(z) * math.sin(w), z))
    for i in range(A): j = (i + 1) % A; fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    me = bpy.data.meshes.new("crown"); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new("crown", me); bpy.context.collection.objects.link(o); give(o, g)
    m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = 0.075; m.offset = 0
    m = o.modifiers.new("b", "BEVEL"); m.width = 0.03; m.segments = 5; m.limit_method = "ANGLE"
    smooth(o, 40)
    for z, r in ((0.03, 0.062), (0.24, 0.036)): torus(wide(z) + 0.02, r, (0, 0, z), m=g)
    for k in range(n):
        w = 2 * math.pi * k / n; z = tip(w) + 0.05; ball(0.085, (wide(z) * math.cos(w), wide(z) * math.sin(w), z), m=mat("pearl", "#fff7ff", rough=0.12, coat=1))
        v = w + math.pi / n
        for q, c in ((w, "pink"), (v, "cyan")): ball(0.062, (0.665 * math.cos(q), 0.665 * math.sin(q), 0.135), m=mat("gem" + c, c, rough=0.08, coat=1, emit=0.15))


def outline(face, ch, size, number=0):
    """a letter's outline as a path, `size` to the em, its middle on x = 0 and its feet near y = 0; and how wide it is"""
    key = (face, number)
    if key not in FACES: FACES[key] = TTFont(face, fontNumber=number)
    f = FACES[key]; gs = f.getGlyphSet(); k = size / f["head"].unitsPerEm; g = gs[f.getBestCmap()[ord(ch)]]; p = Path(); g.draw(p.getPen(glyphSet=gs)); p.simplify()
    x0, y0, x1, y1 = p.bounds; q = Path(); p.draw(TransformPen(q.getPen(), (k, 0, 0, k, -k * (x0 + x1) / 2, 0))); return q, k * (x1 - x0)


def grown_path(p, by):
    """the same outline, fatter all round, with round corners and nothing left hollow"""
    q = Path(p); q.stroke(2 * by, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4); q.convertConicsToQuads(); u = Path(p); q.draw(u.getPen()); u.simplify(); u.convertConicsToQuads(); return u


def rings(p, n=9):
    """a path's outlines as rows of points"""
    out, row, at = [], [], (0, 0)
    def upto(q): row.append(q)
    for verb, pts in p.segments:
        if verb == "moveTo": row, at = [pts[0]], pts[0]
        elif verb == "lineTo": upto(pts[0]); at = pts[0]
        elif verb == "qCurveTo":
            if pts[-1] is None:  # a ring that is all curve (an O): it starts halfway between two of its handles
                at = tuple((pts[-2][k] + pts[0][k]) / 2 for k in (0, 1)); pts = (*pts[:-1], at); row = [at]
            for i in range(len(pts) - 1):
                c = pts[i]; e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                for j in range(1, n + 1): t = j / n; upto(tuple((1 - t) ** 2 * at[k] + 2 * t * (1 - t) * c[k] + t * t * e[k] for k in (0, 1)))
                at = e
        elif verb == "curveTo":
            a, b, e = pts
            for j in range(1, n + 1): t = j / n; upto(tuple((1 - t) ** 3 * at[k] + 3 * t * (1 - t) ** 2 * a[k] + 3 * t * t * (1 - t) * b[k] + t ** 3 * e[k] for k in (0, 1)))
            at = e
        elif verb in ("closePath", "endPath") and len(row) > 2: out.append([q for i, q in enumerate(row) if math.dist(q, row[i - 1]) > 1e-4])
    return out


def words(s, face, size, gap=0.0, wave=0.05, fill="lemon", outer="white", number=0, edge=0.062, back=0.128, tip=3.2):
    """big fat letters, each a little out of line, on one white edge on one dark backing"""
    lit = mat("wf", fill, rough=0.12, coat=1.0, sss=0.05, emit=0.16); white, dark = mat("we", outer, rough=0.22, coat=0.9, emit=0.30), mat("wb", "#2b0a45", rough=0.55, coat=0.12, sss=0, spec=0.2)
    made = []; x = 0
    for ch in s:
        if ch == " ": x += size * 0.30; continue
        p, w = outline(face, ch, size, number); made.append((p, x + w / 2)); x += w + gap
    whole = Path(); objs = []
    for i, (p, cx) in enumerate(made):
        t = math.radians(-tip if i % 2 else tip); c, z = math.cos(t), math.sin(t); q = Path(); p.draw(TransformPen(q.getPen(), (c, z, -z, c, cx - (x - gap) / 2, wave * (1 if i % 2 else -1)))); q.draw(whole.getPen())
        first, *more = rings(q); objs.append(shape(first, 0.20, 0.022, (0, 0, 0), (0, 0, 0), lit, more))
    whole.simplify(); big = lambda r: abs(sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))) / 2 > size * size * 0.03
    for m, by, d, z in ((dark, edge, 0.10, -0.10), (white, back, 0.16, -0.22)):
        for r in rings(grown_path(whole, by)):
            # (only the outside: a hole in the backing would show the stage through the letters)
            if big(r) and sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))) * OUTER(rings(grown_path(whole, by))) > 0: objs.append(shape(blunt(r), d, 0.022, (0, 0, z), (0, 0, 0), m))
    group(objs, (0, 0, 0.5), (90, 0, 0))


def blunt(r):
    """without the needles: where an outline doubles back on itself, a bevel would shoot out"""
    for _ in range(6):
        keep = [q for i, q in enumerate(r) if (Vector(q) - Vector(r[i - 1])).angle(Vector(r[(i + 1) % len(r)]) - Vector(q), 0) < math.radians(100)]
        if len(keep) == len(r): break
        r = keep
    return r


def OUTER(rs):
    """which way round the outsides run: the biggest ring's"""
    areas = [sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))) for r in rs]; return math.copysign(1, max(areas, key=abs))


def curtain(png, w=640, h=1280, samples=48, folds=5):
    """one width of velvet that joins up with itself, hem and all: a page lays it side by side"""
    s = reset(); W, H = 2.0, 4.0; nx, nz = 640, 220
    xs = np.linspace(0, W, nx + 1); zs = np.linspace(0, H, nz + 1); tau = 2 * math.pi / W
    vs = []
    for z in zs:
        q = z / H; deep = 0.150 + 0.035 * (1 - q)
        for x in xs:
            f = folds * tau * x + 0.45 * math.sin(tau * x + 0.6 * q); y = deep * (math.sin(f) + 0.18 * math.sin(2 * f + 0.9)) + 0.022 * math.sin(3 * tau * x + 1.4 + 1.2 * q)
            vs.append((x - W / 2, y, z))
    fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]
    me = bpy.data.meshes.new("velvet"); me.from_pydata(vs, [], fs); me.update(); v = mat("velvet", "#a50f6e", rough=0.62, coat=0.0, sss=0.0, spec=0.35)
    b = v.node_tree.nodes["Principled BSDF"]; b.inputs["Sheen Weight"].default_value = 0.9; b.inputs["Sheen Roughness"].default_value = 0.35; b.inputs["Sheen Tint"].default_value = srgb("#ff9be0")
    me.materials.append(v); g = gold("hem", 0.3); me.materials.append(g)
    for p in me.polygons: p.material_index = 1 if 0.13 < p.center.z < 0.24 else 0
    for k in (-1, 0, 1):
        o = bpy.data.objects.new("velvet", me); bpy.context.collection.objects.link(o); o.location.x = k * W; smooth(o)
    # lamps that look the same all the way along it: no two widths may differ
    for rot, e, c in (((58, 0, 38), 3.4, "#fff0f6"), ((74, 0, -62), 1.5, "#ff7ad0")):
        l = bpy.data.lights.new("sun", "SUN"); l.energy = e; l.color = srgb(c)[:3]; l.angle = 0.35; o = bpy.data.objects.new("sun", l); o.rotation_euler = [math.radians(a) for a in rot]; bpy.context.collection.objects.link(o)
    camera(0, H, (0, 0, H / 2)); s.render.film_transparent = False; s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = 100
    s.cycles.samples = samples; s.render.filepath = png; bpy.ops.render.render(write_still=True)


POSES = ("idle", "talk", "wow", "win", "lose")
# (feet on the bottom edge in every pose: a page stands them on a line)
FRAME = dict(pitch=6, ortho=2.5, target=(0, 0, 1.19))
SHOW = {f"{n}-{p}": ((lambda s=s, p=p: comedian(s, p)), FRAME, 640, 420) for n, s in (("a", -1), ("b", 1)) for p in POSES}
SHOW["mic"] = (golden_mic, dict(pitch=10, ortho=2.5, target=(0, 0, 1.05)), 760, 560)
SHOW["crown"] = (crown, dict(pitch=16, ortho=2.0, target=(0, 0, 0.44), yaw=10), 480, 240)
SHOW["hook"] = (hook, dict(pitch=4, ortho=5.5, target=(2.1, 0, -0.36)), 1200, 1000)
def big(make, ortho, px=1200, small=1000): return (make, dict(pitch=-4, ortho=ortho, target=(0, 0, 0.86)), px, small)
SHOW["word-zh"] = big(lambda: words("神回复！", CJK, 1.0, 0.07, number=2), 4.3)
SHOW["word-en"] = big(lambda: words("PUNCHLINE!", UNB, 0.8, 0.05, 0.03), 7.2, 1300, 1080)
# (each round's name; the gold is kept for the moment above)
for k, zh, en in ((1, "第1轮", "ROUND 1"), (2, "第2轮", "ROUND 2"), (3, "最后一击", "LAST WORD")):
    SHOW[f"round-{k}-zh"] = big(lambda zh=zh: words(zh, CJK, 1.0, 0.07, 0.035, "white", "orchid", 2), 1.16 * len(zh) + 0.5, 1000, 760)
    SHOW[f"round-{k}-en"] = big(lambda en=en: words(en, UNB, 0.8, 0.05, 0.02, "white", "orchid"), 0.74 * len(en) + 0.4, 1200, 900)
SHOW["vs"] = big(lambda: words("VS", UNB, 1.0, -0.04, 0.06, "#ffa800", "white", edge=0.075, back=0.15, tip=6), 2.6, 560, 320)
