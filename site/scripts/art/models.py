"""One function per toy. Units: a toy is about 2 wide and 1.6 tall, stands on z = 0 and faces -Y."""
from kit import *
from fonts import BRUSH, CJK, SERIF, UNB
import numpy as np
from skimage.measure import marching_cubes

# ---------------------------------------------------------------- soft clay shapes from distance fields
def sdf_mesh(f, lo, hi, n=110, m=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    lo, hi = np.array(lo, float), np.array(hi, float); step = (hi - lo).max() / n
    ax = [np.arange(lo[i], hi[i] + step, step) for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing="ij")
    v = f(X, Y, Z).astype(np.float32)
    verts, faces, _, _ = marching_cubes(v, 0.0, spacing=(step,) * 3)
    verts += lo
    me = bpy.data.meshes.new("sdf"); me.from_pydata(verts.tolist(), [], faces[:, ::-1].tolist()); me.update()
    o = bpy.data.objects.new("sdf", me); bpy.context.collection.objects.link(o); smooth(o)
    s = o.modifiers.new("s", "SMOOTH"); s.factor = 0.5; s.iterations = 4
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
    if m: give(o, m)
    return o
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def sd_cap(X, Y, Z, a, b, r, r2=None):
    a, b = np.array(a, float), np.array(b, float); ba = b - a
    pa = np.stack([X - a[0], Y - a[1], Z - a[2]], -1); h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    d = np.linalg.norm(pa - h[..., None] * ba, axis=-1); return d - (r if r2 is None else r + (r2 - r) * h)
def sd_box(X, Y, Z, c, s, r):
    q = [np.abs(P - ci) - (si - r) for P, ci, si in zip((X, Y, Z), c, s)]
    return np.sqrt(sum(np.maximum(k, 0) ** 2 for k in q)) + np.minimum(np.maximum.reduce(q), 0) - r
def sd_ell(X, Y, Z, c, s):
    k0 = np.sqrt(((X - c[0]) / s[0]) ** 2 + ((Y - c[1]) / s[1]) ** 2 + ((Z - c[2]) / s[2]) ** 2)
    k1 = np.sqrt(((X - c[0]) / s[0] ** 2) ** 2 + ((Y - c[1]) / s[1] ** 2) ** 2 + ((Z - c[2]) / s[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

W = lambda: mat("w", "#fbfaff", rough=0.24, coat=0.85, sss=0.14)
INK = lambda: mat("ink", "ink", rough=0.3, coat=0.9, sss=0)

# ---------------------------------------------------------------- the games
def truth():
    glass = mat("glass", "#12a46b", rough=0.08, coat=1.0, sss=0, trans=0.35, ior=1.45)
    prof = round_profile([(0, 0), (0.30, 0), (0.31, 0.10), (0.31, 0.98), (0.235, 1.18), (0.115, 1.36), (0.105, 1.70), (0.13, 1.70), (0.13, 1.76), (0, 1.76)], 0.07)
    with Collect() as c:
        lathe(prof, glass)
        lathe(round_profile([(0, 1.60), (0.135, 1.60), (0.14, 1.90), (0.06, 1.92), (0, 1.92)], 0.03), mat("cap", "pink", rough=0.25, coat=1))
        lathe([(0.3135, 0.30), (0.319, 0.31), (0.319, 0.84), (0.3135, 0.85)], mat("label", "#fff8f0", rough=0.5, coat=0.2))
        for z in (0.36, 0.78): lathe([(0.3195, z), (0.3215, z + 0.004), (0.3215, z + 0.036), (0.3195, z + 0.04)], mat("stripe", "pink", rough=0.4))
        shape(star(0.13, 0.058), 0.012, 0.004, (0, -0.322, 0.57), (90, 0, 0), mat("st", "pink", rough=0.3, coat=1))
    g = group(c.objs, (-0.86, 0.36, 0.325), (0, 90, -23)); 
    # roll it so the star faces up to us
    g.rotation_mode = "XYZ"; g.rotation_euler = (Matrix.Rotation(math.radians(-23), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "Y") @ Matrix.Rotation(math.radians(-46), 4, "Z")).to_euler(); g.scale = (1.04,) * 3

def card(w=0.74, h=1.06, face_text=None, color="coral", back=False, corner=None, pic=None, r=0.09):
    with Collect() as c:
        shape(rrect(w, h, r), 0.036, 0.012, m=W())
        if back:
            shape(rrect(w - 0.10, h - 0.10, r * 0.7), 0.012, 0.003, (0, 0, 0.018), m=mat("bk", color, rough=0.35, coat=0.8))
            for i in range(-1, 2):
                for j in range(-2, 3): shape([(0.055, 0), (0, 0.075), (-0.055, 0), (0, -0.075)], 0.01, 0.002, (i * 0.18, j * 0.19, 0.024), m=mat("bkd", "white", rough=0.5, coat=0.2, alpha=1))
        if face_text: text(face_text, 0.44 if len(face_text) < 2 else 0.36, 0.006, (0, 0.0, 0.020), m=mat("tx", color, rough=0.35, coat=0.6), face=UNB, b=0.002)
        if corner:
            text(corner, 0.24, 0.005, (-w / 2 + 0.16, h / 2 - 0.17, 0.020), m=mat("cn", color, rough=0.35), face=UNB, b=0.002)
            text(corner, 0.24, 0.005, (w / 2 - 0.16, -h / 2 + 0.17, 0.020), (0, 0, 180), m=mat("cn", color, rough=0.35), face=UNB, b=0.002)
        if pic: pic()
    return group(c.objs)

def club(m, k=1.0, z=0.022):
    f = lambda X, Y, Z: smax(smin(smin(smin(np.hypot(X, Y - 0.12) - 0.105, np.hypot(X - 0.115, Y + 0.05) - 0.105, 0.03), np.hypot(X + 0.115, Y + 0.05) - 0.105, 0.03), np.maximum(np.abs(X) - (0.03 + np.clip(-Y, 0, 1) * 0.22), np.maximum(Y - 0.05, -0.235 - Y)), 0.03), np.abs(Z) - 0.03, 0.03)
    o = sdf_mesh(f, (-0.3, -0.3, -0.08), (0.3, 0.3, 0.08), 90, m, (0, 0, z)); o.scale = (k,) * 3; return o
def spade(m, k=1.0, z=0.022, loc=(0, 0), thick=0.03):
    def f(X, Y, Z):
        ax = np.abs(X); lobes = np.hypot(ax - 0.105, Y + 0.035) - 0.115
        tri = np.maximum((ax * 0.80 + (Y - 0.235) * 0.60) , -(Y + 0.03)); body = smin(lobes, tri, 0.06)
        stem = np.maximum(ax - (0.022 + np.clip(-(Y + 0.05), 0, 1) * 0.30), np.maximum(Y + 0.02, -0.235 - Y))
        return smax(smin(body, stem, 0.03), np.abs(Z) - thick, thick * 0.9)
    o = sdf_mesh(f, (-0.3, -0.3, -thick * 2.4), (0.3, 0.3, thick * 2.4), 110, m, (loc[0], loc[1], z)); o.scale = (k,) * 3; return o

def rogue():
    a = card(back=True, color="coral"); b = card(back=True, color="coral")
    f = card(color="coral", pic=lambda: (text("13", 0.37, 0.006, (0, 0.17, 0.022), m=mat("n", "coral", rough=0.3, coat=1), face=UNB, b=0.002), club(mat("cl", "ink", rough=0.25, coat=1), 0.92).__setattr__("location", (0, -0.24, 0.03))))
    base = Vector((0, 0.10, 0.02)); tilt = 62
    for g, ang, dx, dy, s in ((a, 27, -0.34, 0.17, 1), (b, 4, -0.02, 0.10, 1), (f, -20, 0.32, 0.0, 1)):
        m = Matrix.Translation(base + Vector((dx, dy, 0))) @ Matrix.Rotation(math.radians(tilt), 4, "X") @ Matrix.Rotation(math.radians(ang), 4, "Z") @ Matrix.Translation((0, 0.62, 0))
        g.matrix_world = m

def plane(loc, rot, k=1.0, color="#ffffff", accent="vermilion"):
    with Collect() as c:
        w = mat("pl", color, rough=0.22, coat=1, sss=0.1); a = mat("pla", accent, rough=0.25, coat=1)
        sdf_mesh(lambda X, Y, Z: sd_cap(X, Y, Z, (-0.52, 0, 0), (0.46, 0, 0), 0.075, 0.135), (-0.7, -0.3, -0.3), (0.7, 0.3, 0.3), 80, w)
        shape([(0.20, 0.06), (-0.02, 0.72), (-0.20, 0.72), (-0.12, 0.06)], 0.05, 0.02, (0, 0, -0.02), m=a); shape([(0.20, -0.06), (-0.12, -0.06), (-0.20, -0.72), (-0.02, -0.72)], 0.05, 0.02, (0, 0, -0.02), m=a)
        shape([(-0.36, 0.0), (-0.50, 0.28), (-0.60, 0.28), (-0.54, 0.0), (-0.60, -0.28), (-0.50, -0.28)], 0.04, 0.015, (0, 0, 0.03), m=a)
        shape([(-0.30, 0.04), (-0.52, 0.34), (-0.62, 0.34), (-0.56, 0.04)], 0.045, 0.018, (0, 0, 0), (90, 0, 0), a)
        for i in range(4): 
            for s in (-1, 1): ball(0.026, (0.28 - i * 0.14, s * 0.112, 0.04), m=INK(), seg=16)
    return group(c.objs, loc, rot, k)

def trip():
    shell = mat("shell", "vermilion", rough=0.28, coat=0.9); dark = INK(); metal = mat("metal", "#e9e6ff", rough=0.18, metal=0.8, coat=0.5, sss=0)
    with Collect() as c:
        box((1.14, 0.46, 0.92), (0, 0, 0.56), r=0.15, m=shell, seg=10)
        for x in (-0.36, -0.12, 0.12, 0.36): box((0.075, 0.50, 0.80), (x, 0, 0.56), r=0.035, m=shell)
        tube([(-0.20, 0, 1.00), (-0.20, 0, 1.24), (0.20, 0, 1.24), (0.20, 0, 1.00)], 0.036, metal)
        box((0.46, 0.12, 0.09), (0, 0, 1.25), r=0.044, m=dark)
        for x in (-0.42, 0.42): cyl(0.085, 0.10, (x, -0.05, 0.085), (0, 90, 0), 0.03, dark)
        cyl(0.17, 0.02, (-0.24, -0.262, 0.68), (90, 0, 0), 0.008, mat("s1", "lemon", rough=0.4)); shape(star(0.115, 0.05), 0.014, 0.004, (-0.24, -0.276, 0.68), (90, 0, 10), mat("s1b", "ink", rough=0.4))
        o = box((0.34, 0.015, 0.22), (0.24, -0.258, 0.42), (0, 8, 0), 0.006, mat("s2", "aqua", rough=0.4)); text("YVR", 0.105, 0.003, (0.24, -0.268, 0.42), (90, 8, 0), mat("s2t", "ink", rough=0.4), UNB, b=0.001)
        cyl(0.105, 0.02, (0.33, -0.262, 0.80), (90, 0, 0), 0.008, mat("s3", "violet", rough=0.4))
    group(c.objs, (0.02, 0.06, 0), (0, 0, 20))
    plane((-0.50, -0.28, 1.30), (0, -16, 28), 0.62)

def trophy_shape(col="gold"):
    g = mat("g", col, rough=0.2, metal=0.72, coat=0.8, sss=0); d = INK()
    lathe(round_profile([(0, 0.52), (0.09, 0.52), (0.10, 0.62), (0.26, 0.74), (0.44, 0.98), (0.50, 1.38), (0.53, 1.40), (0.53, 1.45), (0.47, 1.45), (0.42, 1.06), (0.20, 0.84), (0, 0.80)], 0.04), g)
    lathe(round_profile([(0, 0.24), (0.27, 0.24), (0.28, 0.30), (0.12, 0.37), (0.085, 0.44), (0.085, 0.54), (0, 0.54)], 0.03), g)
    box((0.66, 0.66, 0.26), (0, 0, 0.13), r=0.05, m=d)
    box((0.36, 0.02, 0.11), (0, -0.335, 0.13), r=0.008, m=g)
    for s in (-1, 1): tube([(s * 0.46, 0, 1.28), (s * 0.70, 0, 1.30), (s * 0.74, 0, 1.08), (s * 0.55, 0, 0.88), (s * 0.34, 0, 0.84)], 0.042, g, bez=True)
def superlatives():
    trophy_shape("#ffbd45")
    shape(star(0.21, 0.095), 0.07, 0.022, (0, -0.50, 1.13), (82, 0, 0), mat("star", "#fff4d8", rough=0.2, coat=1, sss=0.2))
    for x, y, z, r, col in ((-0.86, -0.18, 0.05, 0.06, "pink"), (0.80, -0.34, 0.05, 0.05, "aqua"), (0.62, 0.42, 0.05, 0.055, "violet"), (-0.55, -0.60, 0.05, 0.045, "lime")): ball(r, (x, y, z), m=mat("cf" + col, col, rough=0.25, coat=1))

def king():
    gold = mat("gold", "gold", rough=0.18, metal=0.88, coat=0.6, sss=0); velvet = mat("velvet", "#d81e4a", rough=0.6, coat=0.05, sss=0.05)
    n = 5; R = 0.60
    lathe(round_profile([(R * 0.94, 0.02), (R * 1.05, 0.02), (R * 1.08, 0.12), (R * 1.05, 0.22), (R * 0.94, 0.22), (R * 0.94, 0.02)], 0.03), gold)
    # one wall that rises to five points and leans out a little
    vs = []; fs = []; N = 240; M = 26
    for i in range(N):
        a = 2 * math.pi * i / N; u = ((a * n / (2 * math.pi) + 0.5 + n / 4) % 1) * 2 - 1
        top = 0.30 + 0.62 * (1 - abs(u)) ** 1.35 + 0.05
        for j in range(M):
            z = 0.18 + (top - 0.18) * j / (M - 1); r = R * (0.99 + 0.17 * ((z - 0.18) / 0.8) ** 1.2); vs.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(N):
        k = (i + 1) % N
        for j in range(M - 1): fs.append((i * M + j, k * M + j, k * M + j + 1, i * M + j + 1))
    me = bpy.data.meshes.new("wall"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("wall", me); bpy.context.collection.objects.link(o); smooth(o); give(o, gold)
    s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.055; s.offset = 0
    b = o.modifiers.new("b", "BEVEL"); b.width = 0.018; b.segments = 3; b.angle_limit = math.radians(50)
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2; d = Vector((math.cos(a), math.sin(a), 0))
        ball(0.092, d * R * 1.165 + Vector((0, 0, 1.01)), m=mat("pearl", "#fff3ea", rough=0.12, coat=1, sss=0.25))
        ball(0.085, d * (R * 1.085) + Vector((0, 0, 0.12)), (1, 1, 1), mat("gem" + str(i), ["pink", "aqua", "violet", "jade", "coral"][i], rough=0.04, coat=1, trans=0.2))
        ball(0.05, d * (R * 1.075) + Vector((0, 0, 0.45)), (1, 1, 1.3), mat("gemb" + str(i), ["aqua", "pink", "lemon", "violet", "aqua"][i], rough=0.04, coat=1))
    ball(0.57, (0, 0, 0.34), (1, 1, 0.78), velvet)

def mask(col, sad=False):
    m = mat("mask" + str(sad), col, rough=0.24, coat=0.95, sss=0.1); b = mat("mb", "ink", rough=0.6, coat=0)
    def f(X, Y, Z):
        z = Z; w = 0.50 - 0.13 * np.clip(-z, 0, 1) ** 1.5 * 2.0
        r = np.sqrt((X / w) ** 2 + (z / 0.60) ** 2); dome = 0.30 * np.sqrt(np.clip(1 - np.clip(r, 0, 1) ** 2.4, 0, 1))
        front = (-Y) - dome; back = -((-Y) - dome + 0.10)
        d = smax(np.maximum(front, back) * 0.8, (r - 1) * 0.42, 0.05)
        ax = np.abs(X)
        if not sad:
            eye = np.maximum(np.hypot((ax - 0.20), (z - 0.08)) - 0.135, -(np.hypot((ax - 0.20), (z - 0.005)) - 0.125))
            mouth = np.maximum(np.hypot(X, z + 0.10) - 0.275, (z + 0.13) + 0.06 * np.cos(X * 5))
        else:
            zz = (z - 0.09) + (ax - 0.20) * 0.42; eye = np.hypot((ax - 0.20) / 1.35, zz) - 0.088
            mouth = np.maximum(np.hypot(X, z + 0.44) - 0.235, -(np.hypot(X, z + 0.53) - 0.225))
        return smax(d, -smin(eye, mouth, 0.02), 0.035)
    with Collect() as c:
        sm = sdf_mesh(f, (-0.6, -0.45, -0.72), (0.6, 0.2, 0.68), 210, m); sm.modifiers["s"].iterations = 14
        cheek = mat("ck" + str(sad), "#ff7aa8" if not sad else "#7f7bff", rough=0.5, coat=0.3)
        for s in (-1, 1): ball(0.085, (s * 0.335, -0.205, -0.075), (1, 0.35, 0.7), cheek)
        if sad: ball(0.06, (0.235, -0.30, -0.10), (0.75, 0.5, 1.25), mat("tear", "cyan", rough=0.05, coat=1, trans=0.2))
    return group(c.objs)
def drama():
    a = mask("#ffc94f"); a.location = (-0.27, -0.16, 0.68); a.rotation_euler = [math.radians(x) for x in (-16, 0, -10)]; a.rotation_euler.y = math.radians(-13)
    b = mask("#b59bff", True); b.location = (0.36, 0.22, 0.80); b.rotation_euler = [math.radians(x) for x in (-14, 15, 12)]

def postit():
    y = mat("pad", "#ffe14a", rough=0.55, coat=0.15, sss=0.1); y2 = mat("pad2", "#ffcf14", rough=0.55, coat=0.15, sss=0.1)
    with Collect() as c:
        for i in range(7): box((1.16, 1.16, 0.036), (0.006 * math.sin(i * 2.1), 0.006 * math.cos(i * 1.7), -0.27 + i * 0.038), (0, 0, 0.8 * math.sin(i * 2.4)), 0.004, y if i % 2 else y2, 2)
        n = 60; vs = []; fs = []
        for i in range(n + 1):
            for j in range(n + 1):
                u, v = i / n, j / n; x, yy = -0.58 + 1.16 * u, -0.58 + 1.16 * v
                t = max(0.0, (x - yy) - 0.52) / math.sqrt(2); R = 0.26; a = min(t / R, 2.5)     # the lower right corner rolls up round an axis
                k = (R * math.sin(a) - t) / math.sqrt(2) + (0 if t / R < 2.5 else 0)
                vs.append((x + k, yy - k, 0.012 + R * (1 - math.cos(a))))
        for i in range(n):
            for j in range(n): k = i * (n + 1) + j; fs.append((k, k + n + 1, k + n + 2, k + 1))
        me = bpy.data.meshes.new("top"); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new("top", me); bpy.context.collection.objects.link(o); smooth(o); give(o, mat("padt", "#fff16b", rough=0.55, coat=0.15, sss=0.12)); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.012
        text("?", 0.98, 0.03, (-0.09, 0.07, 0.05), m=mat("q", "ink", rough=0.2, coat=1), face=UNB, b=0.02)
    g = group(c.objs, (0, 0.02, 0.0)); g.matrix_world = Matrix.Translation((0.0, 0.05, 0.56)) @ Matrix.Rotation(math.radians(9), 4, "Z") @ Matrix.Rotation(math.radians(62), 4, "X") @ Matrix.Rotation(math.radians(-7), 4, "Z")

def limbo():
    lime = mat("lime", "lime", rough=0.25, coat=1); dark = INK()
    for s in (-1, 1):
        cyl(0.20, 0.07, (s * 0.86, 0.10, 0.035), b=0.03, m=dark); capsule((s * 0.86, 0.10, 0.05), (s * 0.86, 0.10, 1.36), 0.052, mat("post", "#8f86ff", rough=0.25, coat=1)); ball(0.085, (s * 0.86, 0.10, 1.38), m=lime)
        capsule((s * 0.86, 0.02, 0.98), (s * 0.86, -0.10, 0.98), 0.03, dark)
    n = 11; L = 1.98
    for i in range(n): cyl(0.066, L / n, (-L / 2 + L / n * (i + 0.5), -0.02, 1.03), (0, 90, 0), 0.0, lime if i % 2 == 0 else dark)
    for s in (-1, 1): ball(0.066, (s * L / 2, -0.06, 1.03), m=lime)
    g = dumpling((0, 0, 0), 0.86, arms="cheer", mood="squeeze"); g.rotation_euler = (math.radians(-54), 0, 0); g.location = (0.0, -0.62, 0.06)

def hand_glove(cuff="mint", fold=()):
    """a white glove; `fold`: 0 little finger, 1 ring, 2 middle, 3 index, 4 thumb"""
    w = mat("glove", "#fffdfa", rough=0.35, coat=0.55, sss=0.25)
    F = [(-0.30, 0.50, -9), (-0.10, 0.62, -2), (0.11, 0.58, 4), (0.30, 0.43, 12)]
    def f(X, Y, Z):
        d = sd_box(X, Y, Z, (0, 0, 0.62), (0.40, 0.17, 0.31), 0.16)
        for i, (x, L, a) in enumerate(F):
            r = 0.112 if i else 0.105; s = math.sin(math.radians(a)); c = math.cos(math.radians(a))
            if i in fold: d = smin(d, sd_cap(X, Y, Z, (x, -0.02, 0.86), (x, -0.20, 0.88), r), 0.05)
            else: d = smin(d, sd_cap(X, Y, Z, (x, 0, 0.82), (x + s * L, -0.02, 0.86 + c * L), r, r * 0.95), 0.055)
        if 4 in fold: return smin(d, sd_cap(X, Y, Z, (0.33, -0.08, 0.52), (0.04, -0.24, 0.72), 0.12, 0.105), 0.05)  # the thumb over the palm
        return smin(d, sd_cap(X, Y, Z, (0.28, -0.02, 0.52), (0.64, -0.10, 0.86), 0.12, 0.108), 0.08)
    with Collect() as c:
        sdf_mesh(f, (-0.7, -0.45, 0.1), (0.95, 0.4, 1.75), 130, w)
        m = mat("cuff", cuff, rough=0.3, coat=0.9)
        lathe(round_profile([(0, 0.0), (0.33, 0.0), (0.36, 0.06), (0.335, 0.34), (0, 0.34)], 0.05), m); torus(0.335, 0.062, (0, 0, 0.35), m=mat("cuff2", "#ffffff", rough=0.3, coat=0.8)); 
        for k in range(3): capsule((-0.10 + 0.10 * k, -0.165, 0.56), (-0.10 + 0.10 * k, -0.170, 0.70), 0.012, mat("line", "#d9d3ee", rough=0.6, coat=0))
    return group(c.objs)
def prompts():
    g = hand_glove("mint"); g.scale = (0.92, 0.80, 0.92); g.rotation_euler = (math.radians(-10), math.radians(-7), math.radians(8))
    for a, L in ((-52, 0.20), (-20, 0.24), (18, 0.24)):
        p = Vector((math.sin(math.radians(a)) * 0.95, 0.1, 1.05 + math.cos(math.radians(a)) * 0.62)); d = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); capsule(p, p + d * L * 0.6, 0.032, mat("spk", "mint", rough=0.25, coat=1, emit=0.3))

def euchre():
    b = card(0.80, 1.12, color="jade", corner="J"); b2 = card(0.80, 1.12, back=True, color="jade")
    for g, ang, dx, dy in ((b2, 16, -0.22, 0.26), (b, -9, 0.24, 0.14)):
        g.matrix_world = Matrix.Translation((dx, dy, 0.02)) @ Matrix.Rotation(math.radians(64), 4, "X") @ Matrix.Rotation(math.radians(ang), 4, "Z") @ Matrix.Translation((0, 0.58, 0))
    s = spade(mat("sp", "#13a987", rough=0.12, coat=1.0, sss=0.1), 1.95, 0, thick=0.075); s.matrix_world = Matrix.Translation((0.05, -0.30, 0.53)) @ Matrix.Rotation(math.radians(74), 4, "X") @ Matrix.Rotation(math.radians(6), 4, "Z") @ Matrix.Diagonal((2.05, 2.05, 2.05, 1))

def die(loc, rot, s=0.62, pipc="aqua", col="#fbfaff"):
    w = mat("die" + col, col, rough=0.2, coat=0.95, sss=0.15); pip = mat("pip" + pipc, pipc, rough=0.25, coat=1)
    with Collect() as c:
        box((s, s, s), r=0.16 * s / 0.62, m=w, seg=10); h = s / 2 - 0.004; q = 0.155 * s / 0.62
        P = {1: [(0, 0)], 2: [(-q, -q), (q, q)], 3: [(-q, -q), (0, 0), (q, q)], 4: [(-q, -q), (q, q), (-q, q), (q, -q)], 5: [(-q, -q), (q, q), (-q, q), (q, -q), (0, 0)], 6: [(-q, -q), (-q, 0), (-q, q), (q, -q), (q, 0), (q, q)]}
        for ax, n in (("z", 5), ("-y", 4), ("x", 6), ("-x", 1)):
            for u, v in P[n]:
                l = {"z": (u, v, h), "-y": (u, -h, v), "x": (h, u, v), "-x": (-h, u, v)}[ax]; sc = {"z": (1, 1, .3), "-y": (1, .3, 1), "x": (.3, 1, 1), "-x": (.3, 1, 1)}[ax]
                ball((0.066 if n != 1 else 0.10) * s / 0.62, l, sc, pip, 24)
    return group(c.objs, loc, rot)
def dice():
    glass = mat("gl", "#ffe9c4", rough=0.04, coat=1, sss=0, alpha=0.10)
    beer = mat("beer", "#ff9200", rough=0.12, coat=1.0, sss=0.1, emit=0.55)
    lathe(round_profile([(0, 0.02), (0.29, 0.02), (0.345, 1.06), (0.315, 1.06), (0.265, 0.10), (0, 0.10)], 0.03), glass, loc=(0.40, 0.42, 0))
    lathe(round_profile([(0, 0.11), (0.262, 0.11), (0.298, 0.76), (0, 0.76)], 0.02), beer, loc=(0.40, 0.42, 0))
    foam = mat("foam", "#fffaf0", rough=0.6, coat=0.1, sss=0.3)
    for i in range(9): a = i * 2.4; ball(0.115 + 0.03 * (i % 3), (0.40 + 0.17 * math.cos(a) * (i > 0), 0.42 + 0.17 * math.sin(a) * (i > 0), 0.83 + 0.03 * (i % 2)), m=foam, seg=24)
    die((-0.42, -0.02, 0.33), (0, 0, 24), 0.66); die((0.30, -0.42, 0.31), (0, 0, -17), 0.60).rotation_euler = (math.radians(90), 0, math.radians(-17))

def turning(name, color, **kw):
    """木头人蹦迪: a colour on its way to wood. Where a point stands says which: wood below a slanting, ragged front, the
    toy's own colour above it, and a line of embers between (the game's own moment, src/party/freeze/club/wood.ts)."""
    m = mat(name, color, **kw); t = m.node_tree; N, L = t.nodes, t.links; b = N["Principled BSDF"]
    def n(kind, inputs=(), **attrs):
        x = N.new(kind)
        for k, v in attrs.items(): setattr(x, k, v)
        for k, v in dict(inputs).items():
            if hasattr(v, "is_output"): L.new(v, x.inputs[k])
            else: x.inputs[k].default_value = v
        return x
    def math_(op, a, c=0.0, d=None): return n("ShaderNodeMath", {0: a, 1: c} if d is None else {0: a, 1: c, 2: d}, operation=op).outputs[0]
    at = n("ShaderNodeNewGeometry").outputs["Position"]; xyz = n("ShaderNodeSeparateXYZ", {0: at}).outputs
    rag = n("ShaderNodeTexNoise", {"Vector": at, "Scale": 3.4, "Detail": 3.0}).outputs[0]
    # above 0: still its own colour
    front = math_("ADD", math_("ADD", math_("MULTIPLY", xyz[0], 0.72), math_("MULTIPLY", xyz[2], 0.70)), math_("ADD", math_("MULTIPLY", rag, 0.42), -0.72))
    own = n("ShaderNodeMapRange", {0: front, 1: -0.012, 2: 0.012}).outputs[0]
    ember = math_("POWER", 2.718, math_("MULTIPLY", math_("MULTIPLY", front, front), -900.0))
    # the grain: rings round a heart behind it, bent a little, and fibres running up
    bend = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeVectorMath", {0: at, 1: (1.3, 1.3, 0.55)}, operation="MULTIPLY").outputs[0], "Scale": 1.5, "Detail": 2.0}).outputs[0]
    rx, ry = math_("ADD", xyz[0], -0.10), math_("ADD", xyz[1], -0.95)
    ring = math_("FRACT", math_("ADD", math_("MULTIPLY", math_("SQRT", math_("ADD", math_("MULTIPLY", rx, rx), math_("MULTIPLY", ry, ry))), 8.6), math_("ADD", math_("MULTIPLY", bend, 2.6), math_("MULTIPLY", xyz[2], 0.75))))
    late = n("ShaderNodeMapRange", {0: ring, 1: 0.30, 2: 0.93}, interpolation_type="SMOOTHSTEP").outputs[0]
    fibre = n("ShaderNodeTexNoise", {"Vector": n("ShaderNodeVectorMath", {0: at, 1: (26.0, 26.0, 1.6)}, operation="MULTIPLY").outputs[0], "Scale": 1.0, "Detail": 2.0}).outputs[0]
    dark = math_("ADD", math_("MULTIPLY", late, 0.98), math_("MULTIPLY", math_("ADD", fibre, -0.45), 1.3))
    wood = n("ShaderNodeMix", {"Factor": dark}, data_type="RGBA", clamp_factor=True)
    wood_c = next(o for o in wood.outputs if o.type == "RGBA")
    for k, v in (("A", (0.74, 0.37, 0.125, 1)), ("B", (0.20, 0.062, 0.015, 1))): next(i for i in wood.inputs if i.name == k and i.type == "RGBA").default_value = v
    base = n("ShaderNodeMix", {"Factor": own}, data_type="RGBA")
    L.new(wood_c, next(i for i in base.inputs if i.name == "A" and i.type == "RGBA")); next(i for i in base.inputs if i.name == "B" and i.type == "RGBA").default_value = srgb(color)
    L.new(next(o for o in base.outputs if o.type == "RGBA"), b.inputs["Base Color"])
    def by(key, woody):
        was = b.inputs[key].default_value
        L.new(n("ShaderNodeMapRange", {0: own, 3: woody, 4: was}).outputs[0], b.inputs[key])
    by("Roughness", 0.46); by("Coat Weight", 0.28); by("Subsurface Weight", 0.0); by("Metallic", 0.0)
    L.new(n("ShaderNodeBump", {"Strength": 0.35, "Distance": 0.02, "Height": math_("MULTIPLY", math_("SUBTRACT", 1.0, own), math_("MULTIPLY", dark, -1.0))}).outputs[0], b.inputs["Normal"])
    b.inputs["Emission Color"].default_value = (1.0, 0.15, 0.008, 1); L.new(math_("MULTIPLY", ember, 4.2), b.inputs["Emission Strength"])
    return m

def freeze():
    """a 团子 in the middle of its best move, half turned to wood already; a mirror ball on its head"""
    import random as R; R.seed(4)
    skin = turning("skin", "#35bdff", rough=0.34, coat=0.6, sss=0.16)
    box((1.18, 1.04, 1.12), (0, 0, 0.60), r=0.36, m=skin, seg=14)
    face(0, -0.50, 0.62, 1.0, mood="happy")
    for a in ([(0.55, 0, 0.66), (0.84, -0.02, 0.86), (0.90, -0.02, 1.20)], [(-0.55, 0, 0.62), (-0.86, -0.04, 0.60), (-1.00, -0.06, 0.84)]): tube(a, 0.088, skin, bez=True)
    for sx in (-1, 1): ball(0.155, (sx * 0.26, -0.10, 0.07), (1, 1.25, 0.6), skin)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.31, location=(0.03, 0.02, 1.40), segments=22, ring_count=13, rotation=(0.1, -0.12, 0)); o = bpy.context.object
    for p in o.data.polygons: p.use_smooth = False
    for i, (c, e) in enumerate([("#cfe4ff", 0.05), ("#6cc9ff", 0.22), ("#ffffff", 0.18), ("#9c8cff", 0.18), ("#ff9ed8", 0.25)]): o.data.materials.append(mat("mir%d" % i, c, rough=0.14, metal=0.6, coat=0.9, sss=0, emit=e))
    for p in o.data.polygons: p.material_index = R.choice([0, 0, 1, 2, 2, 3, 4])
    s = o.modifiers.new("s", "EDGE_SPLIT"); s.split_angle = 0
    e = o.modifiers.new("e", "SOLIDIFY"); e.thickness = 0.02
    ball(0.295, (0.03, 0.02, 1.40), m=mat("core", "#3a4a86", rough=0.5, metal=0.4))

def wheel():
    """命运转盘 as it is in the game (src/games/wheel/world.ts): lacquer and gold round it, bulbs, a toy on every slice, 骰子团子 on the hub"""
    import wheel as W3  # (the toys on its slices: wheel.py)
    cols = ["#ff5a4d", "#ff8a2b", "#ffcb1f", "#94dc1c", "#1fd18b", "#1eaeff", "#7d74ff", "#e14ff0"]; n = len(cols); R = 0.70; Z = 0.98
    off = 0.36  # (of a slice: the flapper beside a peg, and no toy under it)
    gold = lambda: mat("gold", "#ffc04a", rough=0.16, metal=0.95, coat=0.5, sss=0)
    with Collect() as c:
        g = gold(); lac = mat("lac", "#33189a", rough=0.42, coat=0.22, sss=0, spec=0.3)
        for i, col in enumerate(cols):
            # (the first slice's middle is at the top, and they go round the way the hands of a clock do)
            a0, a1 = math.pi / 2 - 2 * math.pi * (i + off - 0.5) / n, math.pi / 2 - 2 * math.pi * (i + off + 0.5) / n
            shape([(0, 0)] + [(R * math.cos(a0 + (a1 - a0) * k / 16), R * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)], 0.10, 0.008, m=mat("seg%d" % i, col, rough=0.40, coat=0.30, spec=0.3))
            capsule((0.1 * math.cos(a0), 0.1 * math.sin(a0), 0.055), (R * math.cos(a0), R * math.sin(a0), 0.055), 0.0095, g); ball(0.026, ((R - 0.02) * math.cos(a0), (R - 0.02) * math.sin(a0), 0.075), m=g, seg=20)
        lathe(round_profile([(0.725, -0.06), (0.725, 0.075), (0.885, 0.075), (0.885, -0.06)], 0.03), lac, 128)
        for r in (0.722, 0.890): torus(r, 0.0195, (0, 0, 0.066), m=g, seg=128)
        lit = mat("bulb", "#fff3cf", rough=0.2, coat=0.6, sss=0, emit=2.4)
        for i in range(16): a = 2 * math.pi * (i + 0.5) / 16; ball(0.031, (0.806 * math.cos(a), 0.806 * math.sin(a), 0.082), m=lit, seg=18)
    tilt = math.radians(76); g3 = group(c.objs); g3.rotation_euler = (tilt, 0, 0); g3.location = (0, 0, Z)
    # what each slice is for, standing on it with its head to the rim
    for i, t in enumerate(("star", "truth", "sing", "gift", "safe", "animal", "dare", "photo")):
        with Collect() as k: W3.TOYS[t]()
        a = 2 * math.pi * (i + off) / n; e = group([o for o in k.objs if o.parent is None]); s = 0.172
        up = Matrix.Rotation(tilt - math.pi / 2, 4, "X") @ Matrix.Rotation(a, 4, "Y")
        e.matrix_world = Matrix.Translation((0, 0, Z)) @ up @ Matrix.Translation((0, -0.13, 0.335)) @ Matrix.Scale(s, 4)
    with Collect() as k: dumpling((0, 0, 0), 0.40, arms="none")
    e = group([o for o in k.objs if o.parent is None]); e.matrix_world = Matrix.Translation((0, 0, Z)) @ Matrix.Rotation(tilt - math.pi / 2, 4, "X") @ Matrix.Translation((0, -0.16, -0.235))
    # the flapper: a white drop with a gold edge, hanging from a red gem
    drop = lambda w, h: [(w * math.sin(t) * (1 if math.cos(t) > 0 else (1 + math.cos(t)) ** 0.55), h * (math.cos(t) if math.cos(t) > 0 else 2.1 * math.cos(t))) for t in np.linspace(0, 2 * math.pi, 49)[:-1]]
    with Collect() as k:
        shape(drop(0.135, 0.135)[::-1], 0.07, 0.022, m=gold()); shape(drop(0.108, 0.108)[::-1], 0.10, 0.03, (0, 0.004, 0.012), m=mat("flap", "#fbf8ff", rough=0.2, coat=1, sss=0.15)); ball(0.042, (0, 0.035, 0.065), (1, 1, 0.6), mat("gem", "#ff2f6d", rough=0.08, coat=1, emit=0.25))
    e = group(k.objs); e.matrix_world = Matrix.Translation((0, 0, Z)) @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Translation((0, 0.86, 0.17))
    # what it stands on
    st = mat("stand", "#4526b8", rough=0.36, coat=0.4, sss=0)
    box((1.18, 0.60, 0.20), (0, 0.0, 0.10), r=0.09, m=st, seg=10); box((1.205, 0.625, 0.03), (0, 0.0, 0.10), r=0.014, m=gold())

def fedora(col="ink", band="periwinkle"):
    m = mat("hat", col, rough=0.55, coat=0.25, sss=0)
    def f(X, Y, Z):
        r = np.hypot(X, Y / 0.92); crown = smax(r - (0.44 - 0.10 * np.clip(Z, 0, 1) / 0.5), Z - 0.50 + 0.18 * np.exp(-(X / 0.13) ** 2) * (1 - 0.4 * np.clip(Y, -1, 1)), 0.09); crown = np.maximum(crown, -Z - 0.02)
        brim = smax(r - 0.74, np.abs(Z - 0.10 * (X / 0.7) ** 2 + 0.03 * np.clip(-Y, 0, 1)) - 0.030, 0.03); return smin(crown, brim, 0.05)
    with Collect() as c:
        sdf_mesh(f, (-0.9, -0.85, -0.12), (0.9, 0.85, 0.62), 130, m); lathe([(0.440, 0.035), (0.452, 0.045), (0.432, 0.150), (0.418, 0.155)], mat("band", band, rough=0.35, coat=0.6)).scale = (1, 0.92, 1)
    return group(c.objs)
def undercover():
    dumpling((0, 0.02, 0), 1.0, arms="none", look=(0.7, -0.4))
    h = fedora(); h.location = (0.02, 0.02, 1.06); h.rotation_euler = (math.radians(-7), math.radians(9), 0)
    def f(X, Y, Z):
        ax = np.abs(X); d = np.hypot((ax - 0.25) / 1.25, (Z - 0.02 * ax) / 1.0) - 0.19; d = smin(d, sd_box(X, Y, Z, (0, 0, 0.01), (0.20, 9, 0.075), 0.02), 0.06)
        d = smax(d, -(np.hypot((ax - 0.25) / 1.15, Z) - 0.098), 0.02); return smax(d, np.abs(Y) - 0.045, 0.03)
    sdf_mesh(f, (-0.6, -0.1, -0.3), (0.6, 0.1, 0.3), 120, mat("eyem", "#7d76ff", rough=0.2, coat=1), (0, -0.525, 0.625))
    skin = mat("sk", "#fbf8ff", rough=0.34, coat=0.55, sss=0.22)
    tube([(0.54, -0.10, 0.50), (0.60, -0.42, 0.40), (0.34, -0.66, 0.36)], 0.085, skin, bez=True); tube([(-0.54, 0, 0.56), (-0.74, -0.08, 0.42), (-0.74, -0.14, 0.28)], 0.085, skin, bez=True)
    # a magnifier in its hand
    with Collect() as c: torus(0.20, 0.036, m=mat("mg", "gold", rough=0.15, metal=0.9, coat=0.5, sss=0)); cyl(0.19, 0.016, b=0.0, m=mat("mgl", "#d9f3ff", rough=0.02, coat=1, trans=0.92, ior=1.1)); capsule((0, -0.22, 0), (0, -0.50, 0), 0.042, INK())
    g = group(c.objs, (0.40, -0.80, 0.52), (78, 24, 0))

def book(col="#7b4dff", w=0.86, h=1.12, d=0.26):
    with Collect() as c:
        cv = mat("cov", col, rough=0.35, coat=0.6); pg = mat("pg", "#fff6e2", rough=0.7, coat=0)
        box((w, 0.045, h), (0, -d / 2, h / 2), r=0.02, m=cv); box((w, 0.045, h), (0, d / 2, h / 2), r=0.02, m=cv); box((0.05, d + 0.04, h), (-w / 2, 0, h / 2), r=0.024, m=cv); box((w - 0.08, d - 0.05, h - 0.09), (0.01, 0, h / 2), r=0.01, m=pg, seg=2)
        g = mat("gt", "gold", rough=0.2, metal=0.85, coat=0.4, sss=0)
        for z in (0.12, h - 0.12): box((w - 0.16, 0.012, 0.022), (0.01, -d / 2 - 0.026, z), r=0.004, m=g)
    return group(c.objs)
def straightface():
    dumpling((-0.10, 0.10, 0), 1.0, arms="none")
    gold = mat("spec", "gold", rough=0.14, metal=0.92, coat=0.5, sss=0)
    for s in (-1, 1): torus(0.165, 0.024, (-0.10 + s * 0.25, -0.455, 0.70), (90, 0, 0), gold)
    tube([(-0.185, -0.46, 0.73), (-0.10, -0.485, 0.755), (-0.015, -0.46, 0.73)], 0.02, gold, bez=True)
    # a bow tie and a tiny flat cap with a tassel
    tie = mat("tie", "coral", rough=0.3, coat=0.8)
    for s in (-1, 1): shape([(0.02, 0.05), (0.19, 0.13), (0.19, -0.13), (0.02, -0.05)] if s > 0 else [(-0.02, 0.05), (-0.02, -0.05), (-0.19, -0.13), (-0.19, 0.13)], 0.08, 0.034, (-0.10, -0.46, 0.27), (90, 0, 0), tie)
    ball(0.058, (-0.10, -0.50, 0.27), m=tie)
    dark = mat("capd", "#2a2152", rough=0.45, coat=0.4); box((0.98, 0.98, 0.06), (-0.10, 0.12, 1.29), (0, 0, 45 - 12), 0.028, dark); cyl(0.36, 0.20, (-0.10, 0.12, 1.18), b=0.04, m=dark); ball(0.045, (-0.10, 0.12, 1.335), m=gold)
    tube([(-0.10, 0.12, 1.335), (0.22, -0.06, 1.335), (0.42, -0.18, 1.27), (0.43, -0.19, 1.05)], 0.016, gold, bez=True); lathe(round_profile([(0, 0), (0.05, 0), (0.035, 0.16), (0, 0.17)], 0.01), gold, loc=(0.43, -0.19, 0.90))
    b = book("#7b4dff"); b.location = (0.62, -0.36, 0.0); b.rotation_euler = (0, math.radians(0), math.radians(24)); b.scale = (0.72, 0.8, 0.66)
    q = text("词", 0.36, 0.012, (0, 0, 0), m=mat("ci", "gold", rough=0.2, metal=0.85, coat=0.4, sss=0), face=CJK); q.matrix_world = b.matrix_basis @ Matrix.Translation((0.02, -0.165, 0.60)) @ Matrix.Rotation(math.radians(90), 4, "X")

def vinyl(loc, R=0.86, label="violet", k=1):
    with Collect() as c:
        d = mat("vin", "#14111f", rough=0.22, coat=1.0, sss=0, spec=0.6)
        prof = [(0, 0), (R, 0), (R + 0.012, 0.012), (R, 0.03)]; r = R - 0.04
        while r > 0.34: prof += [(r, 0.030), (r - 0.012, 0.024)]; r -= 0.026
        lathe(prof + [(0.32, 0.03), (0, 0.03)], d, 160); cyl(0.31, 0.014, (0, 0, 0.036), b=0.004, m=mat("lb", label, rough=0.35, coat=0.6)); torus(0.24, 0.006, (0, 0, 0.044), m=W()); cyl(0.035, 0.02, (0, 0, 0.045), b=0.004, m=W())
    return group(c.objs, loc, (0, 0, 0), k)
def note(col, k=1.0):
    m = mat("note", col, rough=0.18, coat=1.0, sss=0.12)
    def f(X, Y, Z):
        def head(x, z): 
            c, s = math.cos(math.radians(22)), math.sin(math.radians(22)); u = (X - x) * c + (Z - z) * s; v = -(X - x) * s + (Z - z) * c
            return sd_ell(u, Y, v, (0, 0, 0), (0.24, 0.13, 0.17))
        d = np.minimum(head(-0.36, 0.17), head(0.36, 0.27)); d = smin(d, sd_cap(X, Y, Z, (-0.17, 0, 0.22), (-0.17, 0, 1.08), 0.058), 0.03); d = smin(d, sd_cap(X, Y, Z, (0.55, 0, 0.32), (0.55, 0, 1.18), 0.058), 0.03)
        zz = Z - (1.02 + (X + 0.17) * 0.139); beam = smax(np.maximum(np.abs(zz) - 0.105, np.maximum(-0.225 - X, X - 0.605)), np.abs(Y) - 0.062, 0.05); return smin(d, beam, 0.03)
    o = sdf_mesh(f, (-0.75, -0.3, -0.1), (0.75, 0.3, 1.35), 140, m); o.scale = (k,) * 3; return o
def tune():
    vinyl((0, 0.02, 0.05)); n = note("violet", 0.98); n.location = (-0.02, -0.02, 0.12); n.rotation_euler = (math.radians(-8), math.radians(-5), math.radians(-8))
    ball(0.05, (-0.72, -0.42, 0.62), m=mat("sp1", "pink", rough=0.2, coat=1)); ball(0.036, (0.86, -0.25, 0.86), m=mat("sp2", "aqua", rough=0.2, coat=1))

def punchline():
    m = mat("bub", "orchid", rough=0.2, coat=1.0, sss=0.12)
    def f(X, Y, Z):
        d = sd_box(X, Y, Z, (0, 0, 0.90), (0.80, 0.24, 0.54), 0.235); tail = sd_cap(X, Y, Z, (-0.34, 0, 0.48), (-0.56, -0.02, 0.10), 0.17, 0.035); return smin(d, tail, 0.10)
    with Collect() as c:
        sdf_mesh(f, (-1, -0.45, -0.05), (1, 0.45, 1.6), 140, m); ink = INK()
        for s in (-1, 1): tube([(s * 0.33 - 0.13, -0.245, 1.00), (s * 0.33, -0.255, 1.12), (s * 0.33 + 0.13, -0.245, 1.00)], 0.036, ink, bez=True)
        mo = lambda X, Y, Z: smax(smax(np.hypot(X, Z - 0.10) - 0.30, Z - 0.06, 0.05), np.abs(Y) - 0.05, 0.03); sdf_mesh(mo, (-0.4, -0.12, -0.3), (0.4, 0.12, 0.2), 90, ink, (0, -0.215, 0.80)); sdf_mesh(lambda X, Y, Z: smax(smax(np.hypot(X, Z + 0.20) - 0.16, np.hypot(X, Z - 0.10) - 0.27, 0.03), np.abs(Y) - 0.05, 0.03), (-0.4, -0.12, -0.4), (0.4, 0.12, 0.2), 80, mat("tng", "#ff5c8d", rough=0.3, coat=0.8), (0, -0.235, 0.80))
        for s in (-1, 1): ball(0.10, (s * 0.56, -0.235, 0.88), (1.1, 0.3, 0.65), mat("ckb", "#ff9ed6", rough=0.5))
    g = group(c.objs, (0.02, 0.05, 0), (-8, 0, 6)); g.rotation_euler.y = math.radians(-5)
    b = mat("b2", "#ffffff", rough=0.25, coat=0.9, sss=0.2)
    sdf_mesh(lambda X, Y, Z: smin(sd_box(X, Y, Z, (0, 0, 0), (0.30, 0.11, 0.20), 0.105), sd_cap(X, Y, Z, (0.10, 0, -0.14), (0.20, 0, -0.32), 0.06, 0.016), 0.05), (-0.4, -0.2, -0.4), (0.4, 0.2, 0.3), 90, b, (0.72, -0.42, 0.42), (0, 0, 8))
    for i in range(3): ball(0.042, (0.72 - 0.125 + 0.125 * i, -0.53, 0.42), m=mat("dots", "orchid", rough=0.2, coat=1), seg=20)

def pencil(col="rose", L=1.5):
    with Collect() as c:
        bd = mat("pb", col, rough=0.25, coat=0.95); cyl(0.155, L * 0.66, (0, 0, L * 0.50), b=0.0, m=bd, v=6); 
        cyl(0.155, 0.24, (0, 0, L * 0.17 - 0.12), b=0, m=mat("wood", "#ffdcae", rough=0.6, coat=0.1), v=48).data  # collar hidden inside
        lathe([(0, 0.0), (0.030, 0.035), (0.055, 0.085)], INK()); lathe([(0.055, 0.085), (0.160, L * 0.18)], mat("wood", "#ffdcae", rough=0.6, coat=0.1), 6 * 8)
        cyl(0.163, 0.16, (0, 0, L * 0.86), b=0.02, m=mat("fer", "#f0eeff", rough=0.15, metal=0.9, coat=0.4, sss=0)); lathe(round_profile([(0, L * 0.90), (0.15, L * 0.90), (0.155, L * 1.02), (0, L * 1.04)], 0.06), mat("er", "pink", rough=0.5, coat=0.2))
    return c.objs
def draw():
    pa = mat("paper", "#fffdf8", rough=0.6, coat=0.1, sss=0.1); box((1.34, 1.06, 0.03), (-0.02, 0.0, 0.03), (0, 0, 10), 0.012, pa, 3)
    tube([(-0.52 + 0.30 * k + 0.13 * math.cos(a) if False else -0.50 + a * 0.058, 0.02 + 0.24 * math.sin(a * 1.05) * (0.35 + a / 14), 0.065) for k in [0] for a in np.linspace(0, 12.6, 90)], 0.026, mat("ink1", "cyan", rough=0.2, coat=1))
    heart = [(0.10 * 0.30 * 16 * math.sin(t) ** 3 / 1.6, 0.30 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in np.linspace(0, 2 * math.pi, 60, endpoint=False)]
    objs = pencil("rose", 1.62); g = group(objs); g.matrix_world = Matrix.Translation((0.02, -0.30, 0.09)) @ Matrix.Rotation(math.radians(26), 4, "Z") @ Matrix.Rotation(math.radians(33), 4, "Y") @ Matrix.Rotation(math.radians(-14), 4, "X")
    shape(star(0.17, 0.075), 0.05, 0.016, (-0.58, -0.32, 0.075), (0, 0, 20), mat("dst", "lemon", rough=0.25, coat=1)); shape([(p[0] * 0.95, p[1] * 0.62) for p in heart], 0.05, 0.016, (0.56, -0.42, 0.075), (0, 0, -8), mat("dh", "pink", rough=0.2, coat=1))

def dj():
    dk = mat("dk", "#221c45", rough=0.3, coat=0.9); 
    with Collect() as c:
        box((1.66, 1.10, 0.20), (0, 0, 0.12), r=0.07, m=dk, seg=8); cyl(0.46, 0.05, (-0.26, 0.02, 0.235), b=0.015, m=mat("plt", "#e9e5ff", rough=0.15, metal=0.8, coat=0.5, sss=0)); vinyl((-0.26, 0.02, 0.262), 0.43 / 0.86 * 0.86, "#ff5ad8", 0.98 * 0.98).scale = (1.0, 1.0, 1.0)
        a = mat("arm", "#ffffff", rough=0.15, coat=1); cyl(0.09, 0.09, (0.44, 0.36, 0.26), b=0.02, m=a); tube([(0.44, 0.36, 0.33), (0.40, 0.02, 0.33), (0.12, -0.18, 0.315)], 0.022, a, bez=True); box((0.10, 0.07, 0.05), (0.10, -0.19, 0.305), (0, 0, 35), 0.02, mat("hd", "#ff5ad8", rough=0.25, coat=1))
        for i, col in enumerate(("lime", "aqua", "#ff5ad8")): cyl(0.068, 0.07, (0.66, 0.06 - 0.19 * i, 0.25), b=0.02, m=mat("kn" + str(i), col, rough=0.22, coat=1, emit=0.25))
        box((0.03, 0.34, 0.01), (0.44, -0.27, 0.224), r=0.004, m=W()); box((0.13, 0.07, 0.07), (0.44, -0.22, 0.25), r=0.02, m=a)
        for i in range(5): box((0.075, 0.035, 0.02), (-0.62 + i * 0.105, -0.49, 0.224), r=0.008, m=mat("led" + str(i), ["lime", "lime", "lemon", "amber", "pink"][i], rough=0.3, emit=1.4))
    g = group(c.objs, (0, 0.02, 0.0), (0, 0, -14)); g.rotation_euler.x = math.radians(9)
    n = note("#ff5ad8", 0.42); n.location = (0.44, 0.34, 0.78); n.rotation_euler = (0, math.radians(10), math.radians(-8))

def pawn(loc, col, eyes=False, k=1.0, m=None):
    m = m or mat("pw" + col, col, rough=0.3, coat=0.8, sss=0.1)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.24, 0), (0.25, 0.08), (0.20, 0.50), (0.12, 0.66), (0, 0.68)], 0.08), m); ball(0.20, (0, 0, 0.82), m=m)
        if eyes:
            for s in (-1, 1): ball(0.040, (0.045 + s * 0.082, -0.178, 0.85), (1, 0.5, 1.35), INK(), 24)
            tube([(-0.01, -0.196, 0.765), (0.045, -0.202, 0.75), (0.10, -0.196, 0.765)], 0.012, INK(), bez=True)
    return group(c.objs, loc, (0, 0, 0), k)
