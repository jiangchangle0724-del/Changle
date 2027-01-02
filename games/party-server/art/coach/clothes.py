"""The teachers' clothes. Each garment is a list of pieces: (name, colour, shape, box, step, triangles,
how it hangs on the bones, and what its ribs run round). The tops and trousers are cut a little loose
over the figure (figure.py), with the folds cloth makes where it bends and where it's gathered."""
import numpy as np
from clay import V, ball, bend, ell, grad, rbox, ring, rod, rx, ry, rz, smax, smin, turned
import figure as F
import tailor as T
from cloth import ARM, LEG, folds, gather, mirror, ramp
from locks import curve

HIP = F.HIP_Y
UPPER = ((-0.68, 0.76, -0.24), (0.68, 1.50, 0.22))
LOWER = ((-0.30, 0.04, -0.20), (0.30, 1.0, 0.20))
TORSO = ((-0.24, 0.76, -0.24), (0.24, 1.50, 0.24))


def sewn(name, slot, make, hang="top", r=0.0016):
    """a piece made outright (tailor.py), as the lists of pieces have them"""
    got = []

    def made():
        if not got:
            got.append(make())
        return got[0]

    v = made()[0]
    return (name, slot, T.near(made, r), tuple(v.min(0) - 0.01), tuple(v.max(0) + 0.01), 0.002, made, hang, None)


def neck_path(S, edge, low, top, at_side=(0.0725, 1.408, 0.004), behind=(0.056, 1.424, -0.046), back=1.427, n=46):
    """the line a lapel or an open collar turns over on: up the front's edge (x at each height), over the shoulder beside the neck, round behind"""
    w = 0.0 if F.WHO == "boy" else -0.006
    ys = np.linspace(low, top, 7)
    P = [(edge(y), y, front_of(S, edge(y), y)) for y in ys]
    x, y, z = at_side
    P += [((edge(top) + x + w) / 2 + 0.002, (top + y) / 2 - 0.002, 0.040), (x + w, y, z), (behind[0] + w, behind[1], behind[2]), (0.030, back, -0.078 - w), (0.0, back + 0.001, -0.086 - w)]
    return T.line(S, P, n)


def turned_over(S, fold, wide, collar, notch=None, roll=0.006, lift=0.0030):
    """a jacket's or an open shirt's lapels and collar: one sweep of cloth from the button up round the neck (a shawl), or the two of them
    with a notch between, at this height"""
    m = 9
    u = np.linspace(0, 1, m) ** 0.9
    up = lift + 0.0042 * np.exp(-((u / 0.16) ** 2)) + 0.0012 * np.sin(np.pi * u)
    s = T.lengths(fold)
    k = s / s[-1]
    front = ramp(-0.015, 0.035, fold[:, 2])[:, None]
    out = V(1, 0, 0) * front + V(0.3, -1, -0.6) * (1 - front)
    if notch is None:
        w = np.interp(k, [0, 0.10, 0.22, 0.36, 0.48, 0.60, 0.72, 0.84, 1.0], np.array([0, 0.46, 0.80, 0.97, 1.0, 0.94, 0.80, 0.68, 0.62]) * wide)
        w = np.convolve(np.pad(w, 4, mode="reflect", reflect_type="odd"), np.hanning(11)[1:-1] / np.hanning(11).sum(), "valid")
        G, N = T.fair(S, T.laid_out(S, fold, np.maximum(w, 0)[:, None] * u, out)[0], 4, 4)
        return T.both(T.shell(G, N, up, roll=roll))
    g = np.interp(notch, fold[: np.argmax(fold[:, 2] < 0.03), 1], s[: np.argmax(fold[:, 2] < 0.03)])
    # the lapel, its top edge level; the collar's end leaves it a third of the way out
    x = s[s < g + 0.045]
    w = wide * np.sin(np.pi / 2 * np.clip(x / (g * 0.80), 0, 1)) ** 0.9
    G, N = T.fair(S, T.laid_out(S, fold[: len(x)], w[:, None] * u, out[: len(x)])[0], 3, 3)
    lapel = T.shell(*T.slanted(G, N, x, np.zeros(m), g + 0.026 * u, 24), up, roll=roll)
    j = np.argmax(s > g - 0.016)
    w = collar * (1 + 0.14 * ramp(0.0, 0.05, fold[j:, 2]))
    G, N = T.fair(S, T.laid_out(S, fold[j:], w[:, None] * u, out[j:])[0], 3, 3)
    at = g - 0.001 + 0.026 * u * collar / wide + 0.022 * np.maximum(0, u - 0.25) / 0.75
    return T.both(T.joined(lapel, T.shell(*T.slanted(G, N, s[j:], at, np.full(m, s[-1]), 30), up + 0.0010, roll=roll)))


def round_neck(a, y, off, squash=1.0):
    """a point beside the neck: which way from its middle (0: the front), how high, how far off it"""
    p, q = F.NECK + V(0, -0.075, -0.006), F.CHIN + V(0, 0.060, -0.020)
    c = p + (q - p) * ((y - p[1]) / (q[1] - p[1]))
    r = (0.0540 if F.WHO == "boy" else 0.0480) + off
    return V(np.sin(a) * r, y, c[2] + np.cos(a) * r * squash)


def shirt_collar(under, gap=0.16, tip=0.056, back=0.036, slot="inner", front=1.385, lift=0.0016):
    """a shirt's own collar: its stand round the neck, and the fall turned down over it to two points in front. gap: how far open (radians)"""
    def make():
        close = lambda P: F.neck(P) - 0.0046
        over = lambda P: smin(F.neck(P) - 0.0095, under(P) - 0.0020, 0.008)
        a = np.linspace(gap, np.pi, 14)
        y = np.interp(a, [0, 0.5, 1.5, 2.4, np.pi], [front, front + 0.006, 1.418, 1.429, 1.432])
        fold = T.line(close, [round_neck(i, j, 0.0046) for i, j in zip(a, y)], 40)
        s = T.lengths(fold)
        b = np.interp(s / s[-1], np.linspace(0, 1, 14), a)[:, None]
        down = np.concatenate([np.sin(b) * 0.3, -np.ones_like(b), np.cos(b) * 0.3], 1)
        u = np.linspace(0, 1, 8)
        w = back + (tip - back) * ramp(1.25 if back > 0.03 else 1.10, 0.30, b[:, 0])
        G, N = T.laid_out(over, fold, w[:, None] * u, down)
        fall = T.shell(*T.slanted(G, N, s, 0.006 * u, np.full(8, s[-1]), 34), lift + 0.0016 * np.exp(-((u / 0.2) ** 2)), 0.0018, roll=0.004)
        G, N = T.laid_out(close, fold, np.full((40, 1), 0.027) * np.linspace(0, 1, 4), down)
        return T.both(T.joined(fall, T.shell(G, N, 0.0004, 0.0016, lined=True)))

    return sewn("shirtcollar", slot, make, "collar", 0.0012)


# ---------- the trunk under a loose top
def trunk(P, ease=0.0, waist=0.0):
    X = mirror(P)
    if F.WHO == "boy":
        d = ell(P, (0, 1.232, -0.006), (0.1520 + ease, 0.1520, 0.1050 + ease))
        d = smin(d, rod(X, (0.03, 1.342, -0.014), (0.160, 1.336, -0.010), 0.0540 + ease * 0.4, 0.0510 + ease * 0.2), 0.050)
        d = smin(d, rod(X, (0.0, 1.398, -0.022), (0.120, 1.356, -0.018), 0.0440, 0.0320), 0.045)
        d = smin(d, ell(X, (0.0620, 1.2500, 0.0480), (0.0640, 0.0520, 0.0520 + ease * 0.6)), 0.040)
        return smin(d, ell(P, (0, 1.060, -0.002), (0.1400 + ease + waist, 0.1180, 0.1000 + ease + waist)), 0.080)
    d = ell(P, (0, 1.225, -0.006), (0.1400 + ease, 0.1500, 0.1020 + ease))
    d = smin(d, rod(X, (0.03, 1.340, -0.014), (0.146, 1.334, -0.010), 0.0520 + ease * 0.4, 0.0490 + ease * 0.2), 0.050)
    d = smin(d, rod(X, (0.0, 1.396, -0.022), (0.110, 1.354, -0.018), 0.0400, 0.0300), 0.045)
    d = smin(d, ell(X, (0.0560, 1.2200, 0.0600), (0.0540, 0.0560, 0.0440 + ease * 0.6)), 0.036)
    return smin(d, ell(P, (0, 1.060, -0.002), (0.1360 + ease + waist, 0.1150, 0.1000 + ease + waist)), 0.070)


def seat(P, ease=0.0):
    X = mirror(P)
    d = ell(P, (0, HIP + 0.030, -0.002), (0.1290 + ease, 0.1100, 0.0950 + ease))
    d = smin(d, ell(P, (0, HIP - 0.030, -0.008), (0.1500 + ease, 0.0920, 0.1030 + ease)), 0.050)
    return smin(d, ball(X, (0.0660, HIP - 0.018, -0.050), 0.0750 + ease), 0.040)


def over_seat(P, d, ease=0.0165):
    """a loose top's last inches: over the seat, not through it"""
    return smin(d, smax(seat(P, ease), P[:, 1] - 0.955, 0.020), 0.012)


def seat_at(ease):
    """how far out from the middle (x 0, z -0.004) the seat with this much room comes at an angle and a height; 0 below it"""
    A, Y, r = np.linspace(-np.pi, np.pi, 145), np.linspace(0.72, 1.0, 57), np.linspace(0.04, 0.24, 201)
    a, y = np.meshgrid(A, Y, indexing="ij")
    G = np.stack([np.sin(a)[..., None] * r, np.broadcast_to(y[..., None], (*a.shape, len(r))), np.cos(a)[..., None] * r - 0.004], -1)
    R = ((seat(G.reshape(-1, 3), ease).reshape(*a.shape, -1) < 0) * r).max(-1)

    def at(a_, y_):
        from scipy.ndimage import map_coordinates

        a_, y_ = np.broadcast_arrays(a_, y_)
        return map_coordinates(R, [(np.arctan2(np.sin(a_), np.cos(a_)) + np.pi) / (2 * np.pi) * 144, np.clip((y_ - 0.72) / 0.28, 0, 1) * 56], order=1, mode="nearest") * (y_ > 0.722)

    return at


def tuck(P, d):
    """a top's last inches, down inside the belt, blousing a little over it"""
    w, z = (0.1250, 0.0950) if F.WHO == "girl" else (0.1310, 0.0980)
    k = np.hypot(P[:, 0] / w, (P[:, 2] + 0.002) / z)
    c = smax((k - 1) * (w + z) / 2, np.abs(P[:, 1] - 0.982) - 0.054, 0.010)
    return smin(d, c, 0.026)


def straight(P, d, w=0.1500, z=0.1120):
    """a loose top hangs straight from the chest: no waist drawn in"""
    return smin(d, ell(P, (0, 0.995, -0.004), (w, 0.1750, z)), 0.050)


def side_folds(P, y0=1.130, deep=0.0032, seed=0.0):
    """soft creases from the armpits to the waist"""
    X = mirror(P)
    deep = deep * (1.0 if F.WHO == "boy" else 0.55)
    w = 2 * np.pi * ((X[:, 1] - 1.12) * 0.80 + X[:, 0] * 0.95) / 0.052 + 0.9 * np.sin(P[:, 0] * 23 + P[:, 2] * 9 + seed)
    m = np.exp(-(((X[:, 0] - 0.118) / 0.050) ** 2) - ((P[:, 1] - y0) / 0.075) ** 2)
    return deep * m * np.sin(w)


def sleeve(P, s, radii, crease=0.0036, seed=0.0, end_folds=1.25):
    """a sleeve round the arm: radii as (how far along, how thick); creased at the elbow, bunched at its end"""
    t, off, th = ARM[s](P)
    x, r = np.array(radii, dtype=np.float64).T
    g = np.interp(t, x, r)
    if crease:
        g = g + folds(t, th, F.UPPER_ARM, 0.075, crease, seed=seed)
        g = g + folds(t, th, x[-1] - 0.050, 0.060, crease * end_folds, tilt=0.9, turn=1.2, seed=seed + 1.7)
        g = g + folds(t, th, 0.060, 0.050, crease * 0.6, tilt=1.4, turn=-1.4, seed=seed + 4.1)
    return smax(smax(off - g, t - x[-1], 0.006), x[0] - t, 0.010)


