"""Shoes, made of the pieces a real one is made of: an upper drawn over a last (a surface that's known everywhere, so what's sewn on it has
true edges and its own stitches), a sole with its walls and its tread, laces that go through from side to side. All in the foot's own frame:
the ankle at the origin, the floor at -ANKLE_Y, toes to +z; the right foot (its inner side towards -x). Tables in mm."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import ConvexHull
import figure as F
import tailor as T
from clay import V
from cloth import ramp
from figure import ANKLE_Y

MM = 0.001


def spring(z):
    """the toe lifts off the floor a little (mm)"""
    return 8.0 * np.clip((z - 95.0) / 75.0, 0, 1) ** 2


# ---------- the person's own foot, for what has to go round it
_feet = {}


def foot():
    """the edges of the person's foot and shin, in the shoe's frame (mm)"""
    if F.WHO not in _feet:
        import head
        import human
        import rig

        w = head.person(F.WHO)["w"]
        at, R = rig.REST["footR"]
        q = (w - at - R @ V(0, 0, F.SHOE_Z)) @ R * 1000
        near = (np.abs(q[:, 0]) < 85) & (np.abs(q[:, 2]) < 190) & (q[:, 1] < 240)
        e = np.array([(a, b) for f in human.BODY for a, b in zip(f, np.roll(f, -1)) if near[a] and near[b]])
        _feet[F.WHO] = q[np.unique(np.sort(e, 1), axis=0)]
    return _feet[F.WHO]


def slice_(axis, at):
    """where a plane cuts them: the other two axes, as points"""
    e = foot()
    a, b = e[:, 0, axis] - at, e[:, 1, axis] - at
    k = a * b < 0
    f = (a[k] / (a[k] - b[k]))[:, None]
    return np.delete(e[k, 0] * (1 - f) + e[k, 1] * f, axis, 1)


def instep(z):
    """how high the top of the foot is over the floor there"""
    q = slice_(2, z)
    return q[np.abs(q[:, 0] + 5) < 14][:, 1].max() + ANKLE_Y * 1000


def clear(x, y, z, room):
    """a place on a shoe's opening, moved out if it would touch the foot or the leg there"""
    h = y - ANKLE_Y * 1000
    if z < -46:
        # (behind the heel)
        q = slice_(1, h)
        q = q[(np.abs(q[:, 0] - x) < 11) & (q[:, 1] < 0)]
        return (x, y, min(z, q[:, 1].min() - room)) if len(q) else (x, y, z)
    q = slice_(2, z)
    q = q[np.abs(q[:, 1] - h) < 9]
    if not len(q):
        return x, y, z
    return (max(x, q[:, 0].max() + room) if x > -5 else min(x, q[:, 0].min() - room)), y, z


# ---------- the last
# round the foot from the heel, along its outer side, round the toes and back along the inner side: where the upper meets the sole (x, z)
ROUND = [(-6, -76), (8, -73.5), (20, -64), (27, -48), (30, -28), (31, -5), (34, 20), (39, 50), (42, 78), (40.5, 100), (34, 122), (22, 142), (6, 157), (-12, 165.5),
         (-28, 162), (-41, 148), (-48.5, 128), (-51.5, 105), (-50, 82), (-46, 60), (-41.5, 35), (-40, 10), (-40, -15), (-39.5, -38), (-35, -57), (-25, -70), (-15, -75)]
TIP = 13


