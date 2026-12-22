"""Soft shapes from signed distances: the small sculpting kit the crowd's people are made with.

A shape is a function from points (N, 3) to how far each is outside it (negative inside). Shapes melt
into each other (`smin`), are cut from each other (`smax` with a minus), and are turned into a mesh that
sits exactly on the shape, with the shape's own slope as the normals, so a few hundred triangles still
look round. Numbers are metres in the rest pose (arms straight out along x, facing +z).
"""

from __future__ import annotations

import fast_simplification
import numpy as np
from skimage.measure import marching_cubes


def vec(*v):
    return np.array(v, float)


def norm(v):
    return np.sqrt((v * v).sum(-1))


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def sphere(c, r):
    c = vec(*c)
    return lambda p: norm(p - c) - r


def ellipsoid(c, r):
    c, r = vec(*c), vec(*r)

    def f(p):
        q = p - c
        k0 = norm(q / r)
        k1 = norm(q / (r * r))
        return k0 * (k0 - 1.0) / np.maximum(k1, 1e-6)

    return f


def turned(f, c, axis, angle):
    """The shape `f`, turned about `axis` through `c`."""
    c, a = vec(*c), vec(*axis)
    a = a / norm(a)
    s, k = np.sin(-angle), np.cos(-angle)
    x = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    m = np.eye(3) + s * x + (1 - k) * (x @ x)
    return lambda p: f((p - c) @ m.T + c)


def capsule(a, b, ra, rb=None):
    a, b = vec(*a), vec(*b)
    rb = ra if rb is None else rb
    ab = b - a
    n = float(ab @ ab)

    def f(p):
        t = np.clip(((p - a) @ ab) / n, 0, 1)
        return norm(p - (a + t[:, None] * ab)) - (ra + (rb - ra) * t)

    return f


def chain(points, radii):
    """A tube through several points, its radius changing along the way."""
    parts = [capsule(points[i], points[i + 1], radii[i], radii[i + 1]) for i in range(len(points) - 1)]
    return lambda p: np.min([part(p) for part in parts], axis=0)


def box(c, half, r):
    c, half = vec(*c), vec(*half)

    def f(p):
        q = np.abs(p - c) - (half - r)
        return norm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r

    return f


def torus(c, ring, tube, axis=1, squash=(1, 1, 1)):
    c, squash = vec(*c), vec(*squash)
    others = [i for i in range(3) if i != axis]

    def f(p):
        q = (p - c) / squash
        d = norm(q[:, others]) - ring
        return (np.sqrt(d * d + q[:, axis] ** 2) - tube) * squash.min()

    return f


def plane(point, normal):
    """Outside is the side `normal` points to."""
    point, normal = vec(*point), vec(*normal)
    normal = normal / norm(normal)
    return lambda p: (p - point) @ normal


def union(k, *fs):
    def f(p):
        out = fs[0](p)
        for g in fs[1:]:
            out = smin(out, g(p), k)
        return out

    return f


def cut(f, g, k):
    """`f` with `g` taken out of it."""
    return lambda p: smax(f(p), -g(p), k)


def keep(f, g, k):
    """Only the part of `f` inside `g`."""
    return lambda p: smax(f(p), g(p), k)


def mirror(f):
    """The same shape on both sides (given on +x)."""

    def g(p):
        q = p.copy()
        q[:, 0] = np.abs(q[:, 0])
        return f(q)

    return g


def slope(f, p, e=1e-3):
    g = np.stack([f(p + d) - f(p - d) for d in np.eye(3) * e], -1)
    return g / np.maximum(norm(g), 1e-9)[:, None]


def nets(f, low, high, step):
    """The surface of `f` as even little squares (surface nets): one point in each cell it runs through."""
    counts = [int(np.ceil((high[i] - low[i]) / step)) + 1 for i in range(3)]
    axes = [low[i] + step * np.arange(counts[i]) for i in range(3)]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    values = f(grid.reshape(-1, 3)).reshape(grid.shape[:3])
    inside = values < 0
    cells = tuple(c - 1 for c in counts)
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cut_ = lambda a, c: a[c[0] : c[0] + cells[0], c[1] : c[1] + cells[1], c[2] : c[2] + cells[2]]  # noqa: E731
    full = sum(cut_(inside, c).astype(int) for c in corners)
    crossed = (full > 0) & (full < 8)
    total, hits = np.zeros((*cells, 3)), np.zeros(cells)
    for a in corners:
        for axis in range(3):
            if a[axis]:
                continue
            b = tuple(1 if i == axis else a[i] for i in range(3))
            va, vb = cut_(values, a), cut_(values, b)
            on = (va < 0) != (vb < 0)
            t = np.where(on, va / np.where(on, va - vb, 1), 0)
            point = np.array(a, float) + np.eye(3)[axis] * t[..., None]
            total += np.where(on[..., None], point, 0)
            hits += on
    index = -np.ones(cells, int)
    index[crossed] = np.arange(crossed.sum())
    where = np.argwhere(crossed)
    points = low + step * (where + total[crossed] / hits[crossed][:, None])
    faces = []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        first = np.moveaxis(inside, (axis, u, v), (0, 1, 2))
        at_ = np.moveaxis(index, (axis, u, v), (0, 1, 2))
        change = first[:-1, 1:-1, 1:-1] != first[1:, 1:-1, 1:-1]
        i, j, k = np.nonzero(change)
        a, b, c, d = at_[i, j, k], at_[i, j + 1, k], at_[i, j + 1, k + 1], at_[i, j, k + 1]
        flip = ~first[:-1, 1:-1, 1:-1][i, j, k]
        square = np.stack([a, b, c, d], 1)
        square[flip] = square[flip][:, ::-1]
        faces.append(square)
    return points, np.concatenate(faces)