def hollow(P, s, radii, wall, deep, limb=ARM):
    """the inside of a sleeve or trouser leg: `wall` thinner than its outside, from its open end `deep` up"""
    t, off, _ = limb[s](P)
    x, r = np.array(radii, dtype=np.float64).T
    return np.maximum(off - np.interp(t, x, r) + wall, x[-1] - deep - t)


def band_at(limb, s, a, b, r, thick=0.0060, flare=0.0):
    """a rib round a limb between two places along it"""

    def f(P):
        t, off, _ = limb[s](P)
        q = np.stack([np.abs(off - r - flare * (t - a)) - thick * 0.3, np.abs(t - (a + b) / 2) - (b - a) / 2 + thick * 0.7], 1)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - thick * 0.7

    return f


armband = lambda s, a, b, r, thick=0.0060, flare=0.0: band_at(ARM, s, a, b, r, thick, flare)
legband = lambda s, a, b, r, thick=0.0060, flare=0.0: band_at(LEG, s, a, b, r, thick, flare)


def belt(P, y0, y1, rx_, rz_, thick, at=(0, -0.002), flare=0.0):
    """a band round the trunk, oval"""
    x, z = P[:, 0] - at[0], P[:, 2] - at[1]
    k = flare * (P[:, 1] - (y0 + y1) / 2)
    q = np.hypot(x / (rx_ + k), z / (rz_ + k))
    g = np.hypot(x / (rx_ + k) ** 2, z / (rz_ + k) ** 2)
    off = np.abs(q * (q - 1) / np.maximum(g, 1e-9)) - thick * 0.35
    h = np.abs(P[:, 1] - (y0 + y1) / 2) - (y1 - y0) / 2 + thick * 0.65
    m = np.stack([off, h], 1)
    return np.linalg.norm(np.maximum(m, 0), axis=1) + np.minimum(m.max(1), 0) - thick * 0.65


def _band(at, thick, high, c, n):
    """at(th, along, out) -> points; its outside and both its edges, as a mesh. high: half as wide as it is (m)"""
    k = 0.29 * c
    o = np.array([-0.3 * thick, thick - c, thick - k, thick, thick, thick, thick - k, thick - c, -0.3 * thick])
    u = np.array([high, high, high - k, high - c, 0.0, c - high, k - high, -high, -high])
    a = np.array([0, 0, 1, 2, 2, 2, 3, 4, 4]) * np.pi / 4  # which way it faces: along, out, back
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    A, J = [q.ravel() for q in np.meshgrid(th, np.arange(9), indexing="ij")]
    v = at(A, u[J], o[J])
    out, up = at(A, u[J], o[J] + 1e-3) - v, at(A, u[J] + 1e-3, o[J]) - v
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    up /= np.linalg.norm(up, axis=1, keepdims=True)
    nn = out * np.sin(a[J])[:, None] + up * np.cos(a[J])[:, None]
    i, j = [q.ravel() for q in np.meshgrid(np.arange(n), np.arange(8), indexing="ij")]
    q = np.stack([i * 9 + j, (i + 1) % n * 9 + j, (i + 1) % n * 9 + j + 1, i * 9 + j + 1], 1)
    return T.whole(v, nn / np.linalg.norm(nn, axis=1, keepdims=True), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))


def hoop(name, slot, y0, y1, rx_, rz_, thick, flare=0.0, hang="hem", rib=None, at=(0, -0.002), n=72):
    """a belt (what `belt` is as a shape) with true edges"""
    mid = (y0 + y1) / 2

    def place(th, y, o):
        a, b = rx_ + flare * y, rz_ + flare * y
        m = np.stack([np.sin(th) / a, np.cos(th) / b], 1)
        m /= np.linalg.norm(m, axis=1, keepdims=True)
        return np.column_stack([at[0] + np.sin(th) * a + m[:, 0] * o, mid + y, at[1] + np.cos(th) * b + m[:, 1] * o])

    made = lambda: _band(place, thick, (y1 - y0) / 2, min(0.65 * thick, 0.0030), n)
    return (name, slot, lambda P: belt(P, y0, y1, rx_, rz_, thick, at, flare), (-0.20, y0 - 0.03, -0.18), (0.20, y1 + 0.03, 0.18), 0.0024, made, hang, rib)


def wristband(name, slot, s, a, b, r, thick=0.0060, hang=None, rib=None, n=40, limb=ARM):
    """a band round an arm (what `armband` is as a shape) with true edges"""
    A = limb[s]
    place = lambda th, t, o: A.a + A.d * ((a + b) / 2 + t)[:, None] + (A.f * np.cos(th)[:, None] + A.o * np.sin(th)[:, None]) * (r + o)[:, None]
    made = lambda: _band(place, thick, (b - a) / 2, min(0.7 * thick, 0.0026), n)
    c = A.a + A.d * (a + b) / 2
    return (name, slot, band_at(limb, s, a, b, r, thick), tuple(c - 0.11), tuple(c + 0.11), 0.0022, made, hang or "fore" + s, rib)


def front_of(shape, x, y, lo=0.0, hi=0.24):
    """how far forward a shape comes at (x, y)"""
    z = np.linspace(hi, lo, 600)
    d = shape(np.column_stack([np.full(600, x), np.full(600, y), z]))
    return z[np.argmax(d < 0)]


def round_of(shape, a, y, at=(0, -0.004), lo=0.05, hi=0.26):
    """a shape's surface at these angles round the trunk (0: the front) and heights, any way they're laid out"""
    a, y = np.broadcast_arrays(a, y)
    r = np.linspace(hi, lo, 260)
    ray = np.stack([np.sin(a), np.zeros(a.shape), np.cos(a)], -1)
    O = np.stack([np.full(a.shape, at[0]), y, np.full(a.shape, at[1])], -1)
    d = shape((O[..., None, :] + ray[..., None, :] * r[:, None]).reshape(-1, 3)).reshape(*a.shape, -1)
    k = np.clip(np.argmax(d < 0, axis=-1), 1, len(r) - 1)
    d0, d1 = (np.take_along_axis(d, (k - q)[..., None], -1)[..., 0] for q in (1, 0))
    R = r[k - 1] + (r[k] - r[k - 1]) * d0 / np.maximum(d0 - d1, 1e-9)
    return O + ray * R[..., None]


def strip(shape, pts, wide, lift=0.0030, sink=0.004, r=0.0016, front=True):
    """a strip laid on a garment along a line drawn on its front (x, y)"""
    A = [V(*p) for p in pts]

    def f(P):
        q = P[:, :2]
        best = np.full(len(P), 1e9)
        for a, b in zip(A, A[1:]):
            d = b - a
            t = np.clip(((q - a) @ d) / (d @ d), 0, 1)
            best = np.minimum(best, np.linalg.norm(q - a - t[:, None] * d, axis=1))
        s = shape(P)
        s = smax(np.maximum(s - lift, -s - sink), best - wide / 2, r)
        return np.maximum(s, -P[:, 2] if front else P[:, 2])

    return f


def both_sides(f):
    return lambda P: f(mirror(P))


def hang(shape, width, top, low, lift=0.0036, n=11):
    """a cord round the neck, lying on a shape's front down to `low`"""
    pts = []
    for k in np.linspace(-1, 1, n):
        x = width * np.sign(k) * abs(k) ** 0.75
        y = low + (top - low) * abs(k) ** 1.9
        pts.append(V(x, y, front_of(shape, x, y, -0.05) + lift))
    return curve(pts, 4)


def neck_axis(P, at=(0, 1.402, -0.012), lean=0.20):
    return turned(P, at, rx(lean))


def neck_hole(P, r=0.0600, floor=1.372, at=(0, -0.010)):
    return np.maximum(np.hypot(P[:, 0] / 1.06, P[:, 2] - at[1]) - r, floor - P[:, 1])


def neckband(hole, wide=0.0150, out=0.0022, thick=0.0034):
    """a neck opening's knitted edge: a band of even width inside it all the way round, lying on the skin. hole: how far inside the opening a
    point is (minus: in it)"""
    import fit

    def f(P):
        d = np.full(len(P), 0.02)
        h = hole(P)
        near = np.where((h > -0.060) & (h < 0.012) & (P[:, 1] < 1.47))[0]
        if not len(near):
            return d
        Q = P[near]
        c = fit.clay(Q)
        close = np.abs(c) < 0.022
        near, Q, c, h = near[close], Q[close], c[close], h[near][close]
        if not len(near):
            return d
        n, gh = grad(fit.clay, Q, 0.0015)[0], grad(hole, Q, 0.0015)
        # (how fast the opening's measure runs along the skin: so the band's as wide where it's steep)
        g = gh[0] * gh[1][:, None]
        g = np.linalg.norm(g - n * np.einsum("ij,ij->i", g, n)[:, None], axis=1)
        along = h / np.maximum(g, 0.30)
        m = np.stack([np.abs(c - out - thick / 2) - thick * 0.22, np.abs(along + wide / 2 - 0.0015) - wide / 2 + thick * 0.28], 1)
        d[near] = np.minimum(0.02, np.linalg.norm(np.maximum(m, 0), axis=1) + np.minimum(m.max(1), 0) - thick * 0.28)
        return d

    return f


# ================================ tops
def tee_body(P):
    """a shirt close to the body, under other things"""
    return smax(smin(trunk(P, -0.004, -0.008), seat(P, -0.0015), 0.050), 0.930 - P[:, 1], 0.006)


def undershirt(neck=0.0580, wide=0.070):
    """what shows of it in front, between the two sides of what's worn open over it, and the band its neck is bound with. wide: how far to each
    side it goes (no further than it has to: with an arm up it would come out under the arm)"""
    def hole(P):
        q = turned(P, (0, 1.392, -0.014), rx(0.30))
        return np.maximum(np.hypot(q[:, 0] / 1.06, q[:, 2]) - neck - 0.006, -0.030 - q[:, 1])

    def f(P):
        d = smax(smax(tee_body(P), -hole(P), 0.005), P[:, 1] - 1.398, 0.004)
        return np.maximum(d, np.maximum(np.abs(P[:, 0]) - wide, -0.030 - P[:, 2]))

    def band():
        a = np.linspace(-1.20, 1.20, 41)
        ring = T.crossing(tee_body, hole, np.column_stack([np.sin(a) * 0.066, np.full(41, 1.368), np.cos(a) * 0.070]))
        ring = T.crossing(tee_body, hole, T.evenly(ring, 61), 4)
        for _ in range(60):
            ring[1:-1] = ring[1:-1] * 0.5 + (ring[:-2] + ring[2:]) * 0.25
        u = np.linspace(0, 1, 5)
        G, N = T.laid_out(tee_body, ring, np.full((61, 1), 0.0130) * u, V(0, -1, 0))
        return T.shell(G, N, 0.0014 + 0.0016 * np.sin(np.pi * u), 0.0024, roll=0.0070)

    return [("tee", "inner", f, *TORSO, 0.0034, 2000, "top", None), sewn("teeband", "inner", band)]


def tee(hem=0.862, sleeve_to=0.150, ease=0.012, flare=0.010, tight=False):
    """a T-shirt: short sleeves, open at the hem"""
    def body(P):
        d = trunk(P, ease, 0.004)
        if hem < 0.93:
            low = over_seat(P, smin(straight(P, d) if F.WHO == "boy" else d, ell(P, (0, HIP - 0.01, -0.006), (0.150 + ease * 0.7, 0.1200, 0.108 + ease * 0.7)), 0.060))
        else:
            low = tuck(P, d)
        a = np.arctan2(P[:, 0], P[:, 2])
        k = ramp(hem + 0.12, hem, P[:, 1])
        low = low - flare * k - 0.0030 * k * np.sin(5 * a + 1.1) * np.sin(2 * a + 0.4) - side_folds(P, 1.08, 0.0036)
        return low

    r0 = 0.0475 + ease * 0.45
    R = [(-0.05, 0.0370), (-0.01, 0.0450), (0.05, r0), (sleeve_to, r0 + (0.0025 if tight else 0.0085))]

    def f(P):
        d = body(P)
        for s in "RL":
            d = smin(d, sleeve(P, s, R, 0.0022, seed=2.0 if s == "R" else 5.0, end_folds=0.0), 0.034)
        d = smax(d, hem - P[:, 1], 0.004)
        # open below, open sleeves, a neck
        inside = np.maximum(body(P) + 0.0058, P[:, 1] - hem - 0.045)
        d = smax(d, -inside, 0.003)
        for s in "RL":
            d = smax(d, -hollow(P, s, R, 0.0055, 0.040), 0.003)
        return smax(d, -hole(P), 0.005)

    # round the neck: lower in front than behind, wider than the neck by as much all round
    w = 0.006 if F.WHO == "boy" else 0.0

    def hole(P):
        q = turned(P, (0, 1.392, -0.014), rx(0.30))
        return smax(np.hypot(q[:, 0] / 1.10, q[:, 2] / (1.17 - 0.17 * np.tanh(q[:, 2] / 0.02))) - 0.0660 - w, np.interp(q[:, 2], [-0.06, 0.06], [0.000, -0.036]) - q[:, 1], 0.014)

    f.body = body
    out = [("top", "top", f, *UPPER, 0.0030, 7600, "top", None), ("neckband", "rib", neckband(hole), (-0.11, 1.33, -0.12), (0.11, 1.46, 0.11), 0.0017, 1500, "collar", "neck")]
    return out, body