def hide():
    gray = "#c9c4ea"
    for x, y in ((-0.62, 0.34), (-0.14, 0.48), (0.40, 0.42), (-0.78, -0.16), (0.76, 0.02), (-0.36, -0.46), (0.50, -0.46)): pawn((x, y, 0), gray)
    pawn((0.03, -0.06, 0), "green", True, 1.12)

def headphones(col="aqua", k=1.0):
    with Collect() as c:
        m = mat("hp", col, rough=0.22, coat=1); tube([(-0.66, 0, 0.62), (-0.60, 0, 1.06), (0, 0, 1.34), (0.60, 0, 1.06), (0.66, 0, 0.62)], 0.058, m, bez=True)
        for s in (-1, 1): cyl(0.21, 0.17, (s * 0.66, -0.02, 0.58), (0, 90, 0), 0.06, m); cyl(0.17, 0.10, (s * 0.57, -0.02, 0.58), (0, 90, 0), 0.045, INK()); cyl(0.09, 0.02, (s * 0.755, -0.02, 0.58), (0, 90, 0), 0.008, W())
    return group(c.objs, (0, 0, 0), (0, 0, 0), k)
def dance():
    cols = ["pink", "aqua", "violet", "lemon", "#8f7bff", "lime", "cyan", "orchid", "amber"]; k = 0
    for i in range(3):
        for j in range(3): box((0.46, 0.46, 0.09), (-0.49 + 0.49 * i, -0.49 + 0.49 * j, 0.05), r=0.03, m=mat("fl%d" % k, cols[k], rough=0.25, coat=0.9, emit=1.1 if (i + j) % 2 == 0 else 0.35)); k += 1
    d = dumpling((0.0, 0.02, 0.12), 0.84, arms="cheer", mood="happy"); d.rotation_euler = (0, math.radians(-9), math.radians(6)); h = headphones("#ff5fa2", 0.86); h.location = (0.0, 0.02, 0.10); h.rotation_euler = d.rotation_euler; h.scale = (0.86, 0.86, 0.89)

