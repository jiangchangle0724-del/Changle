"""One figure, dressed: its pieces modelled (figure.py, hair.py, clothes.py...), made light (thin.mjs),
hung on the bones (rig.py), each point given how much light its fold gets, and packed for the page:
../../assets/coach/<name>.gz, which src/client/stage/suit.ts reads."""
import gzip, hashlib, inspect, json, os, pickle, struct, subprocess, sys, tempfile, time
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
import clay
import cloth
import figure as F
import fit
import proto
import quads
import rig
from clay import V

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "assets" / "coach"
CACHE = Path(os.environ.get("COACH_CACHE", "/tmp/coach-cache"))
GRID = 0.0002


class Piece:
    """name; slot: which colour it takes; f: its shape; box and step to look for it with; about how many
    triangles; hang: points -> weights; aux: points -> [x, y, z, across] and along (hair's run, ribs' round)"""

    hides = None  # a shape of its own for what it hides of the skin and of what goes down inside it (a shoe)
    holds = None  # and for the skin and the sock that go with it, whatever the ankle above it does (the same, unless it says otherwise)
    drops = None  # and for the skin that isn't drawn at all: what a bare foot stands on
    made = None  # points, normals and triangles given outright (a skirt's pleats), instead of looked for
    fit = None  # cut on the clay figure: how it's fitted to the body it's on (fit.py)
    on = None  # it goes round the neck: [what it lies on, how deep in that it may sink, how stiff it is] (fit.laid)
    even = 0  # how far round each point its weights are evened out (m)
    under = None  # what lies over it, as a distance (on the clay figure), and how that hangs: under it it's drawn in, hangs the same and ends out of sight
    belts = ()  # the belts and bands it's in under (clothes.Belt)
    full = 0  # how much of a tucked in top there is over its belt (1: a loose shirt)
    rides = None  # the garment it's sewn on, that does
    falls = None  # how taut it falls down the limb it's on ("leg" or "arm", 0 to 1: fit.Fall); the first of a suit's pieces for each says for the rest
    ready = None  # everything given outright (skin, hair): dict(v, n, t, w, and for hair aux, ao, seed)

    def __init__(self, name, slot, f, lo, hi, step, tris, hang, aux=None, place=None, seed=0):
        self.name, self.slot, self.f, self.lo, self.hi, self.step, self.tris, self.hang, self.aux, self.place, self.seed = name, slot, f, lo, hi, step, tris, hang, aux, place, seed

    def world(self):
        return self.f if self.fit is None else self.fit.worn(self.f)


def thin(meshes):
    """(v, n, t, wanted) each -> (v, t), light"""
    if not meshes:
        return []
    with tempfile.TemporaryDirectory() as d:
        with open(d + "/a", "wb") as o:
            for v, n, t, want in meshes:
                o.write(np.array([len(v), len(t), want], dtype="<u4").tobytes() + v.astype("<f4").tobytes() + n.astype("<f4").tobytes() + t.astype("<u4").tobytes())
        subprocess.run(["node", str(HERE / "thin.mjs"), d + "/a", d + "/b"], check=True)
        b = open(d + "/b", "rb").read()
    out, o = [], 0
    for _ in meshes:
        nv, nt = np.frombuffer(b, "<u4", 2, o)
        o += 8
        v = np.frombuffer(b, "<f4", nv * 3, o).reshape(-1, 3).astype(np.float64)
        o += int(nv) * 12
        t = np.frombuffer(b, "<u4", nt * 3, o).reshape(-1, 3).astype(np.int64)
        o += int(nt) * 12
        out.append((v, t))
    return out


def model(p):
    """a piece as points, normals, triangles, in its own frame (clothes: on the clay figure they're cut on)"""
    return proto.mesh(p.f, p.lo, p.hi, p.step)


