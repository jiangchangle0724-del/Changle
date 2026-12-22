"""The face's features and everything the dancer wears. Each entry of PARTS is one piece: the bone it
rides on, its colour slot, its shape, the box to look for it in, and about how many quads it gets.
A feature (feat) can be shown, moved and squashed by itself on the page (the faces, the blinking)."""
import numpy as np
import dancer as D
import mesh
from clay import grad as clay_grad
from clay import V, ball, bend, cut, disc, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned

HC, H = D.HC, D.H
TOP = H[1]
PARTS = []


def put(group, bone, slot, f, lo, hi, faces, feat=None, pivot=None, at=None, step=0.0032, mirror=False):
    """one piece of `group`; at: its shape is given around this point"""
    c = V(*at) if at is not None else V(0, 0, 0)
    PARTS.append(dict(group=group, bone=bone, slot=slot, f=(lambda P, f=f, c=c: f(P - c)), lo=c + V(*lo), hi=c + V(*hi), faces=faces, feat=feat, pivot=None if pivot is None else V(*pivot), step=step, mirror=mirror))


def sheet(group, bone, slot, fn, nu, nv, at=(0, 0, 0), wrap=True):
    """a piece given as a surface (mesh.surface) instead of a clay shape"""
    c = V(*at)
    PARTS.append(dict(group=group, bone=bone, slot=slot, feat=None, pivot=None, mirror=False, made=lambda: mesh.surface(lambda u, v: fn(u, v) + c, nu, nv, wrap)))


def loop(profile):
    """a closed cross-section (points as (out, up) pairs) walked by v from 0 to 1, its corners eased"""
    P = np.array(profile, dtype=np.float64)
    m = len(P)

    def at(v):
        t = (v % 1.0) * m
        i = np.floor(t).astype(int)
        f = (t - i)[:, None]
        p0, p1, p2, p3 = P[(i - 1) % m], P[i % m], P[(i + 1) % m], P[(i + 2) % m]
        # (a cardinal spline, taut)
        a, b = (p2 - p0) * 0.28, (p3 - p1) * 0.28
        h = f * f * (3 - 2 * f)
        return p1 + (p2 - p1) * h + a * f * (1 - f) ** 2 - b * f * f * (1 - f)

    return at


def on_head(group, slot, f, lo, hi, faces, step=0.0036, mirror=False):
    """a piece worn on the head: its shape is given from the head's middle"""
    put(group, "head", slot, f, lo, hi, faces, at=HC, step=step, mirror=mirror)


# ---------- the face: features as the mascot has them, laid on the front of the head
FEATS = ["pip", "eyeR", "eyeL", "happyR", "happyL", "shutR", "shutL", "starR", "starL", "browR", "browL", "cheekR", "cheekL", "smile", "laugh", "grin", "o", "smirk", "flat"]
K = 0.43
EX, EY = 0.250 * K, 0.012  # the eyes, from the head's middle


def face(name, slot, x, y, f, lo, hi, faces, step=0.0016, lift=0.0):
    z = D.front(x, y) + lift
    c = HC + V(x, y, z)
    put("face", "head", slot, f, lo, hi, faces, feat=FEATS.index(name), pivot=c, at=c, step=step)


def poly(x, y, pts):
    """the distance to a flat outline (inside: negative)"""
    P = np.stack([x, y], 1)
    pts = np.array(pts, dtype=np.float64)
    d = np.full(len(P), 1e9)
    sgn = np.ones(len(P))
    j = len(pts) - 1
    for i in range(len(pts)):
        e = pts[j] - pts[i]
        w = P - pts[i]
        t = np.clip((w @ e) / (e @ e), 0, 1)
        b = w - t[:, None] * e
        d = np.minimum(d, (b * b).sum(1))
        c1 = P[:, 1] >= pts[i][1]
        c2 = P[:, 1] < pts[j][1]
        c3 = e[0] * w[:, 1] > e[1] * w[:, 0]
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        sgn = np.where(flip, -sgn, sgn)
        j = i
    return sgn * np.sqrt(d)


def star(R, r, n=5, rot=0.0):
    return [((R if k % 2 == 0 else r) * np.sin(rot + np.pi * k / n), (R if k % 2 == 0 else r) * np.cos(rot + np.pi * k / n)) for k in range(2 * n)]


def star5(x, y, R, r):
    return poly(x, y, star(R * 0.86, r * 0.86)) - R * 0.10


def puffy(d2, z, half, r):
    """a flat outline (d2: a distance in the plane) made soft: half thick, edges rounded by r"""
    q = np.stack([d2 + r, np.abs(z) - (half - r)], 1)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r


