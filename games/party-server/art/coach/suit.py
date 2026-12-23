"""One figure, dressed: its pieces modelled (figure.py, hair.py, clothes.py...), made light (thin.mjs),
hung on the bones (rig.py), each point given how much light its fold gets, and packed for the page:
../../assets/coach/<name>.gz, which src/client/stage/suit.ts reads."""
import gzip, hashlib, inspect, json, os, pickle, struct, subprocess, sys, tempfile, time
from pathlib import Path
import numpy as np
import clay
import figure as F
import proto
import rig
from clay import V

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "assets" / "coach"
CACHE = Path(os.environ.get("COACH_CACHE", "/tmp/coach-cache"))
GRID = 0.0002


class Piece:
    """name; slot: which colour it takes; f: its shape; box and step to look for it with; about how many
    triangles; hang: points -> weights; aux: points -> [x, y, z, across] and along (hair's run, ribs' round)"""

    made = None  # points, normals and triangles given outright (a skirt's pleats), instead of looked for

    def __init__(self, name, slot, f, lo, hi, step, tris, hang, aux=None, place=None, seed=0):
        self.name, self.slot, self.f, self.lo, self.hi, self.step, self.tris, self.hang, self.aux, self.place, self.seed = name, slot, f, lo, hi, step, tris, hang, aux, place, seed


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
    """a piece as points, normals, triangles, in its own frame"""
    v, n, t = proto.mesh(p.f, p.lo, p.hi, p.step, p.slot != "hair")
    return v, n, t


def finish(p, v, t):
    v, n = clay.settle(p.f, v, 3)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    face = np.cross(b - a, c - a)
    flip = np.einsum("ij,ij->i", face, n[t].mean(1)) < 0
    t = t.copy()
    t[flip] = t[flip][:, ::-1]
    return v, n, t[np.linalg.norm(face, axis=1) > 1e-12]


def light(parts):
    """how much light each point gets: the clay's own distances, a few steps out from it"""
    boxes = []
    for q in parts:
        boxes.append((q["v"].min(0) - 0.02, q["v"].max(0) + 0.02))
    for p in parts:
        v, n = p["v"], p["n"]
        occ = np.zeros(len(v))
        for h, k in ((0.006, 0.50), (0.014, 0.42), (0.030, 0.34), (0.060, 0.26), (0.110, 0.16)):
            P = v + n * h
            d = np.full(len(v), h)
            lo, hi = P.min(0) - h, P.max(0) + h
            for q, (a, b) in zip(parts, boxes):
                if (a > hi).any() or (b < lo).any():
                    continue
                m = ((P > a - h) & (P < b + h)).all(1)
                if m.any():
                    d[m] = np.minimum(d[m], q["world"](P[m]))
            occ += k * np.clip((h - d) / h, 0, 1.4)
        # (what's inside something else can come out as a joint bends: not as black as in there)
        p["ao"] = np.maximum(np.clip(1 - 0.92 * occ, 0, 1) ** 0.9, 0.30)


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
    for k in ("v", "n", "w", "ao", "aux"):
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
    pos, nrm, bon, wei, aoo, aux, idx, head = [], [], [], [], [], [], [], []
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
        high, out = 0, []
        for i in p["t"].ravel().tolist():
            out.append(high - i)
            if i == high:
                high += 1
        idx.append(np.array(out))
        head.append(dict(n=p["name"], s=slots.index(p["slot"]), v=[v0, len(p["v"])], i=[i0, p["t"].size], d=p["seed"]))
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
    for A in (nrm, bon, wei, aoo, aux):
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


def build(name, pieces, extra):
    t0 = time.time()
    dense = [None if p.made is not None else model(p) for p in pieces]
    print("  modelled", round(time.time() - t0, 1), flush=True)
    lean = iter(thin([(*d, p.tris) for p, d in zip(pieces, dense) if d is not None]))
    parts = []
    for p in pieces:
        v, n, t = p.made() if p.made is not None else finish(p, *next(lean))
        world = p.f
        aux = np.zeros((len(v), 5)) if p.aux is None else p.aux(v)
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
        parts.append(dict(name=p.name, slot=p.slot, v=v, n=n, t=t, w=p.hang(v), aux=aux, world=world, seed=p.seed))
    print("  hung", round(time.time() - t0, 1), flush=True)
    light(parts)
    print("  lit", round(time.time() - t0, 1), flush=True)
    pack(parts, extra, OUT / f"{name}.gz")
    print("  packed", round(time.time() - t0, 1), flush=True)
    return parts
