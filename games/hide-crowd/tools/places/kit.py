"""The kit the four places are built with: toy shapes with soft edges, painted point by point.

A Shape is a bag of triangles whose points each carry a colour (what it is by day), a glow (the light it
gives off by night: a window, a bulb) and a phase (0: steady; more: it twinkles, each at its own time). Shapes are made
at the origin, then turned, moved, painted and put together. Units are the game's: a person is about 1.75
tall, x runs right, y up, z towards the camera. Soft organic shapes (a tree's crown, a stone lion) come
from tools/people/sculpt.py, the kit the people are made with.
"""

from __future__ import annotations

import math
import sys
from functools import lru_cache
from pathlib import Path

import mapbox_earcut as earcut
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "people"))
import sculpt as S  # noqa: E402

TAU = math.tau


def light(value: str) -> np.ndarray:
    """A colour as linear light (0 to 1) from its hex."""
    v = np.array([int(value.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)]) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def dice_of(seed) -> np.random.Generator:
    """The same luck every time."""
    return np.random.default_rng(int(seed) & 0xFFFFFFFF)


def unit(v):
    return v / np.maximum(np.sqrt((v * v).sum(-1, keepdims=True)), 1e-12)


class Shape:
    def __init__(self, p, n, f, c=None, g=None, t=None, h=None):
        self.p = np.asarray(p, float).reshape(-1, 3)
        self.n = unit(np.asarray(n, float).reshape(-1, 3))
        self.f = np.asarray(f, int).reshape(-1, 3)
        self.c = np.ones_like(self.p) * 0.8 if c is None else c
        self.g = np.zeros_like(self.p) if g is None else g
        self.t = np.zeros(len(self.p)) if t is None else t
        # the halos round its lights: x, y, z, how wide, red, green, blue, phase
        self.h = np.zeros((0, 8)) if h is None else h

    def copy(self) -> "Shape":
        return Shape(self.p.copy(), self.n.copy(), self.f.copy(), self.c.copy(), self.g.copy(), self.t.copy(), self.h.copy())

    # where it is
    def at(self, x=0.0, y=0.0, z=0.0) -> "Shape":
        out = self.copy()
        out.p += (x, y, z)
        out.h[:, :3] += (x, y, z)
        return out

    def turn(self, degrees: float, axis="y", about=(0, 0, 0)) -> "Shape":
        a = np.array({"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis] if isinstance(axis, str) else axis, float)
        a /= np.linalg.norm(a)
        s, k = math.sin(math.radians(degrees)), math.cos(math.radians(degrees))
        x = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
        m = np.eye(3) + s * x + (1 - k) * (x @ x)
        out = self.copy()
        about = np.array(about, float)
        out.p = (out.p - about) @ m.T + about
        out.n = out.n @ m.T
        out.h[:, :3] = (out.h[:, :3] - about) @ m.T + about
        return out

    def size(self, x, y=None, z=None) -> "Shape":
        k = np.array([x, x if y is None else y, x if z is None else z], float)
        out = self.copy()
        out.p = out.p * k
        out.n = unit(out.n / k)
        out.h[:, :3] *= k
        out.h[:, 3] *= abs(np.prod(k)) ** (1 / 3)
        if np.prod(k) < 0:
            out.f = out.f[:, ::-1]
        return out

    def bend(self, move) -> "Shape":
        """Move every point by a function of points; the normals follow."""
        out = self.copy()
        e = 1e-3
        here = move(out.p)
        # (two directions along the surface, carried over)
        side = unit(np.cross(out.n, np.where(np.abs(out.n[:, 1:2]) < 0.9, [[0, 1, 0]], [[1, 0, 0]])))
        up = np.cross(out.n, side)
        a, b = move(out.p + side * e) - here, move(out.p + up * e) - here
        n = unit(np.cross(a, b))
        flip = (n * out.n).sum(-1) < 0
        n[flip] *= -1
        out.p, out.n = here, n
        return out

    # what it looks like
    def paint(self, color: str, top: str | None = None, low=None, high=None, axis=1) -> "Shape":
        out = self.copy()
        base = light(color)
        if top is None:
            out.c = np.tile(base, (len(out.p), 1))
            return out
        v = out.p[:, axis]
        low = v.min() if low is None else low
        high = v.max() if high is None else high
        k = np.clip((v - low) / max(high - low, 1e-6), 0, 1)[:, None]
        k = k * k * (3 - 2 * k)
        out.c = base * (1 - k) + light(top) * k
        return out

    def mottle(self, amount=0.06, seed=0) -> "Shape":
        """A hand-painted unevenness: a little lighter here, darker there."""
        out = self.copy()
        r = dice_of(seed)
        k = r.uniform(-1, 1, 3) * 9
        wave = np.sin(out.p @ (r.normal(size=3) * 3.1) + k[0]) + np.sin(out.p @ (r.normal(size=3) * 5.3) + k[1]) + np.sin(out.p @ (r.normal(size=3) * 9.7) + k[2])
        out.c = np.clip(out.c * (1 + amount * wave[:, None] / 1.8), 0, 1)
        return out

    def glow(self, color: str, strength=1.0, twinkle=0.0) -> "Shape":
        out = self.copy()
        out.g = np.tile(light(color) * strength, (len(out.p), 1))
        out.t = np.full(len(out.p), float(twinkle))
        return out

    def halo(self, wide=0.5, color="#ffc676", strength=0.6, twinkle=0.0) -> "Shape":
        """A soft glow round its middle by night (a flat one that always faces the camera)."""
        out = self.copy()
        middle = (out.p.min(0) + out.p.max(0)) / 2
        out.h = np.concatenate([out.h, [[*middle, wide, *(light(color) * strength), twinkle]]])
        return out

    def __add__(self, other: "Shape") -> "Shape":
        return join([self, other])


def join(shapes) -> Shape:
    shapes = [s for s in shapes if s is not None and len(s.p)]
    if not shapes:
        return Shape(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int))
    base, faces = 0, []
    for s in shapes:
        faces.append(s.f + base)
        base += len(s.p)
    return Shape(*(np.concatenate([getattr(s, k) for s in shapes]) for k in ("p", "n")), np.concatenate(faces), *(np.concatenate([getattr(s, k) for s in shapes]) for k in ("c", "g", "t", "h")))


def mirrored(shape: Shape) -> Shape:
    """The same on the other side (x to -x)."""
    out = shape.copy()
    out.p[:, 0] *= -1
    out.n[:, 0] *= -1
    out.h[:, 0] *= -1
    out.f = out.f[:, ::-1]
    return out


def both(shape: Shape) -> Shape:
    return join([shape, mirrored(shape)])


def around(shape: Shape, count: int, start=0.0) -> Shape:
    return join([shape.turn(start + 360 * i / count) for i in range(count)])


def weld(p, n, f, tol=1e-5):
    """Points in the same place facing the same way are one point."""
    key = np.round(np.concatenate([p / tol, n * 200], 1)).astype(np.int64)
    _, first, index = np.unique(key, axis=0, return_index=True, return_inverse=True)
    index = index.reshape(-1)
    faces = index[f]
    keep = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])
    return p[first], n[first], faces[keep]


