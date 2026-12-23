"""The teachers' hair, lock by lock (locks.py): a few big soft locks each, as on a toy, the strands
drawn in by the page. Q: from under the chin, before the head's scale (figure.py), like the head itself."""
import numpy as np
from clay import V, ball, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned
import figure as F
from locks import Locks, lock

MID = V(0, 0.135, -0.010)  # what the hair lies on: the head's middle


def on(p, lift):
    """a point pushed out to `lift` off the head, seen from its middle"""
    p = V(*p)
    d = p - MID
    d /= np.linalg.norm(d)
    lo, hi = 0.02, 0.30
    for _ in range(40):
        m = (lo + hi) / 2
        if F.head0((MID + d * m)[None])[0] < lift:
            lo = m
        else:
            hi = m
    return MID + d * lo


def lay(pts, lift):
    """points laid on the head: each its own lift"""
    return [on(p, l) for p, l in zip(pts, np.broadcast_to(lift, len(pts)))]


# the hairline: how high it is, going round from the front (0) to the nape (180 degrees)
LINE = ([0, 14, 32, 52, 66, 76, 86, 100, 116, 140, 180], [0.200, 0.198, 0.184, 0.150, 0.124, 0.112, 0.127, 0.124, 0.082, 0.048, 0.042])


def cap(Q, t=0.0075, line=LINE):
    """close to the head everywhere the locks might not cover: never bare skin between them"""
    d = F.head0(Q) - t
    th = np.degrees(np.arctan2(np.abs(Q[:, 0]), Q[:, 2] + 0.006))
    return smax(d, np.interp(th, *line) - Q[:, 1], 0.007)


def side(pts, s):
    return [V(s * p[0], *p[1:]) for p in pts]


class Hair:
    """some locks (over a cap or not) as a shape in the world, and which way they run; `under`: flat to the
    head where a hat sits (a function: how far inside the hat's edge a point is)"""

    def __init__(self, locks, k=0.0026, capped=False, more=None, t=0.0075, line=LINE):
        self.L = Locks(locks, k)
        self.capped, self.more, self.t, self.line = capped, more, t, line
        self.under = None

    def at(self, Q):
        d = self.L(Q)
        if self.capped:
            d = smin(cap(Q, self.t, self.line), d, 0.004)
        if self.more is not None:
            d = self.more(Q, d)
        if self.under is not None:
            d = smax(d, np.minimum(F.head0(Q) - 0.0060, self.under(Q)), 0.004)
        return d

    def __call__(self, P):
        return self.at((P - F.CHIN) / F.HS) * F.HS

    def flow(self, P):
        return self.L.flow((P - F.CHIN) / F.HS)


# ---------- combed to a tie
def combed(tie, n=13, nape=7, wide=0.0205):
    """from the hairline to a tie at the back, up from the nape too"""
    L = []
    for a in np.linspace(-1, 1, n):
        th = a * np.radians(112)
        y = np.interp(abs(np.degrees(th)), *LINE)
        s = V(np.sin(th) * 0.105, y + 0.010, np.cos(th) * 0.105 - 0.006)
        e = tie + V(np.sin(th) * 0.012, 0.004 * np.cos(th), 0.004)
        m1, m2 = s * 0.68 + e * 0.32 + V(0, 0.034, 0), s * 0.32 + e * 0.68 + V(0, 0.034, 0)
        L.append(lock(lay([s, m1, m2, e], [0.0010, 0.0112, 0.0125, 0.0095]), [0.0120, wide, wide * 0.84, 0.0085], [0.0040, 0.0090, 0.0092, 0.0070], MID))
    for a in np.linspace(-1, 1, nape):
        th = np.pi + a * np.radians(62)
        s = V(np.sin(th) * 0.092, 0.056 + 0.030 * abs(a), np.cos(th) * 0.098)
        e = tie + V(np.sin(th) * 0.012, -0.012, -0.002)
        m = s * 0.5 + e * 0.5
        L.append(lock(lay([s, m, e], [0.0010, 0.0108, 0.0105]), [0.0120, wide * 0.92, 0.0080], [0.0040, 0.0088, 0.0066], MID))
    return L