face("pip", "pip", 0, 0.126, lambda P: ell(P, (0, 0, 0), (0.0305, 0.0305, 0.012)), (-0.04, -0.04, -0.02), (0.04, 0.04, 0.02), 60)
for s, side in (("R", 1), ("L", -1)):
    x = side * EX
    r = 0.0385
    face("eye" + s, "ink", x, EY, lambda P: ell(P, (0, 0, 0), (r, r * 1.20, 0.017)), (-0.05, -0.06, -0.03), (0.05, 0.06, 0.03), 130)
    face("eye" + s, "white", x, EY, lambda P: ell(P, (-0.0115, 0.0175, 0.0135), (0.0135, 0.0135, 0.0070)), (-0.04, -0.01, 0.0), (0.02, 0.05, 0.03), 40)
    face("eye" + s, "white", x, EY, lambda P: ell(P, (0.0120, -0.0190, 0.0125), (0.0062, 0.0062, 0.0045)), (0.0, -0.04, 0.0), (0.03, 0.0, 0.03), 20)
    face("happy" + s, "ink", x, EY, lambda P: bend(P, [(-0.036, -0.014, -0.001), (-0.022, 0.012, 0.002), (0, 0.022, 0.003), (0.022, 0.012, 0.002), (0.036, -0.014, -0.001)], [0.0095, 0.0105, 0.0110, 0.0105, 0.0095]), (-0.06, -0.04, -0.03), (0.06, 0.05, 0.03), 100)
    face("shut" + s, "ink", x, EY, lambda P: bend(P, [(-0.036, 0.006, -0.001), (-0.018, -0.006, 0.002), (0, -0.010, 0.003), (0.018, -0.006, 0.002), (0.036, 0.006, -0.001)], [0.0085, 0.0095, 0.0100, 0.0095, 0.0085]), (-0.06, -0.04, -0.03), (0.06, 0.04, 0.03), 90)
    face("star" + s, "gold", x, EY, lambda P: puffy(star5(P[:, 0], P[:, 1], 0.052, 0.024), P[:, 2], 0.013, 0.008), (-0.07, -0.07, -0.03), (0.07, 0.07, 0.03), 150)
    face("brow" + s, "ink", x * 1.02, EY + 0.070, lambda P: rod(P, (-0.024, 0, 0), (0.024, 0, 0), 0.0088), (-0.05, -0.03, -0.02), (0.05, 0.03, 0.02), 50)
    face("cheek" + s, "cheek", side * 0.158, EY - 0.066, lambda P, side=side: smax(ell(P, (0, 0, 0), (0.040, 0.025, 0.060)), D.head(P + HC + V(side * 0.158, EY - 0.066, D.front(side * 0.158, EY - 0.066))) - 0.0045, 0.004), (-0.07, -0.05, -0.07), (0.07, 0.05, 0.05), 90)
MY = EY - 0.070
face("smile", "ink", 0, MY, lambda P: bend(P, [(-0.040, 0.012, -0.001), (-0.022, -0.006, 0.002), (0, -0.012, 0.002), (0.022, -0.006, 0.002), (0.040, 0.012, -0.001)], [0.0078, 0.0090, 0.0095, 0.0090, 0.0078]), (-0.07, -0.04, -0.03), (0.07, 0.04, 0.03), 90)
face("smirk", "ink", 0, MY, lambda P: bend(P, [(-0.030, -0.008, 0.0), (0.0, -0.010, 0.002), (0.026, 0.002, 0.002), (0.044, 0.020, -0.002)], [0.0070, 0.0090, 0.0095, 0.0080]), (-0.06, -0.04, -0.03), (0.07, 0.05, 0.03), 80)
face("flat", "ink", 0, MY - 0.004, lambda P: rod(P, (-0.026, 0, 0.001), (0.026, 0, 0.001), 0.0088), (-0.05, -0.03, -0.02), (0.05, 0.03, 0.03), 50)
face("o", "ink", 0, MY - 0.008, lambda P: ell(P, (0, 0, 0), (0.024, 0.031, 0.012)), (-0.04, -0.05, -0.02), (0.04, 0.05, 0.02), 70)


def mouth(P, w, h):
    """an open laugh: flat on top, round below"""
    d = np.hypot(P[:, 0] / w, np.minimum(P[:, 1], 0) / h) - 1
    d = np.where(P[:, 1] > 0, np.maximum(np.abs(P[:, 0]) - w, P[:, 1]), d * min(w, h))
    return puffy(smax(d, P[:, 1] - 0.004, 0.012), P[:, 2], 0.013, 0.008)


def tongue(P, w, h):
    return smax(ell(P, (0, -h * 0.86, 0.007), (w * 0.60, h * 0.46, 0.011)), mouth(P, w, h) + 0.006 - 0.010 * (P[:, 2] > 0), 0.004)


def teeth(P, w, h):
    return smax(rbox(P, (0, -0.006, 0.008), (w * 0.86, 0.012, 0.009), 0.006), mouth(P, w, h) + 0.003 - 0.010 * (P[:, 2] > 0), 0.004)


face("laugh", "ink", 0, MY + 0.014, lambda P: mouth(P, 0.056, 0.058), (-0.08, -0.08, -0.03), (0.08, 0.03, 0.03), 150)
face("laugh", "tongue", 0, MY + 0.014, lambda P: tongue(P, 0.056, 0.058), (-0.06, -0.08, -0.02), (0.06, 0.0, 0.03), 60)
face("grin", "ink", 0, MY + 0.010, lambda P: mouth(P, 0.058, 0.040), (-0.08, -0.06, -0.03), (0.08, 0.03, 0.03), 140)
face("grin", "white", 0, MY + 0.010, lambda P: teeth(P, 0.058, 0.040), (-0.07, -0.05, -0.02), (0.07, 0.03, 0.03), 70)

# ---------- on the head. Q: from the head's middle
h0 = lambda Q: D.head(Q + HC)
y_, x_, z_ = (lambda Q: Q[:, 1]), (lambda Q: Q[:, 0]), (lambda Q: Q[:, 2])


def dome(Q, y0, t=0.016, lift=0.0, slope=0.0):
    """a cap over the head: t thick, from y0 up (slope: lower at the back)"""
    d = smin(h0(Q) - t, ell(Q, (0, 0.085 + lift, -0.004), (0.232, 0.165, 0.214)), 0.03)
    return smax(d, y0 + slope * z_(Q) - y_(Q), 0.010)


def band(Q, y0, y1, t, r=0.010, slope=0.0):
    """round the head between two heights, t thick"""
    y = y_(Q) - slope * z_(Q)
    return smax(h0(Q) - t, np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2, r)


BIG = (-0.30, -0.26, -0.29), (0.30, 0.40, 0.30)
# a cap (and turned round, a cap worn backwards)
on_head("cap", "hat", lambda Q: dome(Q, 0.074, slope=0.10), *BIG, 520)


def peak(Q):
    x, y, z = x_(Q), y_(Q), z_(Q)
    d = np.hypot(np.maximum(np.abs(x) - 0.075, 0), np.maximum(np.abs(z - 0.235) - 0.045, 0)) - 0.080
    return puffy(d, y - (0.106 - 1.5 * x * x - 0.10 * (z - 0.2)), 0.010, 0.008)


