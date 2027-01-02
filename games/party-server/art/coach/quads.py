"""Quads made finer where it matters (Catmull-Clark inside a region), as a linear map: whatever moves the coarse points moves the fine ones."""
import numpy as np, collections
from scipy.sparse import coo_matrix

def refine(n, faces, inside):
    """n points, polygons, which of them (bool) to split -> (sparse matrix new x old, polygons)"""
    ef = collections.defaultdict(list)
    for fi, q in enumerate(faces):
        for a, b in zip(q, q[1:] + q[:1]): ef[(min(a, b), max(a, b))].append(fi)
    R, C, D = [], [], []
    def row(r, cs):
        for c, d in cs: R.append(r); C.append(c); D.append(d)
    vf = collections.defaultdict(list); ve = collections.defaultdict(list); rim = set()
    for (a, b), fs in ef.items():
        ins = [inside[x] for x in fs]
        if any(ins): ve[a].append((a, b)); ve[b].append((a, b))
        if any(ins) and not (all(ins) and len(fs) == 2): rim.add(a); rim.add(b)
    for fi, q in enumerate(faces):
        if inside[fi]:
            for a in q: vf[a].append(fi)
    k = n; fp, ep = {}, {}
    for fi, q in enumerate(faces):
        if inside[fi]: fp[fi] = k; row(k, [(a, 1 / len(q)) for a in q]); k += 1
    for (a, b), fs in ef.items():
        ins = [x for x in fs if inside[x]]
        if not ins: continue
        ep[(a, b)] = k
        if len(ins) == 2 and len(fs) == 2:
            cs = collections.Counter({a: 0.25, b: 0.25})
            for x in fs:
                for v in faces[x]: cs[v] += 0.25 / len(faces[x])
            row(k, cs.items())
        else: row(k, [(a, 0.5), (b, 0.5)])
        k += 1
    for v in range(n):
        if v in vf and v not in rim:
            m = len(vf[v]); cs = collections.Counter({v: (m - 3) / m})
            for x in vf[v]:
                for u in faces[x]: cs[u] += 1 / (m * m * len(faces[x]))
            for a, b in ve[v]: cs[a] += 1 / (m * m); cs[b] += 1 / (m * m)
            row(v, cs.items())
        else: row(v, [(v, 1)])
    out_ = []
    for fi, q in enumerate(faces):
        es = [ep.get((min(a, b), max(a, b))) for a, b in zip(q, q[1:] + q[:1])]
        if inside[fi]:
            for i, a in enumerate(q): out_.append([a, es[i], fp[fi], es[i - 1]])
        else:
            r = []
            for a, e in zip(q, es):
                r.append(a)
                if e is not None: r.append(e)
            out_.append(r)
    return coo_matrix((D, (R, C)), shape=(k, n)).tocsr(), out_

def fan(faces, v):
    """polygons -> triangles (a quad along its shorter way across)"""
    t = []
    for q in faces:
        if len(q) == 4:
            a, b, c, d = q
            if np.linalg.norm(v[a] - v[c]) <= np.linalg.norm(v[b] - v[d]): t += [(a, b, c), (a, c, d)]
            else: t += [(b, c, d), (b, d, a)]
        elif len(q) == 3: t.append(tuple(q))
        else:
            # start from the corner that gives the fattest triangles
            best = None
            for s in range(len(q)):
                r = q[s:] + q[:s]; tr = [(r[0], r[i], r[i + 1]) for i in range(1, len(r) - 1)]
                ar = min(np.linalg.norm(np.cross(v[y] - v[x], v[z] - v[x])) for x, y, z in tr)
                if best is None or ar > best[0]: best = (ar, tr)
            t += best[1]
    return np.array(t, dtype=np.int64)

def normals(v, t):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    k = np.cross(b - a, c - a); k /= np.maximum(np.linalg.norm(k, axis=1, keepdims=True), 1e-14)
    n = np.zeros_like(v)
    for i, (p, q, r) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        u, w = q - p, r - p
        an = np.arccos(np.clip(np.einsum("ij,ij->i", u, w) / np.maximum(np.linalg.norm(u, axis=1) * np.linalg.norm(w, axis=1), 1e-14), -1, 1))
        np.add.at(n, t[:, i], k * an[:, None])
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def neighbours(faces):
    nb = collections.defaultdict(set)
    for q in faces:
        for a, b in zip(q, q[1:] + q[:1]): nb[a].add(b); nb[b].add(a)
    return nb

def iso(v, t, s, level, uv):
    """where s crosses a level on the triangles: the longest chain of points, in uv"""
    seg = []
    for a, b, c in t:
        pts = []
        for i, j in ((a, b), (b, c), (c, a)):
            if (s[i] < level) != (s[j] < level):
                k = (level - s[i]) / (s[j] - s[i]); pts.append(((min(i, j), max(i, j)), uv[i] + (uv[j] - uv[i]) * k))
        if len(pts) == 2: seg.append(pts)
    P = {}; nb = collections.defaultdict(list)
    for (a, pa), (b, pb) in seg: P[a] = pa; P[b] = pb; nb[a].append(b); nb[b].append(a)
    best = []
    left = set(P)
    while left:
        st = next((x for x in left if len(nb[x]) == 1), None) or next(iter(left))
        ch = [st]; left.discard(st)
        while True:
            n = [x for x in nb[ch[-1]] if x in left]
            if not n: break
            ch.append(n[0]); left.discard(n[0])
        if len(ch) > len(best): best = ch
    return np.array([P[x] for x in best])

def rings(faces, start, first, nb=None, most=400):
    """the edge loop that goes from a point through its neighbour, straight on at every four-way point"""
    nb = nb or neighbours(faces); fs = collections.defaultdict(set)
    if not hasattr(rings, "fs") or rings.key is not faces:
        for i, q in enumerate(faces):
            for v in q: fs[v].add(i)
        rings.fs, rings.key = fs, faces
    fs = rings.fs; loop = [start, first]
    while len(loop) < most:
        a, b = loop[-2], loop[-1]
        if len(nb[b]) != 4: return loop, False
        n = [c for c in nb[b] if c != a and not (fs[c] & fs[a])]
        if len(n) != 1: return loop, False
        if n[0] == start: return loop, True
        loop.append(n[0])
    return loop, False


def smoothed(a, t, rounds=2, k=0.5):
    """values at the points of a mesh, evened out with their neighbours'"""
    n = len(a)
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    w = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)).tocsr()
    d = np.maximum(np.asarray(w.sum(1)).ravel(), 1)
    for _ in range(rounds):
        a = a * (1 - k) + (w @ a) / d * k
    return a
