"""Clothes cut for the clay figure (figure.py) fitted to a person's body (human.py): every garment is a shape in the old figure's
space; `old(P)` says which point of that space a point near the new body stands for, so that what was a centimetre off the clay is a
centimetre off the skin, all over: the chest, the small of the back, the slope of the shoulders. A garment made on the old figure is
fitted with `new(P)`. Worked out once for each of the two, on a grid, and kept (in the workspace's own cache)."""
import hashlib, inspect, os, pickle
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, spline_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import ConvexHull, cKDTree
import figure as F
import human as H
import quads
from clay import grad, smax, smin
from cloth import ramp
from field import Field

HERE = Path(__file__).resolve().parent
CACHE = Path(os.environ.get("COACH_CACHE", "/tmp/coach-cache"))
STEP = 0.008
LO, HI = np.array([-0.80, 0.02, -0.30]), np.array([0.80, 1.56, 0.30])
ARMS = np.array([b.startswith(("upperarm", "lowerarm", "wrist", "meta", "finger")) for b in H.BN])
LEGS = np.array([b.startswith(("upperleg", "lowerleg", "foot", "toe")) for b in H.BN])


def draped(w):
    """the body as cloth lies on it: round the trunk straight across its hollows (between the breasts, down the spine, the seat)"""
    w = w.copy()
    arm = H.W[:, ARMS].sum(1)
    tb = H.bw[(arm[H.bw] < 0.35) & (w[H.bw, 1] > 0.80) & (w[H.bw, 1] < 1.36)]
    ys = np.arange(0.81, 1.345, 0.01)
    th = np.linspace(-np.pi, np.pi, 145)
    R = []
    for y in ys:
        q = w[tb][np.abs(w[tb, 1] - y) < 0.016][:, [0, 2]]
        q = q[ConvexHull(q).vertices]
        a, r = np.arctan2(q[:, 0], q[:, 1]), None
        # how far out the hull is each way: where a ray leaves it
        d = np.column_stack([np.sin(th), np.cos(th)])
        n = len(q)
        r = np.zeros(len(th))
        for i in range(n):
            p, e = q[i], q[(i + 1) % n] - q[i]
            c = d[:, 0] * e[1] - d[:, 1] * e[0]
            with np.errstate(divide="ignore", invalid="ignore"):
                s = (p[0] * e[1] - p[1] * e[0]) / c
                u = (p[0] * d[:, 1] - p[1] * d[:, 0]) / c
            ok = (np.abs(c) > 1e-12) & (s > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
            r[ok] = np.maximum(r[ok], s[ok])
        R.append(r)
    R = gaussian_filter(np.array(R), (1.2, 1.0), mode=("nearest", "wrap"))
    p = w[tb]
    a, r = np.arctan2(p[:, 0], p[:, 2]), np.hypot(p[:, 0], p[:, 2])
    i = np.clip((p[:, 1] - ys[0]) / 0.01, 0, len(ys) - 1.001)
    j = (a + np.pi) / (2 * np.pi) * (len(th) - 1)
    i0, j0 = i.astype(int), np.minimum(j.astype(int), len(th) - 2)
    u, t = i - i0, j - j0
    hull = (R[i0, j0] * (1 - t) + R[i0, j0 + 1] * t) * (1 - u) + (R[i0 + 1, j0] * (1 - t) + R[i0 + 1, j0 + 1] * t) * u
    k = ramp(0.825, 0.865, p[:, 1]) * (1 - ramp(1.27, 1.335, p[:, 1])) * (1 - ramp(0.10, 0.35, arm[tb]))
    f = 1 + (np.maximum(hull, r) / np.maximum(r, 1e-6) - 1) * k
    w[tb] = np.column_stack([p[:, 0] * f, p[:, 1], p[:, 2] * f])
    return w


# how thick a close sleeve and a close trouser leg were on the clay figure, along them (m)
SLEEVE = [(-0.05, 0.0370), (-0.01, 0.0450), (0.05, 0.0475), (0.11, 0.0470), (0.17, 0.0450), (0.29, 0.0400), (0.40, 0.0370), (0.56, 0.0300)]
LEGGING = [(-0.06, 0.0560), (-0.01, 0.0760), (0.05, 0.0820), (0.18, 0.0700), (0.32, 0.0560), (0.40, 0.0520)]
OFF = 0.0035  # the closest cloth there is lies this far off the skin


def clay(P):
    """what the clothes were cut round: a shirt and trousers close to the clay figure (0 where the skin would be under them)"""
    import clothes as C
    from cloth import ARM, LEG

    d = C.trunk(P, -0.004, -0.008)
    d = smin(d, C.seat(P, 0.003), 0.050)
    for s in "RL":
        t, off, _ = ARM[s](P)
        x, r = np.array(SLEEVE).T
        d = smin(d, smax(np.maximum(off - np.interp(t, x, r), t - 0.66), x[0] - t, 0.010), 0.034)
    for s in "RL":
        t, off, _ = LEG[s](P)
        x, r = np.array(LEGGING).T
        shin = F.leg(s)(P) + 0.0010 - OFF
        thigh = off - np.interp(t, x, r)
        k = ramp(0.36, 0.44, t)
        d = smin(d, smax(thigh * (1 - k) + shin * k, x[0] - t, 0.010), 0.030)
    return np.minimum(d + OFF, F.neck(P))


def laid(v, n, t, under, least, near=None):
    """something that goes round the neck, brought out to where it lies on what's under it (a shape) instead of in it: no point of it within `near`
    of another deeper than `least` off that; near None: each loose piece of it as a whole (a garland's flowers)"""
    was = quads.normals(v, t)
    v = v.copy()
    for _ in range(3):
        d = under(v)
        g = grad(under, v, 0.004)[0]
        if near is None:
            e = np.concatenate([t[:, :2], t[:, 1:]])
            k, who = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v), len(v))), directed=False)
            low = np.full(k, 1e9)
            np.minimum.at(low, who, d)
            deep = np.exp(-(d - low[who]) / 0.003)
            g = np.stack([np.bincount(who, g[:, a] * deep) for a in range(3)], 1)
            v += (g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9) * np.maximum(0, least - low)[:, None])[who]
            continue
        tree = cKDTree(v)
        need = np.maximum(0, least - d)
        by = tree.query(v, k=min(160, len(v)), distance_upper_bound=near)
        i, ok = np.minimum(by[1], len(v) - 1), by[0] < near
        need = np.where(ok, need[i], 0).max(1)
        w = np.where(ok, 1 - (by[0] / near) ** 2, 0) if near else None
        w = np.nan_to_num(w, nan=0.0, posinf=0.0, neginf=0.0)
        v += ((g * need[:, None])[i] * w[:, :, None]).sum(1) / w.sum(1)[:, None]
    m = n + quads.normals(v, t) - was
    return v, m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)