on_head("cap", "hat2", peak, (-0.20, 0.0, 0.10), (0.20, 0.16, 0.40), 340, 0.0026)
on_head("cap", "hat2", lambda Q: ell(Q, (0, 0.254, -0.004), (0.022, 0.012, 0.022)), (-0.04, 0.22, -0.05), (0.04, 0.28, 0.05), 40)
# a beanie with a pompom
on_head("beanie", "hat", lambda Q: dome(Q, 0.080, 0.018, 0.030, 0.06), *BIG, 460)
on_head("beanie", "hat2", lambda Q: band(Q, 0.052, 0.122, 0.034, 0.022, 0.06), (-0.32, -0.02, -0.30), (0.32, 0.18, 0.30), 420)
FL = [np.array(v) for v in np.random.default_rng(3).normal(size=(26, 3))]
FL = [v / np.linalg.norm(v) for v in FL]


def fluff(Q, c, r, k=0.42, n=26):
    """a pompom"""
    d = ball(Q, c, r * 0.86)
    for v in FL[:n]:
        d = smin(d, ball(Q, V(*c) + v * r * 0.72, r * k), r * 0.10)
    return d


on_head("beanie", "hat2", lambda Q: fluff(Q, (0, 0.318, -0.01), 0.068), (-0.10, 0.20, -0.12), (0.10, 0.42, 0.10), 320)


# ears
def ear(Q, side, kind):
    x, y, z = side * x_(Q), y_(Q), z_(Q)
    P = np.column_stack([x, y, z])
    if kind == "bear":
        return smin(ell(P, (0.158, 0.205, -0.01), (0.078, 0.078, 0.040)), h0(Q) + 0.004, 0.0001)
    if kind == "cat":
        q = turned(P, (0.150, 0.200, -0.005), rz(-0.42))
        r = 0.078 * np.clip(1 - q[:, 1] / 0.135, 0, 1) ** 0.80
        return smax(np.maximum(np.hypot(q[:, 0], q[:, 2] * 1.75) - r, 0.0 - q[:, 1] - 0.03) * 0.75, q[:, 1] - 0.110, 0.030)
    q = turned(P, (0.092, 0.200, -0.01), rz(-0.20))
    return ell(q, (0, 0.135, 0), (0.052, 0.170, 0.036))


for kind, n in (("bear", 200), ("cat", 220), ("bunny", 260)):
    for side in (1, -1):
        out = (lambda Q, side=side, kind=kind: ear(Q, side, kind)) if kind != "bear" else (lambda Q, side=side: ell(Q * V(side, 1, 1), (0.160, 0.200, -0.01), (0.080, 0.080, 0.042)))
        lo, hi = ((0.02, 0.10, -0.12), (0.30, 0.56, 0.12)) if side > 0 else ((-0.30, 0.10, -0.12), (-0.02, 0.56, 0.12))
        on_head(kind, "hat", out, lo, hi, n)
inn = {"bear": lambda Q, s: ell(Q * V(s, 1, 1), (0.163, 0.205, 0.022), (0.048, 0.048, 0.018)), "cat": lambda Q, s: smax(ear(np.column_stack([Q[:, 0], Q[:, 1], Q[:, 2] - 0.034]), s, "cat") + 0.020, 0.026 - Q[:, 2], 0.004), "bunny": lambda Q, s: ell(turned(Q * V(s, 1, 1), (0.092, 0.200, -0.01), rz(-0.20)), (0, 0.135, 0.022), (0.028, 0.125, 0.020))}
for kind in inn:
    for side in (1, -1):
        lo, hi = ((0.02, 0.10, -0.02), (0.30, 0.52, 0.10)) if side > 0 else ((-0.30, 0.10, -0.02), (-0.02, 0.52, 0.10))
        on_head(kind, "hat2", lambda Q, side=side, kind=kind: inn[kind](Q, side), lo, hi, 90)
# a sprout; a strawberry's leaves; a big flower
on_head("sprout", "leaf", lambda Q: bend(Q, [(0, 0.195, 0), (0.004, 0.250, 0.002), (-0.004, 0.292, 0.004)], [0.013, 0.011, 0.010]), (-0.04, 0.17, -0.04), (0.04, 0.33, 0.04), 60)
for side in (1, -1):
    on_head("sprout", "leaf", lambda Q, side=side: ell(turned(Q, (side * 0.078, 0.322, 0.006), rz(side * 0.42) @ rx(0.35)), (0, 0, 0), (0.092, 0.019, 0.052)), (-0.20, 0.22, -0.10), (0.20, 0.43, 0.11), 150, 0.0025)


LV = star(0.232, 0.098, 7, 0.22)


def leaves(Q):
    """a strawberry's leaves, laid over the top of the head"""
    d2 = poly(x_(Q), z_(Q), LV) - 0.010
    return smax(smax(h0(Q) - 0.019 - 0.10 * np.clip(-d2, 0, 0.06), d2, 0.012), 0.05 - y_(Q), 0.01)


on_head("leaf", "leaf", leaves, (-0.27, 0.02, -0.26), (0.27, 0.27, 0.26), 900, 0.003)
on_head("leaf", "leaf", lambda Q: bend(Q, [(0, 0.20, 0), (0.01, 0.255, 0), (0.030, 0.290, 0.0)], [0.016, 0.014, 0.017]), (-0.04, 0.17, -0.04), (0.07, 0.33, 0.04), 60)


def flower(Q, c, R, turn, n=5):
    q = turned(Q, c, turn)
    d = None
    for k in range(n):
        a = 2 * np.pi * k / n
        l = ell(q @ rz(a), (0, R * 0.56, 0), (R * 0.40, R * 0.48, R * 0.20))
        d = l if d is None else smin(d, l, R * 0.06)
    return d