def bare_arms(frm=0.060):
    out = []
    for s in "RL":
        # (the right one ends inside its glove, so it can't come through it at the wrist)
        end = F.UPPER_ARM + F.FOREARM - (0.013 if s == "R" else -0.1)
        out.append(("arm" + s, "skin", lambda P, s=s, end=end: smax(smax(F.arm(s)(P), frm - ARM[s](P)[0], 0.004), ARM[s](P)[0] - end, 0.002), *side_box(s), 0.0036, 1500, "arm" + s, None))
    return out


def side_box(s):
    a, b = np.minimum(F.SH[s], F.WR[s]) - 0.09, np.maximum(F.SH[s], F.WR[s]) + 0.09
    return tuple(a), tuple(b)


SL_JACKET = [(-0.05, 0.0380), (-0.01, 0.0470), (0.05, 0.0520), (0.16, 0.0530), (0.29, 0.0510), (0.42, 0.0490), (0.475, 0.0500), (0.505, 0.0400)]


def blouson(P, hem=0.968, ease=0.010, long=False):
    """a jacket's body that blouses over its rib"""
    d = trunk(P, ease, 0.004)
    if long:
        d = smin(d, ell(P, (0, HIP + 0.050, -0.004), (0.1560, 0.1000, 0.1220)), 0.060)
    a = np.arctan2(P[:, 0], P[:, 2])
    y = P[:, 1]
    k = ramp(hem + 0.075, hem + 0.012, y)
    d = d - 0.011 * k * ramp(hem - 0.012, hem + 0.022, y) - gather(a, 15, 0.0030, k * ramp(hem - 0.01, hem + 0.02, y))
    return smax(d - side_folds(P), hem - y, 0.012)


def vee(P, low=1.262):
    """an open front: a wedge, wider upwards"""
    return np.maximum(np.abs(P[:, 0]) - (0.004 + 0.30 * np.maximum(0, P[:, 1] - low)), -P[:, 2])


def cuffs(slot="rib", r=0.0345, a=0.492, b=0.545):
    return [wristband("cuff" + s, slot, s, a, b, r, rib="arm" + s) for s in "RL"]


def hem_rib(slot="rib", y0=0.916, y1=0.984, rx_=0.1345, rz_=0.0990):
    w = 0.004 if F.WHO == "boy" else 0.0
    thick, mid, half = 0.0060, (y0 + y1) / 2, (y1 - y0) / 2

    def f(P):
        k = -0.27 * (P[:, 1] - mid)
        a, b = rx_ + w + k, rz_ + w + k
        q, g = np.hypot(P[:, 0] / a, (P[:, 2] + 0.002) / b), np.hypot(P[:, 0] / a**2, (P[:, 2] + 0.002) / b**2)
        # (round the waist, and over the seat where that's further out)
        s = smin(q * (q - 1) / np.maximum(g, 1e-9), seat(P, 0.0120), 0.012)
        m = np.stack([np.abs(s) - thick * 0.35, np.abs(P[:, 1] - mid) - half + thick * 0.65], 1)
        return np.linalg.norm(np.maximum(m, 0), axis=1) + np.minimum(m.max(1), 0) - thick * 0.65

    return ("hem", slot, f, (-0.20, 0.88, -0.17), (0.20, 1.04, 0.17), 0.0026, 1100, "hem", "trunk")


def zip_strip(body, y0, y1, slot="metal"):
    return ("zip", slot, strip(body, [(0, y0), (0, y1)], 0.0088, 0.0024), (-0.02, y0 - 0.02, 0.0), (0.02, y1 + 0.02, 0.20), 0.0022, 260, "top", None)


def zip_pull(body, y):
    z = front_of(body, 0, y)

    def f(P):
        q = P - V(0, y, z)
        d = rbox(q, (0, -0.004, 0.002), (0.0060, 0.0070, 0.0034), 0.0024)
        d = np.minimum(d, ring(q, (0, -0.022, 0.003), 0.0060, 0.0018, axis=2))
        return smin(d, rod(q, (0, -0.030, 0.003), (0, -0.044, 0.004), 0.0038, 0.0046), 0.002)

    return ("pull", "metal", f, (-0.02, y - 0.06, z - 0.02), (0.02, y + 0.02, z + 0.02), 0.0012, 260, "chest", None)


def zip_sides(body, low, top):
    """an open zip: its teeth up both edges of the opening (vee)"""
    edge = lambda y: 0.0018 + 0.30 * max(0.0, y - low)

    def make():
        fold = T.line(body, [(edge(y), y, front_of(body, edge(y), y)) for y in np.linspace(low - 0.003, top, 10)], 46)
        G, N = T.laid_out(body, fold, np.full((46, 1), 0.0066) * np.linspace(0, 1, 4), V(1, 0, 0))
        return T.both(T.shell(G, N, 0.0016, 0.0024, roll=0.0080))

    return sewn("zipsides", "metal", make)


def track_jacket():
    """cropped, half zipped over a white shirt, its collar up"""
    body = blouson

    def jacket(P):
        d = body(P)
        for s in "RL":
            d = smin(d, sleeve(P, s, SL_JACKET, seed=2.0 if s == "R" else 5.0), 0.034)
        # hollow where it's open: down to the shirt under it
        cut = np.maximum(vee(P), np.maximum(-(tee_body(P) + 0.0025), 1.262 - P[:, 1]))
        d = smax(d, -cut, 0.004)
        return smax(d, -neck_hole(P, 0.0620), 0.006)

    def collar(P):
        q = neck_axis(P)
        r = np.hypot(q[:, 0], q[:, 2] * 1.02)
        w = 0.006 if F.WHO == "boy" else 0.0
        R = 0.0685 + w + 0.10 * np.clip(q[:, 1], -0.03, 0.05)
        g = np.stack([np.abs(r - R) - 0.0028, np.abs(q[:, 1] - 0.012) - 0.026], 1)
        d = np.linalg.norm(np.maximum(g, 0), axis=1) + np.minimum(g.max(1), 0) - 0.0040
        return smax(d, -(np.maximum(np.abs(q[:, 0]) - (0.026 + 0.55 * np.maximum(0, q[:, 1] + 0.012)), -q[:, 2])), 0.006)

    out = [
        ("top", "top", jacket, *UPPER, 0.0032, 10000, "top", None),
        zip_strip(body, 0.976, 1.262),
        zip_pull(body, 1.262),
        zip_sides(body, 1.262, 1.376),
        ("welts", "trim", both_sides(strip(body, [(0.098, 1.090), (0.068, 1.022)], 0.0104)), (-0.14, 0.99, 0.0), (0.14, 1.12, 0.18), 0.0020, 420, "top", None),
        ("collar", "rib", collar, (-0.12, 1.33, -0.12), (0.12, 1.48, 0.12), 0.0024, 1400, "collar", "neck"),
        *undershirt(),
        hem_rib(),
        *cuffs(),
    ]
    return out, body, collar