def split(f, v, t, near, worn, rounds=3):
    """where a garment is drawn in under what's sewn on it (near: how far off that is), its light triangles span the dip and come through:
    each side of one that runs clear of the surface gets a point in its middle. worn: the same points on the person, whose hollows aren't
    all the clay figure's"""
    for _ in range(rounds):
        e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
        e, back = np.unique(e, axis=0, return_inverse=True)
        mid = (v[e[:, 0]] + v[e[:, 1]]) / 2
        k = np.flatnonzero((np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1) > 0.0030) & (near(mid) < 0.0060))
        if not len(k):
            break
        m, n = clay.settle(f, mid[k], 3)
        own, back_ = np.unique(e[k], return_inverse=True)
        w, back_ = worn(v[own], clay.settle(f, v[own], 1)[1])[0], back_.reshape(-1, 2)
        q, n = worn(m, n)
        high = (((w[back_[:, 0]] + w[back_[:, 1]]) / 2 - q) * n).sum(1) > 0.0004
        k, m = k[high], m[high]
        if not len(k):
            break
        new = np.full(len(e), -1)
        new[k] = len(v) + np.arange(len(k))
        v, t = np.concatenate([v, m]), halved(t, new[back.reshape(-1)].reshape(3, -1).T)
    return v, t


def halved(t, m):
    """triangles some of whose sides have a new point on them (m: which, for each triangle's sides ab, bc, ca; -1: none)"""
    out = [t[(m < 0).all(1)]]
    for (a, b, c), q in zip(t[(m >= 0).any(1)].tolist(), m[(m >= 0).any(1)].tolist()):
        # (turned so that its first side is a split one, and the last isn't if only one isn't)
        while q[0] < 0 or (q[2] >= 0 and min(q) < 0):
            a, b, c, q = b, c, a, [q[1], q[2], q[0]]
        ab, bc, ca = q
        out.append([[a, ab, c], [ab, b, c]] if bc < 0 else [[a, ab, c], [ab, bc, c], [ab, b, bc]] if ca < 0 else [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]])
    return np.concatenate([np.array(x, dtype=np.int64).reshape(-1, 3) for x in out])


def blouses(v, belt, full, high=0.0):
    """how far out a tucked in shirt falls over its belt's upper edge at these points (on it, or this far off it: a button)"""
    q = v - np.array([belt.at[0], 0, belt.at[1]])
    up, th = v[:, 1] - (belt.mid + belt.h - 0.0015), np.arctan2(q[:, 0], q[:, 2])
    r, k = belt.out(th)
    # (in soft gathers; in front its buttons hold it flat)
    to = r + k * belt.h + full * (belt.thick * 0.9 + cloth.ramp(0.15, 0.60, np.abs(th)) * (0.0024 + 0.0022 * np.sin(13 * th + 2.0 * np.sin(3 * th + 1))))
    return np.maximum(0, to - (np.hypot(q[:, 0], q[:, 2]) - high)) * cloth.ramp(-0.002, 0.005, up) * cloth.ramp(0.066, 0.008, up) * (up > 0)


def cinched(v, n, t, belt, full=0.0):
    """a garment drawn in under a belt: no further out than the belt's inner face from one of its edges to the other, with points along
    both, so that it comes out from under it in a clean line; and falling over its upper edge a little (full)"""
    low, high = belt.mid - belt.h + 0.0015, belt.mid + belt.h - 0.0015
    off = lambda P: np.hypot(P[:, 0] - belt.at[0], P[:, 2] - belt.at[1])
    for y in (low, high, *((high + 0.005, high + 0.012, high + 0.024, high + 0.040) if full else ())):
        e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), axis=1)
        e, back = np.unique(e, axis=0, return_inverse=True)
        a, b = v[e[:, 0], 1] - y, v[e[:, 1], 1] - y
        k = np.flatnonzero((a * b < 0) & (np.minimum(np.abs(a), np.abs(b)) > 0.0003) & (np.maximum(off(v[e[:, 0]]), off(v[e[:, 1]])) < 0.24))
        if len(k):
            f = (a[k] / (a[k] - b[k]))[:, None]
            new = np.full(len(e), -1)
            new[k] = len(v) + np.arange(len(k))
            m = n[e[k, 0]] * (1 - f) + n[e[k, 1]] * f
            v, n = np.concatenate([v, v[e[k, 0]] * (1 - f) + v[e[k, 1]] * f]), np.concatenate([n, m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)])
            t = halved(t, new[back.reshape(-1)].reshape(3, -1).T)
    q = v - np.array([belt.at[0], 0, belt.at[1]])
    r, k = belt.out(np.arctan2(q[:, 0], q[:, 2]))
    r = r + k * (v[:, 1] - belt.mid) - 0.0004
    far = np.where((v[:, 1] > low - 0.0004) & (v[:, 1] < high + 0.0004), np.minimum(1, r / np.maximum(off(v), 1e-6)), 1)
    if full:
        outer = (n[:, [0, 2]] * q[:, [0, 2]]).sum(1) > 0
        far = np.where(outer & (v[:, 1] > high), 1 + blouses(v, belt, full) / np.maximum(off(v), 1e-6), far)
    w = np.column_stack([belt.at[0] + q[:, 0] * far, v[:, 1], belt.at[1] + q[:, 2] * far])
    moved = far > 1 + 1e-6
    if moved.any():
        # (which way it faces now)
        f = np.cross(w[t[:, 1]] - w[t[:, 0]], w[t[:, 2]] - w[t[:, 0]])
        m = np.zeros_like(w)
        for i in range(3):
            np.add.at(m, t[:, i], f)
        m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
        near = (w[:, 1] > high - 0.0005) & (w[:, 1] < high + 0.062) & ((m * n).sum(1) > 0)
        n = np.where(near[:, None], m, n)
    return w, n, t