class Last:
    """a shoe's upper: `u` goes round it (a number for each of ROUND's places), `v` up from the sole (0) to where it ends (1): along its ridge
    over the toes, and round its opening"""

    def __init__(self, ends, low, slim=1.0, point=0.0, bulge=3.0, full=(0.92, 0.84), room=4.0):
        """ends: at some of those places (u), (x, y over the floor, z) where it ends, how arched it is there (1: over the toes, 0: an upright wall)
        and whether that's on the ridge; low: how high over the floor it begins (of z); slim, point: how much narrower, and longer at the toe"""
        B = np.array(ROUND, dtype=float)
        k = np.clip((B[:, 1] - 95) / 70, 0, 1) ** 2
        B[:, 0] = (B[:, 0] + 6) * slim * (1 - 0.014 * point * k) - 6
        B[:, 1] += point * k
        E, arch, ridge, place = [], [], [], []
        for u, (x, y, z), a, r, *held in ends:
            if held:
                pass
            elif a >= 0.3 and 20 < z < 84:
                y = np.clip(instep(z) + room + 3.5, y, y + 12)
            elif a < 0.3:
                x, y, z = clear(x, y, z, room)
            E.append((x, y, z + (point * 0.8 * np.clip((z - 95) / 55, 0, 1) ** 2)))
            arch.append(a)
            ridge.append(r)
            place.append(u)
        n = self.n = len(B)
        i = np.arange(-4, n + 5)
        self.B = CubicSpline(i, B[i % n])
        E, arch, ridge, place = (np.array(q, dtype=float) for q in (E, arch, ridge, place))
        # (over the toes both sides end on one line)
        q = E[(ridge == 1)]
        q = q[np.argsort(q[:, 2])]
        q = q[np.r_[True, np.diff(q[:, 2]) > 0.3]]
        line = PchipInterpolator(q[:, 2], q[:, :2])
        wide = np.concatenate([place - n, place, place + n])
        e, self.k, self.r = (PchipInterpolator(wide, np.concatenate([x] * 3)) for x in (E, arch, ridge))
        lo, hi = q[0, 2], q[-1, 2]

        def ends_(u):
            p, r = e(u), self.r(u)[..., None]
            z = np.clip(p[..., 2], lo, hi)
            # (a hair over it, so that nothing shows between them)
            past = np.clip((np.mod(u, n) - TIP) / 0.5, -1, 1)[..., None] * np.array([0.5, 0.0])
            return np.concatenate([p[..., :2] * (1 - r) + (line(z) + past) * r, p[..., 2:]], -1)

        self.E = ends_
        self.slope = lambda z: line(np.clip(z, lo, hi), 1)[..., 1]
        self.low, self.bulge, self.full = low, bulge, full

    def outline(self, u):
        """where it meets the sole, and which way is out"""
        b, d = self.B(np.mod(u, self.n)), self.B(np.mod(u, self.n), 1)
        o = np.stack([d[..., 1], -d[..., 0]], -1)
        return b, o / np.linalg.norm(o, axis=-1, keepdims=True)

    def at(self, u, v):
        b, o = self.outline(u)
        u = np.mod(u, self.n)
        e, k = self.E(u), self.k(u)
        th = v * np.pi / 2
        h = k * (1 - np.maximum(np.cos(th), 0) ** self.full[0]) + (1 - k) * (0.15 * v + 0.85 * v * v)
        g = k * np.maximum(np.sin(th), 0) ** self.full[1] + (1 - k) * v
        out = (1 - k) * self.bulge * np.sin(np.pi * v)
        y0 = self.low(b[..., 1])
        return np.stack([b[..., 0] + (e[..., 0] - b[..., 0]) * h + o[..., 0] * out, y0 + (e[..., 1] - y0) * g - ANKLE_Y * 1000, b[..., 1] + (e[..., 2] - b[..., 1]) * h + o[..., 1] * out], -1) * MM

    def grid(self, u, v):
        """its points at these places, and which way it faces there"""
        u, v = np.broadcast_arrays(np.asarray(u, dtype=float), np.asarray(v, dtype=float))
        P = self.at(u, v)
        N = np.cross(self.at(u, np.minimum(1, v + 0.004)) - self.at(u, np.maximum(0, v - 0.004)), self.at(u + 0.02, v) - self.at(u - 0.02, v))
        N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-12)
        # (along the ridge both sides meet: there it faces neither)
        top = (self.r(np.mod(u, self.n)) * ramp(0.80, 1.0, v))[..., None]
        m = np.stack([np.zeros(u.shape), np.ones(u.shape), -self.slope(P[..., 2] * 1000)], -1)
        N = N * (1 - top) + m / np.linalg.norm(m, axis=-1, keepdims=True) * top
        return P, N / np.linalg.norm(N, axis=-1, keepdims=True)

    def sheet(self, u, v, lift, thick=1.4, **k):
        """a piece of leather on it. u, v: (along, across) each"""
        return T.shell(*self.grid(u, v), np.asarray(lift) * MM, thick * MM, **k)

    def whole(self, n=64, m=9):
        """the upper itself, all round (its edges are under something: the sole, a binding)"""
        u = np.interp(np.linspace(0, 1, n + 1)[:-1], self.even(), np.linspace(0, self.n, 541))[:, None]
        G, N = self.grid(u, np.linspace(0, 1, m) ** 0.9)
        i, j = [q.ravel() for q in np.meshgrid(np.arange(n), np.arange(m - 1), indexing="ij")]
        k = (i + 1) % n
        q = np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1)
        return T.whole(G.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))

    def lining(self, a, b, n=25, low=0.55, deep=1.6):
        """the inner side of its walls, as far down as you see into it (a, b: between which places)"""
        u = np.linspace(a, b, n)[:, None]
        G, N = self.grid(u, np.linspace(0.985, low, 3))
        v, m, t = faces(G - N * deep * MM, False, 1)
        return T.whole(v, -N.reshape(-1, 3), t)

    def plug(self, v=0.62, zs=(-62, -45, -25, -5, 12)):
        """what's seen down inside, round the ankle: a floor of it in the dark"""
        u = np.linspace(0, TIP, 300)
        w = np.linspace(self.n, TIP, 300)
        a, b = self.grid(u, np.full(300, v))[0], self.grid(w, np.full(300, v))[0]
        rows = []
        for z in zs:
            p, q = (x[np.argmin(np.abs(x[:, 2] * 1000 - z))] for x in (a, b))
            rows.append(p + (q - p) * np.linspace(0, 1, 4)[:, None])
        return facing(np.array(rows), V(0, 1, 0))

    def even(self):
        """how far round each of 541 even steps of u is, closer together at the toes and the heel where it turns"""
        b = self.B(np.linspace(0, self.n, 541))
        d = np.diff(b, axis=0)
        s = np.linalg.norm(d, axis=1)
        a = np.unwrap(np.arctan2(d[:, 0], d[:, 1]))
        s = s + 22 * np.abs(np.diff(a, append=a[-1:]))
        return np.r_[0, np.cumsum(s)] / s.sum()

    def solid(self, cut=None):
        """the inside of it as a distance, for what it hides and shades. cut: how high over the floor it's open from, of z"""
        from field import Field

        v, n, t = self.whole(80, 11)
        f = Field(v, n, t, 0.0025, 0.02, gap=0.0015)
        e = np.array(sorted((z, y) for (x, y, z), r in zip(self.E(np.arange(self.n)), self.r(np.arange(self.n))) if r < 0.5))
        top = cut or (lambda z: np.interp(z, e[:, 0], e[:, 1]))
        open_ = e[:, 0].max()

        def inside(P, more=0.0):
            return np.maximum(f(P) - more, np.where(P[:, 2] * 1000 < open_, P[:, 1] + ANKLE_Y - top(P[:, 2] * 1000) * MM, -1))

        # (what it hides of the foot: whatever's in it, and what would come through its side)
        inside.hides = lambda P: inside(P, 0.013) + 0.002 * (P[:, 2] * 1000 < open_)
        return inside


def faces(G, closed, up=1):
    """a grid's points (its first way round the foot, its second up or down) as a surface"""
    a = np.roll(G, -1, 0) - np.roll(G, 1, 0) if closed else np.gradient(G, axis=0)
    N = np.cross(np.gradient(G, axis=1), a) * up
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
    n, m = G.shape[:2]
    i, j = [q.ravel() for q in np.meshgrid(np.arange(n if closed else n - 1), np.arange(m - 1), indexing="ij")]
    k = (i + 1) % n
    q = np.stack([i * m + j, k * m + j, k * m + j + 1, i * m + j + 1], 1)
    return T.whole(G.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))


def rim(last, rows, n=60, spans=None):
    """a sole's wall, all round or part of the way: rows of (how far out, how high over the floor), numbers or of z"""
    if spans is None:
        u = np.interp(np.linspace(0, 1, n + 1)[:-1], last.even(), np.linspace(0, last.n, 541))
    else:
        u = np.linspace(*spans, n)
    b, o = last.outline(u)
    z = b[:, 1]
    G = []
    for d, y in rows:
        d, y = (q(z) if callable(q) else np.full(len(z), float(q)) for q in (d, y))
        G.append(np.stack([b[:, 0] + o[:, 0] * d, y + spring(z) - ANKLE_Y * 1000, z + o[:, 1] * d], 1))
    return np.stack(G, 1) * MM, u


def under(last, inset, ys, zs, across=5, way=-1):
    """a sole seen from below (way 1: what the foot stands on, from above): a row of points from side to side at each z, so high over the floor"""
    u = np.linspace(0, TIP, 300)
    w = np.linspace(last.n, TIP, 300)
    bo, oo = last.outline(u)
    bi, oi = last.outline(w)
    bo, bi = bo + oo * inset, bi + oi * inset
    zs = np.clip(zs, max(bo[0, 1], bi[0, 1]) + 0.3, min(bo[-1, 1], bi[-1, 1]) - 0.3)
    a, b = (np.interp(zs, np.maximum.accumulate(q[:, 1]), q[:, 0]) for q in (bi, bo))
    x = a[:, None] + (b - a)[:, None] * np.linspace(0, 1, across)
    G = np.stack([x, np.broadcast_to((np.asarray(ys) + spring(zs))[:, None] - ANKLE_Y * 1000, x.shape), np.broadcast_to(zs[:, None], x.shape)], -1) * MM
    v, n, t = faces(G, False)
    return T.whole(v, np.where(n[:, 1:2] * way < 0, -n, n), t)