def hangon():
    with Collect() as c0: _hangon()
    group([o for o in c0.objs if o.parent is None], (0, 0.02, 0), (0, 0, 0), 0.84)
def _hangon():
    wall = mat("wall", "#4a3f86", rough=0.45, coat=0.4); sdf_mesh(lambda X, Y, Z: sd_box(X, Y, Z, (0, 0, 0.92), (0.80, 0.13, 0.92), 0.12) , (-0.95, -0.25, -0.1), (0.95, 0.25, 1.95), 110, wall, (0, 0.30, 0))
    def hold(x, z, col, s=0.15, sq=0.75): 
        rs = random.Random(int(x * 100 + z * 10)); p = [(rs.uniform(-.06, .06), rs.uniform(-.05, .05)) for _ in range(3)]
        def f(X, Y, Z): 
            d = sd_ell(X, Y, Z, (0, 0, 0), (s * 1.2, s * 0.8, s * sq)); 
            for a, b in p: d = smin(d, sd_ell(X, Y, Z, (a * 1.8, 0, b), (s * .8, s * .7, s * .55)), 0.05)
            return d
        sdf_mesh(f, (-0.35, -0.2, -0.3), (0.35, 0.2, 0.3), 70, mat("h" + col, col, rough=0.3, coat=0.9), (x, 0.15, z))
    hold(-0.44, 1.50, "aqua"); hold(0.42, 1.30, "pink"); hold(-0.52, 0.62, "lime", 0.12); hold(0.50, 0.42, "violet", 0.13); hold(0.02, 0.98, "lemon", 0.10); hold(0.08, 1.70, "coral", 0.11)
    sk = mat("rice", "#ffb45e", rough=0.32, coat=0.7, sss=0.2)
    tube([(-0.20, -0.20, 0.72), (-0.50, -0.14, 0.98), (-0.46, -0.02, 1.44)], 0.062, sk, bez=True); tube([(0.22, -0.20, 0.72), (0.54, -0.16, 0.92), (0.42, -0.02, 1.25)], 0.062, sk, bez=True); ball(0.105, (-0.46, 0.00, 1.47), m=sk); ball(0.105, (0.42, 0.00, 1.28), m=sk)
    ball(0.36, (0, -0.20, 0.56), (1.05, 0.92, 0.98), sk); face(0, -0.525, 0.58, 0.78)
    for s in (-1, 1): ball(0.10, (s * 0.15, -0.26, 0.20), (1, 1.1, 0.7), sk)