def whistle(body, collar):
    dressed = lambda P: np.minimum(body(P), collar(P) - 0.001)
    cord = hang(dressed, 0.076, 1.386, 1.196)
    w = cord[len(cord) // 2]

    def f(P):
        q = turned(P, w + V(0, -0.026, 0.010), rz(-0.35))
        d = np.maximum(np.hypot(q[:, 0], q[:, 1]) - 0.0145, np.abs(q[:, 2]) - 0.0095) - 0.0025
        d = smin(d, rbox(q, (0.018, 0.0085, 0), (0.0200, 0.0062, 0.0085), 0.0028), 0.003)
        d = smax(d, -rbox(q, (0.010, 0.0160, 0), (0.0045, 0.0060, 0.0065), 0.001), 0.001)
        return smin(d, ring(q, (-0.004, 0.0205, 0), 0.0050, 0.0016, axis=2), 0.001)

    return [
        ("lanyard", "cord", lambda P: bend(P, cord, [0.0031] * len(cord)), (-0.12, 1.15, -0.06), (0.12, 1.42, 0.2), 0.0018, 700, "top", None),
        ("whistle", "whistle", f, (-0.05, 1.13, 0.05), (0.06, 1.22, 0.2), 0.0014, 700, "chest", None),
    ]


def hoodie(pocket=True):
    """a thick hooded top: the hood down, a pouch, cords"""
    body = lambda P: blouson(P, 0.930, 0.017, True)
    SL = [(-0.05, 0.0400), (-0.01, 0.0490), (0.05, 0.0550), (0.16, 0.0570), (0.29, 0.0560), (0.42, 0.0540), (0.475, 0.0550), (0.505, 0.0420)]

    def f(P):
        d = body(P)
        for s in "RL":
            d = smin(d, sleeve(P, s, SL, 0.0044, seed=2.6 if s == "R" else 5.9), 0.036)
        return smax(d, -neck_hole(P, 0.0600, 1.376), 0.006)

    def hood(P):
        # a thick roll round the neck, falling open behind
        q = turned(P, (0, 1.392, -0.020), rx(0.36))
        a = np.arctan2(q[:, 0], q[:, 2])
        back = 0.5 - 0.5 * np.cos(a)
        r = 0.0205 + 0.0100 * back
        R = 0.0800 + 0.0160 * back
        d = np.hypot(np.hypot(q[:, 0] / 1.05, q[:, 2]) - R, (q[:, 1] - 0.006 * back) / (1.25 + 0.25 * back)) - r - 0.0022 * np.sin(6 * a + 1) * np.sin(3 * a)
        bag = ell(P, (0, 1.334, -0.128), (0.0980, 0.0820, 0.0400))
        d = smin(d, bag, 0.040)
        # (its opening)
        d = smax(d, -ell(P, (0, 1.412, -0.106), (0.0620, 0.0560, 0.0260)), 0.014)
        return smax(d, -(np.maximum(np.abs(P[:, 0]) - 0.006 - 0.25 * np.maximum(0, P[:, 1] - 1.35), 0.03 - P[:, 2])), 0.010)

    def pouch(P):
        X = mirror(P)
        d = body(P)
        side = np.maximum(np.abs(P[:, 1] - 1.012) - 0.058, X[:, 0] - (0.112 - 0.75 * np.maximum(0, P[:, 1] - 1.008)))
        return np.maximum(smax(np.maximum(d - 0.0050, -d - 0.004), side, 0.004), -P[:, 2])

    out = [("top", "top", f, *UPPER, 0.0034, 9600, "top", None), ("hood", "top", hood, (-0.17, 1.22, -0.22), (0.17, 1.48, 0.12), 0.0030, 3000, "hood", None), hem_rib("rib", 0.868, 0.946, 0.1550, 0.1190), *cuffs(r=0.0365)]
    if pocket:
        out.append(("pouch", "top", pouch, (-0.14, 0.93, 0.0), (0.14, 1.09, 0.2), 0.0028, 900, "top", None))
    dressed = lambda P: np.minimum(f(P), hood(P))
    for s in (1, -1):
        p = []
        for k in np.linspace(0, 1, 6):
            y = 1.352 - 0.115 * k * (1.0 if s > 0 else 0.86)
            x = s * (0.030 + 0.004 * np.sin(k * 4 + s))
            p.append(V(x, y, front_of(dressed, x, y) + 0.0035))
        c = curve(p, 3)
        tip = c[-1]
        out.append((f"cord{s}", "lace", lambda P, c=c, tip=tip: smin(bend(P, c, [0.0032] * len(c)), rod(P, tip, tip + V(0, -0.015, 0), 0.0044, 0.0042), 0.001), tuple(c.min(0) - 0.03), tuple(c.max(0) + 0.02), 0.0015, 260, "chest", None))
    return out, body


def blazer(low=1.090, hem=0.800, shawl=True):
    """a suit jacket worn open over a shirt: satin lapels, a button, cuffs that show"""
    def body(P):
        d = trunk(P, 0.013, 0.002)
        d = smin(d, ell(P, (0, HIP - 0.015, -0.008), (0.1640, 0.1300, 0.1180)), 0.070)
        d = smin(d, ell(P, (0, HIP + 0.080, -0.003), (0.1500, 0.1300, 0.1120)), 0.050)
        # (over the hips, and wider than the trousers all the way down)
        w = np.interp(P[:, 1], [0.79, 0.83, 0.87, 0.91, 0.95, 0.99, 1.03], [0.1815, 0.1795, 0.1765, 0.1710, 0.1645, 0.1580, 0.1530])
        d = smin(d, smax((np.hypot(P[:, 0] / w, (P[:, 2] + 0.006) / (w * 0.725)) - 1) * w * 0.78, P[:, 1] - 1.05, 0.090), 0.034)
        d = over_seat(P, d)
        X = mirror(P)
        return d - side_folds(P, 1.10, 0.0026) - 0.004 * ramp(0.95, 0.80, P[:, 1]) * np.sin(3 * np.arctan2(X[:, 0], P[:, 2]))

    SL = [(-0.05, 0.0400), (-0.01, 0.0500), (0.04, 0.0540), (0.16, 0.0520), (0.29, 0.0485), (0.42, 0.0450), (0.520, 0.0430)]

    def gapw(y):
        """half the opening's width at each height"""
        up = 0.30 * np.maximum(0, y - low) + 0.0016
        down = 0.42 * np.maximum(0, low - 0.055 - y) ** 1.35 * 1.6
        return up + down

    def f(P):
        d = body(P)
        for s in "RL":
            d = smin(d, sleeve(P, s, SL, 0.0026, seed=1.2 if s == "R" else 4.4, end_folds=0.6), 0.030)
        d = smax(d, hem + 0.030 * ramp(0.05, 0.0, np.abs(P[:, 0])) * (P[:, 2] > 0) - P[:, 1], 0.005)
        # open: down to the shirt, and past the button away
        shirt = np.where(P[:, 1] > 0.90, tee_body(P) + 0.003, seat(P, 0.004) + 0.002)
        cut = np.maximum(np.maximum(np.abs(P[:, 0]) - gapw(P[:, 1]), 0.0 - P[:, 2]), -shirt)
        d = smax(d, -cut, 0.0035)
        inside = np.maximum(body(P) + 0.0060, P[:, 1] - hem - 0.10)
        d = smax(d, -inside, 0.003)
        for s in "RL":
            d = smax(d, -hollow(P, s, SL, 0.0050, 0.030), 0.003)
        return smax(d, -neck_hole(P, 0.0600, 1.374), 0.006)

    body.sleeved = lambda P: smin(smin(body(P), sleeve(P, "R", SL, 0, end_folds=0.0), 0.030), sleeve(P, "L", SL, 0, end_folds=0.0), 0.030)

    # the lapels and the collar lie on the jacket and, at the neck, on the shirt's collar
    def lies(P):
        return smin(body.sleeved(P), F.neck(P) - 0.0180, 0.010)

    def lapels():
        fold = neck_path(lies, lambda y: gapw(y) - 0.0005, low - 0.002, 1.335)
        return turned_over(lies, fold, 0.070 if F.WHO == "boy" else 0.062, 0.043, None if shawl else 1.338)

    zb = front_of(body, 0.012, low - 0.018)

    def buttons(P):
        q = P - V(0.0, low - 0.020, zb + 0.001)
        d = np.hypot(np.maximum(np.hypot(q[:, 0], q[:, 1]) - 0.0075, 0), np.maximum(np.abs(q[:, 2]) - 0.0012, 0)) - 0.0020
        for s in "RL":
            t, off, th = ARM[s](P)
            for k in range(3):
                c = np.stack([t - (0.462 + 0.017 * k), (th - np.pi * 0.78) * 0.045, off - 0.0450], 1)
                d = np.minimum(d, np.linalg.norm(c * [1, 1, 1.6], axis=1) - 0.0052)
        return d

    def flaps():
        x, y, k = 0.096, 0.948, 0.10
        return T.both(T.plate(body, [(x - 0.034, y - 0.017 - 0.034 * k), (x + 0.032, y - 0.017 + 0.034 * k), (x + 0.034, y + 0.013 + 0.034 * k), (x - 0.034, y + 0.013 - 0.034 * k)], 0.0036, 0.0030, 9, 4, bulge=0.0012))

    def square():
        # a folded handkerchief's two points, out of the breast pocket; and the pocket's own welt
        x, y = (0.084 if F.WHO == "girl" else 0.098), 1.252
        on_ = lambda P: lies(P) if shawl else np.minimum(lies(P), body(P) - 0.004)
        a = T.plate(on_, [(x - 0.019, y - 0.002), (x + 0.006, y), (x - 0.006, y + 0.027), (x - 0.0062, y + 0.027)], 0.0055, 0.0016, 6, 6, bulge=0.0016)
        b = T.plate(on_, [(x - 0.005, y), (x + 0.019, y + 0.003), (x + 0.0102, y + 0.024), (x + 0.010, y + 0.024)], 0.0048, 0.0016, 6, 6, bulge=0.0016)
        return T.joined(a, b)

    def welt():
        x, y = (0.084 if F.WHO == "girl" else 0.098), 1.252
        return T.plate(body, [(x - 0.024, y - 0.012), (x + 0.022, y - 0.007), (x + 0.022, y + 0.002), (x - 0.024, y - 0.003)], 0.0068, 0.0040, 7, 3)

    out = [
        ("top", "top", f, *UPPER, 0.0032, 9800, "robe", None),
        sewn("lapels", "lapel", lapels),
        ("buttons", "button", buttons, *UPPER, 0.0016, 700, "top", None),
        sewn("flaps", "top", flaps),
        sewn("square", "trim", square, "chest"),
        sewn("welt", "top", welt, "chest"),
        *[wristband("cuff" + s, "inner", s, 0.500, 0.538, 0.0330, 0.0050) for s in "RL"],
    ]
    return out, body


def shirt_front(collar_open=False, tie=None):
    """what shows of a shirt under a jacket: its front, its collar, a bow tie or buttons"""
    out = [*undershirt(0.0520, 0.112), shirt_collar(tee_body, 0.42 if collar_open else 0.17, 0.064 if collar_open else 0.050, 0.020)]
    zs = [(y, front_of(tee_body, 0, y)) for y in (1.330, 1.275, 1.220, 1.165)]

    def studs(P):
        d = np.full(len(P), 1e9)
        for y, z in zs:
            d = np.minimum(d, ell(P, (0, y, z + 0.001), (0.0045, 0.0045, 0.0026)))
        return d

    out.append(("studs", "button", studs, (-0.02, 1.14, 0.0), (0.02, 1.35, 0.2), 0.0012, 240, "chest", None))
    if tie == "bow":
        out.append(bow_tie())
    return out


def bow_tie(at=None, k=1.0):
    """a bow: on each side a wing in front and one behind, gathered at the knot"""
    c = V(0, 1.372, 0.066) if at is None else V(*at)

    def make():
        u, w = np.meshgrid(np.linspace(0, 1, 11), np.linspace(-1, 1, 13), indexing="ij")
        parts = []
        for front in (True, False):
            l = 0.046 if front else 0.041
            x = 0.003 + l * u - 0.0022 * (1 - w * w) * u ** 4
            h = (0.0066 + 0.0125 * np.sin(np.pi / 2 * np.clip(u * 1.15, 0, 1)) ** 1.3 - 0.0016 * ramp(0.75, 1.0, u)) * (1.0 if front else 1.08)
            pleat = 0.0011 * np.cos(w * 7.5) * (1 - ramp(0.0, 0.75, u)) + 0.0005 * np.sin(u * 7 + w * 2)
            z = 0.0035 + 0.0048 * np.sin(np.pi * np.clip(u * 0.94 + 0.03, 0, 1)) * np.sqrt(np.maximum(0, 1 - 0.80 * w * w)) + pleat
            G = np.stack([x, h * w - 0.0015 * u, z if front else z - 0.0095], 2)
            N = np.broadcast_to(V(0, 0, 1.0), G.shape)
            parts.append(T.shell(G, N, 0.0, 0.0022, lined=True))
        wings = T.both(T.joined(*parts))
        # the knot
        a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 17), np.linspace(-1, 1, 7), indexing="ij")
        r = 1 + 0.06 * np.cos(3 * b * 2)
        K = np.stack([np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.7 * (0.0078 - 0.0014 * b * b), 0.0108 * b, 0.0035 + np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.7 * (0.0078 - 0.0020 * b * b) * r], 2)
        du, dw = np.gradient(K, axis=0), np.gradient(K, axis=1)
        N = np.cross(dw, du)
        N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
        N = N * np.sign((N * (K - V(0, 0, 0.0035))).sum(2).mean())
        N[0] = N[-1] = (N[0] + N[-1]) / np.linalg.norm(N[0] + N[-1], axis=1, keepdims=True)
        i, j = (q.ravel() for q in np.meshgrid(np.arange(16), np.arange(6), indexing="ij"))
        q = np.stack([i * 7 + j, (i + 1) * 7 + j, (i + 1) * 7 + j + 1, i * 7 + j + 1], 1)
        knot = T.whole(K.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
        v, n, t = T.joined(wings, knot)
        R = rx(-0.25)
        return v * k @ R.T + c, n @ R.T, t

    return sewn("bowtie", "bow", make, "chest", 0.0020)


def shirt(short=True, tucked=True, open_=False, shut=False):
    """a shirt with a collar and buttons: tucked in, or hanging; open at the throat, lying open to the chest, or done up (shut)"""
    hem = 0.900 if tucked else 0.850
    ease = 0.010 if tucked else 0.014

    def body(P):
        d = trunk(P, ease, 0.002)
        if tucked:
            d = tuck(P, d)
        else:
            d = over_seat(P, smin(straight(P, d), ell(P, (0, HIP - 0.012, -0.008), (0.1760, 0.1300, 0.1300)), 0.060))
        a = np.arctan2(P[:, 0], P[:, 2])
        k = ramp(1.06, 0.95, P[:, 1]) if tucked else 0
        return d - side_folds(P, 1.09, 0.0040) - (gather(a, 13, 0.0030, k, 1.0) if tucked else 0)

    end = 0.170 if short else 0.500
    SL = [(-0.05, 0.0390), (-0.01, 0.0480), (0.05, 0.0540)] + ([(end, 0.0620)] if short else [(0.16, 0.0530), (0.29, 0.0500), (0.44, 0.0470), (end, 0.0400)])
    body.sleeved = lambda P: smin(smin(body(P), sleeve(P, "R", SL, 0, end_folds=0.0), 0.032), sleeve(P, "L", SL, 0, end_folds=0.0), 0.032)

    def f(P):
        d = body(P)
        for s in "RL":
            d = smin(d, sleeve(P, s, SL, 0.0030, seed=3.1 if s == "R" else 6.3, end_folds=0.0 if short else 1.2), 0.032)
        d = smax(d, hem - P[:, 1], 0.004)
        if not tucked:
            d = smax(d, -np.maximum(body(P) + 0.0055, P[:, 1] - hem - 0.05), 0.003)
        if short:
            for s in "RL":
                d = smax(d, -hollow(P, s, SL, 0.0055, 0.045), 0.003)
        # open at the throat
        low = 1.190 if open_ else 1.375 if shut else 1.300
        cut = np.maximum(np.abs(P[:, 0]) - 0.36 * np.maximum(0, P[:, 1] - low), np.maximum(-P[:, 2], -(F.body(P) - 0.002)))
        d = smax(d, -cut, 0.004)
        return smax(d, -neck_hole(P, 0.0590, 1.372), 0.005)

    def lies(P):
        return smin(body.sleeved(P), F.neck(P) - 0.0060, 0.008)

    def camp():
        # lying open
        fold = neck_path(lies, lambda y: 0.36 * np.maximum(0, y - 1.190) + 0.0005, 1.188, 1.330, (0.0640, 1.412, 0.002), (0.049, 1.428, -0.046), 1.432)
        return turned_over(lies, fold, 0.060, 0.048, 1.322, 0.004, 0.0022)

    low = 1.185 if open_ else 1.352 if shut else 1.295
    ys = np.arange(low, hem + 0.04, -0.062)
    zs = [(y, front_of(body, 0, y)) for y in ys]

    def buttons(P):
        d = np.full(len(P), 1e9)
        for y, z in zs:
            d = np.minimum(d, ell(P, (0, y, z + 0.003), (0.0056, 0.0056, 0.0030)))
        return d

    out = [
        ("top", "top", f, *UPPER, 0.0030, 8800, "top", None),
        sewn("fall", "trim", camp) if open_ else shirt_collar(body.sleeved, 0.17, 0.050, 0.030, "trim") if shut else shirt_collar(body.sleeved, 0.30, 0.060, slot="trim", front=1.372),
        ("placket", "top", strip(body, [(0, low), (0, hem + 0.006)], 0.026, 0.0026), (-0.03, hem - 0.01, 0.0), (0.03, low + 0.02, 0.2), 0.0022, 420, "top", None),
        ("buttons", "button", buttons, (-0.02, hem, 0.0), (0.02, low + 0.02, 0.2), 0.0014, 420, "top", None),
    ]
    if not short:
        out += [(p[0], "top", *p[2:8], None) for p in cuffs(r=0.0340, a=0.488, b=0.540)]
    return out, body


def waistcoat(over):
    """a cowboy's waistcoat, open: over a shirt's body"""
    def body(P):
        return over.sleeved(P) - 0.0070

    def hole(P, s):
        """an armhole: minus beyond its edge, which runs over the shoulder's end and lower under the arm"""
        t, off, th = ARM[s](P)
        return smax(off - 0.0900 + 0.0060 * np.sin(th), 0.004 + 0.010 * np.cos(th) - t, 0.030)

    def f(P):
        X = mirror(P)
        d = np.maximum(body(P), -(over.sleeved(P) - 0.0010))
        y = P[:, 1]
        edge = 0.020 + 0.10 * np.maximum(0, y - 1.10) + 0.9 * np.maximum(0, 0.985 - y)
        d = smax(d, -np.maximum(X[:, 0] - edge, -P[:, 2]), 0.004)
        for s in "RL":
            d = smax(d, -hole(P, s), 0.003)
        hem = 0.964 - 0.10 * np.maximum(0, 0.06 - np.abs(X[:, 0] - 0.05)) * (P[:, 2] > 0)
        d = smax(d, hem - y, 0.004)
        # (behind, straight across under the collar)
        return smax(d, -neck_hole(P, 0.0760, 1.352 + 0.046 * ramp(0.0, -0.045, P[:, 2])), 0.006)

    def bound():
        # the binding down its front edges, and across the points at the hem
        edge = lambda y: 0.020 + 0.10 * max(0.0, y - 1.10) + 0.9 * max(0.0, 0.985 - y)
        fold = T.line(body, [(edge(y), y, front_of(body, edge(y), y)) for y in np.linspace(0.966, 1.352, 16)], 52)
        G, N = T.laid_out(body, fold, np.full((52, 1), 0.0110) * np.linspace(0, 1, 4), V(1, 0, 0))
        # and round the armholes
        A, th = ARM["R"], np.linspace(-np.pi, np.pi, 49)[:, None]
        ring = T.crossing(body, lambda P: hole(P, "R"), A.a + (A.f * np.cos(th) + A.o * np.sin(th)) * np.where(np.sin(th) < 0, 0.085, 0.065))
        ring = T.evenly(ring, 73)
        ring = T.crossing(body, lambda P: hole(P, "R"), ring, 4)
        ring[-1] = ring[0]
        R, M = T.laid_out(body, ring, np.full((73, 1), 0.0110) * np.linspace(0, 1, 4), V(-1, 0, 0))
        R[-1], M[-1] = R[0], M[0]
        return T.both(T.joined(T.shell(G, N, 0.0016, 0.0022, roll=0.0060), T.shell(R, M, 0.0016, 0.0022, roll=0.0060)))

    return [("vest", "vest", f, *TORSO, 0.0026, 5600, "vest", None), sewn("vesttrim", "trim", bound, "vest")]


def tang(hem=0.830, robe=False, tails=False):
    """a Chinese jacket: a stand-up collar, knotted buttons down the front, turned-back cuffs. tails: what hangs below its sash is two
    fronts and a back with a slit between, piped at their edges"""
    low = hem
    hem = 0.42 if robe else 0.948 if tails else hem

    def body(P):
        d = trunk(P, 0.012, 0.004)
        d = smin(d, ell(P, (0, HIP - 0.01, -0.006), (0.1600, 0.1300, 0.1160)), 0.070)
        if robe:
            y = P[:, 1]
            w = 0.178 + 0.17 * np.clip(HIP - y, 0, 1)
            q = np.hypot(P[:, 0] / w, P[:, 2] / (w * 0.80)) - 1
            skirt = np.maximum(q * w * 0.80, y - HIP - 0.02)
            a = np.arctan2(P[:, 0], P[:, 2])
            d = smin(d, skirt - 0.006 * ramp(HIP, HIP - 0.3, y) * np.sin(7 * a + 0.6), 0.060)
            d = over_seat(P, d, 0.034)
        return d - side_folds(P, 1.10, 0.0024)

    SL = [(-0.05, 0.0390), (-0.01, 0.0480), (0.05, 0.0530), (0.16, 0.0540), (0.29, 0.0540), (0.42, 0.0550), (0.500, 0.0570)]

    def f(P):
        d = body(P)
        for s in "RL":
            d = smin(d, sleeve(P, s, SL, 0.0026, seed=1.9 if s == "R" else 4.9, end_folds=0.5), 0.032)
        d = smax(d, hem - P[:, 1], 0.004)
        # (hollow from its hem up: a robe's far enough that a raised knee doesn't push the top of the hollow out under the hem)
        d = smax(d, -np.maximum(body(P) + 0.0060, P[:, 1] - hem - (0.33 if robe else 0.10)), 0.003)
        for s in "RL":
            d = smax(d, -hollow(P, s, SL, 0.0060, 0.050), 0.003)
        # slits at the sides
        X = mirror(P)
        if not robe and not tails:
            d = smax(d, -np.maximum(np.abs(P[:, 2] + 0.004) - 0.004, np.maximum(P[:, 1] - hem - 0.075, 0.08 - X[:, 0])), 0.003)
        return smax(d, -neck_hole(P, 0.0590, 1.376), 0.005)

    def stand(P):
        q = turned(P, (0, 1.404, -0.010), rx(0.20))
        w = 0.006 if F.WHO == "boy" else 0.0
        r = np.hypot(q[:, 0] / 1.04, q[:, 2])
        g = np.stack([np.abs(r - 0.0600 - w) - 0.0026, np.abs(q[:, 1] - 0.004) - 0.0180], 1)
        d = np.linalg.norm(np.maximum(g, 0), axis=1) + np.minimum(g.max(1), 0) - 0.0032
        return smax(d, -np.maximum(np.abs(q[:, 0]) - 0.0035 - 0.30 * np.maximum(0, q[:, 1]), -q[:, 2]), 0.004)

    ys = [1.345, 1.270, 1.195, 1.120, 1.045, 0.970] if not robe else [1.345, 1.260, 1.175, 1.090]
    Z = lambda x, y: front_of(body, x, y) + 0.0030
    K = []
    for y in ys:
        for s in (1, -1):
            K.append(curve([V(s * x, y + dy, Z(s * x, y)) for x, dy in ((0.004, 0), (0.018, 0.0005), (0.032, 0.0), (0.041, 0.0065), (0.034, 0.0095), (0.028, 0.004))], 3))

    def frogs(P):
        d = np.full(len(P), 1e9)
        for c in K:
            d = np.minimum(d, bend(P, c, [0.0030] * len(c)))
        for y in ys:
            d = smin(d, ball(P, (0, y, Z(0, y) + 0.002), 0.0066), 0.002)
        return d

    out = [
        ("top", "top", f, *((-0.68, hem - 0.03, -0.30), (0.68, 1.50, 0.30)), 0.0034, 11000 if robe else 9400, "robe" if robe else "top", None),
        ("stand", "trim", stand, (-0.11, 1.35, -0.11), (0.11, 1.46, 0.11), 0.0022, 1000, "collar", None),
        ("frogs", "trim", frogs, (-0.06, ys[-1] - 0.03, 0.0), (0.06, 1.37, 0.2), 0.0016, 1500, "top", None),
        *[wristband("turn" + s, "trim2", s, 0.462, 0.508, 0.0570, 0.0060) for s in "RL"],
    ]
    if tails:
        on_ = lambda P: np.minimum(body(P), seat(P, 0.013))

        def panel(a0, a1, h0, h1, lift=0.0, nu=24, nv=9):
            """between two angles and two heights (0: under the sash, 1: the hem), its corners rounded"""
            u, w = np.meshgrid(np.linspace(0, 1, nu), np.linspace(h0, h1, nv), indexing="ij")
            a = a0 + (a1 - a0) * u
            edge = np.minimum(np.abs(a - a0), np.abs(a1 - a))
            y = 0.972 + (low - 0.972) * w + 0.012 * w ** 4 * np.maximum(0, 1 - edge / 0.16) ** 2
            G = round_of(on_, a, y)
            out_ = np.stack([np.sin(a), np.zeros(a.shape), np.cos(a)], 2)
            G = G + out_ * (lift + 0.011 * w ** 1.6 + 0.0032 * w * np.sin(9 * a + 1.0))[..., None]
            return G, out_

        def hung():
            return T.joined(*[T.shell(*panel(*q), 0.0, 0.0026, lined=True) for q in ((0.012, 1.40, 0, 1), (-1.40, -0.012, 0, 1))], T.shell(*panel(1.50, 2 * np.pi - 1.50, 0, 1, nu=46), 0.0, 0.0026, lined=True))

        def piped():
            e = 0.034
            parts = []
            for a0, a1 in ((0.012, 1.40), (-1.40, -0.012), (1.50, 2 * np.pi - 1.50)):
                parts += [panel(a0, a1, 0.945, 1.006, 0.0016, 46, 3), panel(a0 - 0.002, a0 + e, 0, 1.0, 0.0017, 3, 12), panel(a1 - e, a1 + 0.002, 0, 1.0, 0.0017, 3, 12)]
            return T.joined(*[T.shell(*q, 0.0, 0.0022) for q in parts])

        out += [sewn("tails", "top", hung, "robe"), sewn("piping", "trim", piped, "robe")]
    return out, body


def crop_top(hem=1.020, straps=False):
    """a short fitted top"""
    def body(P):
        return trunk(P, 0.002, -0.004) - side_folds(P, 1.10, 0.0018)

    def f(P):
        import fit

        # (over the shoulders never under the skin)
        d = smin(body(P), smax(fit.clay(P) - 0.0052, np.abs(P[:, 1] - 1.325) - 0.085, 0.010), 0.008)
        X = mirror(P)
        d = smax(d, hem - P[:, 1], 0.005)
        d = smax(d, -np.maximum(F.body(P) + 0.0005, P[:, 1] - hem - 0.05), 0.003)
        for s in "RL":
            t, off, _ = ARM[s](P)
            d = smax(d, -np.maximum(off - 0.0750, -0.012 - t), 0.006)
        # a scooped neck
        q = P - V(0, 1.400, 0.030)
        scoop = ell(q, (0, 0, 0), (0.078, 0.078, 0.110))
        behind = np.maximum(ell(P, (0, 1.430, -0.060), (0.0780, 0.0860, 0.2000)), P[:, 2] + 0.010)
        return smax(smax(d, -scoop, 0.005), -np.minimum(np.maximum(neck_hole(P, 0.0700, 1.350), -P[:, 2] - 0.012), behind), 0.005)

    def skin(P):
        # shoulders and arms of a piece
        d = smax(F.body(P), 0.93 - P[:, 1], 0.004)
        return smin(d, np.minimum(F.arm("R")(P), F.arm("L")(P)), 0.034)

    return [("top", "top", f, *TORSO, 0.0026, 4600, "top", None), ("shoulders", "skin", skin, *UPPER, 0.0036, 5600, "top", None)], body


def bodice(hem=0.945):
    """a dress's top half: short puffed sleeves, a square neck"""
    def body(P):
        return tuck(P, smin(trunk(P, 0.004, -0.012), belt_core(P), 0.030))

    def belt_core(P):
        return ell(P, (0, 1.000, -0.002), (0.1230, 0.1000, 0.0930))

    SL = [(-0.03, 0.0420), (0.01, 0.0560), (0.050, 0.0680), (0.090, 0.0650), (0.125, 0.0500)]

    def f(P):
        d = body(P)
        for s in "RL":
            t, off, th = ARM[s](P)
            x, r = np.array(SL).T
            g = np.interp(t, x, r) + 0.0028 * np.sin(9 * th + 1) * ramp(0.0, 0.03, t) * (1 - ramp(0.100, 0.125, t)) + 0.0028 * np.sin(9 * th + 1) * ramp(0.10, 0.12, t)
            d = smin(d, smax(smax(off - g, t - x[-1], 0.005), x[0] - t, 0.008), 0.016)
        # (over the shoulders there's always cloth on the skin, from the neck's edge to the sleeve)
        import fit

        on_ = np.minimum(smin(F.body(P), np.minimum(F.arm("R")(P), F.arm("L")(P)), 0.034) - 0.0042, fit.clay(P) - 0.0038)
        d = smin(d, smax(smax(on_, 1.20 - P[:, 1], 0.010), np.maximum(ARM["R"](P)[0] * (P[:, 0] > 0), ARM["L"](P)[0] * (P[:, 0] < 0)) - 0.060, 0.010), 0.010)
        d = smax(d, hem - P[:, 1], 0.005)
        q = np.maximum(np.abs(P[:, 0]) - 0.066, np.maximum(1.300 - P[:, 1], -P[:, 2] - 0.02))
        d = smax(d, -smax(q, -(F.body(P) - 0.0005), 0.002), 0.005)
        return smax(d, -neck_hole(P, 0.0720, 1.350), 0.005)

    return [
        ("top", "top", f, *UPPER, 0.0028, 6400, "top", None),
        ("shoulders", "skin", lambda P: smax(F.body(P), 1.18 - P[:, 1], 0.004), *TORSO, 0.0036, 2200, "top", None),
        *[wristband("puff" + s, "trim", s, 0.114, 0.134, 0.0500, 0.0050, "arm" + s) for s in "RL"],
    ], body


SHOULDER = [(-0.05, 0.0380), (-0.01, 0.0470), (0.05, 0.0540), (0.16, 0.0580), (0.24, 0.0620)]


def kimono():
    """a dancer's kimono top: crossed over, wide sleeves that swing, a sash with a great bow behind"""
    def body(P):
        return trunk(P, 0.012, 0.0) - side_folds(P, 1.12, 0.0022)

    def bell(s, t, th):
        """a sleeve that widens from the elbow, most behind and in front, in folds"""
        g = np.interp(t, [-0.05, -0.01, 0.05, 0.16, 0.24, 0.36, 0.48], [0.0380, 0.0470, 0.0540, 0.0580, 0.0620, 0.0830, 0.1080])
        k = ramp(0.20, 0.48, t)
        return g * (1 + 0.10 * k * np.cos(2 * th)) + 0.0050 * k * np.sin(7 * th + 0.8) + 0.0024 * k * np.sin(13 * th), k

    def f(P):
        d = body(P)
        for s in "RL":
            t, off, th = ARM[s](P)
            g, _ = bell(s, t, th)
            d = smin(d, smax(smax(off - g, t - 0.480, 0.004), -0.05 - t, 0.010), 0.034)
            d = smax(d, -np.maximum(off - g + 0.0056, 0.300 - t), 0.003)
        d = smax(d, 0.905 - P[:, 1], 0.004)
        # crossed at the throat: a V
        cut = np.maximum(np.abs(P[:, 0]) - 0.42 * np.maximum(0, P[:, 1] - 1.262), np.maximum(-P[:, 2], -(F.body(P) - 0.002)))
        d = smax(d, -cut, 0.004)
        return smax(d, -neck_hole(P, 0.0640, 1.380), 0.005)

    body.sleeved = lambda P: smin(smin(body(P), sleeve(P, "R", SHOULDER, 0, end_folds=0.0), 0.034), sleeve(P, "L", SHOULDER, 0, end_folds=0.0), 0.034)
    lies = lambda P: smin(body.sleeved(P), F.neck(P) - 0.0110, 0.010)

    def edge():
        # the crossed collar: one side runs on down over the other
        out = []
        for s, lift, low in ((1, 0.0026, 1.240), (-1, 0.0060, 1.046)):
            fold = neck_path(lies, lambda y: 0.42 * (y - 1.262), low, 1.372, (0.0700, 1.406, 0.004), (0.054, 1.419, -0.046), 1.420, 52)
            f = ramp(-0.015, 0.035, fold[:, 2])[:, None]
            u = np.linspace(0, 1, 7)
            G, N = T.fair(lies, T.laid_out(lies, fold, np.full((52, 1), 0.038) * u, V(1, 0, 0) * f + V(0.3, -1, -0.6) * (1 - f))[0], 3, 3)
            # (folded double: a little fuller along its middle)
            # its lower end goes in under the sash
            over = ramp(1.038, 1.056, G[..., 1])
            v, n, t = T.shell(G, N, (lift + 0.0014 * np.sin(np.pi * u)) * over - 0.0040 * (1 - over), 0.0030, roll=0.0060)
            m = np.array([s, 1.0, 1.0])
            out.append((v * m, n * m, t if s > 0 else t[:, ::-1]))
        return T.joined(*out)

    def lining(P):
        # the sleeves' edges, another colour
        d = None
        for s in "RL":
            t, off, th = ARM[s](P)
            g, w = bell(s, t, th)
            e = smax(np.abs(off - g + 0.001) - 0.0042, np.abs(t - 0.478) - 0.0080, 0.003)
            d = e if d is None else np.minimum(d, e)
            del w
        return d

    out = [
        ("top", "top", f, *UPPER, 0.0032, 7600, "top", None),
        sewn("edge", "trim", edge),
        *undershirt(0.0560),
        hoop("obi", "waist", 0.925, 1.050, 0.1360, 0.1050, 0.0090),
        hoop("obicord", "cord", 0.980, 0.996, 0.1425, 0.1115, 0.0062),
    ]

    def big_bow(P):
        q = P - V(0, 0.992, -0.141)
        X = np.column_stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]])
        d = None
        for a, l, w in ((0.42, 0.150, 0.046), (-0.30, 0.130, 0.040)):
            k = turned(X, (0.012, 0, 0), rz(a))
            e = ell(k, (l * 0.5, 0, -0.006), (l * 0.55, w, 0.024))
            e = smax(e, -ell(k, (l * 0.62, 0, -0.006), (l * 0.40, w * 0.66, 0.040)), 0.006)
            d = e if d is None else smin(d, e, 0.006)
        # (its ends hang over the skirt, which comes further out the lower it is)
        H = X + np.column_stack([np.zeros((len(P), 2)), 0.42 * np.maximum(0, -0.020 - q[:, 1])])
        for a, l in ((-1.25, 0.20), (-1.42, 0.24)):
            k = turned(H, (0.010, -0.010, 0), rz(a))
            d = smin(d, rbox(k, (l * 0.5, 0, -0.004), (l * 0.5, 0.026, 0.0050), 0.0040), 0.006)
        return smin(d, rbox(q, (0, 0, 0.004), (0.026, 0.030, 0.026), 0.012), 0.008)

    out.append(("bigbow", "waist", big_bow, (-0.22, 0.70, -0.29), (0.22, 1.12, -0.08), 0.0030, 3000, "bigbow", None))
    out.append(("lining", "trim", lining, *UPPER, 0.0026, 1500, "top", None))
    return out, body


