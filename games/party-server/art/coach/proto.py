"""a quick look at shapes: marching cubes only where the surface is, straight into a file the bench
page reads; the shapes of one figure are worked out once and kept (by what their code says)"""
import json, struct, sys, time
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import clay
from skimage import measure


def skin(f, lo, hi, step, block=6, safe=1.6):
    """the surface of f: a coarse look first, then closely only near it (the box grows until all of it is inside)"""
    lo, hi = np.array(lo, dtype=np.float64), np.array(hi, dtype=np.float64)
    B = block * step
    for _ in range(8):
        n = np.ceil((hi - lo) / B).astype(int) + 1
        c = np.stack(np.meshgrid(*[lo[a] + (np.arange(n[a]) + 0.5) * B for a in range(3)], indexing="ij"), -1)
        d = f(c.reshape(-1, 3)).reshape(n)
        near = np.abs(d) < B * 0.87 * safe
        grow = False
        for a in range(3):
            if near.take(0, a).any() and (d.take(0, a) < B * 0.5).any():
                lo[a] -= 3 * B; grow = True
            if near.take(-1, a).any() and (d.take(-1, a) < B * 0.5).any():
                hi[a] += 3 * B; grow = True
        if not grow:
            break
    m = n * block + 1
    out = np.repeat(np.repeat(np.repeat(np.where(d < 0, -1.0, 1.0).astype(np.float32), block, 0), block, 1), block, 2)
    out = np.pad(out, ((0, 1), (0, 1), (0, 1)), mode="edge")
    mask = np.zeros(m, dtype=bool)
    for i, j, k in np.argwhere(near):
        mask[i * block : (i + 1) * block + 1, j * block : (j + 1) * block + 1, k * block : (k + 1) * block + 1] = True
    at = np.argwhere(mask)
    val = np.empty(len(at), dtype=np.float32)
    for i in range(0, len(at), 400000):
        val[i : i + 400000] = f(lo + at[i : i + 400000] * step)
    out[mask] = val
    v, t, _, _ = measure.marching_cubes(out, 0.0, spacing=(step,) * 3)
    return v + lo, t[:, ::-1]


def whole(v, t, least=0.03):
    """without the crumbs: only the parts that are at least this share of the biggest"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    n = len(v)
    e = np.concatenate([t[:, :2], t[:, 1:]])
    _, who = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    size = np.bincount(who)
    keep = size[who] >= size.max() * least
    new = np.cumsum(keep) - 1
    return v[keep], new[t[keep[t[:, 0]]]]


def mesh(f, lo, hi, step, crumbs=True):
    v, t = skin(f, lo, hi, step)
    if not crumbs:
        v, t = whole(v, t)
    v, n = clay.settle(f, v, 2)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    face = np.cross(b - a, c - a)
    flip = np.einsum("ij,ij->i", face, n[t].mean(1)) < 0
    t[flip] = t[flip][:, ::-1]
    return v, n, t


def write(parts, path):
    """parts: (slot name, v, n, t[, more numbers a point])"""
    head, blob = [], b""
    for slot, v, n, t, *more in parts:
        head.append(dict(slot=slot, nv=len(v), nt=len(t), more=more[0].shape[1] if more else 0))
        blob += v.astype("<f4").tobytes() + n.astype("<f4").tobytes() + t.astype("<u4").tobytes()
        if more:
            blob += more[0].astype("<f4").tobytes()
    js = json.dumps(head).encode()
    js += b" " * (-len(js) % 4)
    open(path, "wb").write(struct.pack("<I", len(js)) + js + blob)