def lastcard():
    a = card(0.78, 1.10, color="#ff4d5e"); b = card(0.78, 1.10, color="#3f8cff")
    for g, col, s, ang, dx, dy in ((a, "#ff4d5e", "7", 16, -0.30, 0.18), (b, "#3f8cff", "+2", -14, 0.30, 0.02)):
        with Collect() as c: shape(rrect(0.68, 1.00, 0.07), 0.014, 0.004, (0, 0, 0.018), m=mat("lc" + s, col, rough=0.3, coat=0.9)); cyl(0.27, 0.012, (0, 0, 0.028), b=0.003, m=W()); text(s, 0.36 if len(s) < 2 else 0.27, 0.006, (0, 0, 0.038), m=mat("lt" + s, col, rough=0.3, coat=0.9), face=UNB, b=0.002)
        for o in c.objs: o.parent = g
        g.matrix_world = Matrix.Translation((dx, dy, 0.02)) @ Matrix.Rotation(math.radians(64), 4, "X") @ Matrix.Rotation(math.radians(ang), 4, "Z") @ Matrix.Translation((0, 0.57, 0))


def dome(R, m, loc, k=(1, 1, 1)): return ball(R, loc, k, m)
def calendar():
    red = mat("calr", "#ff5a6e", rough=0.28, coat=0.9); pa = mat("calp", "#fffdf8", rough=0.5, coat=0.2, sss=0.15); ring = mat("calring", "#efeaff", rough=0.15, metal=0.85, coat=0.5, sss=0)
    with Collect() as c:
        box((1.30, 0.26, 1.20), (0, 0, 0.60), r=0.12, m=pa, seg=8); 
        sdf_mesh(lambda X, Y, Z: smax(sd_box(X, Y, Z, (0, 0, 0.60), (0.665, 0.145, 0.615), 0.13), 0.86 - Z, 0.02), (-0.75, -0.22, 0.75), (0.75, 0.22, 1.3), 110, red)
        for x in (-0.36, 0.36): tube([(x, -0.10, 1.12), (x, -0.13, 1.34), (x, 0.13, 1.34), (x, 0.10, 1.12)], 0.045, ring, bez=True)
        cols = ["aqua", "amber", "violet", "lime", "pink"]; k = 0
        for r in range(3):
            for q in range(5):
                on = (r, q) in ((0, 3), (1, 1), (1, 2), (2, 4)); box((0.155, 0.04, 0.145), (-0.44 + 0.22 * q, -0.128, 0.70 - 0.215 * r), r=0.018, m=mat("d" + (cols[k % 5] if on else "0"), cols[k % 5] if on else "#e6e1f5", rough=0.4, coat=0.5)); k += on
    group(c.objs, (0, 0.05, 0.02), (-10, 0, -14))
    # the day everyone can make it
    with Collect() as c2: ball(0.25, (0, 0, 0), (1, 0.5, 1), mat("okb", "jade", rough=0.2, coat=1)); tube([(-0.11, -0.135, 0.0), (-0.03, -0.14, -0.085), (0.12, -0.13, 0.09)], 0.034, W())
    group(c2.objs, (0.56, -0.40, 0.34), (-8, 0, 8))
