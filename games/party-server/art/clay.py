"""Shapes as distance fields, like clay: soft joins, any thickness; then a light, even mesh whose
points sit exactly on the shape and whose normals are the shape's own (so few triangles still look
smooth). Metres; x to the screen's right, y up, z towards the room (three.js's axes)."""
import numpy as np
from skimage import measure

V = lambda *a: np.array(a, dtype=np.float64)


def smin(a, b, k):
    """the two joined, softly over k metres"""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def cut(a, b, k=0.004):
    """a without b"""
    return smax(a, -b, k)


def ball(P, c, r):
    return np.linalg.norm(P - V(*c), axis=1) - r


def ell(P, c, r):
    """an ellipsoid (close enough to a distance near its surface)"""
    q = (P - V(*c)) / V(*r)
    k0 = np.linalg.norm(q, axis=1)
    k1 = np.linalg.norm(q / V(*r), axis=1)
    return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -min(r))


def rbox(P, c, half, r):
    """a box with corners rounded by r (half: its half sizes, corners included)"""
    q = np.abs(P - V(*c)) - (V(*half) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r


def rod(P, a, b, ra, rb=None):
    """a rounded rod from a to b, ra thick at a and rb at b"""
    rb = ra if rb is None else rb
    a, b = V(*a), V(*b)
    d = b - a
    t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)


def bend(P, pts, radii):
    """a rod through several points"""
    out = None
    for (a, b, ra, rb) in zip(pts, pts[1:], radii, radii[1:]):
        d = rod(P, a, b, ra, rb)
        out = d if out is None else np.minimum(out, d)
    return out


def ring(P, c, R, r, axis=1, squash=1.0, oval=1.0):
    """a ring round `axis`: R across, r thick (squash: flatter or taller along the axis; oval: deeper or shallower in z)"""
    q = P - V(*c)
    a, b, h = {0: (q[:, 1], q[:, 2], q[:, 0]), 1: (q[:, 0], q[:, 2] / oval, q[:, 1]), 2: (q[:, 0], q[:, 1], q[:, 2])}[axis]
    return np.hypot(np.hypot(a, b) - R, h / squash) - r


def disc(P, c, R, half, r, axis=1):
    """a round slab with its edge rounded by r"""
    q = P - V(*c)
    a, b, h = {0: (q[:, 1], q[:, 2], q[:, 0]), 1: (q[:, 0], q[:, 2], q[:, 1]), 2: (q[:, 0], q[:, 1], q[:, 2])}[axis]
    d = np.stack([np.hypot(a, b) - (R - r), np.abs(h) - (half - r)], 1)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(axis=1), 0) - r


def turned(P, c, rot):
    """P as seen from a frame at c turned by rot (3x3, its columns the frame's axes)"""
    return (P - V(*c)) @ rot


def rx(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def grad(f, P, e=6e-4):
    g = np.stack([f(P + V(e, 0, 0)) - f(P - V(e, 0, 0)), f(P + V(0, e, 0)) - f(P - V(0, e, 0)), f(P + V(0, 0, e)) - f(P - V(0, 0, e))], 1)
    n = np.linalg.norm(g, axis=1, keepdims=True)
    return g / np.maximum(n, 1e-9), n[:, 0] / (2 * e)


def skin(f, lo, hi, step):
    """the surface of f, as marching cubes finds it (the box grows until all of it is inside)"""
    lo, hi = np.array(lo, dtype=np.float64), np.array(hi, dtype=np.float64)
    for _ in range(12):
        open_ = False
        for a in range(3):
            u, w = [k for k in range(3) if k != a]
            g = np.stack(np.meshgrid(np.arange(lo[u], hi[u] + step, step * 2), np.arange(lo[w], hi[w] + step, step * 2), indexing="ij"), -1).reshape(-1, 2)
            for end in (lo, hi):
                P = np.empty((len(g), 3))
                P[:, a], P[:, u], P[:, w] = end[a], g[:, 0], g[:, 1]
                if f(P).min() < step * 1.5:
                    end[a] += step * 6 * (-1 if end is lo else 1)
                    open_ = True
        if not open_:
            break
    ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]
    shape = tuple(len(a) for a in ax)
    out = np.empty(shape, dtype=np.float32)
    yz = np.stack(np.meshgrid(ax[1], ax[2], indexing="ij"), -1).reshape(-1, 2)
    for i in range(0, shape[0], 24):
        xs = ax[0][i : i + 24]
        P = np.concatenate([np.column_stack([np.full(len(yz), x), yz]) for x in xs])
        out[i : i + len(xs)] = f(P).reshape(len(xs), shape[1], shape[2])
    v, t, _, _ = measure.marching_cubes(out, 0.0, spacing=(step,) * 3)
    return v + V(*[a[0] for a in ax]), t[:, ::-1]


def settle(f, v, rounds=4):
    """points moved onto the surface of f; and its normals there"""
    for _ in range(rounds):
        n, s = grad(f, v)
        v = v - n * (f(v) / np.maximum(s, 0.2))[:, None]
    return v, grad(f, v)[0]
