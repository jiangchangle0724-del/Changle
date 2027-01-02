"""A mesh as a distance field: how far a point is from it, minus inside (from a dense scatter on it), on a grid."""
import numpy as np
from scipy.spatial import cKDTree

def scatter(v, n, t, gap, seed=1):
    """points all over the triangles, about `gap` apart, each with the surface's own direction"""
    rng = np.random.default_rng(seed)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    k = np.maximum(1, np.ceil(ar / (gap * gap * 0.8))).astype(int)
    i = np.repeat(np.arange(len(t)), k); u, w = rng.random(len(i)), rng.random(len(i)); m = u + w > 1; u[m], w[m] = 1 - u[m], 1 - w[m]
    f = lambda q: q[t[i, 0]] * (1 - u - w)[:, None] + q[t[i, 1]] * u[:, None] + q[t[i, 2]] * w[:, None]
    p, d = np.concatenate([v[np.unique(t)], f(v)]), np.concatenate([n[np.unique(t)], f(n)])
    return p, d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)

class Field:
    def __init__(self, v, n, t, step=0.004, pad=0.06, gap=None, lo=None, hi=None):
        P, D = scatter(v, n, t, gap or step * 0.5)
        self.tree, self.P, self.D, self.step = cKDTree(P), P, D, step
        self.lo = P.min(0) - pad if lo is None else np.array(lo, float); hi = P.max(0) + pad if hi is None else np.array(hi, float)
        self.n = np.ceil((hi - self.lo) / step).astype(int) + 1
        # (a coarse look everywhere, then closely only near it)
        m = 4
        c = (self.n - 1 + m - 1) // m + 1
        g = np.stack(np.meshgrid(*[self.lo[k] + np.arange(c[k]) * step * m for k in range(3)], indexing="ij"), -1).reshape(-1, 3)
        rough = self.exact(g, 3).reshape(c)
        idx = [np.arange(self.n[k]) / m for k in range(3)]
        out = rough
        for a in range(3):
            i = np.minimum(idx[a].astype(int), c[a] - 2)
            f = (idx[a] - i).reshape([-1 if q == a else 1 for q in range(3)])
            out = np.take(out, i, a) * (1 - f) + np.take(out, i + 1, a) * f
        near = np.argwhere(np.abs(out) < step * m * 1.9)
        out = out.astype(np.float32)
        out[tuple(near.T)] = self.exact(self.lo + near * step)
        self.g = out
    def exact(self, q, k=6):
        """(the sign by the few nearest, so an edge doesn't fool it)"""
        out = np.empty(len(q))
        for s in range(0, len(q), 400000):
            Q = q[s:s + 400000]; d, i = self.tree.query(Q, k=k, workers=2)
            w = 1 / (d + 1e-5) ** 2; off = np.einsum("ijk,ijk->ij", Q[:, None] - self.P[i], self.D[i])
            sg = np.where((w * off).sum(1) < 0, -1.0, 1.0)
            # close to it: along its own direction (smoother than to the nearest dot)
            near = np.clip(1 - d[:, 0] / (self.step * 1.5), 0, 1); al = (w * off).sum(1) / w.sum(1)
            out[s:s + 400000] = sg * d[:, 0] * (1 - near) + al * near
        return out
    def __call__(self, q):
        x = np.clip((q - self.lo) / self.step, 0, np.array(self.n) - 1.001); i = x.astype(int); f = x - i; g = self.g
        o = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    o = o + g[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b - f[:, 1]) * np.abs(1 - c - f[:, 2])
        far = np.linalg.norm(np.maximum(0, np.maximum(self.lo - q, q - (self.lo + (np.array(self.n) - 1) * self.step))), axis=1)
        return o + far

def shade(v, n, fields, steps=((0.003, 0.34), (0.008, 0.46), (0.018, 0.42), (0.040, 0.32), (0.080, 0.20))):
    occ = np.zeros(len(v))
    for h, k in steps:
        P = v + n * h; d = np.full(len(v), h)
        for f in fields: d = np.minimum(d, f(P))
        occ += k * np.clip((h - d) / h, 0, 1.5)
    return np.clip(1 - 0.80 * occ, 0, 1)