# ---------- shapes ----------
def box(w, h, d, r=0.05, seg=1, cuts=(0, 0, 0)) -> Shape:
    """A box with round edges, its middle at the origin. `cuts`: extra lines across a big flat side, for the baked light."""
    half = np.array([w, h, d], float) / 2
    r = min(r, half.min() * 0.999)
    lines = []
    for i in range(3):
        flat = half[i] - r
        corner = [flat + r * math.tan(math.radians(45 * k / seg)) for k in range(seg + 1)]
        middle = [flat * (-1 + 2 * (k + 1) / (cuts[i] + 1)) for k in range(cuts[i])]
        lines.append(np.array([-c for c in corner[::-1]] + middle + corner))
    points, normals, faces, base = [], [], [], 0
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        a, b = np.meshgrid(lines[u], lines[v], indexing="ij")
        for sign in (1, -1):
            q = np.zeros((*a.shape, 3))
            q[..., axis], q[..., u], q[..., v] = sign * half[axis], a, b
            q = q.reshape(-1, 3)
            inner = np.clip(q, -(half - r), half - r)
            n = unit(q - inner)
            points.append(inner + r * n)
            normals.append(n)
            rows, cols = a.shape
            i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols - 1), indexing="ij")
            k = (i * cols + j).ravel()
            quad = np.stack([k, k + cols, k + cols + 1, k, k + cols + 1, k + 1], 1).reshape(-1, 3)
            faces.append((quad if sign > 0 else quad[:, ::-1]) + base)
            base += len(q)
    return Shape(*weld(np.concatenate(points), np.concatenate(normals), np.concatenate(faces)))