def mid(a, b, w):
    return a * (1 - w) + b * w


def lace(pts, r=1.8, sides=5, every=7.5):
    return T.tube(np.array(pts), r * MM, None, sides, every * MM)


def bow(K, up, size=1.0, r=1.7):
    """a tied bow lying on the shoe: two loops and two ends, and the knot"""
    from locks import curve

    f = V(0, -up[2], up[1])  # (forward, down the instep)
    out = [lace([K - V(0.0045, 0, 0), K, K + V(0.0045, 0, 0)], 3.1)]
    for s in (1, -1):
        p = lambda x, h, a: K + (V(s * x, 0, 0) + up * h + f * a) * MM * size
        out.append(lace(curve([p(0, 0, 0), p(11, 4.5, 5), p(23, 2.5, 10), p(31, -4.0, 15), p(28, -7.0, 20), p(17, -2.5, 15), p(6, 1.0, 6), p(0, 0, 1)], 5), r))
        out.append(lace(curve([p(0, 0, 1), p(6, 1.0, 9), p(13, -1.0, 21), p(19, -5.0, 32)], 5), r))
    return out


# ---------- a trainer
_TOES = [(9.15, (-5.3, 62.5, 95), 1, 1), (10, (-7.5, 55.5, 119), 1, 1), (11, (-9.5, 52, 136), 1, 1), (12, (-11, 49.5, 146), 1, 1), (13, (-12, 48.5, 149), 1, 1), (14, (-11.5, 49.0, 147.5), 1, 1), (15, (-10.2, 51, 140), 1, 1),
         (16, (-8.5, 53.7, 127), 1, 1), (17, (-6.2, 58.8, 106), 1, 1), (17.45, (-5.3, 62.5, 95), 1, 1)]
_T = [(0, (-6, 93, -69.5), 0, 0), (1, (1.5, 92, -67.5), 0, 0), (2, (13, 88, -60), 0, 0), (3, (22.5, 81.5, -46), 0, 0), (4, (28, 76.5, -27), 0, 0), (5, (28.5, 79, -5), 0.04, 0), (6, (19, 93, 17), 0.38, 0),
      (7, (10.5, 84, 51), 0.82, 0), (8, (7.5, 71.5, 77), 1, 0), (8.75, (5.0, 65, 90), 1, 0), *_TOES, (17.85, (-15, 65, 89.5), 1, 0), (18.3, (-16.5, 70, 79), 1, 0), (19, (-19.5, 79, 62), 0.86, 0), (20, (-25, 91, 32), 0.55, 0),
      (21, (-32, 90, 9), 0.18, 0), (22, (-37, 80, -12), 0, 0), (23, (-37.5, 77, -35), 0, 0), (24, (-30, 83, -54), 0, 0), (25, (-19, 90, -65), 0, 0), (26, (-12, 92.5, -69), 0, 0)]
_lasts = {}


def shin_(western, top, ease=8.0):
    """a boot's shaft: its middle, and how wide and deep it is at a height over the ankle (mm). ease: how much room there is in it"""
    if western:
        # (round trousers tucked into it)
        return lambda y: [np.interp(y, [-20, 0, 30, 60, 100, 140, 180], q) for q in ((-4, -4, -3, -3.5, -4.5, -5.2, -6), (-4, -8, -16, -23, -30, -34.5, -37), (37, 38, 39, 41, 46, 52, 58), (56, 52, 49, 47, 51, 56, 62))]
    q = np.array([np.r_[(s.min(0) + s.max(0)) / 2, (s.max(0) - s.min(0)) / 2] for s in (slice_(1, h) for h in (14.0, 30.0, 48.0, 66.0, 84.0))])

    def at(y):
        x, z, a, b = [np.interp(y, [14, 30, 48, 66, 84], q[:, i]) for i in range(4)]
        k = ramp(14, top, y)
        return x, z, a + ease + 0.25 * ease * k, b + ease + 0.3 * ease * k

    return at


def _over(shin):
    """a boot's foot: over the toes as a shoe's, up the instep to a point on the shaft, and its edge round that down to the sides and up at the heel"""
    def on(deg, y):
        x, z, a, b = shin(y - ANKLE_Y * 1000)
        th = np.radians(deg)
        return float(x + np.sin(th) * (a + 1.0)), y, float(z + np.cos(th) * (b + 1.0))

    front = on(0, 106)
    rise = [(u, (-4.2 - 0.3 * i, y, z), 1, 1) for i, (u, y, z) in enumerate(((7.75, 97, front[2] + 9), (8.05, 86, front[2] + 24), (8.4, 75.5, 77)))]
    half = [(7.45, 0, 106, 1, 1), (7.0, 14, 103, 0.9, 0), (6.4, 38, 96, 0.72, 0), (5.7, 66, 90, 0.45, 0), (4.6, 96, 86, 0.15, 0), (3.2, 126, 87, 0, 0), (1.6, 156, 92, 0, 0)]
    out = [(0, on(180, 95), 0, 0, 1)]
    for u, d, y, a, r in reversed(half):
        out.append((u, on(d, y), a, r, 1))
    toes = [(9, (-5.5, 63, 98), 1, 1), (10, (-7.5, 54.5, 119), 1, 1), (11, (-9.5, 48.5, 136), 1, 1), (12, (-11, 45, 147), 1, 1), (13, (-12, 43.5, 151), 1, 1), (14, (-11.6, 44.0, 149), 1, 1), (15, (-10.2, 47.2, 140), 1, 1),
            (16, (-8.5, 51.6, 127), 1, 1), (17, (-6.2, 60, 106), 1, 1)]
    back = lambda u: 26.1 - (u - 0.0) * 0.98
    out += [(*q, 1) for q in rise] + toes + [(round(back(u), 3), e, a, r, 1) for u, e, a, r in reversed(rise)]
    for u, d, y, a, r in half:
        out.append((round(back(u), 3), on(-d, y), a, r, 1))
    return out