# ---------- fringes
def curtain(part=0.006):
    """curtain bangs: parted near the middle, three locks a side, the last down to the jaw"""
    L = []
    for s in (1, -1):
        o = V(part, 0, 0)
        for pts, w, t in (
            ([(0.006, 0.2190, 0.022), (0.013, 0.2260, 0.058), (0.026, 0.2100, 0.090), (0.043, 0.1840, 0.106), (0.066, 0.1500, 0.104), (0.0830, 0.1270, 0.088)], [0.0040, 0.0110, 0.0155, 0.0165, 0.0115, 0.0010], [0.0030, 0.0066, 0.0078, 0.0074, 0.0050, 0.0010]),
            ([(0.008, 0.2170, 0.010), (0.022, 0.2280, 0.044), (0.038, 0.2130, 0.074), (0.064, 0.1810, 0.090), (0.0900, 0.1340, 0.082), (0.1010, 0.0980, 0.066), (0.0985, 0.0740, 0.0600)], [0.0040, 0.0130, 0.0180, 0.0200, 0.0170, 0.0095, 0.0010], [0.0030, 0.0072, 0.0086, 0.0086, 0.0070, 0.0046, 0.0010]),
            ([(0.012, 0.2160, -0.004), (0.032, 0.2270, 0.026), (0.054, 0.2120, 0.052), (0.083, 0.1760, 0.060), (0.1040, 0.1230, 0.050), (0.1070, 0.0720, 0.042), (0.0990, 0.0250, 0.046), (0.0880, -0.0040, 0.0520)], [0.0040, 0.0140, 0.0190, 0.0200, 0.0165, 0.0135, 0.0085, 0.0010], [0.0030, 0.0076, 0.0088, 0.0090, 0.0080, 0.0070, 0.0048, 0.0010]),
        ):
            L.append(lock([p + o * (i == 0) for i, p in enumerate(side(pts, s))], w, t, MID, twist=0.0))
        # a fine one that got away
        L.append(lock([p for p in side([(0.004, 0.2240, 0.053), (0.013, 0.2110, 0.091), (0.026, 0.1800, 0.1130), (0.037, 0.1530, 0.1130)], s)], [0.0030, 0.0050, 0.0044, 0.0008], [0.0028, 0.0036, 0.0032, 0.0008], MID))
    return L


# ---------- what hangs from a tie
def tail(tie, core, r=0.030, n=6, ends=0.030, seed=3):
    """a ponytail along `core` (points from the tie): n big locks round it, their tips apart"""
    rng = np.random.default_rng(seed)
    L = []
    m = len(core)
    fat = np.interp(np.linspace(0, 1, m), [0, 0.18, 0.45, 0.75, 1], [0.35, 1.0, 1.10, 0.80, 0.30])
    C = [tie + V(*c) for c in core]
    for i in range(n):
        a = i / n * 2 * np.pi + 0.4
        p = []
        for j, c in enumerate(C):
            # (round the tail's own axis)
            d = C[min(j + 1, m - 1)] - C[max(j - 1, 0)]
            d /= np.linalg.norm(d)
            u = np.cross(d, V(1, 0, 0)); u /= np.linalg.norm(u)
            tw = a + j * 0.22
            p.append(c + (V(1, 0, 0) * np.cos(tw) + u * np.sin(tw)) * r * 0.60 * fat[j] + (V(*rng.normal(size=3)) * ends * 0.30 + d * rng.uniform(-0.6, 0.5) * ends if j == m - 1 else 0))
        w = r * 0.72
        L.append(lock(p, list(w * fat[:-1]) + [0.0010], list(w * 0.80 * fat[:-1]) + [0.0010], sum(C) / m if i % 2 else None, twist=0.5))
    L.append(lock(C, list(r * 0.75 * fat[:-1]) + [0.0010], list(r * 0.68 * fat[:-1]) + [0.0010], None))
    return L