FT = ry(0.62) @ rx(-0.30)
on_head("flower", "flower", lambda Q: flower(Q, (0.158, 0.165, 0.130), 0.110, FT), (0.02, 0.02, -0.02), (0.32, 0.31, 0.29), 420)
on_head("flower", "gold", lambda Q: ell(turned(Q, (0.158, 0.165, 0.130), FT), (0, 0, 0.012), (0.034, 0.034, 0.026)), (0.08, 0.09, 0.06), (0.24, 0.24, 0.24), 70)
# a sweatband; big headphones
on_head("headband", "hat", lambda Q: band(Q, 0.150, 0.198, 0.015, 0.014, 0.0) if False else band(Q, 0.074, 0.120, 0.015, 0.014), (-0.29, 0.03, -0.28), (0.29, 0.16, 0.28), 420)
on_head("headband", "hat2", lambda Q: band(Q, 0.090, 0.104, 0.0185, 0.005), (-0.29, 0.06, -0.28), (0.29, 0.13, 0.28), 300)


def arc(Q):
    a = np.arctan2(x_(Q), y_(Q) + 0.02)
    r = np.hypot(x_(Q) / 0.262, (y_(Q) + 0.02) / 0.276)
    d = np.hypot((r - 1) * 0.268 / 0.8, np.maximum(np.abs(z_(Q)) - 0.018, 0)) - 0.017
    return np.maximum(d, (np.abs(a) - 1.45) * 0.25)


on_head("phones", "hat", arc, (-0.31, -0.06, -0.06), (0.31, 0.30, 0.06), 340)
for side in (1, -1):
    M_ = V(side, 1, 1)
    lo, hi = ((0.19, -0.14, -0.13), (0.34, 0.13, 0.13)) if side > 0 else ((-0.34, -0.14, -0.13), (-0.19, 0.13, 0.13))
    on_head("phones", "hat", lambda Q, M_=M_: disc(Q * M_, (0.284, -0.004, 0), 0.090, 0.026, 0.020, 0), lo, hi, 170)
    on_head("phones", "ink", lambda Q, M_=M_: disc(Q * M_, (0.250, -0.004, 0), 0.080, 0.024, 0.018, 0), lo, hi, 120)
    on_head("phones", "hat2", lambda Q, M_=M_: disc(Q * M_, (0.308, -0.004, 0), 0.050, 0.010, 0.008, 0), lo, hi, 80)


# a crown, a bow, a party hat
CR = rz(-0.10) @ rx(-0.06)


def crown(u, v):
    a = u * 2 * np.pi
    top = 0.056 + 0.074 * np.abs(np.cos(a * 3)) ** 1.35
    c = loop([(0.000, 0.0), (0.010, 0.02), (0.008, 0.5), (0.010, 0.94), (0.004, 1.0), (-0.004, 1.0), (-0.008, 0.94), (-0.008, 0.5), (-0.008, 0.02)])(-v)
    y = c[:, 1] * top
    r = 0.136 + c[:, 0] + 0.020 * np.clip(y / 0.12, 0, 1)
    return np.stack([np.sin(a) * r, y, np.cos(a) * r], 1) @ CR.T + V(0.0, 0.200, 0.0)


sheet("crown", "head", "gold", crown, 72, 15, HC)


def jewels(Q):
    q = turned(Q, (0.0, 0.196, 0.0), rz(-0.10) @ rx(-0.06))
    d = None
    for k in range(6):
        a = k * np.pi / 3
        for y, r, rad in ((0.144, 0.0175, 0.161), (0.034, 0.013, 0.150)):
            l = ball(q, (np.sin(a) * rad, y, np.cos(a) * rad), r)
            d = l if d is None else np.minimum(d, l)
    return d


on_head("crown", "hat", jewels, (-0.21, 0.17, -0.21), (0.21, 0.40, 0.21), 420, 0.003)


def ribbon(Q, c, k, turn):
    q = turned(Q, c, turn) / k
    q = np.column_stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]])
    w = 0.020 + 0.62 * np.clip(q[:, 0], 0, 0.16) ** 1.0 * 0.62
    d = np.hypot(np.maximum(np.abs(q[:, 1]) - w * 0.62, 0), q[:, 2] / 0.9) - 0.024
    d = smax(d, q[:, 0] - 0.140, 0.040)
    return d * k * 0.8


BT = rz(0.16) @ rx(-0.10)
on_head("bow", "hat", lambda Q: ribbon(Q, (0.0, 0.262, 0.03), 1.25, BT), (-0.26, 0.13, -0.05), (0.26, 0.42, 0.12), 420)
on_head("bow", "hat2", lambda Q: rbox(turned(Q, (0.0, 0.262, 0.034), BT), (0, 0, 0), (0.030, 0.037, 0.036), 0.022), (-0.06, 0.19, -0.03), (0.06, 0.33, 0.10), 90)


def cone(Q, c, turn, h, r):
    q = turned(Q, c, turn)
    a = np.hypot(q[:, 0], q[:, 2])
    return smax((a - r * np.clip(1 - q[:, 1] / h, 0, 1.3)) * 0.9, -q[:, 1], 0.012)


PT = rz(-0.20)
on_head("party", "hat", lambda Q: cone(Q, (0.035, 0.196, 0.01), PT, 0.265, 0.110) - 0.004, (-0.12, 0.15, -0.14), (0.22, 0.48, 0.15), 260)
on_head("party", "hat2", lambda Q: fluff(turned(Q, (0.035, 0.196, 0.01), PT), (0, 0.255, 0), 0.042), (0.0, 0.36, -0.07), (0.16, 0.52, 0.08), 180)
for k, (y, r) in enumerate(((0.004, 0.110), (0.100, 0.072), (0.180, 0.040))):
    on_head("party", "hat2", lambda Q, y=y, r=r: ring(turned(Q, (0.035, 0.196, 0.01), PT), (0, y, 0), r, 0.0095, 1, 1.3), (-0.12, 0.15, -0.14), (0.22, 0.44, 0.15), 130)