def ticket():
    with Collect() as c:
        pts = [(-0.70, -0.36), (0.70, -0.36)] + [(0.70 - 0.13 * math.sin(t), -0.13 * math.cos(t)) for t in np.linspace(0, math.pi, 13)] + [(0.70, 0.36), (-0.70, 0.36)] + [(-0.70 + 0.13 * math.sin(t), 0.13 * math.cos(t)) for t in np.linspace(0, math.pi, 13)]
        shape(pts, 0.075, 0.025, m=mat("tk", "amber", rough=0.28, coat=0.9)); 
        for i in range(5): capsule((0.30, -0.26 + 0.13 * i - 0.028, 0.040), (0.30, -0.26 + 0.13 * i + 0.028, 0.040), 0.014, W())
        shape(star(0.19, 0.085), 0.03, 0.01, (-0.22, 0.0, 0.05), (0, 0, 8), m=W()); box((0.035, 0.40, 0.012), (0.50, 0, 0.043), r=0.004, m=W())
    return group(c.objs)
def pin(col="#ff4d6d"):
    m = mat("pin", col, rough=0.18, coat=1.0, sss=0.12)
    f = lambda X, Y, Z: smax(smin(np.sqrt(X ** 2 + Y ** 2 + (Z - 1.10) ** 2) - 0.40, sd_cap(X, Y, Z, (0, 0, 0.88), (0, 0, 0.10), 0.28, 0.03), 0.14), -(np.hypot(X, Z - 1.10) - 0.155), 0.03)
    with Collect() as c: sdf_mesh(f, (-0.5, -0.5, 0), (0.5, 0.5, 1.6), 120, m); ball(0.158, (0, -0.17, 1.10), (1, 1.15, 1), W())
    return group(c.objs)
