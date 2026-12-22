"""Models the whole dancer (dancer.py, wardrobe.py), hangs it on its bones, works out how much light its
folds get, and packs it for the pages: ../assets/dancer/dancer.gz (src/client/stage/pack.ts reads it).
    python pack.py            everything (about 6 minutes)"""
import json, struct, sys, time
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import dancer as D
import mesh as M
import wardrobe as W

OUT = Path(__file__).resolve().parent.parent / "assets" / "dancer" / "dancer.gz"
B = {b: i for i, b in enumerate(D.BONES)}
t0 = time.time()
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def along(p, a, b):
    """how far along a to b (metres past a), and how far off that line"""
    d = (b - a) / np.linalg.norm(b - a)
    t = (p - a) @ d
    return t, np.linalg.norm(p - a - t[:, None] * d, axis=1)


def rigid(bone):
    def w(v):
        out = np.zeros((len(v), len(B)))
        out[:, B[bone]] = 1
        return out

    return w


def trunk(v, out, rest):
    """hips, spine, chest by height, for what `rest` leaves"""
    y = v[:, 1]
    low = step(D.HIP_Y + D.SPINE_Y + 0.05, D.HIP_Y + 0.02, y)
    high = step(D.HIP_Y + D.SPINE_Y + 0.02, D.CHEST[1] + 0.05, y)
    out[:, B["hips"]] += rest * low
    out[:, B["chest"]] += rest * high * (1 - low)
    out[:, B["spine"]] += rest * (1 - high) * (1 - low)


def w_top(v):
    out = np.zeros((len(v), len(B)))
    rest = np.ones(len(v))
    for s in "RL":
        t, off = along(v, D.SH[s], D.EL[s])
        arm = step(-0.075, 0.075, t) * (1 - step(0.085, 0.150, off))
        lo = step(-0.050, 0.050, t - D.UPPER_ARM)
        out[:, B["up" + s]] += arm * (1 - lo)
        out[:, B["lo" + s]] += arm * lo
        rest -= arm
    trunk(v, out, np.clip(rest, 0, 1))
    return out


def w_pants(v):
    out = np.zeros((len(v), len(B)))
    mine = {"R": step(-0.035, 0.035, v[:, 0]), "L": step(0.035, -0.035, v[:, 0])}
    rest = np.ones(len(v))
    for s in "RL":
        t, _ = along(v, D.HJ[s], D.KN[s])
        leg = step(-0.075, 0.070, t) * mine[s]
        lo = step(-0.055, 0.055, t - D.THIGH)
        out[:, B["th" + s]] += leg * (1 - lo)
        out[:, B["kn" + s]] += leg * lo
        rest -= leg
    out[:, B["hips"]] += np.clip(rest, 0, 1)
    return out


def w_neck(v):
    out = np.zeros((len(v), len(B)))
    h = step(D.CHEST[1] + 0.24, D.HEAD[1] + 0.0, v[:, 1])
    out[:, B["head"]], out[:, B["chest"]] = h, 1 - h
    return out


def w_hem(v):
    out = np.zeros((len(v), len(B)))
    out[:, B["hips"]], out[:, B["spine"]] = 0.55, 0.45
    return out


def w_skirt(v):
    out = np.zeros((len(v), len(B)))
    down = np.clip((D.HIP_Y + 0.05 - v[:, 1]) / 0.25, 0, 1)
    side = step(-0.12, 0.12, v[:, 0])
    k = 0.62 * down
    out[:, B["thR"]], out[:, B["thL"]], out[:, B["hips"]] = k * side, k * (1 - side), 1 - k
    return out