def scrunchie(at, axis, R=0.0190, r=0.0105, n=11):
    """a gathered band round the tie"""
    z = V(*axis) / np.linalg.norm(V(*axis))
    x = np.cross(V(0, 1, 0), z); x /= np.linalg.norm(x)
    y = np.cross(z, x)

    def f(P):
        q = (P - F.CHIN) / F.HS - at
        a, b, c = q @ x, q @ y, q @ z
        th = np.arctan2(b, a)
        k = 1 + 0.17 * np.cos(n * th) + 0.06 * np.cos(2 * n * th + 1)
        return (np.hypot(np.hypot(a, b) - R, c * 0.80) - r * k) * F.HS * 0.8

    return f


# ---------- hair that falls from a parting
def fall(theta, part, end, wide, thick, curl=0.0, away=0.0, seed=0.0, lift=0.0135, start=None):
    """a lock from the parting over the head at `theta` (radians, 0: the front), hanging down to `end`;
    curl: its tip turned in (+) or out; away: hanging further off the neck"""
    s, c = np.sin(theta), np.cos(theta)
    z0 = 0.052 * c - 0.018 if start is None else start
    d = V(s, 0, c)
    p0 = on(V(part + 0.002 * np.sign(s), 0.300, z0), 0.0035)
    a = on(V(part + 0.056 * s, 0.258, z0 * 0.70 + 0.040 * c), lift * 1.20)
    b = on(V(0, 0.1850, -0.012) + d * 0.110, lift * 1.42)
    e = on(V(0, 0.1150, -0.012) + d * 0.120, lift + 0.004)
    pts = [p0, a, b, e]
    r = np.hypot(e[0], e[2] + 0.012)
    y = 0.115
    n = max(1, int(round((y - end) / 0.070)))
    for i in range(1, n + 1):
        k = i / n
        h = y + (end - y) * k
        q = r + away * k - 0.018 * np.clip((0.115 - h) / 0.10, 0, 1) * (away <= 0) - curl * k ** 2.2
        tw = theta + 0.05 * np.sin(seed + i * 1.7) * k
        pts.append(V(np.sin(tw) * q, h, np.cos(tw) * q - 0.012))
    m = len(pts)
    w = [wide * 0.55, wide * 0.90, wide, wide] + list(np.interp(np.linspace(0, 1, m - 4 + 1)[1:], [0, 0.6, 0.9, 1], [wide, wide * 0.92, wide * 0.5, 0.0012]))
    t = [0.0040, thick * 0.85, thick, thick] + list(np.interp(np.linspace(0, 1, m - 4 + 1)[1:], [0, 0.6, 0.9, 1], [thick * 1.05, thick, thick * 0.6, 0.0012]))
    return lock(pts, w, t, V(0, min(0.135, 0.115), -0.012))


def bangs(part=0.0, low=0.136, n=8, spread=0.080, wide=0.0178):
    """a straight fringe, its ends just over the brows: broad locks that lie over each other, fine at the ends"""
    L = []
    for layer in (0, 1):
        m = n - layer
        for i in range(m):
            t = (i + 0.5 * layer) / (n - 1) * 2 - 1
            x = spread * t
            r = np.sin(i * 2.7 + 1 + layer * 2)
            up = 0.0045 * layer
            s = on(V(part + 0.016 * t, 0.300, 0.026), 0.0030)
            a = on(V(part * 0.6 + 0.030 * t, 0.262, 0.066), 0.0120 + up)
            b = on((x * 0.80, 0.196, 0.096 - 0.030 * t * t), 0.0165 + up)
            c = on((x * 0.96, 0.166, 0.108 - 0.040 * t * t), 0.0140 + up)
            e = on((x * 1.03 + 0.004 * r, low + 0.0045 * r - 0.012 * t * t + 0.006 * layer, 0.110 - 0.044 * t * t), 0.0085 + up * 0.6)
            w = wide * (0.62 if layer else 1.0)
            L.append(lock([s, a, b, c, e], [0.0060, w * 0.80, w, w * 0.72, 0.0011], [0.0030, 0.0060, 0.0066, 0.0048, 0.0011], MID))
    return L


def tendril(s, end=0.010, x=0.099, z=0.044):
    """a thin lock before each ear"""
    p = [on((s * 0.070, 0.196, 0.050), 0.0120), on((s * 0.092, 0.160, 0.050), 0.0150), V(s * (x + 0.006), 0.105, z), V(s * (x + 0.005), 0.055, z), V(s * (x - 0.006), end, z + 0.008)]
    return lock(p, [0.0040, 0.0095, 0.0098, 0.0080, 0.0010], [0.0036, 0.0062, 0.0066, 0.0056, 0.0010], MID)