def go():
    t = ticket(); t.matrix_world = Matrix.Translation((0.18, 0.18, 0.44)) @ Matrix.Rotation(math.radians(20), 4, "Z") @ Matrix.Rotation(math.radians(66), 4, "X") @ Matrix.Rotation(math.radians(13), 4, "Z")
    p = pin(); p.location = (-0.36, -0.30, 0.0); p.rotation_euler = (math.radians(-4), math.radians(-9), 0)
def bowl():
    w = mat("bowl", "#ff5a5f", rough=0.16, coat=1.0, sss=0.08); inn = mat("bowli", "#fffaf2", rough=0.2, coat=1)
    lathe(round_profile([(0, 0.0), (0.30, 0.0), (0.32, 0.08), (0.58, 0.28), (0.76, 0.62), (0.70, 0.62), (0.53, 0.34), (0, 0.20)], 0.05), w); torus(0.73, 0.036, (0, 0, 0.62), m=inn)
    cyl(0.665, 0.03, (0, 0, 0.53), b=0.01, m=mat("soup", "#ff9b3d", rough=0.08, coat=1.0, sss=0.2))
    nd = mat("nood", "#ffe08a", rough=0.32, coat=0.7, sss=0.25); rs = random.Random(3)
    for i in range(16):
        r = 0.16 + 0.025 * i; a = i * 2.39996; pts = [(r * math.cos(a + t) * 0.92 + rs.uniform(-.02, .02), r * math.sin(a + t) * 0.92, 0.565 + 0.035 * math.sin(t * 3 + i) + 0.02) for t in np.linspace(0, 3.4, 9)]; tube(pts, 0.034, nd, bez=True)
    ball(0.21, (0.26, -0.20, 0.60), (1, 1, 0.55), W()); ball(0.115, (0.26, -0.215, 0.70), (1, 1, 0.55), mat("yolk", "#ff9a1f", rough=0.12, coat=1, sss=0.2))
    for i in range(6): torus(0.045, 0.018, (-0.30 + 0.11 * (i % 3), -0.30 + 0.10 * (i // 3), 0.63 + 0.012 * i), (rs.uniform(-40, 40), rs.uniform(-40, 40), 0), mat("scal", "#4fd36b", rough=0.35, coat=0.6))
    ch = mat("chop", "#5a3df0", rough=0.25, coat=0.95); tip = mat("chopt", "gold", rough=0.2, metal=0.8, coat=0.5, sss=0)
    for dx, dy in ((0, 0), (0.115, 0.06)): capsule((-0.18 + dx, 0.10 + dy, 0.58), (0.74 + dx, 0.62 + dy, 1.34), 0.032, ch); capsule((0.70 + dx, 0.598 + dy, 1.307), (0.755 + dx, 0.629 + dy, 1.352), 0.037, tip)
def shop():
    wall = mat("shopw", "#fff6ec", rough=0.4, coat=0.4, sss=0.12); wood = mat("shopb", "#5a3df0", rough=0.3, coat=0.8)
    box((1.24, 0.74, 0.98), (0, 0.10, 0.52), r=0.05, m=wall); box((1.36, 0.86, 0.09), (0, 0.10, 0.045), r=0.03, m=wood)
    box((0.36, 0.04, 0.60), (-0.32, -0.275, 0.40), r=0.04, m=mat("door", "aqua", rough=0.2, coat=1)); ball(0.030, (-0.20, -0.31, 0.40), m=mat("knob", "gold", rough=0.15, metal=0.9, coat=0.4, sss=0))
    box((0.50, 0.04, 0.36), (0.27, -0.275, 0.52), r=0.04, m=mat("win", "#ffd76b", rough=0.1, coat=1, emit=0.9)); box((0.58, 0.14, 0.06), (0.27, -0.31, 0.315), r=0.025, m=wood)
    for i, col in enumerate(("pink", "lime", "coral")): ball(0.065, (0.11 + 0.16 * i, -0.32, 0.40), m=mat("fr" + col, col, rough=0.25, coat=1))
    n = 7
    for i in range(n):
        x = -0.72 + 1.44 / n * (i + 0.5); m = mat("aw%d" % (i % 2), "#ff4d6d" if i % 2 == 0 else "#ffffff", rough=0.28, coat=0.9)
        sdf_mesh(lambda X, Y, Z: smax(np.maximum(np.abs(X) - 0.1035, np.maximum(np.abs((Z) - (0.0 + (Y) * 0.62)) - 0.045, np.abs(Y) - 0.26)), np.maximum(-9, -9), 0.01), (-0.12, -0.32, -0.25), (0.12, 0.32, 0.25), 60, m, (x, -0.40, 0.98))
        cyl(0.1035, 0.075, (x, -0.645, 0.815), (90, 0, 0), 0.02, m)
    box((1.06, 0.12, 0.38), (0, -0.20, 1.42), r=0.09, m=mat("sign", "#ffb82e", rough=0.25, coat=0.95)); text("开团", 0.44, 0.012, (0, -0.27, 1.42), (90, 0, 0), mat("signt", "ink", rough=0.3, coat=0.8), CJK, b=0.003)
def split():
    pa = mat("rcp", "#fffdf8", rough=0.45, coat=0.25, sss=0.15); w = 0.50; ln = mat("ln", "#cfc8ea", rough=0.5, coat=0.2); n = 10
    def half(side, col, sym):
        cut = [(side * 0.045 * (1 if i % 2 else -1), 0.66 - 1.32 * i / n) for i in range(n + 1)]
        m = 5; foot = [(side * w * i / m, -0.66 + (0.07 if i % 2 else 0)) for i in range(1, m + 1)]
        pts = cut + foot + [(side * w, 0.66)]
        if side < 0: pts = pts[::-1]
        with Collect() as c:
            shape(pts, 0.05, 0.012, m=pa)
            for i, L in enumerate((0.27, 0.20, 0.27)): capsule((side * 0.13, 0.46 - 0.16 * i, 0.028), (side * (0.13 + L), 0.46 - 0.16 * i, 0.028), 0.028, ln)
            o = ball(0.175, (side * 0.265, -0.24, 0.03), (1, 1, 0.42), mat("tot" + sym, col, rough=0.2, coat=1)); text(sym, 0.20, 0.012, (side * 0.265, -0.24, 0.098), m=W(), face=UNB, b=0.004)
        return group(c.objs)
    for side, col, dx, rz in ((-1, "#ff4d8d", -0.17, 11), (1, "#2ec4ff", 0.17, -11)):
        g = half(side, col, "$"); g.matrix_world = Matrix.Translation((dx, 0.12, 0.72)) @ Matrix.Rotation(math.radians(66), 4, "X") @ Matrix.Rotation(math.radians(rz), 4, "Z")
    coinpile((0.62, -0.40, 0), 3); coin("", "gold", (-0.66, -0.42, 0.045), (0, 0, 0), 0.9)
def coin(s, col, loc, rot, k=1.0, face=None):
    m = mat("coin" + col, col, rough=0.2, metal=0.75 if col == "gold" else 0.0, coat=0.9, sss=0)
    with Collect() as c: cyl(0.30, 0.085, b=0.022, m=m); torus(0.245, 0.016, (0, 0, 0.044), m=m); text(s, 0.34, 0.012, (0, 0, 0.046), m=mat("cs" + col, "#fff6da" if col == "gold" else "#ffffff", rough=0.2, metal=0.3, coat=1, sss=0), face=face or UNB, b=0.006)
    return group(c.objs, loc, rot, k)
def coinpile(loc, n, s="$"):
    for i in range(n): coin(s if i == n - 1 else "", "gold", (loc[0] + 0.02 * math.sin(i * 2.2), loc[1] + 0.02 * math.cos(i * 1.7), loc[2] + 0.045 + i * 0.088), (0, 0, 25 * i))
def currency():
    with Collect() as cc: _currency()
    group([o for o in cc.objs if o.parent is None], (0, 0, 0.17), (0, 0, 0), 0.95)
def _currency():
    a = coin("$", "gold", (0, 0, 0), (0, 0, 0), 1.72); b = coin("¥", "#ff5a6e", (0, 0, 0), (0, 0, 0), 1.72)
    b.matrix_world = Matrix.Translation((-0.34, 0.16, 0.60)) @ Matrix.Rotation(math.radians(12), 4, "Z") @ Matrix.Rotation(math.radians(66), 4, "X") @ Matrix.Diagonal((1.72,) * 3 + (1,))
    a.matrix_world = Matrix.Translation((0.40, -0.24, 0.52)) @ Matrix.Rotation(math.radians(-10), 4, "Z") @ Matrix.Rotation(math.radians(64), 4, "X") @ Matrix.Diagonal((1.62,) * 3 + (1,))
    ar = mat("arr", "aqua", rough=0.2, coat=1, emit=0.15)
    for s in (1, -1):
        pts = [(s * 0.86 * math.cos(math.radians(t)) , 0.0, 0.62 + 0.80 * s * math.sin(math.radians(t))) for t in np.linspace(38, 92, 12)]; tube(pts, 0.045, ar); p = Vector(pts[0]); 
        shape([(0.13, 0), (-0.09, 0.13), (-0.09, -0.13)], 0.07, 0.025, (p.x + s * 0.03, p.y, p.z - s * 0.05), (90, -(-62 if s > 0 else 118) , 0), ar)
def clock():
    b = mat("clkb", "#2ec4ff", rough=0.2, coat=1.0); w = W(); ink = INK(); red = mat("clkr", "#ff4d6d", rough=0.2, coat=1); met = mat("clkm", "#f1edff", rough=0.12, metal=0.85, coat=0.5, sss=0)
    with Collect() as c:
        cyl(0.62, 0.34, (0, 0, 0.74), (90, 0, 0), 0.09, b); cyl(0.50, 0.03, (0, -0.172, 0.74), (90, 0, 0), 0.01, w)
        for i in range(12): a = math.radians(30 * i); capsule((0.42 * math.sin(a), -0.192, 0.74 + 0.42 * math.cos(a)), ((0.36 if i % 3 == 0 else 0.39) * math.sin(a), -0.192, 0.74 + (0.36 if i % 3 == 0 else 0.39) * math.cos(a)), 0.018 if i % 3 == 0 else 0.011, ink)
        capsule((0, -0.205, 0.74), (-0.17, -0.205, 0.86), 0.028, ink); capsule((0, -0.212, 0.74), (0.21, -0.212, 0.99), 0.022, ink); ball(0.045, (0, -0.215, 0.74), (1, 0.6, 1), red)
        bell = mat("bell", "#ffd23f", rough=0.18, coat=1)
        for s in (-1, 1): ball(0.225, (s * 0.38, 0, 1.33), (1, 1, 0.70), bell, 48).rotation_euler = (0, math.radians(s * 32), 0); capsule((s * 0.36, 0, 0.26), (s * 0.50, -0.02, 0.05), 0.062, b)
        capsule((0, 0, 1.36), (0, 0, 1.50), 0.030, met); ball(0.062, (0, 0, 1.54), m=red); tube([(-0.17, 0, 1.52), (-0.17, 0, 1.68), (0.17, 0, 1.68), (0.17, 0, 1.52)], 0.028, met, bez=True)
    group(c.objs, (0, 0.02, 0), (-6, 0, -10), 0.98)
def scale():
    b = mat("scb", "#22cf8b", rough=0.22, coat=1.0); w = W(); ink = INK(); met = mat("scm", "#f1edff", rough=0.14, metal=0.85, coat=0.5, sss=0)
    with Collect() as c:
        sdf_mesh(lambda X, Y, Z: sd_box(X, Y, Z, (0, 0, 0.42), (0.56 - 0.12 * np.clip(Z, 0, 1), 0.36, 0.42), 0.15), (-0.7, -0.5, -0.1), (0.7, 0.5, 1.0), 110, b); cyl(0.30, 0.04, (0, -0.355, 0.44), (90, 0, 0), 0.012, w)
        for i in range(9): a = math.radians(-120 + 30 * i); capsule((0.245 * math.sin(a), -0.380, 0.44 + 0.245 * math.cos(a)), (0.205 * math.sin(a), -0.380, 0.44 + 0.205 * math.cos(a)), 0.012, ink)
        capsule((0, -0.39, 0.44), (0.12, -0.39, 0.60), 0.02, mat("ndl", "#ff4d6d", rough=0.2, coat=1)); ball(0.036, (0, -0.392, 0.44), (1, .6, 1), ink)
        cyl(0.10, 0.12, (0, 0, 0.89), b=0.02, m=met); lathe(round_profile([(0, 0.96), (0.40, 0.95), (0.64, 1.06), (0.66, 1.10), (0.40, 1.01), (0, 1.01)], 0.02), met)
        ball(0.215, (-0.20, -0.02, 1.20), (1, 1, 0.93), mat("apple", "#ff4757", rough=0.16, coat=1, sss=0.12)); capsule((-0.20, -0.02, 1.38), (-0.17, -0.02, 1.47), 0.018, ink); ball(0.07, (-0.10, -0.02, 1.45), (1.3, 0.6, 0.45), mat("leaf", "lime", rough=0.3, coat=0.8))
        ball(0.165, (0.20, 0.10, 1.17), m=mat("org", "#ff9f1a", rough=0.35, coat=0.7, sss=0.15)); ball(0.12, (0.18, -0.24, 1.12), (1, 1, 1), mat("lem", "lemon", rough=0.25, coat=0.9))
    group(c.objs, (0, 0.02, 0), (0, 0, -9))
def jar():
    g = mat("jg", "#dff1ff", rough=0.04, coat=1, sss=0, alpha=0.20)
    lathe(round_profile([(0, 0.0), (0.50, 0.0), (0.58, 0.12), (0.58, 0.86), (0.42, 1.04), (0.42, 1.14), (0.36, 1.14), (0.36, 1.0), (0.52, 0.82), (0.52, 0.14), (0, 0.08)], 0.09), g, 96); lathe(round_profile([(0, 1.13), (0.46, 1.13), (0.47, 1.18), (0.45, 1.33), (0, 1.35)], 0.05), mat("lid", "#ff5fa2", rough=0.22, coat=1))
    rs = random.Random(5); cols = ["lemon", "amber", "pink", "aqua", "lime", "violet", "coral"]
    for i in range(26):
        a = i * 2.39996; r = 0.36 * math.sqrt((i % 13 + 0.5) / 13); z = 0.18 + 0.20 * (i // 9) + rs.uniform(-.03, .05); col = cols[i % 7]
        shape(star(0.135, 0.068), 0.085, 0.034, (r * math.cos(a), r * math.sin(a), z), (90 + rs.uniform(-40, 40), rs.uniform(-40, 40), rs.uniform(0, 70)), mat("stj" + col, col, rough=0.25, coat=1, emit=0.35))
    s = shape(star(0.26, 0.125), 0.13, 0.055, (0.60, -0.42, 0.22), (76, 8, 10), mat("bigs", "#ffd23f", rough=0.18, coat=1, emit=0.15))
def beer():
    g = mat("mug", "#ffdf9a", rough=0.05, coat=1, sss=0, alpha=0.12); b = mat("mugb", "#ff9200", rough=0.12, coat=1, sss=0.05, emit=0.5); f = mat("mugf", "#fffaf0", rough=0.45, coat=0.2, sss=0.3)
    lathe(round_profile([(0, 0.02), (0.44, 0.02), (0.46, 0.08), (0.44, 1.0), (0.39, 1.0), (0.40, 0.12), (0, 0.12)], 0.03), g, 96); lathe(round_profile([(0, 0.13), (0.385, 0.13), (0.380, 0.86), (0, 0.86)], 0.02), b, 96)
    tube([(0.42, 0, 0.80), (0.74, 0, 0.80), (0.76, 0, 0.28), (0.42, 0, 0.26)], 0.062, mat("mugh", "#ffe7ac", rough=0.08, coat=1, sss=0.1), bez=True)
    rs = random.Random(2)
    for i in range(15): a = i * 2.39996; r = 0.36 * math.sqrt(i / 15); ball(0.15 + 0.03 * rs.random(), (r * math.cos(a), r * math.sin(a), 0.98 + 0.13 * (1 - r / 0.4) + 0.03 * rs.random()), m=f, seg=28)
    ball(0.12, (-0.30, -0.36, 0.92), (0.8, 0.8, 1.5), f, 28)
    for i in range(7): ball(0.026, (0.38 * math.cos(-1.9 + i * 0.2), 0.385 * math.sin(-1.9 + i * 0.2), 0.28 + 0.075 * ((i * 5) % 7)), m=mat("bub2", "#ffe9b8", rough=0.1, coat=1, emit=0.5), seg=14)
def stool():
    r = mat("stl", "#ff4d6d", rough=0.24, coat=0.95, sss=0.08)
    f = lambda X, Y, Z: smin(smax(sd_box(X, Y, Z, (0, 0, 0.98), (0.56, 0.56, 0.10), 0.09), -(np.hypot(X, Y) - 0.085), 0.03), np.minimum.reduce([sd_cap(X, Y, Z, (sx * 0.40, sy * 0.40, 0.95), (sx * 0.58, sy * 0.58, 0.09), 0.085) for sx in (-1, 1) for sy in (-1, 1)]), 0.09)
    with Collect() as c:
        sdf_mesh(f, (-0.75, -0.75, -0.02), (0.75, 0.75, 1.15), 130, r); q = [(0.505, 0.505), (-0.505, 0.505), (-0.505, -0.505), (0.505, -0.505)]
        for i in range(4): a, b = q[i], q[(i + 1) % 4]; capsule((a[0], a[1], 0.46), (b[0], b[1], 0.46), 0.05, r)
    group(c.objs, (0, 0.02, 0), (0, 0, 24))
def abacus():
    fr = mat("abf", "#6c4cff", rough=0.25, coat=0.95); rod = mat("abr", "gold", rough=0.2, metal=0.85, coat=0.4, sss=0); cols = ["#ff5a6e", "#ffb82e", "#22cf8b", "#2ec4ff", "#ff7ac8"]
    with Collect() as c:
        for x in (-0.76, 0.76): box((0.11, 0.17, 1.12), (x, 0, 0.56), r=0.05, m=fr)
        for z in (0.06, 1.06): box((1.63, 0.17, 0.12), (0, 0, z), r=0.05, m=fr)
        for i in range(5):
            z = 0.215 + 0.172 * i; capsule((-0.72, 0, z), (0.72, 0, z), 0.018, rod); k = [4, 2, 5, 3, 6][i]; 
            for j in range(8): x = (-0.625 + 0.126 * j) if j < k else (0.625 - 0.126 * (7 - j)); ball(0.076, (x, 0, z), (0.80, 1.05, 1.05), mat("ab%d" % i, cols[i], rough=0.18, coat=1), 28)
    group(c.objs, (0, 0.06, 0.02), (-10, 0, -12))
    coinpile((0.56, -0.52, 0), 3)
def nye():
    # a bottle that has just popped, two flutes and sparks
    gl = mat("chb", "#0f8f5c", rough=0.08, coat=1, sss=0); foil = mat("chf", "gold", rough=0.22, metal=0.85, coat=0.5, sss=0)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.25, 0), (0.26, 0.08), (0.26, 0.66), (0.10, 0.98), (0.09, 1.28), (0.12, 1.28), (0.12, 1.34), (0, 1.34)], 0.07), gl); lathe(round_profile([(0.101, 0.94), (0.125, 0.96), (0.108, 1.30), (0.13, 1.30), (0.13, 1.36), (0, 1.36)], 0.02), foil); lathe([(0.262, 0.22), (0.268, 0.23), (0.268, 0.56), (0.262, 0.57)], mat("chl", "#fff6e6", rough=0.5)); shape(star(0.10, 0.045), 0.012, 0.004, (0, -0.272, 0.40), (90, 0, 0), foil)
    group(c.objs, (-0.34, 0.16, 0.02), (0, -11, 0))
    for x, y, t in ((0.24, -0.30, -7), (0.66, -0.10, 9)):
        with Collect() as c:
            lathe(round_profile([(0, 0), (0.17, 0), (0.17, 0.02), (0.03, 0.05), (0.026, 0.34), (0.12, 0.46), (0.15, 0.92), (0.13, 0.92), (0.10, 0.50), (0, 0.42)], 0.02), mat("fl", "#f2f7ff", rough=0.04, coat=1, sss=0, alpha=0.26)); lathe(round_profile([(0, 0.44), (0.09, 0.50), (0.128, 0.80), (0, 0.80)], 0.01), mat("chp", "#ffd257", rough=0.1, coat=1, emit=0.6))
        group(c.objs, (x, y, 0), (0, t, 0))
    ball(0.075, (-0.66, 0.16, 1.60), (1, 1, 1.15), mat("cork", "#e8b67a", rough=0.7, coat=0))
    for i, (x, z, col) in enumerate(((-0.95, 1.40, "pink"), (-0.36, 1.62, "lemon"), (0.10, 1.40, "aqua"), (-1.0, 1.02, "lime"), (0.50, 1.24, "violet"), (0.86, 1.10, "pink"), (-0.10, 1.14, "amber"))): shape(star(0.085, 0.036, 4) if i % 2 else star(0.07, 0.032), 0.03, 0.01, (x, -0.05, z), (70, i * 20, 0), mat("sk" + col, col, rough=0.25, coat=1, emit=0.9))