# ---------- the body: group, bone or weights, slot, shape, box, quads (and for a small dancer), step
I3 = np.eye(3)
BODY = [
    ("head", rigid("head"), "skin", D.head, D.HC - 0.28, D.HC + 0.28, (1500, 520), 0.004),
    ("neck", w_neck, "skin", D.neck, D.HEAD - 0.32, D.HEAD + 0.2, (150, 60), 0.004),
    ("top", w_top, "top", D.top, (-0.75, 0.86, -0.2), (0.75, 1.52, 0.2), (2200, 800), 0.004),
    ("pants", w_pants, "pants", D.pants, (-0.35, 0.04, -0.2), (0.35, 1.0, 0.2), (1700, 640), 0.004),
    ("hem", w_hem, "waist", D.hem, (-0.21, 0.88, -0.18), (0.21, 1.0, 0.18), (320, 120), 0.003),
    ("collar", rigid("chest"), "trim", D.collar, (-0.19, 1.3, -0.17), (0.19, 1.5, 0.19), (320, 130), 0.003),
]
# (only the screen's right one of each pair: the page mirrors it for the left)
PAIRS = {"cuffs", "ankles", "shoe", "sole", "laces"}
for s in "R":
    BODY += [
        ("cuffs", rigid("lo" + s), "trim", D.cuff(s), D.WR[s] - 0.12, D.WR[s] + 0.12, (180, 80), 0.003),
        ("ankles", rigid("kn" + s), "trim", D.ankle(s), D.AN[s] - 0.12, D.AN[s] + 0.18, (180, 80), 0.003),
    ]
    for k in ("open", "fist", "point", "thumb", "vee"):
        BODY.append(("hand-" + k, rigid("hand" + s), "glow" if s == "R" else "glove", ("hand", D.hand(k), s), (-0.20, -0.27, -0.10), (0.14, 0.07, 0.13), (430, 190 if k in ("open", "fist") else 0), 0.003))
    for name, f, slot, lo, hi, n in (
        ("shoe", D.upper, "shoe", (-0.12, -0.1, -0.16), (0.12, 0.13, 0.26), (420, 150)),
        ("sole", D.sole, "sole", (-0.12, -0.11, -0.18), (0.12, 0.02, 0.28), (260, 110)),
        ("sole", D.toecap, "sole", (-0.12, -0.11, 0.08), (0.12, 0.05, 0.28), (150, 0)),
        ("laces", D.tongue, "sole", (-0.07, -0.03, -0.03), (0.07, 0.14, 0.15), (90, 0)),
        ("laces", D.lace(0), "sole", (-0.08, -0.05, 0.02), (0.08, 0.09, 0.16), (44, 0)),
        ("laces", D.lace(1), "sole", (-0.08, -0.05, 0.02), (0.08, 0.09, 0.16), (44, 0)),
        ("laces", D.lace(2), "sole", (-0.08, -0.05, 0.02), (0.08, 0.09, 0.16), (44, 0)),
    ):
        BODY.append((name, rigid("foot" + s), slot, ("foot", f, s), lo, hi, n, 0.003))


def make(shape, lo, hi, n, st):
    if not isinstance(shape, tuple):
        return M.shape(shape, lo, hi, n, st)
    kind, f, s = shape
    v, nn, t = M.shape(f, lo, hi, n, st)
    if s == "L":  # (the screen's left side: a mirror of the right)
        v, nn, t = v * [-1, 1, 1], nn * [-1, 1, 1], t[:, ::-1]
    p, r = D.REST[kind + s]
    return v @ r.T + p, nn @ r.T, t


parts = []
made = {}
for name, weigh, slot, shape, lo, hi, n, st in BODY:
    for size, faces in enumerate(n):
        if not faces:
            continue
        key = (id(shape[1]) if isinstance(shape, tuple) and shape[0] == "foot" else None, size, shape[2] if isinstance(shape, tuple) else None)
        v, nn, t = make(shape, np.array(lo), np.array(hi), faces, st)
        w = weigh(v)
        parts.append(dict(group=name if size == 0 else "s-" + name, slot=slot, feat=None, pivot=None, v=v, n=nn, t=t, w=w, pair=name in PAIRS or name.startswith("hand-")))
    print(name, len(parts[-1]["v"]), round(time.time() - t0, 1), flush=True)

BENDS = {"skirt": w_skirt}
for p in W.PARTS:
    if p.get("faces", 0) > 110:
        p["faces"] = round(110 + (p["faces"] - 110) * 0.58)
    v, nn, t = M.build(p)
    w = BENDS[p["slot"]](v) if p["slot"] in BENDS else rigid(p["bone"])(v)
    parts.append(dict(group=p["group"], slot=p["slot"], feat=p["feat"], pivot=p["pivot"], v=v, n=nn, t=t, w=w, pair=False))
print("modelled", round(time.time() - t0, 1), flush=True)

# ---------- how much light each point gets in the folds: rays out, into the body and its own group
rng = np.random.default_rng(5)
u = rng.normal(size=(64, 3))
u /= np.linalg.norm(u, axis=1, keepdims=True)
REACH = 0.22


def tree(ps):
    vs, ts, o = [], [], 0
    for p in ps:
        vs.append(p["v"]); ts.append(p["t"] + o); o += len(p["v"])
    return BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(ts).tolist())


core = [p for p in parts if p["group"] in ("head", "neck", "top", "pants", "hem", "collar", "cuffs", "ankles", "shoe", "sole", "hand-open")]
cache = {}
for p in parts:
    g = p["group"]
    if g == "face":
        p["ao"] = np.ones(len(p["v"]))
        continue
    if g not in cache:
        small = g.startswith("s-")
        near = [q for q in parts if q["group"].startswith("s-")] if small else core + ([q for q in parts if q["group"] == g] if g not in ("head", "neck", "top", "pants", "hem", "collar", "cuffs", "ankles", "shoe", "sole", "hand-open") else [])
        if g.startswith(("hand-", "s-hand-")):
            pre = "s-" if small else ""
            near = [q for q in parts if q["group"] in (pre + "cuffs", g)]
        elif small:
            near = [q for q in near if not q["group"].startswith("s-hand-")]
        cache = {g: tree(near)}
    bv = cache[g]
    ao = np.empty(len(p["v"]))
    for i, (a, n) in enumerate(zip(p["v"], p["n"])):
        o = Vector(a + n * 0.003)
        lit = tot = 0.0
        for d in u:
            c = d @ n
            if c < 0:
                d, c = -d, -c
            tot += c
            hit = bv.ray_cast(o, Vector(d), REACH)
            lit += c if hit[0] is None else c * (hit[3] / REACH) ** 1.0
        ao[i] = lit / tot
    p["ao"] = ao