# ================================ below the waist
LEG_JOG = [(-0.06, 0.0560), (-0.01, 0.0780), (0.05, 0.0870), (0.18, 0.0800), (0.32, 0.0660), (0.40, 0.0640), (0.48, 0.0650), (0.62, 0.0600), (0.700, 0.0560), (0.735, 0.0430)]
LEG_JEAN = [(-0.06, 0.0560), (-0.01, 0.0760), (0.05, 0.0850), (0.18, 0.0780), (0.32, 0.0680), (0.42, 0.0650), (0.56, 0.0640), (0.745, 0.0620)]
LEG_TUCK = [(-0.06, 0.0560), (-0.01, 0.0760), (0.05, 0.0850), (0.18, 0.0770), (0.32, 0.0650), (0.42, 0.0620), (0.52, 0.0590), (0.60, 0.0520), (0.68, 0.0440)]
LEG_SKINNY = [(-0.06, 0.0560), (-0.01, 0.0760), (0.05, 0.0830), (0.18, 0.0740), (0.32, 0.0580), (0.40, 0.0545), (0.48, 0.0560), (0.62, 0.0470), (0.755, 0.0400)]
LEG_SLACK = [(-0.06, 0.0560), (-0.01, 0.0760), (0.05, 0.0840), (0.18, 0.0745), (0.32, 0.0600), (0.40, 0.0565), (0.56, 0.0530), (0.66, 0.0505), (0.770, 0.0500)]
LEG_FLARE = [(-0.06, 0.0560), (-0.01, 0.0760), (0.05, 0.0830), (0.18, 0.0720), (0.32, 0.0570), (0.40, 0.0550), (0.52, 0.0650), (0.66, 0.0860), (0.772, 0.1020)]