def lantern():
    with Collect() as cc: _lantern()
    group([o for o in cc.objs if o.parent is None], (0, 0, 0.02), (0, 0, 0), 0.93)
def _lantern():
    r = mat("lan", "#ff2f3f", rough=0.32, coat=0.6, sss=0.25, emit=0.42); g = mat("lang", "gold", rough=0.2, metal=0.8, coat=0.5, sss=0)
    with Collect() as c:
        n = 14; 
        for i in range(n):
            a = 2 * math.pi * i / n; ball(0.16, (0.46 * math.cos(a), 0.46 * math.sin(a), 0.86), (1.12, 1.12, 2.85), r, 28)
        ball(0.50, (0, 0, 0.86), (1.02, 1.02, 0.86), r); cyl(0.30, 0.10, (0, 0, 1.32), b=0.03, m=g); cyl(0.30, 0.10, (0, 0, 0.40), b=0.03, m=g); tube([(0, 0, 1.36), (0, 0, 1.62)], 0.022, g); torus(0.07, 0.020, (0, 0, 1.68), (90, 0, 0), g)
        for i in range(9): a = 2 * math.pi * i / 9; capsule((0.09 * math.cos(a), 0.09 * math.sin(a), 0.36), (0.12 * math.cos(a), 0.12 * math.sin(a), 0.03), 0.024, mat("tas", "#ffb01f", rough=0.4, coat=0.4))
        text("福", 1.05, 0.02, (0, -0.655, 0.86), (90, 0, 0), mat("fu", "#ffd86b", rough=0.25, metal=0.4, coat=0.8, sss=0, emit=0.5), SERIF, b=0.006)
    group(c.objs, (0, 0, 0.04))

def vip():
    # 骰子团子 in a gold crown, on a cushion: a member's place at the table (changle.ca/member)
    from undercover import w_crown
    red = mat("cush", "#7a4dff", rough=0.42, coat=0.35, sss=0.1); trim = mat("cusht", "gold", rough=0.2, metal=0.85, coat=0.5, sss=0)
    box((1.72, 1.50, 0.34), (0, 0.02, 0.17), r=0.17, m=red, seg=12)
    tube([(0.80 * math.copysign(abs(math.cos(t)) ** 0.45, math.cos(t)), 0.02 + 0.69 * math.copysign(abs(math.sin(t)) ** 0.45, math.sin(t)), 0.17) for t in [2 * math.pi * i / 72 for i in range(73)]], 0.028, trim)
    for x in (-1, 1):
        for y in (-1, 1): ball(0.075, (0.82 * x, 0.02 + 0.71 * y, 0.17), m=trim)
    with Collect() as c:
        dumpling(arms="cheer", mood="happy"); w_crown()
    group([o for o in c.objs if o.parent is None], (0, 0, 0.29), (0, 0, 0), 0.98)
    for x, z, k in ((-1.02, 1.72, 0.13), (1.04, 1.40, 0.10), (0.92, 0.72, 0.07)): shape(star(k, k * 0.42), 0.05, 0.015, (x, -0.10, z), (90, 0, 0), mat("sp%.1f" % z, "gold", rough=0.2, metal=0.6, coat=0.6, sss=0))