def last(kind):
    """the last of each kind of shoe for this person"""
    k = (F.WHO, kind)
    if k not in _lasts:
        _lasts[k] = dict(
            trainer=lambda: Last(_T, lambda z: np.interp(z, [-76, -30, 20, 110, 166], [31, 29, 25, 24, 30])),
            oxford=lambda: Last(_O, lambda z: 12.5 + spring(z), 0.98, 4.0, 2.4, (0.96, 0.90), 3.0),
            slipper=lambda: Last(_S, lambda z: 10.5 + spring(z), 1.0, 0.0, 1.5, (0.94, 0.86), 3.0),
            boot=lambda: Last(_over(shin_(False, 75)), lambda z: 13.0 + spring(z), 1.0, 2.0, 2.0, (0.95, 0.90), 3.0),
            slim=lambda: Last(_over(shin_(False, 75, 2.5)), lambda z: 13.0 + spring(z), 1.0, 2.0, 2.0, (0.95, 0.90), 3.0),
            western=lambda: Last(_over(shin_(True, 170)), lambda z: 13.0 + spring(z), 0.98, 13.0, 2.0, (0.95, 0.95), 3.0),
        )[kind]()
    return _lasts[k]


def t_upper():
    return last("trainer").whole()


def t_toe():
    """a guard round the toes, higher in the middle"""
    u = np.linspace(8.7, 17.5, 27)[:, None]
    x = (u - TIP) / 4.5
    return last("trainer").sheet(u, 0.01 + np.linspace(0.0, 1, 5) * (0.50 - 0.38 * np.abs(x) ** 2.4), 1.1, rows=1, slim=True)


def t_heel():
    u = np.linspace(-1, 1, 21)[:, None]
    v = np.linspace(0, 0.66, 5)
    return last("trainer").sheet(u * (5.0 - 2.6 * v) + 0.0, v * (1 - 0.10 * np.abs(u)), 1.1, rows=1, slim=True)


def t_stays():
    """the panels the laces go through"""
    v = 1 - np.linspace(0, 1, 4) * 0.24
    return T.joined(*[last("trainer").sheet(np.linspace(a, b, 12)[:, None], v, (0.6, 1.2, 1.2, 1.0), rows=1, slim=True) for a, b in ((6.0, 9.08), (17.52, 20.35))])


def t_stripes():
    """two slanting stripes on each side"""
    L, out = last("trainer"), []
    v = np.linspace(0.10, 0.74, 7)
    for a, s in ((6.55, -1), (19.35, 1)):
        for k in (0, 1):
            u = a + s * (k * 0.46 - 0.70 * (v - 0.1)[None] + np.linspace(-0.125, 0.125, 2)[:, None])
            out.append(L.sheet(u, np.broadcast_to(v, u.shape), 0.9, 1.0, slim=True))
    return T.joined(*out)


def t_collar():
    """padded, all round the ankle"""
    L = last("trainer")
    u = np.linspace(5.95, 20.4 - L.n, 35)
    P, N = L.grid(u, np.full(35, 0.985))
    # (a roll a little taller than it's thick)
    th = np.arange(7) / 7 * 2 * np.pi
    up = np.gradient(P, axis=0)
    up /= np.linalg.norm(up, axis=1, keepdims=True)
    w = np.cross(N, up)
    w *= np.sign(w[:, 1:2])
    k = ramp(0, 3, np.minimum(np.arange(35), np.arange(35)[::-1]))[:, None, None] * 0.45 + 0.55
    G = P[:, None] - N[:, None] * 0.0024 + k * (N[:, None] * np.cos(th)[None, :, None] * 0.0040 + w[:, None] * np.sin(th)[None, :, None] * 0.0058)
    return sheet_round(G, P - N * 0.0024)


def sheet_round(G, axis):
    """a tube given ring by ring; axis: the middle of each"""
    N = np.cross(np.gradient(G, axis=0), np.roll(G, -1, 1) - np.roll(G, 1, 1))
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
    N *= np.sign((N * (G - axis[:, None])).sum(2, keepdims=True) + 1e-12)
    n, m = G.shape[:2]
    i, j = [q.ravel() for q in np.meshgrid(np.arange(n - 1), np.arange(m), indexing="ij")]
    k = (j + 1) % m
    q = np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + k, i * m + k], 1)
    return T.whole(G.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))


def t_lining():
    """what's seen inside: down from the collar"""
    L = last("trainer")
    return T.joined(L.lining(5.9, 20.5 - L.n, 25, 0.60, 4.5), L.plug())


def t_tongue():
    """under the laces, and up out of the shoe in front of the shin"""
    top = lambda z: max(float(instep(z)) + 6.0, np.interp(z, [41, 54, 68, 82, 100], [93, 84, 76, 68, 60]) - 1.0)
    shin = slice_(1, 110 - ANKLE_Y * 1000)[:, 1].max()
    P = [(-5.3, top(97), 97), (-5.0, top(84), 84), (-4.7, top(70), 70), (-4.4, top(57), 57), (-4.2, top(45), 45), (-4, 101, max(shin + 10, 34)), (-4, 108, max(shin + 8.5, 30)), (-4, 115, max(shin + 10, 30.5))]
    from locks import curve

    c = T.evenly(np.array(curve([V(x, y - ANKLE_Y * 1000, z) * MM for x, y, z in P], 6)), 12)
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    up = np.cross(V(1, 0, 0), d) * -1
    up *= np.sign(up[:, 1:2] + 0.3 * up[:, 2:3])
    w = np.linspace(-1, 1, 6)
    half = np.interp(np.linspace(0, 1, 12), [0, 0.5, 0.9, 1.0], [0.0120, 0.0175, 0.0205, 0.0165])[:, None]
    X = half * w
    G = c[:, None] + X[..., None] * V(1, 0, 0) - up[:, None] * (11.0 * X**2)[..., None]
    N = up[:, None] + V(1, 0, 0) * (22 * X)[..., None]
    N /= np.linalg.norm(N, axis=2, keepdims=True)
    return T.shell(G, N, 0.0010, 0.0034, lined=True, slim=True)


def rows_(L, outer, inner, v):
    """the holes the laces go through: points on both sides, and the way up between them"""
    a, na = L.grid(np.asarray(outer), v)
    b, nb = L.grid(np.asarray(inner), v)
    up = na + nb
    up[:, 0] = 0
    return a + na * 0.0024, b + nb * 0.0024, up / np.linalg.norm(up, axis=1, keepdims=True)


def t_laces():
    a, b, up = rows_(last("trainer"), np.linspace(8.62, 6.35, 5), np.linspace(17.98, 20.05, 5), 0.90)
    out = [lace([a[0], mid(a[0], b[0], 0.5) + up[0] * 0.0016, b[0]])]
    for q in range(4):
        m = (up[q] + up[q + 1]) / 2
        over = [mid(a[q], b[q + 1], w) + m * h for w, h in ((0, -0.001), (0.15, 0.0014), (0.5, 0.0040), (0.85, 0.0014), (1, -0.001))]
        below = [mid(b[q], a[q + 1], w) + m * h for w, h in ((0, -0.001), (0.15, 0.0012), (0.5, 0.0012), (0.85, 0.0012), (1, -0.001))]
        out += [lace(over), lace(below)]
    return T.joined(*out, *bow(mid(a[4], b[4], 0.5) + up[4] * 0.0040, up[4]))