def leg(P, s, radii, crease=0.0042, seed=0.0, low=1.3, pressed=0.0):
    """pressed: a crease ironed in down its front and its back"""
    t, off, th = LEG[s](P)
    x, r = np.array(radii, dtype=np.float64).T
    g = np.interp(t, x, r)
    if pressed:
        g = g + pressed * ramp(0.06, 0.20, t) * (np.exp(-((th / 0.13) ** 2)) + np.exp(-(((np.pi - np.abs(th)) / 0.13) ** 2)))
    if crease:
        g = g + folds(t, th, F.THIGH + 0.012, 0.075, crease, turn=np.pi, seed=seed)
        if low:
            g = g + folds(t, th, x[-1] - 0.062, 0.060, crease * low, tilt=0.8, seed=seed + 2.2)
    return smax(smax(off - g, t - x[-1], 0.006), x[0] - t, 0.010)


def trousers(radii, top=0.074, crease=0.0042, low=1.3, gathered=True, open_=None, pressed=0.0, ease=0.006):
    """ease: how much room there is at the seat"""
    def f(P):
        d = seat(P, ease)
        X = mirror(P)
        a = np.arctan2(X[:, 0] + 0.004, P[:, 1] - (HIP - 0.105))
        r = np.hypot(X[:, 0], P[:, 1] - (HIP - 0.105))
        d = d - 0.0026 * np.exp(-((r - 0.080) / 0.045) ** 2) * np.sin(a * 13) * np.sign(P[:, 2]) * ramp(0.02, 0.07, np.abs(P[:, 2]))
        legs = np.minimum(leg(P, "R", radii, crease, 1.0, low, pressed), leg(P, "L", radii, crease, 6.0, low, pressed))
        d = smin(d, legs, 0.030)
        # (the calf's further back than the middle of a leg: never inside it)
        for s in "RL":
            d = np.minimum(d, smax(F.leg(s)(P) - 0.0038, LEG[s](P)[0] - radii[-1][0], 0.004))
        if gathered:
            a2 = np.arctan2(P[:, 0], P[:, 2])
            k = ramp(HIP + 0.020, HIP + 0.060, P[:, 1])
            d = d - gather(a2, 17, 0.0022, k, 3.0) + 0.006 * k
        d = smax(d, P[:, 1] - (HIP + top), 0.008)
        if open_:
            for s in "RL":
                d = smax(d, -hollow(P, s, radii, open_, 0.045, LEG), 0.003)
        return d

    return f


def waistband(slot="rib2", y0=HIP + 0.054, y1=HIP + 0.096, r=(0.1245, 0.0910), thick=0.0055, rib="trunk"):
    return hoop("waist", slot, y0, y1, *r, thick, -0.15, rib=rib)