def card(w, h) -> Shape:
    """A flat rectangle facing +z: a stripe, a panel, a line on something."""
    p = np.array([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)])
    return Shape(p, np.tile([0, 0, 1.0], (4, 1)), [(0, 1, 2), (0, 2, 3)])


def brick(w, h, d) -> Shape:
    """A box with sharp edges, its middle at the origin: for the small and the thin."""
    sides = [card(w, h).at(0, 0, d / 2)]
    return join([sides[0], sides[0].turn(180), card(d, h).at(0, 0, w / 2).turn(90), card(d, h).at(0, 0, w / 2).turn(-90), card(w, d).at(0, 0, h / 2).turn(-90, "x"), card(w, d).at(0, 0, h / 2).turn(90, "x")])


def rounded(points, r=0.03, seg=2, closed=False):
    """A line's corners made round: an arc of `seg` steps at each (r: one size, or one per corner)."""
    points = [np.array(p, float) for p in points]
    size = [r] * len(points) if np.isscalar(r) else list(r)
    out = []
    count = len(points)
    for i, p in enumerate(points):
        if not closed and i in (0, count - 1):
            out.append(p)
            continue
        a, b = points[i - 1], points[(i + 1) % count]
        u, v = a - p, b - p
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if size[i] <= 0 or lu < 1e-9 or lv < 1e-9:
            out.append(p)
            continue
        u, v = u / lu, v / lv
        cos = float(np.clip(u @ v, -1, 1))
        if cos < -0.9995:
            out.append(p)
            continue
        half = math.acos(cos) / 2
        reach = min(size[i] / math.tan(half), lu * 0.499, lv * 0.499)
        for k in range(seg + 1):
            t = k / seg
            # (a quadratic through the corner is near enough to an arc at this size)
            out.append((1 - t) ** 2 * (p + u * reach) + 2 * t * (1 - t) * p + t * t * (p + v * reach))
    return np.array(out)


def lathe(profile, sides=14, arc=360.0) -> Shape:
    """A profile (radius, height), bottom to top, turned round y. Its corners shade as they are: round them first (`rounded`)."""
    pr = np.array(profile, float)
    step = np.diff(pr, axis=0)
    side = np.stack([step[:, 1], -step[:, 0]], 1)
    side = side / np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
    # (each point's slope: the mean of its two edges, unless they meet at a sharp corner, where it is two points)
    rings, slopes = [], []
    for i in range(len(pr)):
        before, after = (side[i - 1] if i > 0 else None), (side[i] if i < len(side) else None)
        if before is None or after is None or before @ after > 0.7:
            mean = (before if before is not None else 0) + (after if after is not None else 0)
            rings.append(pr[i])
            slopes.append(mean / np.linalg.norm(mean))
        else:
            rings += [pr[i], pr[i]]
            slopes += [before, after]
    rings, slopes = np.array(rings), np.array(slopes)
    whole = arc >= 359.9
    cols = sides if whole else sides + 1
    angle = np.radians(arc) * np.arange(cols) / sides
    cos, sin = np.cos(angle), np.sin(angle)
    p = np.stack([rings[:, None, 0] * sin, np.repeat(rings[:, 1:2], cols, 1), rings[:, None, 0] * cos], -1)
    n = np.stack([slopes[:, None, 0] * sin, np.repeat(slopes[:, 1:2], cols, 1), slopes[:, None, 0] * cos], -1)
    faces = []
    for i in range(len(rings) - 1):
        if np.allclose(rings[i], rings[i + 1]):
            continue
        for j in range(sides):
            a, b = i * cols + j, i * cols + (j + 1) % cols if whole else i * cols + j + 1
            c, d = a + cols, b + cols
            if rings[i][0] > 1e-6:
                faces.append((a, b, d))
            if rings[i + 1][0] > 1e-6:
                faces.append((a, d, c))
    return Shape(p, n, faces)


def cylinder(r, h, top=None, edge=0.03, sides=14, seg=1) -> Shape:
    """An upright cylinder (or cone: `top`), standing on y = 0, its rims round."""
    top = r if top is None else top
    edge = min(edge, h * 0.45, max(r, top) * 0.6)
    if top < 1e-6:
        return lathe(rounded([(0, 0), (r, 0), (0, h)], [0, edge, 0], seg), sides)
    return lathe(rounded([(0, 0), (r, 0), (top, h), (0, h)], [0, min(edge, r * 0.6), min(edge, top * 0.6), 0], seg), sides)