def t_sole():
    """the midsole: a lip round the upper, a groove along its wall, wider at the floor behind"""
    lip = lambda z: np.interp(z, [-76, -30, 20, 110, 150, 166], [33.5, 31, 27, 25, 28, 33])
    wide = lambda z: np.interp(z, [-76, -40, 20, 100, 166], [6.4, 6.0, 4.6, 5.0, 5.4])
    g = lambda z: np.interp(z, [-76, -20, 60, 166], [19.0, 18.0, 14.5, 14.5])
    G, _ = rim(last("trainer"), [(-3.0, lambda z: lip(z) - 2.4), (0.3, lip), (2.6, lambda z: lip(z) - 0.5), (4.2, lambda z: lip(z) - 2.4), (lambda z: wide(z) - 0.9, lambda z: g(z) + 2.4), (lambda z: wide(z) - 1.0, lambda z: g(z) + 1.0),
                                 (lambda z: wide(z) - 2.2, g), (lambda z: wide(z) - 0.8, lambda z: g(z) - 1.0), (wide, 9.0), (lambda z: wide(z) - 0.2, 6.0), (lambda z: wide(z) - 1.8, 4.8)], 50)
    return faces(G, True, -1)


def t_tread():
    L = last("trainer")
    G, _ = rim(L, [(3.2, 5.0), (4.9, 4.9), (5.2, 3.0), (4.6, 0.4), (0.0, 0.0)], 50)
    zs = np.linspace(-77, 167, 52)
    # (bars across it, with grooves between)
    return T.joined(faces(G, True, -1), under(L, 1.2, np.where(np.arange(52) % 4 < 2, 0.0, 2.4), zs, 4))


TRAINER = [("upper", "shoe", t_upper, lambda: last("trainer").solid()), ("toecap", "shoe2", t_toe, None), ("heelcup", "shoe2", t_heel, None), ("stay", "shoe2", t_stays, None), ("swoop", "shoe3", t_stripes, None),
           ("padding", "shoe2", t_collar, None), ("lining", "shoe2", t_lining, None), ("tongue", "shoe2", t_tongue, None), ("laces", "lace", t_laces, None), ("midsole", "sole", t_sole, None), ("tread", "sole2", t_tread, None)]


# ---------- a dress shoe: laced shut over the instep, a cap over the toes, a thin welted sole with a low heel
_CAP = [(9, (-5.5, 58, 98), 1, 1), (10, (-7.5, 51.5, 119), 1, 1), (11, (-9.5, 47.5, 136), 1, 1), (12, (-11, 44.5, 147), 1, 1), (13, (-12, 43.5, 151), 1, 1), (14, (-11.6, 44.0, 149), 1, 1), (15, (-10.2, 46.5, 140), 1, 1),
        (16, (-8.5, 49.8, 127), 1, 1), (17, (-6.2, 55.6, 106), 1, 1)]
_O = [(0, (-6, 75, -70), 0, 0), (1, (2, 74, -68), 0, 0), (2, (14, 70, -60), 0, 0), (3, (23.5, 64, -46), 0, 0), (4, (28.5, 59, -27), 0, 0), (5, (30, 61, -5), 0.04, 0), (6, (20, 84, 24), 0.42, 0), (7, (-0.5, 82, 56), 0.84, 0),
      (7.9, (-2.5, 69, 78), 1, 0), (8.3, (-4.8, 64, 87), 1, 1), *_CAP, (17.95, (-4.8, 64, 87), 1, 1), (18.3, (-7.0, 69, 78), 1, 0), (19, (-8.2, 78.5, 62), 0.88, 0), (20, (-20, 90, 36), 0.55, 0), (21, (-34, 74, 9), 0.15, 0),
      (22, (-38, 62, -12), 0, 0), (23, (-38, 60, -35), 0, 0), (24, (-31, 66, -54), 0, 0), (25, (-20, 72, -65), 0, 0), (26, (-12.5, 74.5, -69), 0, 0)]


def o_upper():
    return last("oxford").whole()


def o_cap():
    u = np.linspace(8.9, 17.4, 27)[:, None]
    # (straight across from one side to the other)
    L = last("oxford")
    v = np.linspace(0, 1, 7)
    want = np.clip((np.abs(u - TIP) - 2.05) / 2.2, 0, 1)
    return L.sheet(u, v * (1 - 0.985 * want**1.15), 0.7, 1.0, rows=1, slim=True)


def o_quarters():
    """the two sides that lace together, over the vamp"""
    L, out = last("oxford"), []
    v = np.linspace(0, 1, 7)
    for a, b, s in ((8.35, 5.2, 1), (17.9, 21.4, -1)):
        t = np.linspace(0, 1, 12)[:, None]
        u = np.broadcast_to(a + (b - a) * t, (12, 7))
        low = ramp(0.55, 0.0, t) * 0.50 * (1 - t)
        out.append(L.sheet(u, low + (1 - low) * v[None] * 0.998, (0.9, 0.9, 0.9, 0.9, 0.9, 0.8, 0.5), 1.1, rows=1, ends=(True, False), slim=True))
    return T.joined(*out)


def o_binding():
    L = last("oxford")
    P, N = L.grid(np.linspace(6.3, 20.7 - L.n, 37), np.full(37, 0.995))
    return T.joined(T.tube(P - N * 0.0008, 0.0015, None, 5, 0.0085), L.lining(6.3, 20.7 - L.n), L.plug(0.56))


def o_tongue():
    L = last("oxford")
    a, na = L.grid(np.linspace(8.2, 5.9, 9), 0.97)
    b, nb = L.grid(np.linspace(18.1, 20.6, 9), 0.97)
    w = np.linspace(0, 1, 5)[None, :, None]
    G = a[:, None] * (1 - w) + b[:, None] * w - (na + nb)[:, None] * 0.0007 + V(0, 0.004, 0.001) * np.linspace(0, 1, 9)[:, None, None] * (1 - (2 * w - 1) ** 2)
    N = na[:, None] + nb[:, None] + 0 * w
    return T.shell(G, N / np.linalg.norm(N, axis=2, keepdims=True), 0.0, 0.0018, lined=True, slim=True)


def o_laces():
    a, b, up = rows_(last("oxford"), np.linspace(8.15, 6.85, 4), np.linspace(18.15, 19.55, 4), 0.86)
    out = [lace([a[q], mid(a[q], b[q], 0.3) + up[q] * 0.0022, mid(a[q], b[q], 0.7) + up[q] * 0.0022, b[q]], 1.35) for q in range(4)]
    return T.joined(*out, *bow(mid(a[3], b[3], 0.5) + up[3] * 0.0036, up[3], 0.72, 1.2))