# hats with a brim
def brim(R0, R, curl, y0, dip=0.30):
    """a hat's brim: from under its crown out to R, its sides curled up"""
    pts = [(0, 0.0), (0.25, 0.010), (0.60, 0.010), (0.94, 0.010), (1.0, 0.0), (0.94, -0.010), (0.60, -0.010), (0.25, -0.010)]

    def fn(u, v):
        a = u * 2 * np.pi
        c = loop(pts)(-v)
        r = R0 + (R - R0) * c[:, 0]
        x, z = np.sin(a) * r, np.cos(a) * r * 1.06
        t = np.clip((r - R0) / (R - R0), 0, 1)
        return np.stack([x, y0 + c[:, 1] + curl * x * x * t - dip * z * z * t, z], 1)

    return fn


def crease(Q, y0, h, r, pinch):
    x, y, z = x_(Q), y_(Q) - y0, z_(Q)
    taper = 1 - 0.20 * np.clip(y / h, 0, 1)
    d = rbox(np.column_stack([x / taper, y, z / taper]), (0, h * 0.40, -0.005), (r, h * 0.62, r * 1.06), 0.085)
    dent = ell(Q, (0, y0 + h * 1.12, -0.01), (0.042, 0.062, r * 0.95))
    d = smax(d, -dent, 0.035)
    for side in (1, -1):
        d = smax(d, -ball(Q, (side * r * 1.05, y0 + h * 1.00, r * 0.80), pinch), 0.035)
    return smax(d, -y, 0.010)


on_head("cowboy", "hat", lambda Q: crease(Q, 0.118, 0.200, 0.178, 0.070), (-0.24, 0.09, -0.25), (0.24, 0.40, 0.25), 420)
sheet("cowboy", "head", "hat", brim(0.150, 0.385, 1.25, 0.128), 56, 17, HC)
on_head("cowboy", "hat2", lambda Q: smax(crease(Q, 0.118, 0.200, 0.178, 0.070) - 0.007, np.abs(y_(Q) - 0.150) - 0.018, 0.006), (-0.25, 0.11, -0.26), (0.25, 0.19, 0.26), 300)
on_head("fedora", "hat", lambda Q: crease(Q, 0.112, 0.175, 0.186, 0.066), (-0.25, 0.08, -0.26), (0.25, 0.36, 0.26), 420)
sheet("fedora", "head", "hat", brim(0.150, 0.310, 0.55, 0.120, 0.45), 52, 17, HC)
on_head("fedora", "hat2", lambda Q: smax(crease(Q, 0.112, 0.175, 0.186, 0.066) - 0.007, np.abs(y_(Q) - 0.146) - 0.022, 0.006), (-0.26, 0.10, -0.27), (0.26, 0.19, 0.27), 300)


# glasses: cool ones, and stars
def lens(Q, side):
    x, y = side * x_(Q) - 0.112, y_(Q) - 0.014 - 0.05 * (side * x_(Q) - 0.112)
    d = np.hypot(np.maximum(np.abs(x) - 0.042, 0), np.maximum(np.abs(y) - 0.026, 0)) - 0.036
    return puffy(d, z_(Q) - (0.222 - 0.9 * x_(Q) ** 2), 0.014, 0.010)


for side in (1, -1):
    lo, hi = ((0.01, -0.09, 0.13), (0.24, 0.11, 0.26)) if side > 0 else ((-0.24, -0.09, 0.13), (-0.01, 0.11, 0.26))
    on_head("shades", "glass", lambda Q, side=side: lens(Q, side), lo, hi, 200, 0.0028)
    on_head("shades", "ink", lambda Q, side=side: bend(Q, [(side * 0.196, 0.040, 0.186), (side * 0.244, 0.040, 0.080), (side * 0.244, 0.030, -0.040)], [0.011, 0.011, 0.010]), (-0.27 if side < 0 else 0.17, 0.0, -0.07), (-0.17 if side < 0 else 0.27, 0.07, 0.22), 80)
    on_head("stars", "hat", lambda Q, side=side: puffy(star5(side * x_(Q) - 0.112, y_(Q) - 0.014, 0.098, 0.050), z_(Q) - (0.226 - 0.8 * x_(Q) ** 2), 0.012, 0.009), (lo[0] - 0.02, -0.11, 0.10), (hi[0] + 0.02, 0.13, 0.27), 300, 0.0028)
    on_head("stars", "glass", lambda Q, side=side: puffy(star5(side * x_(Q) - 0.112, y_(Q) - 0.014, 0.074, 0.037), z_(Q) - (0.231 - 0.8 * x_(Q) ** 2), 0.012, 0.009), (lo[0] - 0.02, -0.11, 0.10), (hi[0] + 0.02, 0.13, 0.27), 220, 0.0028)
    on_head("stars", "hat", lambda Q, side=side: bend(Q, [(side * 0.190, 0.030, 0.186), (side * 0.244, 0.036, 0.080), (side * 0.244, 0.028, -0.040)], [0.010, 0.010, 0.009]), (-0.27 if side < 0 else 0.16, 0.0, -0.07), (-0.16 if side < 0 else 0.27, 0.07, 0.22), 80)
for g in ("shades", "stars"):
    on_head(g, "ink" if g == "shades" else "hat", lambda Q: bend(Q, [(-0.045, 0.030, 0.226), (0, 0.040, 0.236), (0.045, 0.030, 0.226)], [0.009, 0.009, 0.009]), (-0.07, 0.0, 0.19), (0.07, 0.07, 0.26), 40)


# a frog: a hood with eyes on top
on_head("frog", "hat", lambda Q: smin(dome(Q, 0.090, 0.016, 0.0, 0.05), np.minimum(ball(Q, (0.112, 0.236, 0.050), 0.068), ball(Q, (-0.112, 0.236, 0.050), 0.068)), 0.03), (-0.29, 0.04, -0.28), (0.29, 0.34, 0.28), 640)
for side in (1, -1):
    on_head("frog", "white", lambda Q, side=side: ell(Q, (side * 0.114, 0.244, 0.090), (0.046, 0.046, 0.034)), (side * 0.114 - 0.07, 0.17, 0.03), (side * 0.114 + 0.07, 0.32, 0.14), 80)
    on_head("frog", "ink", lambda Q, side=side: ell(Q, (side * 0.112, 0.246, 0.116), (0.024, 0.029, 0.014)), (side * 0.112 - 0.04, 0.20, 0.09), (side * 0.112 + 0.04, 0.29, 0.14), 40)