def moved(go, v, n, e=0.002):
    """points taken somewhere else, and the way each faces there"""
    # how the space round each point is stretched and turned there, and so the way it faces
    J = np.stack([(go(v + d) - go(v - d)) / (2 * e) for d in np.eye(3) * e], 2)
    m = np.cross(J[:, :, 1], J[:, :, 2]) * n[:, :1] + np.cross(J[:, :, 2], J[:, :, 0]) * n[:, 1:2] + np.cross(J[:, :, 0], J[:, :, 1]) * n[:, 2:]
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    # (folded right over, in a crease: as it faced)
    return go(v), np.where(np.einsum("ij,ij->i", m, n)[:, None] < -0.2, n, m)


class Fall:
    """Cloth doesn't follow a limb in: a trouser leg falls straight from the thigh to the calf and from the calf to the shoe, a sleeve from the
    shoulder to the forearm. Worked out from the garment's own points on the body: round the limb, how far out it gets anywhere along it,
    and a taut line over the hollows."""

    def __init__(self, v, limb, start, k, far=0.17):
        self.parts, self.k, self.far = {}, k, far
        for s in "RL":
            t, off, th = limb[s](v)
            mine = (t > start - 0.03) & (off < far) & ((v[:, 0] > 0) == (s == "R"))
            if mine.sum() < 200:
                continue
            t, off, th = t[mine], off[mine], th[mine]
            end = np.percentile(t, 99.7)
            if end < start + 0.20:
                continue
            nt, na = 72, 48
            T_ = np.linspace(start, end, nt)
            R = np.full((na, nt), np.nan)
            i = np.round((th / (2 * np.pi)) * na).astype(int) % na
            j = np.round((t - start) / (end - start) * (nt - 1)).astype(int)
            ok = (j >= 0) & (j < nt)
            for a, b, r in zip(i[ok], j[ok], off[ok]):
                if not R[a, b] >= r:
                    R[a, b] = r
            # (where no point fell: as its neighbours)
            have = ~np.isnan(R)
            x = np.where(have, R, 0.0)
            w = gaussian_filter(have.astype(float), (0.9, 1.2), mode=("wrap", "nearest"))
            R = gaussian_filter(x, (0.9, 1.2), mode=("wrap", "nearest")) / np.maximum(w, 1e-3)
            E = np.empty_like(R)
            for a in range(na):
                h = []
                for b in range(nt):
                    while len(h) > 1 and (R[a, h[-1]] - R[a, h[-2]]) * (b - h[-2]) <= (R[a, b] - R[a, h[-2]]) * (h[-1] - h[-2]):
                        h.pop()
                    h.append(b)
                E[a] = np.interp(np.arange(nt), h, R[a, h])
            self.parts[s] = (limb[s], start, end, gaussian_filter(E - R, (1.6, 1.6), mode=("wrap", "nearest")))

    def go(self, P):
        P = P.copy()
        for s, (A, start, end, D) in self.parts.items():
            t, off, th = A(P)
            na, nt = D.shape
            d = map_coordinates(np.concatenate([D[-3:], D, D[:3]]), [(th / (2 * np.pi)) % 1.0 * na + 3, np.clip((t - start) / (end - start), 0, 1) * (nt - 1)], order=1, mode="nearest")
            side = ramp(0.0, 0.012, P[:, 0] * (1 if s == "R" else -1))
            k = self.k * ramp(start, start + 0.09, t) * (1 - ramp(self.far, self.far + 0.03, off)) * side
            out = P - A.a - t[:, None] * A.d
            P += out / np.maximum(off, 1e-6)[:, None] * (d * k)[:, None]
        return P

    def carry(self, v, n):
        return moved(self.go, v, n)


