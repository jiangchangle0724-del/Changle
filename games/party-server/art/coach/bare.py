"""What's seen of a teacher's skin below the head, in each suit: the body's own mesh (human.py) wherever no cloth lies on it, finer
on the hands; the nails; and how all of it hangs on our bones."""
import collections
import numpy as np
from scipy.spatial import cKDTree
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
        for s, L in (("R", ".L"), ("L", ".R")):
            m = H.W[:, [i for i, b in enumerate(H.BN) if b.endswith(L) and b.startswith(("foot", "toe"))]].sum(1)
            k = ramp(0.05, 0.90, m)[:, None]
            o = o * (1 - k) + rig.shoe_w(s)(w) * k
        # the neck, and what of the shoulders goes with it
        up = np.clip(H.W[:, [i for i, b in enumerate(H.BN) if b.startswith("neck") or H.is_head(b)]].sum(1), 0, 1)[:, None]
        o = o[:, : rig._BODY] * (1 - up) + head.ours() * up
        _rows[sex] = o / o.sum(1, keepdims=True)
    return _rows[sex]


def cut_at(v, t, w, n, top):
    """what of a mesh is below a height, cut off in a line, and that edge turned in"""
    hi = v[:, 1] > top
    k = hi[t].sum(1)
    if not ((k == 1) | (k == 2)).any():
        # (its edge is under a trouser leg)
        return v, t[k == 0], w, n
    keep, made, at = [t[k == 0]], [v, w, n], {}
    V_, W_, N_ = [], [], []

    def mid(a, b):
        e = (min(a, b), max(a, b))
        if e not in at:
            f = (top - v[a, 1]) / (v[b, 1] - v[a, 1])
            at[e] = len(v) + len(V_)
            V_.append(v[a] * (1 - f) + v[b] * f), W_.append(w[a] * (1 - f) + w[b] * f), N_.append(n[a] * (1 - f) + n[b] * f)
        return at[e]

    edge = []
    for q, c in zip(t[(k == 1) | (k == 2)], k[(k == 1) | (k == 2)]):
        while hi[q[0]] != (c == 1) or hi[q[1]] == (c == 1):
            q = np.roll(q, -1)
        a, b, d = q
        x, y = mid(a, b), mid(a, d)
        # (one above: what's left is two; two above: one)
        keep.append(np.array([[x, b, d], [x, d, y]] if c == 1 else [[a, x, y]]))
        edge.append((y, x) if c == 1 else (x, y))
    v, w, n = (np.concatenate([a, np.array(b)]) for a, b in zip(made, (V_, W_, N_)))
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    # the edge, turned in to the skin
    edge = np.array(edge)
    ids = np.unique(edge)
    m, j = len(v), np.searchsorted(ids, edge)
    up = np.array([0.0, 1, 0])
    rim = [(v[ids] + up * 0.0008 - n[ids] * 0.0006, n[ids] * 0.6 + up * 0.8), (v[ids] + up * 0.0006 - n[ids] * 0.0042, np.broadcast_to(up, (len(ids), 3)))]
    v, w, n = np.concatenate([v] + [a for a, _ in rim]), np.concatenate([w, w[ids], w[ids]]), np.concatenate([n] + [b for _, b in rim])
    r0, r1 = edge, j + m
    r2 = r1 + len(ids)
    for a, b in ((r0, r1), (r1, r2)):
        keep.append(np.concatenate([np.stack([a[:, 0], a[:, 1], b[:, 1]], 1), np.stack([a[:, 0], b[:, 1], b[:, 0]], 1)]))
    t = np.concatenate(keep)
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    flip = (f * n[t].sum(1)).sum(1) < 0
    t[flip] = t[flip][:, ::-1]
    return v, t[np.linalg.norm(f, axis=1) > 1e-11], w, n