def joggers():
    f = trousers(LEG_JOG)
    band = waistband()
    out = [("pants", "pants", f, *LOWER, 0.0034, 8600, "pants", None), band]
    both = lambda P: np.minimum(f(P), band[2](P))
    for x, l, w in ((0.017, 0.105, 0.008), (-0.017, 0.088, -0.006)):
        p = [V(x * (0.3 + 0.7 * min(1, k * 3)) + w * k, HIP + 0.074 - l * k, front_of(both, x + w * k, HIP + 0.074 - l * k) + 0.0040) for k in np.linspace(0, 1, 5)]
        c = curve(p, 3)
        out.append((f"cord{x}", "lace", lambda P, c=c: smin(bend(P, c, [0.0033] * len(c)), rod(P, c[-1], c[-1] + V(0, -0.013, 0), 0.0045, 0.0043), 0.001), tuple(c.min(0) - 0.03), tuple(c.max(0) + 0.02), 0.0015, 240, "hips", None))
    for s in "RL":
        out.append(("ankle" + s, "rib2", legband(s, 0.716, 0.772, 0.0390), tuple(F.AN[s] - 0.10), tuple(F.AN[s] + 0.12), 0.0022, 700, "shin" + s, "leg" + s))
    return out


def jeans(skinny=False, buckle=True, belted=True, tucked=False):
    """tucked: into boots"""
    f = trousers(LEG_SKINNY if skinny else LEG_TUCK if tucked else LEG_JEAN, crease=0.0034, gathered=False, low=1.6 if skinny or tucked else 0.9, open_=None if skinny or tucked else 0.0060)

    def pockets(P):
        X = mirror(P)
        d = f(P)
        # behind: two patches; in front: a curved edge each side, and the fly
        q = np.maximum(np.abs(X[:, 0] - 0.066) - 0.034, np.maximum(P[:, 1] - (HIP + 0.010), (HIP - 0.066 + 0.35 * np.abs(X[:, 0] - 0.066)) - P[:, 1]))
        back = np.maximum(smax(np.maximum(d - 0.0030, -d - 0.004), q, 0.003), P[:, 2])
        c = np.hypot(X[:, 0] - 0.150, P[:, 1] - (HIP + 0.052)) - 0.064
        side = np.maximum(smax(np.maximum(d - 0.0024, -d - 0.004), np.abs(c) - 0.0034, 0.0014), np.maximum(-P[:, 2], P[:, 1] - HIP - 0.045))
        fly = np.maximum(smax(np.maximum(d - 0.0024, -d - 0.004), np.maximum(np.abs(P[:, 0] - 0.010) - 0.013, HIP - 0.030 + 1.2 * np.maximum(0, P[:, 0] - 0.006) - P[:, 1]), 0.0016), np.maximum(-P[:, 2], P[:, 1] - HIP - 0.048))
        return np.minimum(np.minimum(back, side), fly)

    out = [
        ("pants", "pants", f, *LOWER, 0.0034, 8000, "pants", None),
        ("pockets", "pants", pockets, (-0.20, 0.78, -0.18), (0.20, 0.95, 0.18), 0.0020, 1300, "pants", None),
    ]
    if belted:
        out.append(hoop("belt", "waist", HIP + 0.046, HIP + 0.082, 0.1335, 0.1000, 0.0055, -0.10))
    if buckle and belted:
        z = 0.1005

        def b(P):
            q = P - V(0, HIP + 0.064, z)
            d = rbox(q, (0, 0, 0.002), (0.0210, 0.0165, 0.0045), 0.0030)
            return smax(d, -rbox(q, (0.002, 0, 0.004), (0.0135, 0.0100, 0.0060), 0.002), 0.001)

        out.append(("buckle", "metal", b, (-0.04, HIP + 0.03, 0.06), (0.04, HIP + 0.10, 0.14), 0.0014, 420, "hem", None))
    if not skinny and not tucked:
        out += [("turnup" + s, "turnup", legband(s, 0.708, 0.752, 0.0640, 0.0060), tuple(F.AN[s] - 0.12), tuple(F.AN[s] + 0.14), 0.0024, 700, "shin" + s, None) for s in "RL"]
    return out


def slacks(flare=False):
    f = trousers(LEG_FLARE if flare else LEG_SLACK, crease=0.0022, gathered=False, low=0.8, open_=0.0060, pressed=0.0034)

    def welts():
        """the slanting pockets at the sides, the two behind"""
        side = T.line(f, [(x, y, front_of(f, x, y)) for x, y in ((0.103, HIP + 0.042), (0.118, HIP + 0.004), (0.131, HIP - 0.040), (0.138, HIP - 0.078))], 22)
        G, N = T.laid_out(f, side, np.full((22, 1), 0.0060) * np.linspace(0, 1, 3), V(-1, 0, 0))
        return T.both(T.joined(T.shell(G, N, 0.0010, 0.0020), T.plate(f, [(0.040, HIP - 0.012), (0.102, HIP - 0.016), (0.102, HIP - 0.006), (0.040, HIP - 0.002)], 0.0012, 0.0024, 9, 3, back=True)))

    return [("pants", "pants", f, *LOWER, 0.0034, 8000, "pants", None), sewn("welts", "pants", welts, "pants"), hoop("belt", "waist", HIP + 0.046, HIP + 0.080, 0.1318, 0.0985, 0.0048, -0.10)]


def bare_legs(frm=0.06):
    out = []
    for s in "RL":
        a, b = np.minimum(F.HJ[s], F.AN[s]) - 0.10, np.maximum(F.HJ[s], F.AN[s]) + 0.10
        out.append(("leg" + s, "skin", lambda P, s=s: smax(F.leg(s)(P), frm - LEG[s](P)[0], 0.004), tuple(a), tuple(b), 0.0038, 1700, "leg" + s, None))
    return out


def shorts(end=0.210, wide=0.098, belted=True):
    radii = [(-0.06, 0.0560), (-0.01, 0.0780), (0.05, 0.0890), (0.14, 0.0920), (end, wide)]
    f = trousers(radii, crease=0.0, open_=0.0065, ease=0.0125)
    return [("pants", "pants", f, (-0.26, 0.58, -0.20), (0.26, 1.0, 0.20), 0.0032, 5200, "pants", None), *([waistband("waist", rib="trunk")] if belted else []), *bare_legs(end - 0.09)]


def high_socks(to=0.420, r=0.0530):
    """socks to the knee, a stripe at the top"""
    out = []
    for s in "RL":
        a = lambda P, s=s: smax(smax(F.leg(s)(P) - 0.0026, to - LEG[s](P)[0], 0.003), LEG[s](P)[0] - 0.80, 0.003)
        lo, hi = np.minimum(F.KN[s], F.AN[s]) - 0.10, np.maximum(F.KN[s], F.AN[s]) + 0.10
        out.append(("knee" + s, "sock", a, tuple(lo), tuple(hi), 0.0034, 1300, "leg" + s, None))
        b = lambda P, s=s: smax(np.abs(F.leg(s)(P) - 0.0034) - 0.0030, np.abs(LEG[s](P)[0] - to - 0.012) - 0.0140, 0.0028)
        out.append(("sockband" + s, "sock2", b, tuple(F.KN[s] - 0.13), tuple(F.KN[s] + 0.12), 0.0022, 600, "leg" + s, "leg" + s))
    return out


def sheet(fn, nu, nv, thick=0.0026):
    """a cloth given point by point (u: round, 0 to 1; w: down, 0 to 1), as thick as it is, both its sides"""
    U, W = np.meshgrid(np.arange(nu) / nu, np.linspace(0, 1, nv), indexing="ij")
    u, w = U.ravel(), W.ravel()
    P = fn(u, w)
    e = 2e-4
    du = fn(u + e, w) - fn(u - e, w)
    dw = fn(u, np.minimum(w + e, 1)) - fn(u, np.maximum(w - e, 0))
    n = np.cross(dw, du)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    out = np.sign(np.einsum("ij,ij->i", n, P * [1, 0, 1]).mean())
    n = n * out
    i, k = np.meshgrid(np.arange(nu), np.arange(nv - 1), indexing="ij")
    i, k = i.ravel(), k.ravel()
    j = (i + 1) % nu
    a, b, c, d = i * nv + k, j * nv + k, j * nv + k + 1, i * nv + k + 1
    T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    # (facing out)
    g = np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]])
    if g @ n[T[0, 0]] < 0:
        T = T[:, ::-1]
    m = len(P)
    edge = []
    for x, y in zip(range(nu), [*range(1, nu), 0]):
        p, q = x * nv + nv - 1, y * nv + nv - 1
        edge += [(p, q, q + m), (p, q + m, p + m)]
    edge = np.array(edge)
    V2 = np.concatenate([P + n * thick / 2, P - n * thick / 2])
    N2 = np.concatenate([n, -n])
    g = np.cross(V2[edge[0, 1]] - V2[edge[0, 0]], V2[edge[0, 2]] - V2[edge[0, 0]])
    if g[1] > 0:
        edge = edge[:, ::-1]
    return V2, N2, np.concatenate([T, T[:, ::-1] + m, edge]).astype(np.int64)


def skirt(hem=0.655, wide=0.255, pleats=22, deep=0.0085, tiers=1, y0=HIP + 0.070):
    """a skirt: knife pleats, or tiers of frills; it hangs from the hips and goes with the thighs"""
    top = 0.1262
    # (wider than deep; a tiered one, that begins narrow, goes out over the seat behind)
    oval = lambda k, c: 1.30 - 0.08 * ramp(0.0, 0.35, k) - (0.17 * ramp(0.0, 0.18, k) * ramp(0.15, -0.55, c) if tiers > 1 else 0)

    # (as narrow as the waist till it's out from under its band)
    low = (y0 - HIP - 0.050) / (y0 - hem)

    def radius(a, k, pleated=True):
        k = np.maximum(0, (k - low) / (1 - low))
        if tiers > 1:
            u = k * tiers
            n = np.minimum(np.floor(u - 1e-9).clip(0), tiers - 1)
            v = u - n
            return top + (wide - top) * (n + v ** 0.7 * 1.22) / tiers + 0.0075 * v * np.sin((11 + 3 * n) * a + n * 1.7) + 0.0030 * v * np.sin((23 + 5 * n) * a + 1)
        p = (a * pleats / (2 * np.pi)) % 1.0
        return top - 0.0010 + (wide - top) * k ** 0.68 + pleated * deep * (0.12 + 0.88 * ramp(0.05, 0.45, k)) * (np.where(p < 0.80, p / 0.80, (1 - p) / 0.20) - 0.5)

    seat_ = seat_at(0.0140)

    def at(u, w):
        a = u * 2 * np.pi
        r, y = radius(a, w, False), y0 - (y0 - hem) * w
        x, z = np.sin(a) * r, np.cos(a) * r / oval(w, np.cos(a)) + 0.004
        # (over the seat, wherever that comes out further)
        b, R = np.arctan2(x, z), np.hypot(x, z)
        R = smax(R, seat_(b, y) * ramp(y0, y0 - 0.024, y), 0.014) + radius(a, w) - r
        return np.column_stack([np.sin(b) * R, y, np.cos(b) * R - 0.004])

    def f(P):
        k = np.clip((y0 - P[:, 1]) / (y0 - hem), 0, 1)
        o = oval(k, P[:, 2] / np.maximum(np.hypot(P[:, 0], P[:, 2]), 1e-6))
        a = np.arctan2(P[:, 0], P[:, 2] * o)
        d = np.abs(np.hypot(P[:, 0], P[:, 2] * o) - radius(a, k)) * 0.86 - 0.0020
        return smax(d, np.maximum(hem - P[:, 1], P[:, 1] - y0), 0.002)

    def under_(P):
        """shorts on the skin, to the middle of the thighs"""
        import fit

        t = np.where(P[:, 0] > 0, LEG["R"](P)[0], LEG["L"](P)[0])
        return smax(smax(fit.clay(P) - 0.0032, t - 0.135, 0.003), P[:, 1] - (HIP - 0.030), 0.008)

    # (points where each pleat folds, not just anywhere)
    if tiers > 1:
        made = lambda: sheet(at, 150, 1 + 8 * tiers)
    else:
        cuts = np.array([0.0, 0.30, 0.60, 0.785, 0.815, 0.985])
        us = np.sort(((np.arange(pleats)[:, None] + cuts[None]) / pleats).ravel())

        def made():
            n = len(us)
            g = lambda u, w: at(np.interp(u * n, np.arange(n + 1), np.append(us, 1.0)) if np.all(u >= 0) else np.interp((u % 1.0) * n, np.arange(n + 1), np.append(us, 1.0)), w)
            return sheet(g, n, 9)

    return [("skirt", "skirt", f, (-0.34, hem - 0.03, -0.30), (0.34, 1.0, 0.30), 0.0030, made, "skirt", None),
            hoop("belt", "waist", HIP + 0.052, HIP + 0.092, 0.1268, 0.0975, 0.0055, -0.05),
            # (only what a kick shows: higher up the seat would come through the skirt as the hips bend)
            ("safety", "under", under_, (-0.22, 0.66, -0.18), (0.22, 1.0, 0.18), 0.0038, 1500, "pants", None)]