class Fit:
    def __init__(self, sex):
        import head

        w = head.person(sex)["w"]
        t = quads.fan(H.BODY, w)
        keep = ~(H.W[:, [i for i, b in enumerate(H.BN) if H.is_head(b)]].sum(1) > 0.6)
        self.skin = self._kept(f"skin-{sex}", lambda: Field(w, quads.normals(w, t), t, 0.004, lo=LO, hi=[0.80, 1.52, 0.30]), w)
        self.sex = sex
        self.move = self._kept(f"move-{sex}", lambda: self._work(w, t[keep[t].all(1)]), w)
        d = draped(w)
        self.drape = self._kept(f"drape-{sex}", lambda: Field(d, quads.normals(d, t), t, 0.004, lo=LO, hi=[0.80, 1.52, 0.30]), w)
        self.flow = self._kept(f"flow-{sex}", self._flow, w)

    def _kept(self, name, make, w):
        import clothes as C

        # (of clothes.py only what the clay figure's made with)
        src = b"".join((HERE / f).read_bytes() for f in ("fit.py", "field.py", "figure.py", "cloth.py")) + "".join(inspect.getsource(f) for f in (C.trunk, C.seat)).encode() + w.astype("<f4").tobytes()
        p = CACHE / f"{name}-{hashlib.sha1(src).hexdigest()[:12]}.pkl"
        if p.exists():
            return pickle.loads(p.read_bytes())
        o = make()
        CACHE.mkdir(parents=True, exist_ok=True)
        p.write_bytes(pickle.dumps(o))
        return o

    def _work(self, w, t):
        """on a grid: how far each point near the new body is from the one it stands for near the old"""
        F.be(self.sex)
        d = draped(w)
        new = Field(d, quads.normals(d, t), t, STEP, lo=LO, hi=HI, gap=0.004)
        n = new.n
        G = np.stack(np.meshgrid(*[LO[k] + np.arange(n[k]) * STEP for k in range(3)], indexing="ij"), -1).reshape(-1, 3)
        was = np.concatenate([clay(G[i : i + 400000]) for i in range(0, len(G), 400000)]).reshape(n).astype(np.float32)
        g = np.stack(np.gradient(gaussian_filter(was, 0.8), STEP), -1)
        size = np.linalg.norm(g, axis=-1, keepdims=True)
        g = g / np.maximum(size, 0.35)

        def at(A, q):
            x = np.clip((q - LO) / STEP, 0, np.array(n) - 1.001)
            i = x.astype(int)
            f = x - i
            o = 0
            for a in (0, 1):
                for b in (0, 1):
                    for c in (0, 1):
                        k = np.abs(1 - a - f[:, 0]) * np.abs(1 - b - f[:, 1]) * np.abs(1 - c - f[:, 2])
                        v = A[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c]
                        o = o + (v * k if v.ndim == 1 else v * k[:, None])
            return o

        goal, Q = new.g.reshape(-1), G.copy()
        # (their necks stand two centimetres higher than the clay one did: collars go up with them)
        Q[:, 1] -= 0.020 * ramp(1.29, 1.40, G[:, 1]) * (1 - ramp(0.10, 0.17, np.abs(G[:, 0])))
        # towards the old figure till it's as far off as off the new one; smoothed; and again, more and more exactly
        for rounds, soft in ((9, 1.6), (5, 1.0), (4, 0.6)):
            for _ in range(rounds):
                e = np.clip(at(was, Q) - goal, -0.05, 0.05)
                Q -= at(g, Q) * (e * 0.8)[:, None]
                far = np.linalg.norm(Q - G, axis=1)
                m = far > 0.070
                Q[m] = G[m] + (Q[m] - G[m]) * (0.070 / far[m])[:, None]
            D = (Q - G).reshape(*n, 3)
            D = np.stack([gaussian_filter(D[..., k], soft) for k in range(3)], -1)
            Q = G + D.reshape(-1, 3)
        e = np.abs(at(was, Q) - goal)
        close = np.abs(goal - 0.006) < 0.008
        print("  fitted: off by", (np.percentile(e[close], [50, 95, 99]) * 1000).round(1), "mm close to the body")
        return D.astype(np.float32)

    def old(self, P):
        """where on the clay figure a point near the new body is"""
        A = self.move
        x = np.clip((P - LO) / STEP, 0, np.array(A.shape[:3]) - 1.001)
        i = x.astype(int)
        f = x - i
        o = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    o = o + A[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * (np.abs(1 - a - f[:, 0]) * np.abs(1 - b - f[:, 1]) * np.abs(1 - c - f[:, 2]))[:, None]
        return P + o

    def new(self, P):
        """and back: a point of something made on the clay figure, on the new body"""
        Q = P.copy()
        for _ in range(13):
            Q += (P - self.old(Q)) * 0.8
        return Q

    def _flow(self):
        """on a grid round the clay figure: how far each point goes to be as far off the new body as it was off the clay, evenly, so that lines
        stay lines and what lay over something still does"""
        F.be(self.sex)
        n = self.move.shape[:3]
        G = np.stack(np.meshgrid(*[LO[k] + np.arange(n[k]) * STEP for k in range(3)], indexing="ij"), -1).reshape(-1, 3)
        c = np.concatenate([clay(G[i : i + 400000]) for i in range(0, len(G), 400000)])
        at = np.where((c > -0.040) & (c < 0.20))[0]
        c, P = c[at], G[at]
        D = self.new(P) - P
        k = 1 - ramp(0.014, 0.050, np.abs(c))
        m = np.zeros(n)
        m.reshape(-1)[at] = 1

        def even(d, s):
            """smoothed among the points that count"""
            w = gaussian_filter(m, s)
            o = np.empty((len(at), 3))
            for a in range(3):
                x = np.zeros(n)
                x.reshape(-1)[at] = d[:, a]
                o[:, a] = (gaussian_filter(x, s) / np.maximum(w, 1e-4)).reshape(-1)[at]
            return o

        for soft in (1.8, 1.2, 0.9, 0.9, 0.7, 0.7):
            # (not where it isn't clear which way is off the body: between the arm and the ribs)
            g, sure = grad(self.drape, P + D, 0.006)
            D = even(D + g * ((c - self.drape(P + D)) * k * ramp(0.60, 0.95, sure))[:, None], soft)
        e = np.abs(c - self.drape(P + D))[(np.abs(c - 0.006) < 0.006)]
        print("  carried: off by", (np.percentile(e, [50, 90, 99]) * 1000).round(1), "mm close to the body")
        # everywhere else, as its neighbours
        w, out = gaussian_filter(m, 4.0), np.zeros((*n, 3), np.float32)
        for a in range(3):
            x = np.zeros(n)
            x.reshape(-1)[at] = D[:, a]
            x = np.where(m > 0, x, gaussian_filter(x, 4.0) / np.maximum(w, 1e-3) * np.clip(w * 20, 0, 1))
            out[..., a] = spline_filter(x, 3)
        return out

    def carry(self, v, n):
        """points made on the clay figure, and the way each faces, on the new body"""
        return moved(lambda P: P + np.stack([map_coordinates(self.flow[..., k], ((P - LO) / STEP).T, order=3, prefilter=False, mode="nearest") for k in range(3)], 1), v, n)

    def under(self, P):
        """where on the clay figure's own skin points of the person's are, and which way is off it there"""
        F.be(self.sex)
        Q = self.old(P)
        for _ in range(5):
            g, k = grad(clay, Q, 0.002)
            Q = Q - g * (np.clip(clay(Q), -0.01, 0.01) / np.maximum(k, 0.5))[:, None]
        return Q, grad(clay, Q, 0.003)[0]

    def worn(self, f):
        return lambda P: f(self.old(P))


class HatFit:
    """hats were made round the clay head: how a person's own (with its hair) compares, across, up and front to back; `eyes`: glasses, set by the eyes and the nose"""

    def __init__(self, sex, eyes=False):
        import head

        h = head.skin(sex)
        v, (ex, ey, _) = h["v"], h["eyes"]["R"][0]
        F.be(sex)
        q = v[v[:, 1] > ey + 0.020]
        mid = q[np.abs(q[:, 0]) < 0.02]
        top, wide = q[:, 1].max(), np.abs(q[:, 0]).max()
        front, rear = mid[np.abs(mid[:, 1] - ey - 0.045) < 0.02][:, 2].max(), mid[:, 2].min()
        if eyes:
            k = ex / F.EYE[0]
            nose = v[(np.abs(v[:, 0]) < 0.004) & (np.abs(v[:, 1] - ey + 0.004) < 0.006)][:, 2].max()
            self.S, self.at = np.array([k, k, 0.84]), np.array([0, ey - F.EYE[1] * k, nose - 0.0945 * 0.84])
        else:
            sy = (top + 0.010 - (ey + 0.018)) / (0.2705 - 0.140)
            sz = (front + 0.006 - rear + 0.010) / (0.100 + 0.1365)
            self.S, self.at = np.array([(wide + 0.009) / 0.1125, sy, sz]), np.array([0, ey + 0.018 - 0.140 * sy, rear - 0.010 + 0.1365 * sz])
        self.chin, self.hs = F.CHIN.copy(), F.HS

    def q(self, P):
        """a point in the hats' own measure (from under the chin, the clay head unscaled)"""
        return (P - self.at) / self.S

    def old(self, P):
        return self.chin + self.q(P) * self.hs

    def new(self, P):
        return (P - self.chin) / self.hs * self.S + self.at

    def carry(self, v, n):
        m = n / self.S
        return self.new(v), m / np.linalg.norm(m, axis=1, keepdims=True)

    def worn(self, f):
        # (distances shrink with it)
        k = float(np.min(self.S) / self.hs)
        return lambda P: f(self.old(P)) * k


_fits = {}


def fit(sex):
    if sex not in _fits:
        _fits[sex] = Fit(sex)
    F.be(sex)
    return _fits[sex]


if __name__ == "__main__":
    import time
    for s in ("girl", "boy"):
        t0 = time.time()
        f = fit(s)
        D = np.linalg.norm(f.move, axis=-1)
        print(s, round(time.time() - t0, 1), "s; moved up to", D.max().round(3), "m, on the skin", np.linalg.norm(f.old(H.v0[:1] * 0 + 1) - 1))