def welted(kind, heel=12.0, thick=5.0, out=2.6, front=-24.0, stack=0.0):
    """a thin sole with its edge showing, and a heel under it"""
    L = last(kind)
    # (up off the floor between the heel and the ball of the foot)
    low = lambda z: np.interp(z, [-80, front + 6, 10, 62, 180], [heel - 4, heel - 4, heel - 5.5, 1.2, 1.2])
    top = lambda z: L.low(z) - spring(z) + 0.3
    G, _ = rim(L, [(-1.5, lambda z: top(z) + 0.2), (out - 0.5, top), (out, lambda z: top(z) - 1.0), (out, lambda z: np.minimum(top(z) - 2.0, low(z) + 2.0)), (out - 0.8, low), (-4.0, low)], 46)
    zs = np.linspace(-78, 170, 24)
    parts = [faces(G, True, -1), under(L, -1.0, low(zs), zs, 4)]
    # the heel: a block, flat in front
    u = np.linspace(4.15, 23.2 - L.n, 23)
    b, o = L.outline(u)
    rows = []
    for d, y in ((out - 0.4, low(b[:, 1]) + 0.6), (out - 0.4 - stack * 0.4, np.full(23, heel * 0.45)), (out - 0.6 - stack, np.full(23, 1.0)), (out - 1.4 - stack, np.zeros(23))):
        rows.append(np.stack([b[:, 0] + o[:, 0] * d, y - ANKLE_Y * 1000, np.minimum(b[:, 1] + o[:, 1] * d, front)], 1))
    W = np.stack(rows, 1) * MM
    parts.append(faces(W, False, 1))
    # (its front, and its underside)
    f = W[[0, -1]]
    w = np.linspace(0, 1, 5)[:, None, None]
    parts.append(facing(f[0][None] * (1 - w) + f[1][None] * w, V(0, 0, 1)))
    c = W[:, -1].mean(0)
    parts.append(facing(np.stack([W[:, -1], np.broadcast_to(c, W[:, -1].shape)], 1), V(0, -1, 0)))
    return T.joined(*parts)


def facing(G, way):
    """a flat grid that faces so"""
    n, m = G.shape[:2]
    i, j = [q.ravel() for q in np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")]
    q = np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1], 1)
    return T.whole(G.reshape(-1, 3), np.broadcast_to(way, (n * m, 3)).copy(), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))


DERBY = [("upper", "shoe", o_upper, lambda: last("oxford").solid()), ("toecap", "shoe", o_cap, None), ("quarters", "shoe", o_quarters, None), ("binding", "shoe", o_binding, None), ("tongue", "shoe", o_tongue, None),
         ("laces", "lace", o_laces, None), ("solepiece", "sole", lambda: welted("oxford"), None)]


# ---------- a soft shoe with a strap over the foot
_S = [(0, (-6, 57, -71), 0, 0), (1, (2.5, 56, -69), 0, 0), (2, (15, 51, -61), 0, 0), (3, (24, 42, -47), 0, 0), (4, (28, 35, -28), 0, 0), (5, (29.5, 32, -5), 0, 0), (6, (32, 31, 21), 0, 0), (7, (36.5, 32.5, 50), 0.05, 0),
      (8, (35, 39.5, 77), 0.25, 0), (8.6, (26, 47, 91), 0.62, 0, 1), (9.1, (10, 52.5, 98.5), 0.92, 0, 1), (9.5, (-5.2, 54, 101), 1, 1), (10, (-7.0, 51.8, 115), 1, 1), (11, (-9.5, 48, 135), 1, 1), (12, (-11, 45.5, 145), 1, 1),
      (13, (-12, 44.5, 149), 1, 1), (14, (-11.5, 45.0, 147), 1, 1), (15, (-10.2, 47, 139), 1, 1), (16, (-8.3, 50.1, 125), 1, 1), (17.1, (-5.2, 54, 101), 1, 1), (17.45, (-21, 52.5, 98), 0.92, 0, 1), (17.95, (-36, 47, 90), 0.62, 0, 1),
      (18.5, (-43, 39.5, 75), 0.25, 0), (19.2, (-43, 33, 55), 0.05, 0), (20, (-40, 31, 33), 0, 0), (21, (-38, 32, 10), 0, 0), (22, (-38, 35, -15), 0, 0), (23, (-37, 41, -37), 0, 0), (24, (-31, 50, -55), 0, 0), (25, (-21, 55, -66), 0, 0),
      (26, (-13, 57, -70), 0, 0)]


def s_upper():
    return last("slipper").whole()


def s_binding():
    """a fine roll round its opening"""
    L = last("slipper")
    P, N = L.grid(np.linspace(9.5, 17.1 - L.n, 61), np.full(61, 0.992))
    return T.joined(T.tube(P - N * 0.0006, 0.0016, None, 5, 0.0080), L.lining(9.4, 17.2 - L.n, 37, 0.25), L.plug(0.28, (-64, -40, -10, 20, 50, 80, 97)))


def taut(z, ends, n=25):
    """a line drawn tight over the foot at z, from one of these two places (x, y) to the other (mm)"""
    w = np.hanning(17)[1:-1]
    q = slice_(2, z)
    q = np.concatenate([q[q[:, 1] > -36], ends])
    h = q[ConvexHull(q).vertices]
    k = [int(np.argmin(np.linalg.norm(h - e, axis=1))) for e in ends]
    # (the way round over the top)
    a = [h[(k[0] + i) % len(h)] for i in range((k[1] - k[0]) % len(h) + 1)]
    b = [h[(k[0] - i) % len(h)] for i in range((k[0] - k[1]) % len(h) + 1)]
    way = np.array(a if np.mean([p[1] for p in a]) > np.mean([p[1] for p in b]) else b)
    c = T.evenly(np.column_stack([way, np.full(len(way), z)]), 120)
    for i in range(2):
        pad = np.concatenate([2 * c[:1] - c[7:0:-1], c, 2 * c[-1:] - c[-2:-9:-1]])
        c[:, i] = np.convolve(pad[:, i], w / w.sum(), "valid")
    return T.evenly(c, n)


def s_strap():
    """taut over the foot from one side to the other, lying along its slope; buttoned on the outer"""
    L = last("slipper")
    u = [np.linspace(5, 9, 200), np.linspace(21, 18, 200)]
    sides = [L.grid(q, np.full(200, 0.60))[0] * 1000 for q in u]

    def over(z):
        return taut(z, [p[np.argmin(np.abs(p[:, 2] - z))][:2] for p in sides])

    # (further forward on a foot with a higher instep)
    a, b = (over(z + (9.0 if F.WHO == "boy" else 0.0)) for z in (47.0, 58.0))
    k = np.linspace(0, 1, 4)[None, :, None]
    G = (a[:, None] * (1 - k) + b[:, None] * k) * MM
    N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1))
    N /= np.linalg.norm(N, axis=2, keepdims=True)
    N *= np.sign((N * (G - G.mean((0, 1)) + V(0, 0.03, 0))).sum())
    strap = T.shell(G, N, 0.0032, 0.0024, rows=1)
    p, n = G[2, 1:3].mean(0), N[2, 1]
    return T.joined(strap, T.button(p + n * 0.0040, n, 0.0042)[:3])