def shell(part, end, frm=52, to=180, n=6, wide=0.0225, thick=0.0098, curl=0.020, away=0.0, vary=0.006):
    """both sides, from the temples to the nape"""
    L = []
    for s in (1, -1):
        for i, a in enumerate(np.linspace(frm, to, n)):
            th = s * np.radians(a if a < 179 else 176)
            L.append(fall(th, part, end + vary * np.sin(i * 2.3 + s), wide, thick, curl, away, seed=i * 1.3 + s))
    return L


# ---------- the styles: each the pieces of a head of hair, and what swings
def ponytail():
    tie = on((0, 0.225, -0.105), 0.010)
    core = [(0, 0.002, -0.002), (0, 0.030, -0.034), (0, 0.016, -0.080), (0, -0.054, -0.106), (0, -0.135, -0.102), (0, -0.205, -0.090), (0, -0.262, -0.112)]
    return dict(
        top=Hair(combed(tie), 0.0028, capped=True),
        fringe=Hair(curtain(), 0.0022),
        tail=Hair(tail(tie, core), 0.0030),
        swing=dict(tail=dict(pts=[tie + V(*core[i]) for i in (0, 2, 3, 4, 5)] + [tie + V(0, -0.275, -0.108)])),
        tie=scrunchie(tie + V(0, 0.006, -0.008), (0, 0.55, -0.80)),
    )


def twintails():
    """two high tails with ribbons, a straight fringe"""
    T = {}
    for s in (1, -1):
        T[s] = on((s * 0.092, 0.190, -0.040), 0.010)
    L = []
    for s in (1, -1):
        for a in np.linspace(26, 176, 8):
            th = s * np.radians(a)
            y = np.interp(a, *LINE) + 0.018 * np.exp(-((a - 106) / 16) ** 2)
            st = V(np.sin(th) * 0.105, y + 0.010, np.cos(th) * 0.105 - 0.006)
            m = st * 0.5 + T[s] * 0.5
            L.append(lock(lay([st, m, T[s]], [0.0010, 0.0112, 0.0100]), [0.0125, 0.0190, 0.0085], [0.0040, 0.0090, 0.0070], MID))
        for z in np.linspace(0.060, -0.085, 6):
            st = on((s * 0.002, 0.235, z), 0.0040)
            m = on((st + T[s]) / 2 + V(0, 0.03, 0), 0.0120)
            L.append(lock([st, m, T[s]], [0.0120, 0.0180, 0.0080], [0.0040, 0.0088, 0.0066], MID))
    out = dict(top=Hair(L, 0.0028, capped=True), fringe=Hair(bangs() + [tendril(1), tendril(-1)], 0.0022), swing={})
    for s, n in ((1, "tailR"), (-1, "tailL")):
        core = [(0, 0, 0), (s * 0.034, 0.016, -0.008), (s * 0.066, -0.020, -0.012), (s * 0.078, -0.090, -0.010), (s * 0.074, -0.165, 0.000), (s * 0.066, -0.225, 0.008), (s * 0.078, -0.270, 0.012)]
        out[n] = Hair(tail(T[s], core, r=0.0265, n=5, seed=4 + s), 0.0028)
        out["swing"][n] = dict(pts=[T[s] + V(*core[i]) for i in (0, 2, 3, 4, 6)])
    ties = [scrunchie(T[s] + V(s * 0.010, 0.004, -0.003), (s * 0.9, 0.35, -0.2), R=0.0165, r=0.0090) for s in (1, -1)]
    out["tie"] = lambda P: np.minimum(ties[0](P), ties[1](P))
    return out


def bob():
    """to the chin, turned in, with a fringe"""
    return dict(top=Hair(shell(0.004, 0.016, n=7, curl=0.026), 0.0030, capped=True, t=0.0090), fringe=Hair(bangs(0.004), 0.0022))