def pieces(sex, covers, glove, sock=0.0, feet=False):
    """the skin that shows, its nails, and its socks: dicts of points, normals, triangles and weights (or None). covers: the garments, as
    distances, each with its box and whether it's as it was cut (on the clay figure); sock: how high up (m) the leg is in a sock; feet:
    the foot too, not only what's above a shoe"""
    w0 = w = head.person(sex)["w"]
    t = quads.fan(H.BODY, w)
    n = quads.normals(w, t)
    hid = np.zeros(H.N, bool)
    v, d = w[H.bw], n[H.bw]
    # (clothes are looked at on the clay figure they were cut on, where it's exact what covers what; shoes and hats where they are)
    v0, d0 = fit.fit(sex).under(v)
    for h in (0.0025, 0.005, 0.009, 0.014, 0.020, 0.028, 0.040):
        # (beside the neck only what lies on it hides it: you see down inside a hood, a stand-up collar)
        high = (v[:, 1:2] > 1.375) & (h > 0.010)
        k = np.zeros(len(v), bool)
        for f, lo, hi, cut in covers:
            P = np.where(high, (v0 + d0 * 0.0025) if cut else v, (v0 + d0 * h) if cut else v + d * h)
            m = ((P > lo) & (P < hi)).all(1) & ~k
            if m.any():
                k[np.where(m)[0]] = f(P[m]) < 0
        hid[H.bw] |= k
    # (under cloth it's drawn in a little, so none of it comes through as they bend)
    deep = np.array([0.0015 + 0.0025 * all(hid[j] for j in head.NB[i]) if hid[i] and i in head.NB else 0.0 for i in range(H.N)])
    # (a centimetre and a half further in under the cloth than its edge)
    far = hid.copy()
    # (less of it below a bare armpit, and further in: an arm that hangs pushes the skin there out)
    pit = (np.abs(w[:, 0]) > 0.085) & (np.abs(w[:, 0]) < 0.200) & (w[:, 1] > 1.13) & (w[:, 1] < 1.30)
    deep = deep + np.where(pit & (deep > 0), 0.0045, 0)
    # (and in a shoe, where the ankle bends)
    deep = deep + np.where((not feet) & hid & (w[:, 1] < 0.060), 0.0045, 0)
    for k in range(2):
        ring = far & np.array([all(hid[j] for j in head.NB[i]) if i in head.NB else True for i in range(H.N)])
        far = np.where(pit, far, ring) if k else ring
        hid = far
    body = np.array(H.BODY)
    up = head.collar(w)
    # (and a strip up under the head's own edge, a hair's breadth in, so no light comes through between the two)
    rim = np.zeros(H.N, bool)
    rim[np.intersect1d(body[up], body[~up])] = True
    lap = up & rim[body].any(1)
    see = ~far[body].all(1) & (~up | lap) & (w[body][:, :, 1].mean(1) < F.NECK_AT[1] + 0.08) & (feet or w[body][:, :, 1].min(1) > -0.012)
    hand = H.W[:, [i for i, b in enumerate(H.BN) if b.startswith(("wrist", "meta", "finger"))]].sum(1)
    if glove:
        see &= ~((hand[body].mean(1) > 0.5) & (w[body][:, :, 0].mean(1) > 0))
    which = np.where(see)[0]
    faces = [H.BODY[i] for i in which]
    # (twice as fine on the hands and the legs, but not where it's fine already: the toes)
    long = np.linalg.norm(w[body[which]] - np.roll(w[body[which]], -1, 1), axis=2).max(1)
    fine = (hand[body[which]].mean(1) > 0.3) | ((w[body[which]][:, :, 1].mean(1) < 0.70) & (long > 0.008))
    under = np.zeros(H.N)
    under[np.setdiff1d(body[lap], np.where(rim)[0])] = 1
    # a sock is the leg itself, a little thicker, its edge thicker still
    w = w - n * np.maximum(0.0007 * under, np.where(rim, 0, deep))[:, None]
    M, q = quads.refine(H.N, faces, fine)
    # (which of the finer faces came from a nail)
    kind = np.repeat(nails()[which].astype(int), np.where(fine, 4, 1))
    if sock:
        # no skin well inside the sock
        kind[np.array([v_ < sock - 0.030 for v_ in (M @ w0)[[x[0] for x in q], 1]])] = 2
    wt = M @ hang(sex)
    v = M @ w
    nn = M @ n
    tt = [quads.fan([x for x, k in zip(q, kind) if k == want], v) if (kind == want).any() else None for want in (0, 1, 2)]
    full = quads.normals(v, np.concatenate([x for x in tt if x is not None]))
    # inside a piece its own normals, along its edges the whole body's
    edge = collections.Counter(tuple(sorted(e)) for x in q for e in zip(x, x[1:] + x[:1]))
    ends = {i for e, c in edge.items() if c == 1 for i in e}
    k = np.array([i in ends for i in range(len(v))])
    full[k | (M @ rim > 0.5)] = nn[k | (M @ rim > 0.5)]
    full /= np.maximum(np.linalg.norm(full, axis=1, keepdims=True), 1e-9)
    # (where the head's file goes on, the clothes' shade on it fades out: that file doesn't know what's worn)
    seam, skin = cKDTree(w[rim]), fit.fit(sex).skin
    out = []
    for which, x in enumerate(tt):
        if x is None:
            out.append(None)
            continue
        if which == 2:
            # the leg as it is, all of it that's near, cut off at the sock's edge, a little thicker, its ribbed top thicker still
            x = quads.fan([y for y in q if min(v[i, 1] for i in y) < sock], v)
            ids = np.unique(x)
            p = M[ids] @ w0
            g = nn[ids]
            y, x, wk, g = cut_at(p + g * 0.0020, np.searchsorted(ids, x), wt[ids], g, sock)
            b = ramp(sock - 0.024, sock - 0.019, y[:, 1]) * (y[:, 1] <= sock + 1e-6)
            y = y + g * (0.0013 * b)[:, None]
            ao = np.maximum(quads.smoothed(field.shade(y, g, [skin]), x, 3), 0.34)
            out.append(dict(v=y, n=g, t=x, w=wk, ao=ao * (1 - 0.22 * ramp(sock - 0.030, sock - 0.024, y[:, 1]) * (1 - b)), free=np.ones(len(y))))
            continue
        ids = np.unique(x)
        t = np.searchsorted(ids, x)
        ao = np.maximum(quads.smoothed(field.shade(v[ids], full[ids], [skin]), t, 3), 0.34)
        out.append(dict(v=v[ids], n=full[ids], t=t, w=wt[ids], ao=ao, free=ramp(0.0, 0.030, seam.query(v[ids])[0])))
    return out