print("lit", round(time.time() - t0, 1), flush=True)

# ---------- packed: points to a fifth of a millimetre, two bones a point; everything as small steps from
# one point to the next (in an order that keeps neighbours together), which gzip squeezes to a third
GRID = 0.0002


def morton(c):
    q = np.clip((c + 1) * 512, 0, 1023).astype(np.int64)
    out = np.zeros(len(q), dtype=np.int64)
    for b in range(10):
        for a in range(3):
            out |= ((q[:, a] >> b) & 1) << (3 * b + a)
    return out


def tidy(p):
    t = p["t"][np.argsort(morton(p["v"][p["t"]].mean(1)), kind="stable")]
    # (each triangle starts at its newest point)
    order, new = {}, []
    for tri in t.tolist():
        for i in tri:
            if i not in order:
                order[i] = len(new); new.append(i)
    new = np.array(new)
    p["t"] = np.vectorize(order.get)(t)
    for k in ("v", "n", "w", "ao"):
        p[k] = p[k][new]


zig = lambda d: np.where(d >= 0, 2 * d, -2 * d - 1).astype(np.uint16)
steps = lambda a: np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), dtype=np.int64))
pos, nrm, bon, wei, aoo, idx, head = [], [], [], [], [], [], []
v0 = i0 = 0
for p in parts:
    tidy(p)
    w = p["w"]
    two = np.argsort(-w, axis=1)[:, :2]
    a, b = np.take_along_axis(w, two, 1).T
    two[:, 1] = np.where(b < 0.004, two[:, 0], two[:, 1])
    pos.append(steps(np.round(p["v"] / GRID).astype(np.int64)))
    nrm.append(steps(np.round(p["n"] * 127).astype(np.int64)))
    bon.append(two)
    wei.append(np.round(255 * a / np.maximum(a + b, 1e-9)).astype(np.int64))
    aoo.append(steps(np.round(np.clip(p["ao"], 0, 1) * 255).astype(np.int64)[:, None]))
    # indices as steps back from the newest point yet
    high, out = 0, []
    for i in p["t"].ravel().tolist():
        out.append(high - i)
        if i == high: high += 1
    idx.append(np.array(out))
    head.append(dict(g=p["group"], s=D.SLOTS.index(p["slot"]), v=[v0, len(p["v"])], i=[i0, p["t"].size], **({"m": 1} if p["pair"] else {}), **({} if p["feat"] is None else {"f": p["feat"], "p": [round(float(x), 5) for x in p["pivot"]]})))
    v0 += len(p["v"]); i0 += p["t"].size
quat = lambda r: [round(float(x), 6) for x in __import__("mathutils").Matrix(r.tolist()).to_quaternion()]
meta = dict(grid=GRID, slots=D.SLOTS, feats=W.FEATS, bones=[dict(n=b, p=[round(float(x), 6) for x in D.REST[b][0]], q=quat(D.REST[b][1])) for b in D.BONES], head=[round(float(x), 5) for x in [*D.HC, *D.H]], parts=head, verts=v0, idx=i0)
js = json.dumps(meta, separators=(",", ":")).encode()
js += b" " * (-len(js) % 4)
planes = []


def plane16(a):
    a = zig(a)
    planes.append((a & 255).astype("u1").tobytes()); planes.append((a >> 8).astype("u1").tobytes())


P_ = np.concatenate(pos)
for k in range(3): plane16(P_[:, k])
N_ = np.concatenate(nrm)
for k in range(3): planes.append(((N_[:, k]) & 255).astype("u1").tobytes())
for k in range(2): planes.append(np.concatenate(bon)[:, k].astype("u1").tobytes())
planes.append(np.concatenate(wei).astype("u1").tobytes())
planes.append((np.concatenate(aoo)[:, 0] & 255).astype("u1").tobytes())
I_ = np.concatenate(idx)
planes.append((I_ & 255).astype("u1").tobytes()); planes.append((I_ >> 8).astype("u1").tobytes())
blob = struct.pack("<I", len(js)) + js + b"".join(planes)
import gzip
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_bytes(gzip.compress(blob, 9, mtime=0))
print("vertices", v0, "triangles", i0 // 3, "bytes", len(blob), "gzipped", OUT.stat().st_size)
size = {}
for p in head: size[p["g"]] = size.get(p["g"], 0) + p["v"][1]
print(size)