def s_sole():
    return welted("slipper", 9.0, 4.0, 1.8, -28.0)


SLIPPER = [("upper", "shoe", s_upper, lambda: last("slipper").solid()), ("binding", "shoe2", s_binding, None), ("strap", "shoe2", s_strap, None), ("solepiece", "sole", s_sole, None)]


# ---------- a beach slide: a thick sole with a lip that a bare foot lies in, and one broad band over it
class Bed:
    """the foot's own outline, a finger's breadth wider: from the heel (u: 0) along its outer side to the toes (TIP), and back along the inner"""

    def __init__(self, room=6.5):
        self.n = len(ROUND)
        p = foot().reshape(-1, 3)
        p = p[p[:, 1] < 32 - ANKLE_Y * 1000][:, [0, 2]]
        a = np.linspace(0, 2 * np.pi, 720, endpoint=False)
        # (how far it reaches each way, evened out: one round line, whatever the toes do)
        h = gaussian_filter1d((p @ np.array([np.sin(a), -np.cos(a)])).max(0) + room, 16, mode="wrap")
        d = (np.roll(h, -1) - np.roll(h, 1)) / (2 * a[1])
        c = np.stack([h * np.sin(a) + d * np.cos(a), -h * np.cos(a) + d * np.sin(a)], 1)
        # (in a little under the arch)
        c[:, 0] += 3.5 * np.exp(-(((c[:, 1] - 12) / 26) ** 2)) * (c[:, 0] < -6)
        c = np.roll(c, -c[:, 1].argmin(), 0)
        c = np.concatenate([c, c[:1]])
        s, tip = T.lengths(c), c[:, 1].argmax()
        self.c, self.s = c, np.r_[TIP * s[: tip + 1] / s[tip], TIP + (self.n - TIP) * (s[tip + 1 :] - s[tip]) / (s[-1] - s[tip])]
        d = np.gradient(c, axis=0)
        d[0] = d[-1] = c[1] - c[-2]
        self.o = np.stack([d[:, 1], -d[:, 0]], 1) / np.linalg.norm(d, axis=1, keepdims=True)

    def outline(self, u):
        b, o = (np.stack([np.interp(np.mod(u, self.n), self.s, q[:, i]) for i in range(2)], -1) for q in (self.c, self.o))
        return b, o / np.linalg.norm(o, axis=-1, keepdims=True)

    def even(self):
        return np.linspace(0, 1, 541)


def bed():
    k = ("bed", F.WHO)
    if k not in _lasts:
        _lasts[k] = Bed()
    return _lasts[k]


def lies(z):
    """how high over the floor the foot's own underside is there"""
    return np.interp(z, [-80, -40, 0, 30, 70, 120, 175], [12.8, 12.8, 14.8, 14.8, 12.4, 13.2, 15.5])


def d_sole():
    L = bed()
    up = lambda h: lambda z: lies(z) - spring(z) + h
    G, _ = rim(L, [(-15, up(0.0)), (-8, up(1.0)), (-5, up(4.0)), (-3.2, up(5.4)), (-1.2, up(5.4)), (0.3, up(3.8)), (0.9, up(0.6)), (0.7, up(-2.2)), (-0.5, up(-3.0)), (0.5, up(-3.8)), (1.2, 5.0), (1.0, 1.8), (-0.6, 0.4), (-5, 0.2)], 52)
    zs = np.linspace(-80, 170, 24)
    return T.joined(faces(G, True, -1), under(L, -12.0, lies(zs) - spring(zs) - 0.3, zs, 5, 1), under(L, -4.5, np.full(24, 0.2), zs, 4))


def band_(n=31, m=8):
    """the band's own surface, its first way over the foot from the outer side to the inner, its second from behind forwards: points, which way
    each faces"""
    L = bed()
    zs = np.linspace(16, 110, 20)
    b, _ = L.outline(np.linspace(0, TIP, 300))
    c, _ = L.outline(np.linspace(L.n - 0.001, TIP, 300))
    rows = []
    for z in zs:
        x = [np.interp(z, q[:, 1], q[:, 0]) + d for q, d in ((b, -7.5), (c, 7.5))]
        rows.append(taut(z, [(q, lies(z) - 2.0 - ANKLE_Y * 1000) for q in x], n))
    S = gaussian_filter1d(np.array(rows), 1.6, axis=0, mode="nearest")
    s, t = np.linspace(0, 1, n)[:, None], np.linspace(0, 1, m)
    # (narrower over the top than where it goes into the sole)
    w = np.abs(2 * s - 1) ** 1.7
    # (and on the outer side not as far forward: there the toes begin sooner)
    z = (42 + 46 * t) * (1 - w) + ((16 + 12 * s) + (54 + 14 * s) * t) * w
    G = np.stack([np.stack([np.interp(z[i], zs, S[:, i, k]) for i in range(n)]) for k in range(2)] + [z], -1) * MM
    N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1))
    N /= np.linalg.norm(N, axis=2, keepdims=True)
    return G, N * np.sign((N * (G - G.mean((0, 1)) + V(0, 0.03, 0))).sum())


def d_band():
    return T.shell(*band_(), 0.0052, 0.0036, rows=1)


def d_wave():
    """what's on it: a cord along both its edges, and a wave from side to side"""
    G, N = band_()
    n, m = G.shape[:2]
    s = np.linspace(0.05, 0.95, 260)
    from scipy.ndimage import map_coordinates

    at = lambda A, t: np.stack([map_coordinates(A[..., i], [s * (n - 1), t * (m - 1)], order=1) for i in range(3)], 1)
    k = 0.5 + 0.17 * np.sin(2 * np.pi * 5 * s)
    return T.joined(T.tube(at(G, k) + at(N, k) * 0.0054, 0.0015, None, 5, 0.0038), *(T.tube(G[:, j] + N[:, j] * 0.0034, 0.0021, None, 5, 0.0075) for j in (0, -1)))


def d_solid():
    """the whole foot goes with the sole it lies on, and what it stands on isn't drawn"""
    f = T.near(lambda: d_sole()[:3], 0.0014)
    f.hides = lambda P: np.ones(len(P))
    f.holds = lambda P: P[:, 1] + ANKLE_Y - 0.045
    f.drops = lambda P: P[:, 1] + ANKLE_Y - (lies(P[:, 2] * 1000) + 1.6) * MM
    return f


