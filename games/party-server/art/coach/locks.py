"""Hair, lock by lock: each a soft ribbon along a curve, wide and thin where it lies on the head, round
where it hangs, tapering to a point; joined just enough that the grooves between them stay. In numba,
since a head of hair is a hundred of them. It also tells which way the hair runs at a point, and how
far along and across its lock it is: the page shines along the strands with that."""
import numpy as np
from numba import njit, prange


def curve(pts, n=10):
    """a smooth curve through the points (Catmull-Rom), n points a stretch"""
    P = np.asarray(pts, dtype=np.float64)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        for t in np.arange(n) / n:
            a, b, c, d = P[i - 1], P[i], P[i + 1], P[i + 2]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-2])
    return np.array(out)


def ramp(vals, n):
    """values along the curve, eased between the ones given"""
    x = np.linspace(0, 1, len(vals))
    t = np.linspace(0, 1, n) * (len(vals) - 1)
    i = np.minimum(t.astype(int), len(vals) - 2)
    f = t - i
    f = f * f * (3 - 2 * f) * 0.6 + f * 0.4
    v = np.asarray(vals, dtype=np.float64)
    del x
    return v[i] + (v[i + 1] - v[i]) * f


def lock(pts, wide, thick, out=None, n=12, twist=0.0):
    """a lock's segments: points, how wide and how thick along it, and which way its flat side faces
    (`out`: a point it faces away from, like the head's middle, or None: the room); `twist`: turned about
    itself by its end (radians)"""
    C = curve(pts, n)
    m = len(C)
    w, t = ramp(wide, m), ramp(thick, m)
    d = np.gradient(C, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    nrm = C - np.asarray(out, dtype=np.float64)[None] if out is not None else np.tile([[0.0, 0.0, 1.0]], (m, 1))
    nrm = nrm - (nrm * d).sum(1, keepdims=True) * d
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    if twist:
        a = np.linspace(0, twist, m)[:, None]
        nrm = nrm * np.cos(a) + np.cross(d, nrm) * np.sin(a)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    s /= max(s[-1], 1e-9)
    return np.hstack([C[:-1], C[1:], w[:-1, None], w[1:, None], t[:-1, None], t[1:, None], nrm[:-1], nrm[1:], s[:-1, None], s[1:, None]])


@njit(fastmath=True, inline="always")
def _seg(S, j, px, py, pz):
    """to segment j: distance, and the place across (-1 to 1) and along it"""
    ax, ay, az = S[j, 0], S[j, 1], S[j, 2]
    dx, dy, dz = S[j, 3] - ax, S[j, 4] - ay, S[j, 5] - az
    qx, qy, qz = px - ax, py - ay, pz - az
    dd = dx * dx + dy * dy + dz * dz
    t = (qx * dx + qy * dy + qz * dz) / max(dd, 1e-12)
    t = min(1.0, max(0.0, t))
    ox, oy, oz = qx - t * dx, qy - t * dy, qz - t * dz
    w = S[j, 6] + (S[j, 7] - S[j, 6]) * t
    h = S[j, 8] + (S[j, 9] - S[j, 8]) * t
    r2 = ox * ox + oy * oy + oz * oz
    nx = S[j, 10] + (S[j, 13] - S[j, 10]) * t
    ny = S[j, 11] + (S[j, 14] - S[j, 11]) * t
    nz = S[j, 12] + (S[j, 15] - S[j, 12]) * t
    a = ox * nx + oy * ny + oz * nz
    b2 = max(r2 - a * a, 0.0)
    e = np.sqrt((a / h) ** 2 + b2 / (w * w))
    g = np.sqrt((a / (h * h)) ** 2 + b2 / (w ** 4))
    d = e * (e - 1) / max(g, 1e-9) if e > 1e-6 else -h
    return d, r2, t


@njit(parallel=True, fastmath=True, cache=True)
def _dist(P, S, at, box, k, far):
    """how far each point is from the locks (S: every segment; at: where each lock begins; box: a ball round
    each), locks joined over k"""
    n = P.shape[0]
    m = at.shape[0] - 1
    out = np.empty(n)
    for i in prange(n):
        px, py, pz = P[i, 0], P[i, 1], P[i, 2]
        acc = far
        for l in range(m):
            q = np.sqrt((px - box[l, 0]) ** 2 + (py - box[l, 1]) ** 2 + (pz - box[l, 2]) ** 2) - box[l, 3]
            if q > acc + k + 1e-4 and q > 0:
                continue
            best = far
            for j in range(at[l], at[l + 1]):
                ax, ay, az = S[j, 0] - px, S[j, 1] - py, S[j, 2] - pz
                big = max(S[j, 6], S[j, 7], S[j, 8], S[j, 9])
                ln = np.sqrt((S[j, 3] - S[j, 0]) ** 2 + (S[j, 4] - S[j, 1]) ** 2 + (S[j, 5] - S[j, 2]) ** 2)
                if np.sqrt(ax * ax + ay * ay + az * az) - ln - big > min(best, acc + k):
                    continue
                d, _, _ = _seg(S, j, px, py, pz)
                if d < best:
                    best = d
            if k > 0:
                q = 0.5 + 0.5 * (best - acc) / k
                q = min(1.0, max(0.0, q))
                acc = best + (acc - best) * q - k * q * (1 - q)
            else:
                acc = min(acc, best)
        out[i] = acc
    return out


@njit(parallel=True, fastmath=True, cache=True)
def _flow(P, S, at):
    """at each point: which way its lock runs, how far across it (-1 to 1) and along it (0 to 1), and which lock"""
    n = P.shape[0]
    m = at.shape[0] - 1
    out = np.zeros((n, 6))
    for i in prange(n):
        px, py, pz = P[i, 0], P[i, 1], P[i, 2]
        best = 1e9
        for l in range(m):
            for j in range(at[l], at[l + 1]):
                d, r2, t = _seg(S, j, px, py, pz)
                if d < best:
                    best = d
                    dx, dy, dz = S[j, 3] - S[j, 0], S[j, 4] - S[j, 1], S[j, 5] - S[j, 2]
                    ln = max(np.sqrt(dx * dx + dy * dy + dz * dz), 1e-9)
                    dx, dy, dz = dx / ln, dy / ln, dz / ln
                    nx, ny, nz = S[j, 10], S[j, 11], S[j, 12]
                    bx, by, bz = dy * nz - dz * ny, dz * nx - dx * nz, dx * ny - dy * nx
                    w = S[j, 6] + (S[j, 7] - S[j, 6]) * t
                    qx, qy, qz = px - S[j, 0], py - S[j, 1], pz - S[j, 2]
                    out[i, 0], out[i, 1], out[i, 2] = dx, dy, dz
                    out[i, 3] = (qx * bx + qy * by + qz * bz) / max(w, 1e-5)
                    out[i, 4] = S[j, 16] + (S[j, 17] - S[j, 16]) * t
                    out[i, 5] = l
    return out


class Locks:
    """a bunch of locks as one shape"""

    def __init__(self, locks, k=0.003):
        self.S = np.vstack(locks)
        self.at = np.concatenate([[0], np.cumsum([len(l) for l in locks])]).astype(np.int64)
        self.k = k
        box = []
        for l in locks:
            e = np.vstack([l[:, :3], l[-1:, 3:6]])
            c = (e.min(0) + e.max(0)) / 2
            box.append([*c, np.linalg.norm(e - c, axis=1).max() + l[:, 6:10].max()])
        self.box = np.array(box)

    def __call__(self, P):
        return _dist(np.ascontiguousarray(P, dtype=np.float64), self.S, self.at, self.box, self.k, 1.0)

    def flow(self, P):
        return _flow(np.ascontiguousarray(P, dtype=np.float64), self.S, self.at)