def ball(rx, ry=None, rz=None, rings=7, sides=12) -> Shape:
    p, f, n = S.ball((0, 0, 0), (rx, rx if ry is None else ry, rx if rz is None else rz), rings, sides)
    return Shape(p, n, f)


def dome(r, h=None, sides=14, rings=4) -> Shape:
    """Half a ball, flat side down on y = 0 (open underneath)."""
    h = r if h is None else h
    a = np.linspace(0, np.pi / 2, rings + 1)
    return lathe(np.stack([r * np.cos(a), h * np.sin(a)], 1), sides)


def ring(r, tube_, sides=20, around_=8, squash=1.0) -> Shape:
    """A torus lying flat."""
    a, b = np.meshgrid(TAU * np.arange(sides) / sides, TAU * np.arange(around_) / around_, indexing="ij")
    n = np.stack([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)], -1)
    p = np.stack([np.sin(a) * r, np.zeros_like(a), np.cos(a) * r], -1) + n * tube_ * np.array([1, squash, 1])
    i, j = np.meshgrid(np.arange(sides), np.arange(around_), indexing="ij")
    k = lambda x, y: (x % sides) * around_ + y % around_  # noqa: E731
    quad = np.stack([k(i, j), k(i + 1, j), k(i + 1, j + 1), k(i, j), k(i + 1, j + 1), k(i, j + 1)], -1).reshape(-1, 3)
    return Shape(p, n / np.array([1, squash, 1]), quad)