# ---------- the New Year's: the god of wealth's hat, a lamb (2027 is the Year of the Goat), Santa's
on_head("wealth", "hat", lambda Q: dome(Q, 0.082, 0.018, 0.012, 0.0), (-0.30, 0.03, -0.29), (0.30, 0.32, 0.29), 460)
on_head("wealth", "hat", lambda Q: rbox(Q, (0, 0.262, -0.055), (0.150, 0.095, 0.100), 0.050), (-0.18, 0.14, -0.19), (0.18, 0.38, 0.08), 260)
on_head("wealth", "gold", lambda Q: band(Q, 0.070, 0.108, 0.030, 0.014), (-0.31, 0.03, -0.30), (0.31, 0.15, 0.30), 380)


def ruyi(Q):
    d = np.minimum(np.minimum(np.hypot(x_(Q), y_(Q) - 0.196) - 0.040, np.hypot(np.abs(x_(Q)) - 0.050, y_(Q) - 0.160) - 0.036), np.hypot(x_(Q), y_(Q) - 0.140) - 0.040)
    return puffy(d, z_(Q) - 0.214 + 0.12 * (y_(Q) - 0.12), 0.016, 0.010)


on_head("wealth", "gold", ruyi, (-0.12, 0.08, 0.15), (0.12, 0.26, 0.26), 260, 0.003)
on_head("wealth", "hat2", lambda Q: ball(Q, (0, 0.166, 0.226), 0.026), (-0.04, 0.12, 0.18), (0.04, 0.21, 0.27), 50)
for side in (1, -1):
    on_head("wealth", "ink", lambda Q, side=side: smin(rod(Q, (side * 0.20, 0.150, -0.10), (side * 0.36, 0.178, -0.10), 0.013, 0.015), ell(turned(Q, (side * 0.420, 0.196, -0.10), rz(side * 0.24)), (0, 0, 0), (0.110, 0.044, 0.017)), 0.02), (-0.56 if side < 0 else 0.17, 0.10, -0.15), (-0.17 if side < 0 else 0.56, 0.28, -0.05), 220, 0.003)
    on_head("wealth", "gold", lambda Q, side=side: ball(Q, (side * 0.500, 0.216, -0.10), 0.019), (side * 0.5 - 0.03, 0.18, -0.13), (side * 0.5 + 0.03, 0.25, -0.07), 30)

WOOL = []
_r = np.random.default_rng(11)
for i in range(130):
    t = 1 - i / 130 * 0.80
    a = i * 2.399963
    s_ = np.sqrt(max(0, 1 - t * t))
    WOOL.append(V(np.cos(a) * s_ * 0.226, 0.040 + t * 0.205, np.sin(a) * s_ * 0.206 - 0.006))


def wool(Q):
    d = dome(Q, 0.088, 0.010)
    for c in WOOL:
        if c[1] > 0.094:
            d = smin(d, ball(Q, c, 0.044), 0.010)
    return d


on_head("lamb", "hat", wool, (-0.31, 0.02, -0.30), (0.31, 0.34, 0.30), 1100)


def horn(Q, side):
    pts, rad = [], []
    for i in range(15):
        a = 1.9 + i * 0.40
        r = 0.098 * (1 - i / 21)
        pts.append((side * (0.262 + 0.0046 * i), 0.060 + r * np.sin(a), 0.010 - r * np.cos(a)))
        rad.append(0.036 * (1 - i / 17))
    return bend(Q, pts, rad)


for side in (1, -1):
    lo, hi = ((0.20, -0.10, -0.15), (0.40, 0.21, 0.17)) if side > 0 else ((-0.40, -0.10, -0.15), (-0.20, 0.21, 0.17))
    on_head("lamb", "hat2", lambda Q, side=side: horn(Q, side), lo, hi, 330)
SQ = [(0.0, 0.16, -0.01), (0.02, 0.255, -0.01), (0.07, 0.330, 0.0), (0.150, 0.355, 0.02), (0.225, 0.318, 0.04), (0.270, 0.250, 0.055)]
on_head("santa", "hat", lambda Q: smin(dome(Q, 0.088, 0.016), bend(Q, SQ, [0.170, 0.132, 0.092, 0.064, 0.044, 0.034]), 0.05), (-0.29, 0.04, -0.28), (0.36, 0.44, 0.28), 620)
on_head("santa", "hat2", lambda Q: band(Q, 0.058, 0.124, 0.036, 0.026), (-0.32, -0.01, -0.31), (0.32, 0.19, 0.31), 420)
on_head("santa", "hat2", lambda Q: fluff(Q, (0.285, 0.205, 0.062), 0.060), (0.19, 0.10, -0.04), (0.38, 0.31, 0.16), 260)


# ---------- hair, and what grows
def fringe(Q, part=0.0):
    """hair over the head like a soft cap, a fringe swept to one side"""
    d = dome(Q, 0.030, 0.020, 0.004)
    x, y, z = x_(Q), y_(Q), z_(Q)
    line = 0.118 + 0.55 * np.abs(x - part) ** 1.2 * np.where(x > part, 0.55, -0.35)
    return smax(d, np.where(z > 0.06, line - y, -0.02 - y + np.clip(-z, 0, 0.1) * -0.6), 0.016)