def finish(p, v, t, near=None):
    """settled on its shape again once it's light; near: how far off anything sewn on it is"""
    v, n = clay.settle(p.f, v, 3)
    if near is not None:
        v, t = split(p.f, v, t, near, p.fit.carry)
        v, n = clay.settle(p.f, v, 1)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    face = np.cross(b - a, c - a)
    flip = np.einsum("ij,ij->i", face, n[t].mean(1)) < 0
    t = t.copy()
    t[flip] = t[flip][:, ::-1]
    return v, n, t[np.linalg.norm(face, axis=1) > 1e-12]


def light(parts, skin=None):
    """how much light each point gets: the clay's own distances, a few steps out from it, and the skin's under it all (clothes among
    themselves as they were on the clay figure, where each one's shape is exact)"""
    solid = [q for q in parts if q["world"] is not None]
    box = lambda v: (v.min(0) - 0.02, v.max(0) + 0.02)
    for q in parts:
        q["box"] = box(q["v"])
        if q.get("cut") is not None:
            q["box0"] = box(q["cut"][0])
    for p in parts:
        v, n = p["v"], p["n"]
        hair, cut = p["slot"] == "hair", p.get("cut")
        occ = np.zeros(len(v))
        for h, k in ((0.006, 0.50), (0.014, 0.42), (0.030, 0.34), (0.060, 0.26), (0.110, 0.16)):
            P = v + n * h
            P0 = P if cut is None else cut[0] + cut[1] * h
            d = np.full(len(v), h)
            for q in solid:
                if q is p and hair:
                    continue
                at, (a, b), f = (P0, q["box0"], q["f"]) if cut is not None and q.get("cut") is not None else (P, q["box"], q["world"])
                m = ((at > a - h) & (at < b + h)).all(1)
                if m.any():
                    d[m] = np.minimum(d[m], f(at[m]))
            if cut is not None:
                d = np.minimum(d, fit.clay(P0))
            elif skin is not None and not hair and p.get("free") is None:
                d = np.minimum(d, skin(P))
            occ += k * np.clip((h - d) / h, 0, 1.4)
        # (what's inside something else can come out as a joint bends: not as black as in there)
        ao = np.maximum(np.clip(1 - 0.92 * occ, 0, 1) ** 0.9, 0.30)
        if p["slot"] == "pants":
            # (where the legs meet in front it's smooth cloth, not a hollow)
            k = np.exp(-((v[:, 0] / 0.085) ** 2) - ((v[:, 1] - 0.825) / 0.075) ** 2) * (v[:, 2] > 0)
            ao = ao + (1 - ao) * 0.75 * k
        if p.get("free") is not None:
            ao = 1 - (1 - ao) * p["free"]
        p["ao"] = ao if p.get("ao") is None else p["ao"] * ao


