"""A head as a file: pieces, where the make-up goes, and how each look moves them (deltas). Small steps, in planes, gzipped (stage/head.ts reads it)."""
import numpy as np, json, struct, gzip
GRID = 0.00005
LOW = np.array([-0.25, 1.25, -0.25])     # where the numbers start from (m)
turn = lambda d: (d + 32768) % 65536 - 32768
zig = lambda d: np.where(d >= 0, 2 * d, -2 * d - 1).astype(np.int64)
step = lambda a: np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), dtype=np.int64))

def order(t):
    """triangles in an order that reads their points one after another"""
    o, new = {}, []
    for tri in t.tolist():
        for i in tri:
            if i not in o: o[i] = len(new); new.append(i)
    return np.array(new), np.vectorize(o.get)(t)

def near(v, t):
    c = v[t].mean(1); q = np.clip((c - c.min(0)) / (np.ptp(c, 0) + 1e-9) * 1023, 0, 1023).astype(np.int64); k = np.zeros(len(q), np.int64)
    for b in range(10):
        for a in range(3): k |= ((q[:, a] >> b) & 1) << (3 * b + a)
    return t[np.argsort(k, kind="stable")]

def pack(parts, morphs, meta, path):
    """parts: dict(n name, s slot, v, nrm, t, w (weights over bones), ao, uv, tag); morphs: names; each part's d: {name: (dv, dn)}"""
    planes, head = [], []
    def p8(a): planes.append((a & 255).astype("u1").tobytes())
    def p16(a): a = zig(turn(a)); planes.append((a & 255).astype("u1").tobytes()); planes.append((a >> 8).astype("u1").tobytes())
    slots = list(dict.fromkeys(p["s"] for p in parts)); v0 = i0 = 0; cols = {k: [] for k in ("v", "n", "b", "w", "a", "u", "t", "i")}; mv = {m: [] for m in morphs}
    for p in parts:
        t = near(p["v"], p["t"]); new, t = order(t); g = lambda k: p[k][new]
        q = np.round((g("v") - LOW) / GRID).astype(np.int64); w = g("w"); four = np.argsort(-w, axis=1)[:, :4]; k = np.take_along_axis(w, four, 1); k = k / np.maximum(k.sum(1, keepdims=True), 1e-9)
        b = np.floor(k * 255 + 0.5).astype(np.int64); b[:, 0] += 255 - b.sum(1); four = np.where(b > 0, four, 0)
        cols["v"].append(step(q)); cols["n"].append(step(np.round(g("nrm") * 127).astype(np.int64))); cols["b"].append(four); cols["w"].append(b[:, 1:])
        cols["a"].append(step(np.round(np.clip(g("ao"), 0, 1) * 255).astype(np.int64)[:, None])); cols["u"].append(step(np.round(np.clip(g("uv"), 0, 1) * 65535).astype(np.int64))); cols["t"].append(step(np.round(np.clip(g("tag"), 0, 1) * 255).astype(np.int64)[:, None]))
        hi, o = 0, []
        for i in t.ravel().tolist():
            o.append(hi - i)
            if i == hi: hi += 1
        cols["i"].append(np.array(o)); head.append(dict(n=p["n"], s=slots.index(p["s"]), v=[v0, len(new)], i=[i0, t.size]))
        for m in morphs:
            d = p["d"].get(m) if p.get("d") else None
            if d is None: continue
            dv, dn = np.round(d[0][new] / GRID).astype(np.int64), np.round(np.clip(d[1][new], -1.98, 1.98) * 64).astype(np.int64)
            on = np.where(np.abs(dv).max(1) > 0)[0]
            if len(on): mv[m].append((v0 + on, dv[on], dn[on]))
        v0 += len(new); i0 += t.size
    V_ = np.concatenate(cols["v"]); [p16(V_[:, k]) for k in range(3)]
    for k in ("n", "b", "w", "a"):
        A = np.concatenate(cols[k]); [p8(A[:, j]) for j in range(A.shape[1])]
    U = np.concatenate(cols["u"]); [p16(U[:, k]) for k in range(2)]; p8(np.concatenate(cols["t"])[:, 0])
    I = np.concatenate(cols["i"]); p8(I); p8(I >> 8)
    ms = []
    for m in morphs:
        i = np.concatenate([x[0] for x in mv[m]]) if mv[m] else np.zeros(0, np.int64); dv = np.concatenate([x[1] for x in mv[m]]) if mv[m] else np.zeros((0, 3), np.int64); dn = np.concatenate([x[2] for x in mv[m]]) if mv[m] else np.zeros((0, 3), np.int64)
        ms.append([m, len(i)]); g = np.diff(i, prepend=0); p8(g); p8(g >> 8)
        for k in range(3): p16(step(dv)[:, k])
        for k in range(3): p8(step(dn)[:, k])
    js = json.dumps(dict(grid=GRID, low=LOW.tolist(), verts=v0, idx=i0, slots=slots, parts=head, morphs=ms, **meta), separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    blob = struct.pack("<I", len(js)) + js + b"".join(planes); open(path, "wb").write(gzip.compress(blob, 9, mtime=0))
    import os; print(path, "points", v0, "triangles", i0 // 3, "gzipped", os.path.getsize(path), "looks", ms)