on_head("hair", "hair", lambda Q: smin(fringe(Q, 0.08), ell(turned(Q, (-0.05, 0.222, 0.09), rz(0.20)), (0, 0, 0), (0.175, 0.058, 0.110)), 0.04), (-0.30, -0.14, -0.29), (0.30, 0.33, 0.30), 640)
on_head("tails", "hair", lambda Q: fringe(Q, 0.0), (-0.30, -0.14, -0.29), (0.30, 0.31, 0.30), 600)
for side in (1, -1):
    T = [(side * 0.225, 0.165, -0.03), (side * 0.318, 0.190, -0.03), (side * 0.372, 0.090, -0.02), (side * 0.376, -0.050, 0.0), (side * 0.346, -0.170, 0.015)]
    lo, hi = ((0.17, -0.24, -0.12), (0.46, 0.28, 0.10)) if side > 0 else ((-0.46, -0.24, -0.12), (-0.17, 0.28, 0.10))
    on_head("tails", "hair", lambda Q, T=T: bend(Q, T, [0.040, 0.058, 0.066, 0.052, 0.012]), lo, hi, 300)
    on_head("tails", "hat", lambda Q, side=side: ribbon(Q, (side * 0.248, 0.200, 0.020), 0.70, rz(side * 0.55) @ ry(side * 0.35)), (side * 0.25 - 0.15, 0.08, -0.05), (side * 0.25 + 0.15, 0.32, 0.12), 220)


def frond(Q, k):
    a = (-0.9, -0.45, 0.0, 0.45, 0.9)[k]
    pts = [(np.sin(a) * 0.07 + np.sin(a) * t * 0.16 + 0.030 * np.sin(t * 7 + k * 1.3), 0.185 + t * (0.30 - 0.06 * abs(a)), 0.01 * (k % 2) - 0.01) for t in np.linspace(0, 1, 9)]
    q = np.column_stack([Q[:, 0], Q[:, 1], Q[:, 2] * 1.0])
    return bend(q, pts, [0.026, 0.030, 0.031, 0.030, 0.029, 0.027, 0.023, 0.018, 0.010])


for k in range(5):
    on_head("seaweed", "leaf", lambda Q, k=k: frond(Q, k), (-0.30, 0.14, -0.06), (0.30, 0.52, 0.06), 200)
on_head("seaweed", "hat", lambda Q: flower(Q, (0.115, 0.205, 0.120), 0.062, FT), (0.02, 0.10, 0.03), (0.22, 0.30, 0.22), 260)
on_head("seaweed", "gold", lambda Q: ell(turned(Q, (0.115, 0.205, 0.120), FT), (0, 0, 0.008), (0.019, 0.019, 0.015)), (0.07, 0.15, 0.08), (0.17, 0.26, 0.18), 40)

# ---------- round the neck and on the chest (from the chest's bone)
C = D.CHEST


def on_chest(group, slot, f, lo, hi, faces, step=0.0036):
    put(group, "chest", slot, f, lo, hi, faces, at=C, step=step)


def chest_front(x, y):
    z = np.linspace(0.04, 0.20, 300)
    d = D.torso(np.column_stack([np.full(300, x), np.full(300, C[1] + y), z]))
    return z[np.argmax(d > 0)]


on_chest("bowtie", "lapel", lambda Q: ribbon(Q, (0, 0.232, chest_front(0, 0.232) + 0.020), 0.74, rx(-0.30)), (-0.15, 0.15, 0.05), (0.15, 0.31, 0.20), 260, 0.003)
on_chest("bowtie", "lapel", lambda Q: rbox(turned(Q, (0, 0.232, chest_front(0, 0.232) + 0.022), rx(-0.30)), (0, 0, 0), (0.019, 0.023, 0.022), 0.013), (-0.05, 0.18, 0.08), (0.05, 0.29, 0.20), 60, 0.003)
t0 = lambda Q: D.torso(Q + C)


def panel(Q, d2, t):
    """a flat outline (d2, from the front) laid over the chest, t proud of it"""
    return smax(smax(t0(Q) - t, d2, 0.006), 0.02 - z_(Q), 0.004)


on_chest("lapels", "white", lambda Q: panel(Q, np.maximum(np.abs(x_(Q)) - 0.52 * np.clip(y_(Q) + 0.045, 0, 1), y_(Q) - 0.262), 0.007), (-0.18, -0.10, 0.0), (0.18, 0.29, 0.20), 260, 0.003)
for side in (1, -1):
    on_chest("lapels", "lapel", lambda Q, side=side: panel(Q, np.maximum(np.abs(side * x_(Q) - 0.52 * np.clip(y_(Q) + 0.045, 0, 1) - 0.016 - 0.10 * np.clip(y_(Q) + 0.02, 0, 0.16)) - (0.012 + 0.16 * np.clip(y_(Q) + 0.03, 0, 0.16)), np.maximum(y_(Q) - 0.236, -0.05 - y_(Q))), 0.013), (-0.20, -0.09, 0.0), (0.20, 0.28, 0.20), 200, 0.003)
on_chest("lapels", "ink", lambda Q: np.minimum(ball(Q, (0, -0.075, chest_front(0, -0.075) + 0.002), 0.012), ball(Q, (0, -0.125, chest_front(0, -0.125) + 0.002), 0.012)), (-0.03, -0.15, 0.08), (0.03, -0.05, 0.18), 60, 0.0025)


def wrap(Q):
    q = turned(Q, (0, 0.272, 0.010), rx(0.12))
    r = np.hypot(q[:, 0] / 0.142, q[:, 2] / 0.130)
    return np.hypot((r - 1) * 0.136, q[:, 1] / 1.35) - 0.034


on_chest("scarf", "hat2", wrap, (-0.21, 0.19, -0.20), (0.21, 0.36, 0.21), 420)
for k, (x, y1, tilt) in enumerate(((0.070, 0.02, 0.16), (0.112, 0.07, 0.34))):
    on_chest("scarf", "hat2", lambda Q, x=x, y1=y1, tilt=tilt, k=k: rbox(turned(Q, (x, (0.25 + y1) / 2, chest_front(x, 0.12) + 0.022 - 0.006 * k), rz(tilt) @ rx(-0.10)), (0, 0, 0), (0.034, (0.25 - y1) / 2 + 0.03, 0.014), 0.013), (0.0, -0.08, 0.06), (0.25, 0.30, 0.22), 160)