def evened(w, v, r):
    """weights the same for near points of a piece, more or less, so its lines stay lines when an arm pulls on part of it"""
    d, i = cKDTree(v).query(v, k=min(80, len(v)), distance_upper_bound=r)
    k = np.where(np.isfinite(d), (1 - np.minimum(d / r, 1) ** 2) ** 2, 0)
    return (w[np.minimum(i, len(v) - 1)] * k[:, :, None]).sum(1) / k.sum(1)[:, None]


def morton(c, lo, hi):
    q = np.clip((c - lo) / (hi - lo) * 1023, 0, 1023).astype(np.int64)
    out = np.zeros(len(q), dtype=np.int64)
    for b in range(10):
        for a in range(3):
            out |= ((q[:, a] >> b) & 1) << (3 * b + a)
    return out


def tidy(p):
    c = p["v"][p["t"]].mean(1)
    t = p["t"][np.argsort(morton(c, c.min(0), c.max(0) + 1e-6), kind="stable")]
    order, new = {}, []
    for tri in t.tolist():
        for i in tri:
            if i not in order:
                order[i] = len(new)
                new.append(i)
    new = np.array(new)
    p["t"] = np.vectorize(order.get)(t)
    for k in ("v", "n", "w", "ao", "aux", "seeds"):
        p[k] = p[k][new]


zig = lambda d: np.where(d >= 0, 2 * d, -2 * d - 1).astype(np.uint16)
steps = lambda a: np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), dtype=np.int64))


def quat(r):
    """a frame as x, y, z, w"""
    m = r
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2
        q = [0, 0, 0, (m[k, j] - m[j, k]) / s]
        q[i], q[j], q[k] = s / 4, (m[j, i] + m[i, j]) / s, (m[k, i] + m[i, k]) / s
    return [round(float(x), 6) for x in q]