# ================================ things worn over
def scarf(body, big=False):
    """a neckerchief knotted at the throat"""
    def f(P):
        q = turned(P, (0, 1.392, -0.004), rx(0.24))
        a = np.arctan2(q[:, 0], q[:, 2])
        r = np.hypot(q[:, 0] / 1.04, q[:, 2])
        R = 0.0700 + 0.004 * np.cos(a)
        d = np.hypot((r - R), (q[:, 1] + 0.004 * np.cos(a)) / 1.25) - (0.0180 if big else 0.0145) - 0.0022 * np.sin(5 * a + q[:, 1] * 140)
        # the point hanging in front, and the knot
        z = lambda x, y: front_of(body, x, y)
        k = ball(P, (0, 1.362, 0.094), 0.0165)
        d = smin(d, k, 0.010)
        for s, l, w in ((1, 0.080, 0.30), (-1, 0.064, 0.36)):
            t = turned(P, (s * 0.004, 1.356, 0.096), rz(s * w) @ rx(0.10))
            tri = np.maximum(np.abs(t[:, 0]) - 0.006 - 0.36 * np.clip(-t[:, 1], 0, l), np.maximum(t[:, 1], -t[:, 1] - l))
            d = smin(d, smax(tri, np.abs(t[:, 2]) - 0.0040, 0.003), 0.004)
        return d

    return ("scarf", "scarf", f, (-0.13, 1.24, -0.12), (0.13, 1.45, 0.16), 0.0022, 2000, "chest", None)


def seg2(q, a, b):
    """how far a point (x, y) is from a line between two others"""
    v = b - a
    t = np.clip(((q - a) @ v) / (v @ v), 0, 1)
    return np.linalg.norm(q - a - t[:, None] * v, axis=1)


def red_scarf(body, collar):
    """a schoolchild's red scarf: folded round under the collar, knotted at the chest, its two points hanging down"""
    dressed = lambda P: np.minimum(body(P), collar(P) + 0.004)
    knot = V(0, 1.322)
    tails = [(knot + V(s * 0.003, 0), knot + V(s * x, -y), k) for s, x, y, k in ((1, 0.052, 0.196, 1.0), (-1, 0.040, 0.166, 1.08))]
    wide = lambda t: np.interp(t, [0, 0.10, 0.45, 0.72, 0.90, 1.0], [0.0075, 0.0125, 0.0250, 0.0265, 0.0130, 0.0])

    def f(P):
        s = dressed(P)
        front = P[:, 2] < 0.02
        # round the neck, low on the collar, and down each side of the front to the knot
        q = turned(P, (0, 1.392, -0.006), rx(0.42))
        a = np.arctan2(q[:, 0], q[:, 2])
        r = np.hypot(q[:, 0] / 1.03, q[:, 2])
        band = np.hypot(r - 0.0815 - 0.004 * np.cos(a), (q[:, 1] - 0.002) / 2.1) - 0.0085 - 0.0014 * np.sin(q[:, 1] * 420 + a)
        X = mirror(P)
        lap = smax(np.maximum(s - 0.0085 - 0.0012 * np.sin(P[:, 1] * 380 + X[:, 0] * 260), -s - 0.004), seg2(X[:, :2], V(0.066, 1.383), knot + V(0.002, 0.006)) - 0.0165, 0.003)
        lap = np.where(front, 1.0, lap)
        d = smin(band, lap, 0.008)
        z = front_of(dressed, 0, knot[1])
        d = smin(d, ell(P, (0, knot[1], z + 0.0080), (0.0165, 0.0185, 0.0125)), 0.005)
        for i, (A, B, k) in enumerate(tails):
            v = B - A
            t = ((P[:, :2] - A) @ v) / (v @ v)
            n = ((P[:, 0] - A[0]) * v[1] - (P[:, 1] - A[1]) * v[0]) / np.hypot(*v)
            flat = np.maximum(np.abs(n) - wide(np.clip(t, 0, 1)) * k, np.maximum(-t, t - 1) * np.hypot(*v)) * 0.86
            up = 0.0060 + 0.0034 * i + 0.0016 * np.sin(n * 330 + 1.3 * i) + 0.006 * np.clip(t, 0, 1) ** 2
            tail = smax(np.maximum(s - up, -(s - up + 0.0056)), flat, 0.0022)
            d = smin(d, np.where(front, 1.0, tail), 0.003)
        return d

    return ("scarf", "scarf", f, (-0.14, 1.09, -0.14), (0.14, 1.48, 0.24), 0.0021, 2600, "top", None)


def lei():
    """a garland of flowers"""
    rng = np.random.default_rng(3)
    c = []
    body = lambda P: trunk(P, 0.016)
    for i, k in enumerate(np.linspace(0, 1, 22)[:-1]):
        a = k * 2 * np.pi
        f = np.cos(a)
        x = 0.098 * np.sin(a) * (1 - 0.10 * max(0, f))
        if f > 0.12:
            y = 1.372 - 0.142 * f ** 1.1
            p = V(x, y, front_of(body, x, y, -0.06) + 0.011)
        else:
            z = 0.010 + 0.070 * f
            ys = np.linspace(1.46, 1.30, 500)
            d = body(np.column_stack([np.full(500, x), ys, np.full(500, z)]))
            p = V(x, ys[np.argmax(d < 0)] + 0.008, z)
        c.append((p, rng.uniform(0, 2 * np.pi), i % 3))

    def make(which):
        def f(P):
            d = np.full(len(P), 1e9)
            for p, a, k in c:
                if k != which:
                    continue
                n = V(p[0], (0.9 if p[2] < 0.06 else (p[1] - 1.42) * 0.3 + 0.03), p[2] + 0.02)
                n /= np.linalg.norm(n)
                x = np.cross(V(0, 1, 0), n); x /= np.linalg.norm(x)
                y = np.cross(n, x)
                q = P - p
                u, v, w = q @ x, q @ y, q @ n
                th = np.arctan2(v, u) + a
                r = np.hypot(u, v)
                R = 0.0215 * (0.70 + 0.30 * np.abs(np.cos(2.5 * th)))
                e = np.stack([r - R + 0.004, np.abs(w - 0.010 * (r / 0.02) ** 2 * 0.6) - 0.0035], 1)
                e = np.linalg.norm(np.maximum(e, 0), axis=1) + np.minimum(e.max(1), 0) - 0.0040
                d = np.minimum(d, smin(e * 0.85, ball(np.column_stack([u, v, w]), (0, 0, 0.003), 0.0062), 0.002))
            return d

        return f

    return [(f"lei{k}", s, make(k), (-0.16, 1.17, -0.15), (0.16, 1.42, 0.2), 0.0022, 2400, "top", None) for k, s in enumerate(("flower", "flower2", "flower3"))]


def sash(body, slot="sash", out=0.0):
    """a sash tied round the waist, its ends hanging at one side, over what's there (out: how much further off than the jacket they begin)"""
    c = V(0.116, 0.958, 0.062)
    on_ = lambda P: np.minimum(body(P), seat(P, 0.013))

    def f(P):
        a = np.arctan2(P[:, 0], P[:, 2])
        d = belt(P, 0.932, 0.990, 0.1385, 0.1035, 0.0085, flare=-0.10) - 0.0018 * np.sin(P[:, 1] * 420 + 2 * np.sin(2 * a))
        # the knot
        q = turned(P, c, ry(1.05))
        k = ell(q, (0, 0, 0.002), (0.0230, 0.0250, 0.0150)) - 0.0012 * np.sin(q[:, 1] * 300 + 2 * np.sin(q[:, 0] * 90))
        return smin(d, k, 0.006)

    def ends():
        parts = []
        for a0, l, wide, turn, lift in ((1.02, 0.275, 0.044, 0.05, 0.0), (1.22, 0.215, 0.044, -0.06, 0.0045)):
            w, u = np.meshgrid(np.linspace(0, 1, 15), np.linspace(-0.5, 0.5, 7), indexing="ij")
            a = a0 + turn * w + u * wide * (0.55 + 0.45 * ramp(0.0, 0.25, w)) / 0.150
            y = 0.950 - l * w - 0.010 * u * ramp(0.8, 1.0, w)
            G = round_of(on_, a, y)
            # (hanging: once out over the hip it doesn't come in again)
            r = np.maximum.accumulate(np.hypot(G[..., 0], G[..., 2] + 0.004), axis=0) + out + lift + 0.0070 + 0.0024 * np.cos(u * 15) * (1 - 0.6 * w) + 0.0015 * np.sin(8 * w + 4 * u)
            way = np.stack([np.sin(a), np.zeros(a.shape), np.cos(a)], 2)
            G = V(0, 0, -0.004) + way * r[..., None] + np.stack([np.zeros(a.shape), y, np.zeros(a.shape)], 2)
            parts.append(T.shell(G, way, 0.0, 0.0024, lined=True))
        return T.joined(*parts)

    return [("sash", slot, f, (-0.21, 0.90, -0.17), (0.23, 1.02, 0.20), 0.0024, 1900, "sash", None), sewn("sashends", slot, ends, "sash")]


def apron(body):
    """a waiter's apron, from the waist to the knee, round the front"""
    top, low = 0.950, 0.520
    # (over the hips)
    wide = lambda w: [np.interp(w, [0, 0.058, 0.115, 0.19, 0.30, 0.55, 1.0], r) for r in ([0.1305, 0.1325, 0.1620, 0.1780, 0.1830, 0.1870, 0.1960], [0.1010, 0.1022, 0.1140, 0.1220, 0.1280, 0.1380, 0.1560])]

    def at(u, w):
        # (down the outside and up the inside is `sheet`'s; round the front only: the back is drawn in)
        a = (u - 0.5) * 2 * 1.42
        rx_, rz_ = wide(w)
        k = 1 + 0.030 * w * np.sin(9 * a)
        return np.column_stack([np.sin(a) * rx_ * k, top - (top - low) * w + 0.06 * w * np.abs(a) ** 2 * 0.25, np.cos(a) * rz_ * k])

    def made():
        nu, nv = 44, 12
        U, W = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
        u, w = U.ravel(), W.ravel()
        P = at(u, w)
        e = 1e-3
        n = np.cross(at(u, np.minimum(w + e, 1)) - at(u, np.maximum(w - e, 0)), at(np.minimum(u + e, 1), w) - at(np.maximum(u - e, 0), w))
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        n *= np.sign((n * P * [1, 0, 1]).sum(1).mean())
        i, k = [x.ravel() for x in np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing="ij")]
        a, b, c, d = i * nv + k, (i + 1) * nv + k, (i + 1) * nv + k + 1, i * nv + k + 1
        T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        if np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]]) @ n[T[0, 0]] < 0:
            T = T[:, ::-1]
        m = len(P)
        return np.concatenate([P + n * 0.0014, P - n * 0.0014]), np.concatenate([n, -n]), np.concatenate([T, T[:, ::-1] + m]).astype(np.int64)

    def f(P):
        w = np.clip((top - P[:, 1]) / (top - low), 0, 1)
        rx_, rz_ = wide(w)
        d = np.abs(np.hypot(P[:, 0] / rx_, P[:, 2] / rz_) - 1) * rz_ - 0.0020
        return np.maximum(np.maximum(d, np.maximum(low - P[:, 1], P[:, 1] - top)), -P[:, 2])

    return [("apron", "apron", f, (-0.26, 0.47, -0.05), (0.26, 0.98, 0.26), 0.0032, made, "skirt", None), hoop("apronband", "apron2", 0.926, 0.964, 0.1390, 0.1072, 0.0064, -0.05)]