def long():
    """loose, over the back, two locks forward over the shoulders"""
    L = shell(0.010, 0.060, frm=58, to=180, n=6, curl=0.0, away=0.004)
    pts = [V(0, 0.115, -0.112), V(0, 0.050, -0.112), V(0, -0.030, -0.106), V(0, -0.110, -0.106), V(0, -0.190, -0.110)]
    back = []
    rng = np.random.default_rng(12)
    for i, x in enumerate(np.linspace(-0.082, 0.082, 7)):
        z = -0.112 + 0.052 * (abs(x) / 0.082) ** 2
        wob = lambda k: 0.007 * np.sin(k * 1.4 + i * 1.9)
        end = -0.205 + rng.uniform(-0.02, 0.02)
        p = [V(x * 1.02, 0.130, z), V(x * 1.10, 0.060, z - 0.004), V(x * 1.10 + wob(1), -0.020, z), V(x * 1.02 + wob(2), -0.100, z - 0.002), V(x * 0.90 + wob(3), end, z - 0.012)]
        back.append(lock(p, [0.0165, 0.0205, 0.0210, 0.0180, 0.0012], [0.0100, 0.0115, 0.0115, 0.0098, 0.0012], None))
    out = dict(top=Hair(L, 0.0030, capped=True, t=0.0090), fringe=Hair(curtain(0.010), 0.0022), back=Hair(back, 0.0034), swing=dict(back=dict(pts=pts, stiff=34)))
    return out


def buns():
    """two round buns, a light fringe, a lock before each ear"""
    B = {s: on((s * 0.066, 0.236, -0.030), 0.018) for s in (1, -1)}
    L = []
    for s in (1, -1):
        for a in np.linspace(24, 176, 8):
            th = s * np.radians(a)
            y = np.interp(a, *LINE) + 0.018 * np.exp(-((a - 106) / 16) ** 2)
            st = V(np.sin(th) * 0.105, y + 0.010, np.cos(th) * 0.105 - 0.006)
            m = st * 0.5 + B[s] * 0.5
            L.append(lock(lay([st, m, B[s]], [0.0010, 0.0112, 0.0100]), [0.0125, 0.0190, 0.0100], [0.0040, 0.0090, 0.0070], MID))
        for z in np.linspace(0.060, -0.085, 5):
            st = on((s * 0.002, 0.235, z), 0.0040)
            L.append(lock([st, on((st + B[s]) / 2 + V(0, 0.02, 0), 0.0110), B[s]], [0.0120, 0.0170, 0.0100], [0.0040, 0.0086, 0.0066], MID))
        # the bun: a coil
        c = B[s] + V(s * 0.012, 0.018, 0)
        up = V(s * 0.55, 0.83, 0.05); up /= np.linalg.norm(up)
        x = np.cross(up, V(0, 0, 1)); x /= np.linalg.norm(x); y = np.cross(up, x)
        coil = []
        for k in np.linspace(0, 1, 26):
            a = k * 2 * np.pi * 2.6
            r = 0.0310 * np.cos(k * 1.25) ** 0.6 * (1 - 0.35 * k)
            coil.append(c + (x * np.cos(a) + y * np.sin(a)) * r + up * (-0.012 + 0.036 * k))
        L.append(lock(coil, [0.0150, 0.0165, 0.0160, 0.0130, 0.0060], [0.0120, 0.0135, 0.0130, 0.0105, 0.0050], c, n=3))
        L.append(lock([c - up * 0.014, c + up * 0.016], [0.0270, 0.0200], [0.0270, 0.0200], c, n=2))
    ties = [scrunchie(B[s] + V(s * 0.004, 0.006, 0), (s * 0.55, 0.83, 0.05), R=0.0300, r=0.0062, n=15) for s in (1, -1)]
    return dict(top=Hair(L, 0.0026, capped=True), fringe=Hair(bangs(low=0.146, n=7, wide=0.0150) + [tendril(1, -0.004), tendril(-1, -0.004)], 0.0020), tie=lambda P: np.minimum(ties[0](P), ties[1](P)))


SHORT = ([0, 14, 32, 52, 66, 76, 86, 100, 116, 140, 180], [0.204, 0.203, 0.196, 0.168, 0.128, 0.094, 0.126, 0.124, 0.078, 0.052, 0.048])