def pack(parts, extra, path):
    slots = []
    pos, nrm, bon, wei, aoo, aux, sed, idx, head = [], [], [], [], [], [], [], [], []
    v0 = i0 = 0
    for p in parts:
        tidy(p)
        if p["slot"] not in slots:
            slots.append(p["slot"])
        w = p["w"]
        four = np.argsort(-w, axis=1)[:, :4]
        k = np.take_along_axis(w, four, 1)
        k = k / np.maximum(k.sum(1, keepdims=True), 1e-9)
        q = np.floor(k * 255 + 0.5).astype(np.int64)
        q[:, 0] += 255 - q.sum(1)
        four = np.where(q > 0, four, 0)
        pos.append(steps(np.round(p["v"] / GRID).astype(np.int64)))
        nrm.append(steps(np.round(p["n"] * 127).astype(np.int64)))
        bon.append(four)
        wei.append(q[:, 1:])
        aoo.append(steps(np.round(np.clip(p["ao"], 0, 1) * 255).astype(np.int64)[:, None]))
        a = p["aux"].copy()
        a[:, :4] = np.clip(np.round(a[:, :4] * 127), -127, 127)
        a[:, 4] = np.clip(np.round(a[:, 4] * 255), 0, 255)
        aux.append(steps(a.astype(np.int64)))
        sed.append(steps(p["seeds"].astype(np.int64)[:, None]))
        high, out = 0, []
        for i in p["t"].ravel().tolist():
            out.append(high - i)
            if i == high:
                high += 1
        idx.append(np.array(out))
        head.append(dict(n=p["name"], s=slots.index(p["slot"]), v=[v0, len(p["v"])], i=[i0, p["t"].size]))
        v0 += len(p["v"])
        i0 += p["t"].size
    meta = dict(
        grid=GRID, slots=slots, verts=v0, idx=i0, parts=head,
        bones=[dict(n=b, a=-1 if rig.PARENT[b] is None else rig.N[rig.PARENT[b]], p=[round(float(x), 5) for x in rig.REST[b][0]], q=quat(rig.REST[b][1])) for b in rig.BONES],
        **extra,
    )
    js = json.dumps(meta, separators=(",", ":"), ensure_ascii=False).encode()
    js += b" " * (-len(js) % 4)
    planes = []

    def plane16(a):
        a = zig(a)
        planes.append((a & 255).astype("u1").tobytes())
        planes.append((a >> 8).astype("u1").tobytes())

    P_ = np.concatenate(pos)
    for k in range(3):
        plane16(P_[:, k])
    for A in (nrm, bon, wei, aoo, aux, sed):
        A = np.concatenate(A)
        for k in range(A.shape[1]):
            planes.append((A[:, k] & 255).astype("u1").tobytes())
    I_ = np.concatenate(idx)
    planes.append((I_ & 255).astype("u1").tobytes())
    planes.append((I_ >> 8).astype("u1").tobytes())
    blob = struct.pack("<I", len(js)) + js + b"".join(planes)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(gzip.compress(blob, 9, mtime=0))
    print(path.name, "points", v0, "triangles", i0 // 3, "gzipped", path.stat().st_size, flush=True)


def build(name, pieces, extra, skin=None, bare=None):
    """bare: given the garments as distances, the skin that shows between them (bare.py)"""
    t0 = time.time()
    dense = [None if p.made is not None or p.ready is not None else model(p) for p in pieces]
    print("  modelled", round(time.time() - t0, 1), flush=True)
    lean = iter(thin([(*d, p.tris) for p, d in zip(pieces, dense) if d is not None]))
    parts, falls = [], {}
    # (what's sewn on each garment, on the clay figure: every half a millimetre or so of it)
    sewn = {}
    for p in pieces:
        if p.made is not None and isinstance(p.fit, fit.Fit):
            v, _, t = p.made()
            sewn.setdefault(id(p.fit), []).append(np.concatenate([v, v[t].mean(1)]))
    sewn = {k: cKDTree(np.concatenate(q)) for k, q in sewn.items()}
    for p in pieces:
        if p.ready is not None:
            r = p.ready
            k = len(r["v"])
            parts.append(dict(name=p.name, slot=p.slot, v=r["v"], n=r["n"], t=r["t"], w=r["w"], aux=r.get("aux", np.zeros((k, 5))), ao=r.get("ao"), seeds=r.get("seed", np.zeros(k)), world=None))
            continue
        on = sewn.get(id(p.fit)) if p.made is None else None
        v, n, t = p.made() if p.made is not None else finish(p, *next(lean), None if on is None else lambda P: on.query(P, distance_upper_bound=0.01)[0])
        for b in p.belts:
            v, n, t = cinched(v, n, t, b, p.full)
        if p.rides is not None and p.rides.full:
            # (a shirt's buttons go where it goes)
            for b in p.rides.belts:
                q = v - np.array([b.at[0], 0, b.at[1]])
                v = v + q * [1, 0, 1] * (blouses(v, b, p.rides.full, p.rides.f(v)) / np.maximum(np.hypot(q[:, 0], q[:, 2]), 1e-6))[:, None]
        # (on the clay figure; and on the person)
        v0, n0, world = v, n, p.world()
        if p.under is not None:
            over, hangs = p.under
            hid = np.max([over(v0 + n0 * h) < 0 for h in (0.002, 0.005, 0.008)], axis=0)
            outside, inside = (cKDTree(v0[m]).query(v0)[0] for m in (hid, ~hid))
            t = t[~(inside > 0.018)[t].all(1)]
            under = cloth.ramp(0.030, 0.004, outside)
            v0 = v0 - n0 * (0.0050 * cloth.ramp(0.006, 0.0, outside))[:, None]
        if p.fit is not None:
            for on in p.on or []:
                v0, n0 = fit.laid(v0, n0, t, *on)
            v, n = p.fit.carry(v0, n0)
            for limb, k in p.falls or []:
                if limb not in falls:
                    falls[limb] = fit.Fall(v, *dict(leg=(cloth.LEG, 0.06), arm=(cloth.ARM, 0.05))[limb], k)
                v, n = falls[limb].carry(v, n)
        aux = np.zeros((len(v), 5)) if p.aux is None else p.aux(v0)
        if p.aux is None and p.slot in ("top", "inner"):
            # (tucked in under a belt: a raised thigh doesn't push that out through what's over it)
            for b in p.belts:
                aux[:, 1] = np.minimum(aux[:, 1], -cloth.ramp(b.mid + b.h, b.mid, v0[:, 1]))
        if p.place is not None:
            # its own frame -> the model's (mirrored for the left)
            at, R, flip = p.place
            m = np.diag([-1.0 if flip else 1.0, 1, 1])
            M = R @ m
            v, n = v @ M.T + at, n @ M.T
            aux[:, :3] = aux[:, :3] @ M.T if p.aux is not None and not getattr(p.aux, "flat", False) else aux[:, :3]
            if flip:
                t = t[:, ::-1]
            world = lambda P, f=p.f, at=at, M=M: f((P - at) @ M)
            shapes = {k: lambda P, f=g, at=at, M=M: f((P - at) @ M) for k, g in (("hides", p.hides), ("holds", p.holds), ("drops", p.drops)) if g is not None}
        w = p.hang(v0 if p.fit is not None else v)
        if p.under is not None:
            w = w * (1 - under)[:, None] + hangs(v0) * under[:, None]
        if p.even:
            w = evened(w, v0, p.even)
        parts.append(dict(name=p.name, slot=p.slot, v=v, n=n, t=t, w=w, aux=aux, world=world, hang=p.hang, **(shapes if p.place is not None else {}), f=p.f, cut=(v0, n0) if isinstance(p.fit, fit.Fit) else None, over=p.made is not None, seeds=np.full(len(v), (p.seed * 37) & 255)))
    print("  hung", round(time.time() - t0, 1), flush=True)
    if bare is not None:
        k = [q for q in parts if q["world"] is not None]
        for slot, r in zip(("skin", "nail", "sock"), bare([(q.get("hides") or q["world"], q["v"].min(0) - (0.040 if q.get("hides") else 0.01), q["v"].max(0) + 0.01, False) if q["cut"] is None else (q["f"], q["cut"][0].min(0) - 0.01, q["cut"][0].max(0) + 0.01, True) for q in k])):
            if r is not None:
                m = len(r["v"])
                parts.append(dict(name=slot, slot=slot, v=r["v"], n=r["n"], t=r["t"], w=np.pad(r["w"], ((0, 0), (0, len(rig.BONES) - r["w"].shape[1]))), aux=np.zeros((m, 5)), seeds=np.zeros(m), ao=r["ao"], free=r["free"], world=None))
    # (a foot goes with the shoe it's in, whatever the ankle above it does: none of it comes out through the side)
    for q in [q for q in parts if q.get("holds")]:
        lo, hi = q["v"].min(0) - 0.03, q["v"].max(0) + 0.03
        for p in parts:
            if p["slot"] in ("skin", "sock", "nail"):
                near = ((p["v"] > lo) & (p["v"] < hi)).all(1)
                k = cloth.ramp(0.011, -0.002, q["holds"](p["v"][near]))[:, None]
                p["w"][near] = p["w"][near] * (1 - k) + q["hang"](p["v"][near]) * k
            if p["slot"] == "skin" and q.get("drops"):
                p["t"] = p["t"][~(near & (q["drops"](p["v"]) < 0))[p["t"]].all(1)]
    # (what's down inside a boot isn't there at all: it can't come through as the ankle bends)
    boots = [q for q in parts if q["name"].startswith("shaftfoot")]
    for p in parts:
        if boots and p["slot"] in ("pants", "sock", "sock2"):
            deep = np.min([q["hides"](p["v"]) for q in boots], axis=0) < 0
            p["t"] = p["t"][~deep[p["t"]].all(1)]
    # (nor is a sock any way up inside a trouser leg)
    low = min([q["v"][:, 1].min() for q in parts if q["name"] == "pants"], default=1.0)
    for p in parts:
        if p["name"] == "sock" and low < 0.30:
            p["t"] = p["t"][~(p["v"][p["t"]][:, :, 1] > low + 0.035).all(1)]
    light(parts, skin)
    # (what's sewn on or worn over the rest is drawn first: what it hides is then not drawn at all)
    parts.sort(key=lambda q: not q.get("over"))
    print("  lit", round(time.time() - t0, 1), flush=True)
    pack(parts, extra, OUT / f"{name}.gz")
    print("  packed", round(time.time() - t0, 1), flush=True)
    return parts