LE = []
for a in np.linspace(0, 2 * np.pi, 19)[:-1]:
    c = V(np.sin(a) * 0.20, 0.262 - 0.125 * (0.5 + 0.5 * np.cos(a)) ** 1.5, np.cos(a) * 0.20)
    for _ in range(12):
        n_, s_ = clay_grad(t0, c[None])
        c = c - n_[0] * (t0(c[None])[0] - 0.012)
    LE.append(c)


def lei(Q, odd):
    d = None
    for i, c in enumerate(LE):
        if i % 2 != odd:
            continue
        l = fluff(Q, c, 0.046, 0.50, 9)
        d = l if d is None else np.minimum(d, l)
    return d


on_chest("lei", "flower", lambda Q: lei(Q, 0), (-0.27, 0.04, -0.24), (0.27, 0.36, 0.25), 800)
on_chest("lei", "gold", lambda Q: lei(Q, 1), (-0.27, 0.04, -0.24), (0.27, 0.36, 0.25), 800)
on_chest("whistle", "trim", lambda Q: smax(np.abs(np.hypot(x_(Q) / 0.062, (y_(Q) - 0.235) / 0.140) - 1) * 0.075 - 0.0055, np.maximum(t0(Q) - 0.008, y_(Q) - 0.262), 0.004), (-0.10, 0.06, 0.02), (0.10, 0.29, 0.20), 160, 0.0028)
on_chest("whistle", "gold", lambda Q: smin(disc(Q, (0, 0.076, chest_front(0, 0.076) + 0.014), 0.026, 0.014, 0.008, 2), rbox(Q, (0.030, 0.090, chest_front(0, 0.076) + 0.014), (0.026, 0.011, 0.011), 0.006), 0.006), (-0.06, 0.03, 0.08), (0.08, 0.13, 0.20), 120, 0.0028)


# ---------- at the hips
def on_hips(group, slot, f, lo, hi, faces, step=0.004):
    put(group, "hips", slot, f, lo, hi, faces, at=(0, D.HIP_Y, 0), step=step)


def skirt(u, v):
    a = u * 2 * np.pi
    c = loop([(0.0, 0.0), (0.006, 0.06), (0.006, 0.5), (0.006, 0.96), (0.0, 1.0), (-0.006, 0.96), (-0.006, 0.5), (-0.006, 0.06)])(-v)
    t = c[:, 1]
    r = 0.160 + 0.150 * t ** 0.85 + 0.017 * t * np.cos(a * 13) + c[:, 0]
    return np.stack([np.sin(a) * r, 0.070 - 0.255 * t - 0.012 * t * np.cos(a * 13), np.cos(a) * r * 0.88], 1)


sheet("skirt", "hips", "skirt", skirt, 104, 15, (0, D.HIP_Y, 0))
on_hips("sash", "waist", lambda Q: smax(np.abs(np.hypot(x_(Q) / 0.172, z_(Q) / 0.138) - 1) * 0.145 - 0.014, np.abs(y_(Q) - 0.062) - 0.036, 0.010), (-0.21, 0.01, -0.18), (0.21, 0.12, 0.18), 420)
on_hips("sash", "waist", lambda Q: rbox(Q, (0.128, 0.062, 0.104), (0.034, 0.032, 0.026), 0.022), (0.07, 0.01, 0.05), (0.19, 0.12, 0.16), 90)
for k, (dx, ln) in enumerate(((0.0, 0.150), (0.040, 0.115))):
    on_hips("sash", "waist", lambda Q, dx=dx, ln=ln: rbox(turned(Q, (0.130 + dx, 0.050 - ln, 0.128 - dx * 0.4), rz(0.10 + dx * 3) @ rx(-0.10)), (0, 0, 0), (0.026, ln, 0.011), 0.010), (0.06, -0.32, 0.04), (0.28, 0.09, 0.22), 130)
on_hips("obi", "waist", lambda Q: smax(np.abs(np.hypot(x_(Q) / 0.174, z_(Q) / 0.140) - 1) * 0.146 - 0.015, np.abs(y_(Q) - 0.086) - 0.066, 0.012), (-0.22, 0.0, -0.19), (0.22, 0.17, 0.19), 420)
on_hips("obi", "gold", lambda Q: smax(np.abs(np.hypot(x_(Q) / 0.176, z_(Q) / 0.142) - 1) * 0.148 - 0.019, np.abs(y_(Q) - 0.086) - 0.013, 0.005), (-0.22, 0.05, -0.19), (0.22, 0.12, 0.19), 300)
on_hips("obi", "waist", lambda Q: ribbon(Q, (0, 0.100, -0.175), 1.35, rx(0.1)), (-0.26, -0.05, -0.27), (0.26, 0.25, -0.08), 300)


# ---------- on the arms (each forearm's own frame): a kimono's sleeves
def bell(R0, R1, y0, y1, t=0.007):
    def fn(u, v):
        a = u * 2 * np.pi
        c = loop([(0.0, 0.0), (1, 0.05), (1, 0.5), (1, 0.95), (0.0, 1.0), (-1, 0.95), (-1, 0.5), (-1, 0.05)])(v)
        k = c[:, 1]
        r = R0 + (R1 - R0) * k ** 1.7 + c[:, 0] * t
        return np.stack([np.sin(a) * r, -(y0 + (y1 - y0) * k), np.cos(a) * r], 1)

    return fn


for s in "RL":
    for slot, fn, nv in (("sleeve", bell(0.074, 0.150, 0.015, 0.250), 17), ("gold", bell(0.1385, 0.1535, 0.236, 0.254, 0.009), 9)):
        sheet("kimono", "lo" + s, slot, (lambda u, v, s=s, fn=fn: fn(u, v) @ D.REST["lo" + s][1].T + D.EL[s]), 40, nv)