def d_under():
    """nor is what's under the band (from further back to further forward low down at its sides)"""
    f = T.near(lambda: d_band()[:3], 0.0014)

    def hides(P):
        y = P[:, 1] + ANKLE_Y
        w = ramp(0.060, 0.026, y)
        return np.maximum(np.abs(P[:, 2] - 0.065 + 0.004 * w) - 0.017 - 0.011 * w, 0.012 - y)

    f.hides, f.holds = hides, None
    return f


SLIDE = [("band", "shoe", d_band, d_under), ("wave", "shoe2", d_wave, None), ("solepiece", "sole", d_sole, d_solid)]


# ---------- a boot: a foot, and a shaft up the shin that goes down inside it
def boot(tall=0.155, point=0.012, slim=False):
    """slim: with trousers over it"""
    western = tall > 0.1
    kind = "western" if western else "slim" if slim else "boot"
    top = tall * 1000

    shins = {}

    def axis(y):
        if F.WHO not in shins:
            shins[F.WHO] = shin_(western, top, 2.5 if slim else 8.0)
        return shins[F.WHO](y)

    def lip(th):
        """its upper edge: lower at the sides"""
        return top + (7.0 if western else 2.5) * np.cos(2 * th)

    def tube(th, w, out=0.0):
        """round it (0: in front), and up from inside the foot (0) to its edge (1)"""
        y = 6 + (lip(th) - 6) * w
        x, z, a, b = axis(y)
        # (the leather gives a little where the ankle bends)
        k = 1.3 * np.sin(y / 5.2 + 2.2 * np.sin(th)) * np.exp(-(((y - 26) / 15) ** 2))
        return np.stack([x + np.sin(th) * (a + k + out), y, z + np.cos(th) * (b + k + out)], -1) * MM

    def turned_(th, w, out=0.0):
        G = tube(th, w, out)
        N = np.cross(tube(th, w + 0.01, out) - tube(th, w - 0.01, out), tube(th + 0.02, w, out) - tube(th - 0.02, w, out))
        N /= np.linalg.norm(N, axis=-1, keepdims=True)
        c = axis(G[..., 1] * 1000)
        return G, N * np.sign(N[..., 0] * (G[..., 0] - c[0] * MM) + N[..., 2] * (G[..., 2] - c[1] * MM))[..., None]

    def shaft():
        th, w = np.meshgrid(np.linspace(0, 2 * np.pi, 41), np.linspace(0, 1, 15 if western else 8), indexing="ij")
        G, N = turned_(th, w)
        G[-1], N[-1] = G[0], N[0]
        v, m, t = faces(G, False, 1)
        g, n = turned_(th[:, -4:], w[:, -4:])
        b, m, s = faces(g - n * 0.0020, False, 1)
        # (a floor inside, in the dark)
        x, z, a, d = axis(top - 30.0)
        r, c = np.meshgrid([0, 1], np.linspace(0, 2 * np.pi, 13), indexing="ij")
        floor = facing(np.stack([x + np.sin(c) * a * r, np.full(r.shape, top - 30.0), z + np.cos(c) * d * r], -1) * MM, V(0, 1, 0))
        return T.joined(T.whole(v, N.reshape(-1, 3), t), T.whole(b, -n.reshape(-1, 3), s), floor)

    def edge():
        """bound along its top"""
        th = np.linspace(0, 2 * np.pi, 41)
        G, N = turned_(th, np.full(41, 0.995))
        G[-1] = G[0]
        return T.tube(G - N * 0.0010, 0.0019, None, 5, 0.0095)

    def seams():
        """rows of stitches up its sides, in two flames; and a pull on each side"""
        parts = []
        if western:
            for side in (np.pi / 2, -np.pi / 2):
                for inset in (0.0, 0.085, 0.17):
                    for s in (1, -1):
                        w = np.linspace(0.24 + inset * 0.9, 0.93 - inset * 1.4, 26)
                        x = (w - w[0]) / (w[-1] - w[0])
                        off = (0.95 - inset * 2.2) * np.sin(np.pi * x) ** 0.8 * (1 + 0.30 * np.sin(2 * np.pi * x))
                        G, N = turned_(side + s * off * 0.95, w)
                        # (a cord lying flat on it)
                        d = np.gradient(G, axis=0)
                        across = np.cross(N, d / np.linalg.norm(d, axis=1, keepdims=True)) * 0.0010
                        H = G[:, None] + N[:, None] * 0.0008 + across[:, None] * np.array([-1, 1])[:, None]
                        v, n, t = faces(H, False, 1)
                        parts.append(T.whole(v, np.repeat(N, 2, 0), t))
        for side in (np.pi / 2, -np.pi / 2):
            w = np.linspace(0.84 if western else 0.62, 1.0, 5)
            th = side + np.linspace(-1, 1, 3) * (0.11 if western else 0.16)
            TH, W = np.meshgrid(th, w, indexing="ij")
            parts.append(T.shell(*turned_(TH, W), 0.0009, 0.0012, slim=True))
        return T.joined(*parts)

    def foot_():
        return last(kind).whole()

    def counter():
        """the piece round the heel, and the edge of the foot where it's sewn to the shaft"""
        L = last(kind)
        u = np.linspace(-1, 1, 21)[:, None]
        v = np.linspace(0, 0.80, 5)
        q = L.sheet(u * (4.9 - 2.4 * v), v, 0.9, 1.1, rows=1, slim=True)
        P, N = L.grid(np.linspace(7.45, 26.1 - 7.45 * 0.98 - L.n, 45), np.full(45, 0.995))
        return T.joined(q, T.tube(P - N * 0.0006, 0.0015, None, 5, 0.0085))

    def solid():
        L = last(kind)
        f = L.solid(lambda z: np.full(np.shape(z), 101.0))

        def g(P):
            y = P[:, 1] * 1000
            x, z, a, b = axis(y)
            d = (np.hypot((P[:, 0] * 1000 - x) / a, (P[:, 2] * 1000 - z) / b) - 1) * np.minimum(a, b)
            return np.minimum(f(P), np.maximum(np.maximum(d, y - top + 4), -10 - y) * MM)

        g.hides = lambda P: np.maximum(g(P) - 0.006, (P[:, 1] * 1000 - top + 16) * MM)
        return g

    return [("shaftfoot", "shoe", foot_, solid), ("shaftcounter", "shoe", counter, None), ("shaft", "shoe", shaft, None), ("shaftedge", "shoe2", edge, None), ("shaftstitch", "shoe2", seams, None),
            ("solepiece", "sole", lambda: welted(kind, 16.0 if western else 13.0, 5.0, 2.4, -26.0, 2.0 if western else 0.5), None)]