def mesh(f, low, high, step, triangles, even=False):
    """
    The surface of `f` inside the box, in about `triangles`, with the shape's own slope as normals.
    `even`: in little squares of one size (limbs and other plain round things: they bend and shade
    better); otherwise fine cubes thinned where the shape is flat (hems, brims, straps: thin edges stay).
    """
    low, high = vec(*low), vec(*high)
    axes = [np.arange(low[i], high[i] + step, step) for i in range(3)]
    grid = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    shape = grid.shape[:3]
    values = np.concatenate([f(part) for part in np.array_split(grid.reshape(-1, 3), max(1, grid.size // 600_000))]).reshape(shape)
    if values.min() >= 0:
        raise ValueError("nothing inside the box")
    points, faces, _, _ = marching_cubes(values, 0.0, spacing=(step,) * 3)
    points = points + low
    if even:
        points, faces = squares_of(f, low, high, points, faces, triangles)
    elif len(faces) > triangles:
        points, faces = fast_simplification.simplify(points.astype(np.float32), faces.astype(np.int32), target_count=triangles, agg=3)
        points = points.astype(float)
    # (either moves points off the shape a little: a few steps back onto it)
    for _ in range(3):
        points = points - slope(f, points) * f(points)[:, None]
    normals = slope(f, points)
    a, b, c = (points[faces[:, i]] for i in range(3))
    cross = np.cross(b - a, c - a)
    if ((cross * normals[faces].mean(1)).sum(-1) < 0).mean() > 0.5:
        faces = faces[:, ::-1]
    return points, faces[norm(cross) > 1e-9], normals


def squares_of(f, low, high, fine, sides, triangles):
    a, b, c = (fine[sides[:, i]] for i in range(3))
    area = norm(np.cross(b - a, c - a)).sum() / 2
    size = float(np.sqrt(2 * area / triangles))
    points, squares = nets(f, low - size, high + size, size)
    # the points slide apart evenly along the surface, and sit exactly on it
    pairs = np.concatenate([squares[:, [i, (i + 1) % 4]] for i in range(4)])
    pairs = np.unique(np.sort(pairs, 1), axis=0)
    for _ in range(14):
        near, count = np.zeros_like(points), np.zeros(len(points))
        for x, y in ((0, 1), (1, 0)):
            np.add.at(near, pairs[:, x], points[pairs[:, y]])
            np.add.at(count, pairs[:, x], 1)
        n = slope(f, points)
        move = near / np.maximum(count, 1)[:, None] - points
        points = points + 0.55 * (move - (move * n).sum(-1)[:, None] * n)
        for _ in range(2):
            points = points - slope(f, points) * np.clip(f(points), -size / 2, size / 2)[:, None]
    # (each square in two, across its shorter diagonal)
    p = points[squares]
    long = norm(p[:, 0] - p[:, 2]) > norm(p[:, 1] - p[:, 3])
    faces = np.where(long[:, None], np.concatenate([squares[:, [0, 1, 3]], squares[:, [1, 2, 3]]], 1), np.concatenate([squares[:, [0, 1, 2]], squares[:, [0, 2, 3]]], 1)).reshape(-1, 3)
    return points, faces


def ball(c, r, rings=6, around=10):
    """A plain stretched ball (for small things: an eye, a button), as a mesh."""
    c, r = vec(*c), vec(*r)
    points, faces = [vec(0, 1, 0)], []
    for i in range(1, rings):
        a = np.pi * i / rings
        for j in range(around):
            b = 2 * np.pi * j / around
            points.append(vec(np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)))
    points.append(vec(0, -1, 0))
    last = len(points) - 1
    at = lambda i, j: 1 + (i - 1) * around + j % around
    for j in range(around):
        faces.append((0, at(1, j + 1), at(1, j)))
        faces.append((last, at(rings - 1, j), at(rings - 1, j + 1)))
        for i in range(1, rings - 1):
            faces.append((at(i, j), at(i, j + 1), at(i + 1, j)))
            faces.append((at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)))
    unit = np.array(points)
    normals = unit / r
    return unit * r + c, np.array(faces), normals / norm(normals)[:, None]


def shade(context, points, normals, reach=0.09, strength=1.0):
    """How open the air is over each point (1 in the open, less in a crease), against everything worn."""
    dark = np.zeros(len(points))
    weight = 1.0
    for step in (0.2, 0.45, 0.75, 1.0):
        d = reach * step
        gap = context(points + normals * d)
        dark += weight * np.clip(d - gap, 0, d) / d
        weight *= 0.7
    return np.clip(1 - strength * 0.42 * dark, 0.42, 1)