def smooth_line(points, steps=6) -> np.ndarray:
    """A soft line through points (Catmull-Rom)."""
    q = np.array(points, float)
    q = np.concatenate([[2 * q[0] - q[1]], q, [2 * q[-1] - q[-2]]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1 : i + 3]
        for k in range(steps):
            t = k / steps
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    out.append(q[-2])
    return np.array(out)


def tube(points, r=0.05, sides=7, caps=True) -> Shape:
    """A pipe through points (`r`: one size, or one per point), its ends round."""
    q = np.array(points, float)
    radius = np.full(len(q), float(r)) if np.isscalar(r) else np.array(r, float)
    way = unit(np.gradient(q, axis=0))
    if caps:
        extra = [(0.0, 0.0), (-0.7, 0.7)]
        q = np.concatenate([[q[0] - way[0] * radius[0]], [q[0] - way[0] * radius[0] * 0.7], q, [q[-1] + way[-1] * radius[-1] * 0.7], [q[-1] + way[-1] * radius[-1]]])
        radius = np.concatenate([[1e-7, radius[0] * 0.7], radius, [radius[-1] * 0.7, 1e-7]])
        way = np.concatenate([way[:1], way[:1], way, way[-1:], way[-1:]])
        del extra
    up = np.array([0, 1, 0.0]) if abs(way[0][1]) < 0.9 else np.array([1, 0, 0.0])
    p, n = [], []
    for i in range(len(q)):
        up = unit(up - way[i] * (up @ way[i]))
        side = np.cross(way[i], up)
        a = TAU * np.arange(sides) / sides
        out = np.cos(a)[:, None] * up + np.sin(a)[:, None] * side
        tilt = 0.0
        if caps and i in (0, 1):
            tilt = -1.0 if i == 0 else -0.7
        if caps and i in (len(q) - 1, len(q) - 2):
            tilt = 1.0 if i == len(q) - 1 else 0.7
        p.append(q[i] + out * radius[i])
        n.append(out * math.sqrt(max(0, 1 - tilt * tilt)) + way[i] * tilt)
    faces = []
    for i in range(len(q) - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces += [(a, b, b + sides), (a, b + sides, a + sides)]
    shape = Shape(np.concatenate(p), np.concatenate(n), faces)
    area = np.linalg.norm(np.cross(shape.p[shape.f[:, 1]] - shape.p[shape.f[:, 0]], shape.p[shape.f[:, 2]] - shape.p[shape.f[:, 0]]), axis=1)
    shape.f = shape.f[area > 1e-9]
    return facing_out(shape)


def facing_out(shape: Shape) -> Shape:
    """Triangles turned the way their points' normals say."""
    a, b, c = (shape.p[shape.f[:, i]] for i in range(3))
    wrong = (np.cross(b - a, c - a) * shape.n[shape.f].mean(1)).sum(-1) < 0
    shape.f[wrong] = shape.f[wrong][:, ::-1]
    return shape


def sheet(place, nu, nv, thick=0.04, back=True) -> Shape:
    """A soft sheet (a roof, an awning, a sail): `place(u, v)`, both 0 to 1, says where each point is; two sides and its rim."""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing="ij")
    at = lambda a, b: np.stack(np.broadcast_arrays(*place(a, b)), -1).astype(float)  # noqa: E731
    e = 1e-3
    p = at(u, v)
    n = unit(np.cross(at(u + e, v) - at(u - e, v), at(u, v + e) - at(u, v - e)))
    grid = (nu + 1) * (nv + 1)
    i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij")
    k = (i * (nv + 1) + j).ravel()
    quad = np.stack([k, k + nv + 1, k + nv + 2, k, k + nv + 2, k + 1], 1).reshape(-1, 3)
    p, n = p.reshape(-1, 3), n.reshape(-1, 3)
    if not back:
        # (only ever seen from its front: a mountain)
        return facing_out(Shape(p, n, quad))
    front, behind = p + n * thick / 2, p - n * thick / 2
    rim = [a * (nv + 1) for a in range(nu)] + [nu * (nv + 1) + b for b in range(nv)] + [a * (nv + 1) + nv for a in range(nu, 0, -1)] + [b for b in range(nv, 0, -1)]
    middle = p.mean(0)
    pts, nrm, faces = [front, behind], [n, -n], [quad, quad[:, ::-1] + grid]
    base = grid * 2
    edge_n = []
    for index, here in enumerate(rim):
        ahead, before = rim[(index + 1) % len(rim)], rim[index - 1]
        out = np.cross(p[ahead] - p[before], n[here])
        if out @ (p[here] - middle) < 0:
            out = -out
        edge_n.append(out)
    edge_n = unit(np.array(edge_n))
    pts += [front[rim], behind[rim]]
    nrm += [edge_n, edge_n]
    m = len(rim)
    side = np.concatenate([[(base + a, base + (a + 1) % m, base + m + (a + 1) % m), (base + a, base + m + (a + 1) % m, base + m + a)] for a in range(m)])
    return facing_out(Shape(np.concatenate(pts), np.concatenate(nrm), np.concatenate([*faces, side])))


def area_of(line) -> float:
    x, y = np.array(line).T
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def extrude(outline, depth=0.1, edge=0.0, holes=(), back_too=True) -> Shape:
    """A flat outline (x, y) given a depth along z (its middle at z = 0), its front rim cut back by `edge`; no depth: only its face."""
    lines = [np.array(outline, float), *[np.array(h, float) for h in holes]]
    lines = [line if (area_of(line) > 0) == (i == 0) else line[::-1] for i, line in enumerate(lines)]
    flat = np.concatenate(lines)
    ends = np.cumsum([len(line) for line in lines]).astype(np.uint32)
    tri = earcut.triangulate_float64(flat, ends).reshape(-1, 3).astype(int)
    a, b, c = (flat[tri[:, i]] for i in range(3))
    turn_ = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    tri[turn_ < 0] = tri[turn_ < 0][:, ::-1]
    if depth <= 0:
        return Shape(np.concatenate([flat, np.zeros((len(flat), 1))], 1), np.tile([0, 0, 1.0], (len(flat), 1)), tri)
    back, front = -depth / 2, depth / 2
    inset = []
    for line in lines:
        ahead, behind = np.roll(line, -1, 0) - line, line - np.roll(line, 1, 0)
        ahead, behind = unit(ahead), unit(behind)
        out = unit(np.stack([ahead[:, 1] + behind[:, 1], -(ahead[:, 0] + behind[:, 0])], 1))
        inset.append(line - out * edge)
    small = np.concatenate(inset)
    z = lambda pts, at: np.concatenate([pts, np.full((len(pts), 1), at)], 1)  # noqa: E731
    pts, nrm, faces = [z(small, front)], [np.tile([0, 0, 1.0], (len(flat), 1))], [tri]
    if back_too:
        pts.append(z(flat, back))
        nrm.append(np.tile([0, 0, -1.0], (len(flat), 1)))
        faces.append(tri[:, ::-1] + len(flat))
    base = sum(len(q) for q in pts)
    for line, cut in zip(lines, inset):
        m = len(line)
        step = np.roll(line, -1, 0) - line
        out = unit(np.stack([step[:, 1], -step[:, 0]], 1))
        for i in range(m):
            j = (i + 1) % m
            n = np.array([out[i][0], out[i][1], 0])
            quad = [z(line[[i]], back)[0], z(line[[j]], back)[0], z(line[[j]], front - edge)[0], z(line[[i]], front - edge)[0]]
            pts.append(quad)
            nrm.append(np.tile(n, (4, 1)))
            faces.append(np.array([(0, 1, 2), (0, 2, 3)]) + base)
            base += 4
            if edge > 0:
                quad = [z(line[[i]], front - edge)[0], z(line[[j]], front - edge)[0], z(cut[[j]], front)[0], z(cut[[i]], front)[0]]
                pts.append(quad)
                nrm.append(np.tile(unit(n + np.array([0, 0, 1.0])), (4, 1)))
                faces.append(np.array([(0, 1, 2), (0, 2, 3)]) + base)
                base += 4
    return Shape(np.concatenate(pts), np.concatenate(nrm), np.concatenate(faces))


def blob(f, low, high, tris, step=0.04, even=False) -> Shape:
    """A sculpted shape (tools/people/sculpt.py) as a mesh."""
    p, faces, n = S.mesh(f, low, high, step, tris, even)
    return Shape(p, n, faces)


FONTS = {"cjk": ("/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc", "SC"), "latin": (str(HERE.parents[1] / "src/client/fonts/unbounded.woff2"), None)}


@lru_cache(maxsize=None)
def _font(name: str):
    from fontTools.ttLib import TTCollection, TTFont

    path, region = FONTS[name]
    if region:
        for font in TTCollection(path).fonts:
            if region in font["name"].getDebugName(1):
                return font
    return TTFont(path)


def letters(text: str, high=1.0, depth=0.1, edge=0.0, font="cjk", gap=0.0) -> Shape:
    """A line of letters cut out of a board (Noto Sans CJK or the site's Unbounded; both SIL OFL 1.1), its middle at the origin."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen

    face = _font(font)
    glyphs, names = face.getGlyphSet(location={"wght": 800} if "fvar" in face else None), face.getBestCmap()
    scale = high / face["OS/2"].sCapHeight if font == "latin" else high / face["head"].unitsPerEm
    x, parts = 0.0, []
    for letter in text:
        glyph = glyphs[names[ord(letter)]]
        pen = DecomposingRecordingPen(glyphs)
        glyph.draw(pen)
        lines, line = [], []
        for step, args in pen.value:
            if step == "moveTo":
                line = [args[0]]
            elif step == "lineTo":
                line.append(args[0])
            elif step == "qCurveTo":
                points = list(args)
                for i in range(len(points) - 1):
                    a, b = line[-1], points[i]
                    c = points[i + 1] if i == len(points) - 2 else ((points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2)
                    line += [tuple((1 - t) ** 2 * np.array(a) + 2 * t * (1 - t) * np.array(b) + t * t * np.array(c)) for t in (0.33, 0.67, 1)]
            elif step == "curveTo":
                a, (b, c, d) = np.array(line[-1]), (np.array(v) for v in args)
                line += [tuple((1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t**3 * d) for t in (0.33, 0.67, 1)]
            elif step in ("closePath", "endPath"):
                clean = [np.array(line[0], float)]
                for q in line[1:]:
                    if np.linalg.norm(np.array(q) - clean[-1]) > 1:
                        clean.append(np.array(q, float))
                if np.linalg.norm(clean[0] - clean[-1]) <= 1:
                    clean.pop()
                if len(clean) > 2:
                    lines.append(np.array(clean))
        # (which lines are holes in which: those inside another)
        solid = sorted(lines, key=lambda l: -abs(area_of(l)))
        groups: list[list[np.ndarray]] = []
        sign = math.copysign(1, area_of(solid[0])) if solid else 1
        for l in solid:
            if math.copysign(1, area_of(l)) == sign:
                groups.append([l])
            else:
                for g in groups:
                    if inside(l[0], g[0]):
                        g.append(l)
                        break
        for g in groups:
            shifted = [(l * scale + np.array([x, 0])) for l in g]
            parts.append(extrude(shifted[0], depth, edge, shifted[1:]))
        x += glyph.width * scale + gap
    whole = join(parts)
    low, high_ = whole.p.min(0), whole.p.max(0)
    return whole.at(-(low[0] + high_[0]) / 2, -(low[1] + high_[1]) / 2, 0)


def inside(point, line) -> bool:
    x, y = point
    hit = False
    for (x0, y0), (x1, y1) in zip(line, np.roll(line, -1, 0)):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit
