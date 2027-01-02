"""What's seen of a teacher's skin below the head, in each suit: the body's own mesh (human.py) wherever no cloth lies on it, finer
on the hands; the nails; and how all of it hangs on our bones."""
import collections
import numpy as np
import field
import figure as F
import fit
import hand as D
import head
import human as H
import quads
import rig
from cloth import ramp

_nail = None
_rows = {}


def nails():
    """the faces of the finger nails: inside the last of the rings that go round a finger"""
    global _nail
    if _nail is None:
        w = H.v0 / 10
        n = quads.normals(w, quads.fan(H.BODY, w))
        of = collections.defaultdict(set)
        for i, q in enumerate(H.BODY):
            for a, b in zip(q, q[1:] + q[:1]):
                of[(min(a, b), max(a, b))].add(i)
        _nail = np.zeros(len(H.BODY), bool)
        for L in (".L", ".R"):
            for i in range(1, 6):
                best, seen = None, set()
                for a in np.where(H.W[:, H.BN.index(f"finger{i}-3{L}")] > 0.4)[0]:
                    for b in head.NB[a]:
                        r, closed = quads.rings(H.BODY, a, b, head.NB, 40)
                        if closed and frozenset(r) not in seen:
                            seen.add(frozenset(r))
                            k = np.linalg.norm(n[r].mean(0))
                            if best is None or k > best[0]:
                                best = (k, r)
                r = best[1]
                wall = {(min(a, b), max(a, b)) for a, b in zip(r, r[1:] + r[:1])}
                # (the smaller of the two sides of it)
                both = []
                for s in of[next(iter(wall))]:
                    got, edge = {s}, [s]
                    while edge and len(got) < 400:
                        q = H.BODY[edge.pop()]
                        for a, b in zip(q, q[1:] + q[:1]):
                            e = (min(a, b), max(a, b))
                            if e not in wall:
                                for x in of[e] - got:
                                    got.add(x)
                                    edge.append(x)
                    both.append(got)
                _nail[list(min(both, key=len))] = True
    return _nail


def hang(sex):
    """every point of the body on our bones: arms, legs and trunk as the clothes over them hang, hands by their joints, the neck by MakeHuman's own"""
    if sex not in _rows:
        w = head.person(sex)["w"]
        f = fit.fit(sex)
        part = lambda *a: H.W[:, [i for i, b in enumerate(H.BN) if b.startswith(a)]].sum(1)
        old = f.old(w)
        o = rig.top_w(old)
        k = ramp(0.25, 0.75, part("upperleg", "lowerleg", "foot", "toe"))[:, None]
        low = rig.pants_w(old)
        k = np.maximum(k, ramp(0.93, 0.88, w[:, 1:2]) * (np.abs(w[:, :1]) < 0.25))
        o = o * (1 - k) + low * k
        for s, L in (("R", ".L"), ("L", ".R")):
            m = H.W[:, [i for i, b in enumerate(H.BN) if b.endswith(L) and b.startswith(("wrist", "meta", "finger"))]].sum(1)
            k = ramp(0.0, 0.5, m)[:, None]
            o = o * (1 - k) + rig.hand_w(s)(w) * k
        # the neck, and what of the shoulders goes with it
        up = np.clip(H.W[:, [i for i, b in enumerate(H.BN) if b.startswith("neck") or H.is_head(b)]].sum(1), 0, 1)[:, None]
        o = o[:, : rig._BODY] * (1 - up) + head.ours() * up
        _rows[sex] = o / o.sum(1, keepdims=True)
    return _rows[sex]


def pieces(sex, covers, glove):
    """the skin that shows: dicts of points, normals, triangles and weights, for the skin and for the nails. covers: the garments, as distances"""
    w = head.person(sex)["w"]
    t = quads.fan(H.BODY, w)
    n = quads.normals(w, t)
    hid = np.zeros(H.N, bool)
    v, d = w[H.bw], n[H.bw]
    for h in (-0.002, 0.002, 0.005, 0.009, 0.014, 0.020, 0.028, 0.040):
        # (beside the neck only what lies on it hides it: you see down inside a hood, a stand-up collar)
        P = np.where((v[:, 1:2] > 1.375) & (h > 0.010), v, v + d * h)
        k = np.zeros(len(P), bool)
        for f, lo, hi in covers:
            m = ((P > lo) & (P < hi)).all(1) & ~k
            if m.any():
                k[np.where(m)[0]] = f(P[m]) < 0
        hid[H.bw] |= k
    # (a centimetre and a half further in under the cloth than its edge)
    far = hid.copy()
    for _ in range(2):
        far = far & np.array([all(hid[j] for j in head.NB[i]) if i in head.NB else True for i in range(H.N)])
        hid = far
    body = np.array(H.BODY)
    up = head.collar(w)
    share = H.W[:, [i for i, b in enumerate(H.BN) if b.startswith(("neck01", "neck02", "neck03")) or H.is_head(b)]]
    see = ~far[body].all(1) & ~up & (w[body][:, :, 1].mean(1) < F.NECK_AT[1] + 0.08) & (w[body][:, :, 1].min(1) > 0.05)
    hand = H.W[:, [i for i, b in enumerate(H.BN) if b.startswith(("wrist", "meta", "finger"))]].sum(1)
    if glove:
        see &= ~((hand[body].mean(1) > 0.5) & (w[body][:, :, 0].mean(1) > 0))
    which = np.where(see)[0]
    faces = [H.BODY[i] for i in which]
    fine = (hand[body[which]].mean(1) > 0.3) | (w[body[which]][:, :, 1].mean(1) < 0.70)
    M, q = quads.refine(H.N, faces, fine)
    # (which of the finer faces came from a nail)
    nail = np.repeat(nails()[which], np.where(fine, 4, 1))
    wt = M @ hang(sex)
    v = M @ w
    nn = M @ n
    tt = [quads.fan([x for x, k in zip(q, nail) if k == want], v) if (nail == want).any() else None for want in (False, True)]
    for k in (0, 1):
        if tt[k] is not None and fine.any():
            pass
    full = quads.normals(v, np.concatenate([x for x in tt if x is not None]))
    # inside a piece its own normals, along its edges the whole body's
    edge = collections.Counter(tuple(sorted(e)) for x in q for e in zip(x, x[1:] + x[:1]))
    rim = {i for e, c in edge.items() if c == 1 for i in e}
    k = np.array([i in rim for i in range(len(v))])
    full[k] = nn[k]
    full /= np.maximum(np.linalg.norm(full, axis=1, keepdims=True), 1e-9)
    out = []
    for x in tt:
        if x is None:
            out.append(None)
            continue
        ids = np.unique(x)
        out.append(dict(v=v[ids], n=full[ids], t=np.searchsorted(ids, x), w=wt[ids]))
    return out