def crop():
    """his: short at the sides, longer on top, swept over from a parting on one side"""
    L = []
    P = -0.036  # the parting
    for i, t in enumerate(np.linspace(0, 1, 9)):
        # over to the screen's right: the first across the forehead, the last down behind
        r = np.sin(i * 2.3 + 1)
        L.append(lock([
            on(V(P, 0.300, 0.064 - 0.112 * t), 0.0060),
            on(V(P + 0.036, 0.285, 0.076 - 0.126 * t), 0.0225),
            on(V(0.046 + 0.010 * t, 0.232, 0.088 - 0.140 * t), 0.0245),
            on(V(0.084 + 0.006 * t, 0.184, 0.070 - 0.128 * t), 0.0190),
            on(V(0.098, 0.140 + 0.006 * r - 0.004 * t, 0.050 - 0.116 * t), 0.0085),
        ], [0.0080, 0.0165, 0.0180, 0.0150, 0.0014], [0.0060, 0.0098, 0.0100, 0.0080, 0.0014], MID))
    for i, t in enumerate(np.linspace(0, 1, 7)):
        # and the shorter side
        r = np.sin(i * 1.7)
        L.append(lock([
            on(V(P, 0.300, 0.066 - 0.112 * t), 0.0050),
            on(V(P - 0.022, 0.262, 0.076 - 0.126 * t), 0.0180),
            on(V(-0.082, 0.206, 0.066 - 0.126 * t), 0.0175),
            on(V(-0.099, 0.158 + 0.006 * r, 0.046 - 0.116 * t), 0.0080),
        ], [0.0080, 0.0160, 0.0165, 0.0014], [0.0060, 0.0092, 0.0084, 0.0014], MID))
    for a in (132, 156, 180, -156, -132):
        th = np.radians(a)
        L.append(lock([on(V(P * 0.4, 0.300, -0.050), 0.0100), on((np.sin(th) * 0.080, 0.215, np.cos(th) * 0.092), 0.0190), on((np.sin(th) * 0.100, 0.118, np.cos(th) * 0.108), 0.0080)], [0.0100, 0.0210, 0.0030], [0.0080, 0.0105, 0.0024], MID))
    # some that fall over the forehead
    f = []
    for x0, x1, y1, w in ((0.004, 0.030, 0.146, 0.0125), (0.016, 0.056, 0.140, 0.0135), (0.028, 0.080, 0.136, 0.0130), (-0.020, -0.046, 0.152, 0.0115), (-0.030, -0.068, 0.148, 0.0110)):
        f.append(lock([on(V(P + (x0 - P) * 0.2, 0.300, 0.040), 0.0060), on(V(x0, 0.262, 0.074), 0.0250), on(V((x0 + x1) / 2, 0.205, 0.100), 0.0235), on(V(x1, y1, 0.100 - 0.030 * abs(x1) / 0.08), 0.0085)], [0.0070, w * 0.9, w, 0.0010], [0.0050, 0.0082, 0.0080, 0.0010], MID))
    return dict(top=Hair(L, 0.0036, capped=True, t=0.0052, line=SHORT), fringe=Hair(f, 0.0024))


def slick():
    """his, combed back from the forehead, short at the sides"""
    L = []
    for i, a in enumerate(np.linspace(-1, 1, 11)):
        x = 0.068 * a
        s = on((x, 0.206 - 0.012 * a * a, 0.092 - 0.024 * a * a), -0.0060)
        m0 = on((x * 1.04, 0.226 - 0.010 * a * a, 0.074 - 0.022 * a * a), 0.0245 - 0.006 * a * a)
        m1 = on((x * 1.08, 0.262 - 0.012 * a * a, 0.005), 0.0225 - 0.006 * a * a)
        m2 = on((x * 1.00, 0.232, -0.070), 0.0150)
        e = on((x * 0.80, 0.160 + 0.008 * np.sin(i * 2.1), -0.114), 0.0070)
        L.append(lock([s, m0, m1, m2, e], [0.0110, 0.0145, 0.0150, 0.0140, 0.0020], [0.0070, 0.0100, 0.0100, 0.0090, 0.0020], MID))
    return dict(top=Hair(L, 0.0042, capped=True, t=0.0052, line=SHORT))
