"""What clothes are cut with: places measured along an arm, a leg or round the trunk; folds; ribs;
bands and strips that follow a garment's own surface. Everything is a distance field (../clay.py)."""
import numpy as np
from clay import V, ball, bend, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned
import figure as F


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hump(a, b, x):
    """0 at both ends, 1 in the middle"""
    t = np.clip((x - a) / (b - a), 0, 1)
    return np.sin(np.pi * t) ** 2


def mirror(P):
    """the screen's right half of a shape that's the same on both sides"""
    return np.column_stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]])


class Along:
    """round a straight limb, from a to b: how far along (m), how far off its middle, and at what angle
    (0: the front, +90 degrees: the screen's outer side)"""

    def __init__(self, a, b, side):
        self.a, self.len = a, np.linalg.norm(b - a)
        self.d = (b - a) / self.len
        self.f = V(0, 0, 1) - self.d * self.d[2]
        self.f /= np.linalg.norm(self.f)
        self.o = np.cross(self.d, self.f) * -side
        self.o *= np.sign(self.o[0] * side) if abs(self.o[0]) > 0.2 else np.sign(self.o[1])

    def __call__(self, P):
        q = P - self.a
        t = q @ self.d
        u, w = q @ self.f, q @ self.o
        return t, np.hypot(u, w), np.arctan2(w, u)


ARM, LEG = {}, {}


@F.after
def _along():
    for s in "RL":
        ARM[s] = Along(F.SH[s], F.WR[s], 1 if s == "R" else -1)
        LEG[s] = Along(F.HJ[s], F.AN[s], 1 if s == "R" else -1)


ARM_L, LEG_L = F.UPPER_ARM + F.FOREARM, F.THIGH + F.SHIN


def tube(at, radii, deep=1.0):
    """a limb's sleeve as a distance: `radii` as (how far along, how thick) pairs; deep: thicker front to back"""
    x, r = np.array(radii, dtype=np.float64).T

    def f(P):
        t, off, th = at(P)
        rr = np.interp(t, x, r) * (1 + (deep - 1) * np.cos(th) ** 2)
        d = off - rr
        return np.where(t < x[0], np.maximum(d, x[0] - t), np.where(t > x[-1], np.maximum(d, t - x[-1]), d)) if False else d

    return f


def folds(t, th, at, wide, deep, tilt=0.6, turn=0.0, seed=0.0):
    """creases round a limb near `at`: each a few centimetres apart, slanting, none quite like the next"""
    a = (t - at) / wide
    m = np.exp(-a * a * 1.4)
    w = 2 * np.pi * (t / 0.034 + tilt * np.sin(th + turn) + 0.28 * np.sin(2 * th + seed) + 0.35 * np.sin(t * 61 + seed * 3))
    side = 0.55 + 0.45 * np.cos(th - turn)
    c = 0.5 + 0.5 * np.sin(w)
    # (soft ridges, narrower valleys)
    return deep * m * side * (c ** 0.75 - 0.6)


def gather(ang, n, deep, k, seed=0.0):
    """cloth gathered into a band: n pleats round, dying out with k (0 to 1)"""
    return deep * k * (0.6 * np.sin(n * ang + 1.3 * np.sin(3 * ang + seed)) + 0.4 * np.sin((n * 1.7) * ang + 2 + seed))


def between(P, f, y0, y1, r=0.004, axis=1):
    """a slice of f between two heights, its edges rounded"""
    c, h = (y0 + y1) / 2, (y1 - y0) / 2
    return smax(f, np.abs(P[:, axis] - c) - h, r)


def path(pts):
    """the distance (off, along) to a line through points, for strips laid on a garment"""
    A = [V(*p) for p in pts]

    def f(P):
        best = np.full(len(P), 1e9)
        for a, b in zip(A, A[1:]):
            d = b - a
            t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
            best = np.minimum(best, np.linalg.norm(P - a - t[:, None] * d, axis=1))
        return best

    return f


def on(shape, off, wide, lift, sink=0.004, r=0.0015):
    """a strip `wide` across along where `off` is 0, standing `lift` out of `shape`'s surface"""
    d = np.maximum(shape - lift, -shape - sink)
    return smax(d, off - wide / 2, r)