def peaks():
    # 见山 (jian.changle.ca): a mountain painted blue and green, the moon behind it and mist round its foot
    rock = mat("rock", "#ffffff", rough=0.28, coat=0.9, sss=0.04); nt = rock.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); half = nt.nodes.new("ShaderNodeMath"); ramp = nt.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements
    for k, (at, col) in enumerate(((0.10, "#e8963f"), (0.25, "#35c98a"), (0.55, "#0d9c98"), (0.88, "#2456e0"))):
        el = e[k] if k < 2 else e.new(at); el.position = at; el.color = srgb(col)
    half.operation = "MULTIPLY"; half.inputs[1].default_value = 0.6
    for a, b in ((tc.outputs["Object"], sep.inputs[0]), (sep.outputs["Z"], half.inputs[0]), (half.outputs[0], ramp.inputs[0]), (ramp.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])): nt.links.new(a, b)
    def hill(X, Y, Z):
        d = None
        for x, y, h, foot, tip, lean in ((-0.12, 0.12, 1.36, 0.62, 0.20, 0.05), (0.50, 0.02, 0.92, 0.50, 0.17, 0.06), (-0.66, -0.02, 0.76, 0.44, 0.16, -0.03), (0.16, -0.26, 0.42, 0.36, 0.15, 0.0)):
            q = sd_cap(X, Y, Z, (x, y, 0.0), (x + lean, y, h), foot, tip) + 0.020 * np.sin(np.arctan2(Y - y, X - x) * 6 + x * 9) * np.clip(Z / h, 0, 1) * np.clip(1.25 - 1.45 * Z / h, 0, 1)
            d = q if d is None else smin(d, q, 0.13)
        return smax(d, -Z, 0.04)
    moon = ball(0.33, (0.37, 0.75, 1.30), m=mat("moon", "#ffdf8a", rough=0.32, coat=0.8, sss=0.2, emit=0.5))
    hills = sdf_mesh(hill, (-1.2, -0.75, -0.05), (1.15, 0.85, 1.66), 160, rock)
    def mist(X, Y, Z):
        d = None
        for x, y, z, r in ((-1.02, -0.36, 0.15, 0.15), (-0.74, -0.54, 0.22, 0.22), (-0.42, -0.66, 0.17, 0.17), (-0.12, -0.72, 0.13, 0.13), (0.18, -0.72, 0.13, 0.13), (0.46, -0.66, 0.19, 0.19), (0.78, -0.52, 0.27, 0.25), (1.06, -0.34, 0.17, 0.17)):
            q = np.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2) - r; d = q if d is None else smin(d, q, 0.13)
        return smax(d, 0.02 - Z, 0.05)
    fog = sdf_mesh(mist, (-1.3, -1.0, -0.02), (1.4, 0.0, 0.66), 170, mat("fog", "#ffffff", rough=0.36, coat=0.55, sss=0.3))
    # as wide as the toys beside it on the Tools tab
    return group([moon, hills, fog], scale=0.8)


def passphrase():
    # 接头暗号: two agents back to back, a word between them
    import passphrase as own
    with Collect() as a: own.agent("red", 0)
    group([o for o in a.objs if o.parent is None], (-0.53, -0.10, 0), (0, -3, -16), 0.69)
    with Collect() as b: own.agent("blue", 1)
    group([o for o in b.objs if o.parent is None], (0.47, -0.02, 0), (0, 3, 16), 0.69)
    with Collect() as c:
        box((1.02, 0.07, 0.70), (0, 0, 0), r=0.05, m=mat("idc", "#fff6df", rough=0.5, coat=0.3)); box((0.24, 0.02, 0.30), (-0.32, -0.04, 0.06), r=0.02, m=mat("idp", "#8f7bff", rough=0.4))
        for z, w in ((0.17, 0.46), (0.05, 0.46), (-0.07, 0.30)): box((w, 0.02, 0.05), (0.18 - (0.46 - w) / 2, -0.04, z), r=0.01, m=mat("idl", "#5f5878", rough=0.6))
        box((0.86, 0.02, 0.09), (0, -0.04, -0.24), r=0.01, m=mat("ids", "#ffb82e", rough=0.4))
    group(c.objs, (-0.02, 0.36, 1.24), (-8, -7, 0), 1.0)

def spill():
    # 端稳了: a bowl far too full, over a very worried head
    import spill as own
    with Collect() as c: own.toy()
    group([o for o in c.objs if o.parent is None], (0, 0, -0.04), (0, 0, 0), 0.74)

def crack():
    # 憋住别笑: one who is holding it in with everything it has, and one who couldn't
    import crack as own
    with Collect() as c: own.toy()
    group([o for o in c.objs if o.parent is None], (-0.23, 0, 0), (0, 0, 0), 0.80)

def topoff():
    # 顶住了: a glass to the brim on a head, and no hands
    import topoff as own
    with Collect() as c: own.toy()
    group([o for o in c.objs if o.parent is None], (0, 0, -0.02), (0, 0, 0), 0.74)

def saynext():
    # 接得上: a microphone with a fuse
    import saynext as own
    with Collect() as c: own.toy()
    group([o for o in c.objs if o.parent is None], (0, 0, 0.05), (0, 0, 0), 0.92)

def shot():
    # 追着镜头跑: a phone with legs, and somebody after it
    import shot as own
    with Collect() as c: own.toy()
    group([o for o in c.objs if o.parent is None], (-0.10, 0, 0.05), (0, 0, 0), 0.76)

# 趁热打铁: the round iron 天 white-hot on the anvil, the hammer just off it, and the two sides' beads at its foot
def strike():
    iron = mat("anvil", "#4a4391", rough=0.26, coat=0.9, metal=0.35, sss=0)
    hot = mat("hot", "#ff3600", rough=0.5, coat=0.45, sss=0, emit=0.34); white = mat("whitehot", "#ffc93a", rough=0.4, coat=0.3, sss=0, emit=1.5)
    def f(X, Y, Z):
        top = sd_box(X, Y, Z, (0.10, 0, 0.70), (0.66, 0.32, 0.13), 0.06); horn = sd_cap(X, Y, Z, (-0.44, 0, 0.71), (-1.04, 0, 0.79), 0.19, 0.055)
        waist = sd_box(X, Y, Z, (0.08, 0, 0.40), (0.25, 0.22, 0.30), 0.10); foot = sd_box(X, Y, Z, (0.08, 0, 0.12), (0.58, 0.38, 0.12), 0.07)
        return smin(smin(smin(top, horn, 0.10), waist, 0.16), foot, 0.14)
    sdf_mesh(f, (-1.2, -0.5, -0.05), (0.9, 0.5, 0.95), 150, iron)
    with Collect() as c:
        lathe(round_profile([(0, 0), (0.44, 0), (0.47, 0.03), (0.47, 0.17), (0.44, 0.20), (0.375, 0.20), (0.355, 0.165), (0, 0.165)], 0.025), hot)
        torus(0.412, 0.022, (0, 0, 0.200), m=white)
        text("天", 0.66, 0.02, (0, 0.0, 0.185), m=white, face=BRUSH, b=0.006)
    group(c.objs, (0.0, -0.10, 0.93), (38, -5, 6))
    with Collect() as c:
        steel = mat("head", "#dfe3ff", rough=0.2, coat=1.0, metal=0.25, sss=0)
        cyl(0.205, 0.30, (0, 0, -0.20), b=0.05, m=steel); box((0.30, 0.30, 0.30), (0, 0, 0.02), r=0.05, m=steel); cyl(0.165, 0.20, (0, 0, 0.23), b=0.05, m=steel)
        lathe([(0.2055, -0.125), (0.214, -0.115), (0.214, -0.075), (0.2055, -0.065)], mat("ring", "gold", rough=0.2, coat=1))
        capsule((0.10, 0, 0.02), (1.02, 0, 0.02), 0.072, mat("handle", "jade", rough=0.3, coat=0.9)); capsule((0.62, 0, 0.02), (1.02, 0, 0.02), 0.090, mat("grip", "ink", rough=0.35, coat=0.9, sss=0))
    group(c.objs, (0.40, -0.16, 1.66), (8, 38, -8), 0.98)
    spark = mat("spark", "#ffd45e", rough=0.4, coat=0, sss=0, emit=1.9); ember = mat("ember", "#ff9a1f", rough=0.4, coat=0, sss=0, emit=1.0)
    for x, z, k, r in ((-0.52, 1.42, 1.0, 10), (-0.80, 1.16, 0.62, 30), (-0.26, 1.72, 0.66, -12), (0.66, 1.10, 0.62, 24)): shape(star(0.115 * k, 0.034 * k, 4, 90 + r), 0.04, 0.012, (x, -0.34, z), (72, 0, 0), spark)
    for a, b in (((-0.42, 1.20), (-0.62, 1.29)), ((-0.36, 1.36), (-0.50, 1.55)), ((-0.10, 1.48), (-0.13, 1.68)), ((0.52, 1.02), (0.74, 0.98)), ((-0.50, 1.03), (-0.72, 1.02))): tube([(a[0], -0.32, a[1]), (b[0], -0.32, b[1])], 0.017, ember)
    for x, y, r, col in ((-0.74, -0.40, 0.17, "amber"), (-0.45, -0.62, 0.13, "jade"), (0.92, -0.34, 0.16, "jade"), (0.70, -0.62, 0.115, "amber")): ball(r, (x, y, r), m=mat("bead", col, rough=0.1, coat=1.0, sss=0.1))

GAMES = dict(strike=(strike, "#ff6a1f"), shot=(shot, "#a9c4ff"), saynext=(saynext, "#dbe24a"), topoff=(topoff, "#3df0c4"), crack=(crack, "#ffb3a1"), spill=(spill, "#5ad1ff"), passphrase=(passphrase, "#ff7352"), truth=(truth, "pink"), rogue=(rogue, "coral"), trip=(trip, "vermilion"), superlatives=(superlatives, "tangerine"), king=(king, "amber"), drama=(drama, "honey"), postit=(postit, "lemon"), limbo=(limbo, "lime"), prompts=(prompts, "mint"), euchre=(euchre, "jade"), dice=(dice, "aqua"), freeze=(freeze, "cyan"), wheel=(wheel, "blue"), undercover=(undercover, "periwinkle"), straightface=(straightface, "#9d7bff"), tune=(tune, "violet"), punchline=(punchline, "orchid"), draw=(draw, "rose"), dj=(dj, "#ff5ad8"), hide=(hide, "green"), dance=(dance, "#8f7bff"), hangon=(hangon, "#ff9f43"), lastcard=(lastcard, "#d36cff"))
TOOLS = dict(when=(calendar, "#ff5a6e"), go=(go, "amber"), eat=(bowl, "coral"), tuan=(shop, "#ff4d6d"), split=(split, "pink"), currency=(currency, "gold"), clock=(clock, "cyan"), price=(scale, "jade"), wish=(jar, "lemon"), tip=(beer, "amber"), join=(stool, "#ff4d6d"), finance=(abacus, "violet"), jian=(peaks, "jade"), nye=(nye, "gold"), cny=(lantern, "#ff2f3f"), vip=(vip, "gold"))
ALL = {**GAMES, **TOOLS}

def cloche():
    """the lid every dish wears until its picture has arrived"""
    s = mat("dome", "#cfc8f5", rough=0.16, metal=0.75, coat=0.8, sss=0)
    lathe(round_profile([(0.0, 1.02), (0.30, 1.0), (0.62, 0.84), (0.84, 0.52), (0.92, 0.12), (1.0, 0.10), (1.02, 0.06), (0.92, 0.05), (0.80, 0.50), (0, 0.96)], 0.05), s, 160)
    ball(0.115, (0, 0, 1.13), m=mat("knob", "gold", rough=0.18, metal=0.85, coat=0.5, sss=0)); cyl(0.07, 0.10, (0, 0, 1.03), b=0.02, m=s)
ALL["cloche"] = (cloche, "violet")
