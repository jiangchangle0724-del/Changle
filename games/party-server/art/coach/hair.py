"""Hair as what it is: many thin strips of strands, in layers, lying on the head and hanging from it. Each strip is a ribbon whose
strands are drawn by the page (stage/hair.ts): here only where it runs, how wide it is, which way it faces, and how deep in it lies."""
import numpy as np
from clay import V, grad
from cloth import ramp
from field import Field

def spline(P, n):
    """a smooth line through points, n + 1 of them evenly along it"""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        for t in np.linspace(0, 1, 12, endpoint=False): o.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o = np.array(o + [P[-1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]
    x = np.linspace(0, s[-1], n + 1); return np.column_stack([np.interp(x, s, o[:, k]) for k in range(3)])

class Hair:
    """strips put together; each with its own number, so no two are alike"""
    def __init__(self, k=0, tint=False):
        """k: where its strips' numbers start; tint: these take the colour the hair runs into (a tail, long hair; not a fringe)"""
        self.v, self.n, self.d, self.a, self.l, self.o, self.t, self.s, self.k, self.tint = [], [], [], [], [], [], [], [], k, tint
    def strip(self, P, wide, out, seg=12, deep=0.0, bow=0.30, root=0.55, twist=0.0, cross=3, tag=None):
        """P: points it goes through; wide: how wide at each (or one number); out: points -> which way is out; deep: 0 the top layer, 1 the lowest;
        bow: how round across; root: how dark where it starts"""
        C = spline(P, seg); T_ = np.gradient(C, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); N_ = out(C); N_ = N_ - T_ * np.einsum("ij,ij->i", N_, T_)[:, None]; N_ /= np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-9); B = np.cross(T_, N_)
        u = np.linspace(0, 1, seg + 1); w = np.interp(u, np.linspace(0, 1, np.size(wide)), np.atleast_1d(wide)) if np.size(wide) > 1 else np.full(seg + 1, float(wide))
        if twist: c, s = np.cos(twist * u)[:, None], np.sin(twist * u)[:, None]; B, N_ = B * c + N_ * s, N_ * c - B * s
        base = sum(len(x) for x in self.v); x = np.linspace(-1, 1, cross)
        for a in x:
            self.v.append(C + B * (w * a)[:, None] - N_ * (w * bow * a * a)[:, None]); n = N_ + B * a * (0.40 if cross > 2 else 0.28); self.n.append(n / np.linalg.norm(n, axis=1, keepdims=True))
            self.d.append(T_); self.a.append(np.full(seg + 1, a)); self.l.append(u); self.o.append(np.clip((1 - 0.62 * deep) * (root + (1 - root) * np.clip(u / 0.22, 0, 1)), 0, 1)); self.s.append(np.full(seg + 1, (self.k * 37 + 11) % 128 + (128 if self.tint else 0)))
        for i in range(cross - 1):
            for j in range(seg): a, b, c, d = base + i * (seg + 1) + j, base + i * (seg + 1) + j + 1, base + (i + 1) * (seg + 1) + j, base + (i + 1) * (seg + 1) + j + 1; self.t += [(a, c, b), (b, c, d)]
        self.k += 1
    def made(self):
        c = np.concatenate; return dict(v=c(self.v), n=c(self.n), d=c(self.d), across=c(self.a), along=c(self.l), ao=c(self.o), seed=c(self.s), t=np.array(self.t))

class Scalp:
    """the head the hair grows on: points at a height off it, and the hairline"""
    def __init__(self, h, line):
        v, t, n = h["v"], h["t"], h["n"]; e = (h["eyes"]["R"][0] + h["eyes"]["L"][0]) / 2
        self.v, self.t = v, t
        self.eye = V(0, e[1], e[2]); self.mid = V(0, e[1] + 0.022, e[2] - 0.078); self.line = np.array(line, float)
        m = v[:, 1] > e[1] - 0.13; tt = t[m[t].all(1)]; self.f = Field(v, n, tt, 0.004, 0.045); self.top = v[np.unique(tt)][:, 1].max()
        g = np.linspace(0.02, 0.24, 90); self._g = g
        # how far the skin is from the middle, each way
    def out(self, C):
        d = C - self.mid; return d / np.linalg.norm(d, axis=1, keepdims=True)
    def away(self, C):
        """out from the head's middle; below it, level"""
        d = C - np.column_stack([np.zeros(len(C)), np.minimum(C[:, 1], self.mid[1]), np.full(len(C), self.mid[2])]); return d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    def turn(self, p):
        """how many degrees round from the front a point is (+: the screen's right)"""
        return np.degrees(np.arctan2(p[:, 0], p[:, 2] - self.mid[2]))
    def grad(self, p):
        return grad(self.f, p, 0.005)[0]
    def near(self, p, lift):
        """points brought straight to this far off the skin, and which way is off it there"""
        for _ in range(4):
            g = self.grad(p); p = p + g * (lift - self.f(p))[:, None]
        return p, self.grad(p)
    def on(self, p, lift):
        p = np.atleast_2d(np.asarray(p, float)); d = p - self.mid; d = d / np.linalg.norm(d, axis=1, keepdims=True); lo, hi = np.full(len(p), 0.02), np.full(len(p), 0.26); lift = np.broadcast_to(lift, len(p))
        for _ in range(26):
            m = (lo + hi) / 2; low = self.f(self.mid + d * m[:, None]) < lift; lo, hi = np.where(low, m, lo), np.where(low, hi, m)
        return self.mid + d * lo[:, None]
    def edge(self, deg, up=0.0):
        """a point of the hairline at this many degrees round from the front (+: the screen's right)"""
        a = np.radians(deg); y = self.eye[1] + np.interp(abs(deg), self.line[:, 0], self.line[:, 1]) + up
        return V(self.mid[0] + np.sin(a) * 0.1, y, self.mid[2] + np.cos(a) * 0.1)
    def edge_on(self, deg, lift, up=0.0):
        """that point on the skin itself: at its own height, out along the level"""
        q = self.edge(deg, up); d = q - V(self.mid[0], q[1], self.mid[2]); d /= np.linalg.norm(d); lo, hi = 0.01, 0.2
        for _ in range(26):
            m = (lo + hi) / 2
            if self.f((V(self.mid[0], q[1], self.mid[2]) + d * m)[None])[0] < lift: lo = m
            else: hi = m
        return V(self.mid[0], q[1], self.mid[2]) + d * lo

LINE_G = [[0, 0.066], [14, 0.065], [32, 0.055], [48, 0.034], [60, 0.012], [70, -0.004], [78, -0.014], [88, 0.004], [102, 0.002], [118, -0.036], [140, -0.068], [180, -0.078]]
LINE_B = [[0, 0.071], [14, 0.072], [30, 0.067], [46, 0.052], [58, 0.026], [70, -0.006], [78, -0.022], [88, 0.004], [102, 0.002], [118, -0.030], [140, -0.058], [180, -0.066]]

class Groom:
    """strands grown from all over the scalp: each goes the way it's combed, lies over the ones that start below it, hangs where the head
    ends, and stops where it's cut; near ones draw together into locks"""

    def __init__(self, S, rng, body=None):
        """body: what's under the head, as a distance (long hair stays off the shoulders)"""
        self.S, self.rng, self.body = S, rng, body

    def roots(self, n, where=lambda p: np.ones(len(p), bool)):
        """n points evenly over the part of the scalp where it's true, above the hairline (none on the ears)"""
        S, rng = self.S, self.rng
        v, t = S.v, S.t
        a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
        ar = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        i = rng.choice(len(t), 26000, p=ar / ar.sum())
        u, w = rng.random((2, len(i)))
        m = u + w > 1
        u[m], w[m] = 1 - u[m], 1 - w[m]
        p = a[i] * (1 - u - w)[:, None] + b[i] * u[:, None] + c[i] * w[:, None]
        deg = np.abs(S.turn(p))
        y = p[:, 1] - S.eye[1]
        p = p[(y > np.maximum(np.interp(deg, S.line[:, 0], S.line[:, 1]), np.where((deg > 70) & (deg < 112), 0.016, -1)) + 0.001) & where(p)]
        # the farthest from all those taken so far, each time
        k = [int(rng.integers(len(p)))]
        d = np.linalg.norm(p - p[k[0]], axis=1)
        for _ in range(min(n, len(p)) - 1):
            k.append(int(np.argmax(d)))
            d = np.minimum(d, np.linalg.norm(p - p[k[-1]], axis=1))
        return p[k]

    def grow(self, R, way, stop, high, rise=0.020, stiff=0.55, step=0.006, most=70, hug=(-0.030, 0.020), off=0.022):
        """R: the roots; way(p, n): which way each is combed there (n: straight off the head); stop(p): minus past the cut; high: how far off the head
        each lies. hug: between these heights (from the eyes) hair stops following the head and hangs. -> each strand's points"""
        S = self.S
        p, n = S.near(R, 0.0008)
        v = way(p, n)
        v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
        out, on, s = [[q] for q in p], np.ones(len(R), bool), 0.0
        for _ in range(most):
            s += step
            d = way(p, n)
            d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
            v = v * stiff + d * (1 - stiff)
            v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
            q = p + v * step
            h = high * ramp(-0.35 * rise, rise, s)
            f, g = S.f(q), S.grad(q)
            stick = ramp(*hug, q[:, 1] - S.eye[1])
            q = q + g * np.where(f < h, h - f, (h - f) * stick)[:, None]
            if self.body is not None:
                f = self.body(q)
                m = f < off
                if m.any():
                    q[m] += grad(self.body, q[m], 0.004)[0] * (off - f[m])[:, None]
            v = (q - p) / np.maximum(np.linalg.norm(q - p, axis=1, keepdims=True), 1e-9)
            p, n = q, S.grad(q)
            on = on & (stop(p) > 0)
            for i in np.where(on)[0]:
                out[i].append(p[i])
            if not on.any():
                break
        return [np.array(o) for o in out]

    def lock(self, P, n, much=0.6, power=1.6, keep=(1.0, 1.0, 1.0), side=None):
        """drawn together into n locks, the more the nearer their ends; side: only with others on the same side of the parting"""
        R = np.array([q[0] for q in P])
        if side is not None:
            R = R + np.asarray(side)[:, None] * V(1.0, 0, 0)
        k = [int(self.rng.integers(len(R)))]
        d = np.linalg.norm(R - R[k[0]], axis=1)
        for _ in range(min(n, len(R)) - 1):
            k.append(int(np.argmax(d)))
            d = np.minimum(d, np.linalg.norm(R - R[k[-1]], axis=1))
        who = np.argmin(np.linalg.norm(R[:, None] - R[k][None], axis=2), axis=1)
        o = []
        for i, q in enumerate(P):
            c = P[k[who[i]]]
            u = np.linspace(0, 1, len(q))
            x = np.column_stack([np.interp(u, np.linspace(0, 1, len(c)), c[:, a]) for a in range(3)])
            o.append(q + (x - q) * keep * (much * u**power)[:, None])
        return o, who

    def strips(self, H, P, wide, top, seg=0.016, ends=0.34, root=0.66, least=3):
        """each strand a strip; top: how near the outside each lies (0 to 1)"""
        for q, w, t in zip(P, np.broadcast_to(wide, len(P)), top):
            if len(q) < least:
                continue
            l = np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
            k = np.unique(np.r_[np.arange(0, len(q) - 1, 2), len(q) - 1])
            H.strip(q[k], [w * 0.72, w, w * 1.05, w, w * 0.78, w * ends], self.S.away, int(np.clip(round(l / seg), 3, 22)), deep=0.72 * (1 - t), root=root, cross=3 if t > 0.5 else 2)


def downhill(n):
    return np.column_stack([n[:, 0] * n[:, 1], n[:, 1] ** 2 - 1, n[:, 2] * n[:, 1]])


def tail(H, core, rng, n=46, r=0.026, spread=1.0, wide=0.0075, seg=16, wave=0.006, ends=0.035, tip=1.0):
    """a tail along a core line: strips round it and inside it, their ends apart"""
    C = spline(core, 20); T_ = np.gradient(C, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); X = np.cross(T_, V(0, 0, 1) if abs(T_[:, 2]).mean() < 0.8 else V(1, 0, 0)); X /= np.linalg.norm(X, axis=1, keepdims=True); Y = np.cross(T_, X)
    u = np.linspace(0, 1, 21); fat = np.interp(u, [0, 0.10, 0.28, 0.6, 0.85, 1], [0.30, 0.72, 1.0, 1.0, 0.72, 0.45])
    def out(Q):
        i = np.argmin(((Q[:, None] - C[None]) ** 2).sum(2), axis=1); d = Q - C[i]; return d + 1e-6
    for i in range(n):
        a, q = rng.uniform(0, 2 * np.pi), np.sqrt(rng.uniform(0.02, 1)); ph, f = rng.uniform(0, 6.3), rng.uniform(1.2, 2.0); tw = rng.uniform(-0.5, 0.5); stop = 1 - rng.uniform(0, ends * 4) * (0.4 + 0.6 * q)
        ang = a + tw * u; rr = r * q * fat * spread; P = C + (X * np.cos(ang)[:, None] + Y * np.sin(ang)[:, None]) * rr[:, None] + (X * np.sin(ph + u * 6.3 * f)[:, None] + Y * np.cos(ph * 1.7 + u * 6.3 * f)[:, None]) * (wave * u)[:, None]
        m = max(4, int(21 * stop)); P = P[:m:2] if m > 8 else P[:m]
        H.strip(P, [wide * 0.5, wide, wide * 1.05, wide, wide * 0.75, wide * 0.35 * tip], out, seg, deep=0.85 * (1 - q), root=0.75, bow=0.35)

def wisp(H, S, pts, rng, n=4, wide=0.0034, jit=0.003, seg=14, wave=0.0025):
    """a few strands together, apart from the rest (before an ear, over a temple)"""
    for i in range(n):
        o = V(*rng.normal(0, jit, 3)); P = [np.asarray(p) + o * (0.25 + 0.75 * k / (len(pts) - 1)) + V(np.sin(k * 1.9 + i) * wave, 0, np.cos(k * 1.3 + i * 2) * wave) * (k / len(pts)) for k, p in enumerate(pts)]
        H.strip(P, [wide * 0.6, wide, wide * 0.8, wide * 0.3], S.out, seg, root=0.8)

def baby(H, S, rng, n=70, span=(0, 100), long=(0.010, 0.024), wide=0.0022):
    """short fine hairs where the hairline starts"""
    for i in range(n):
        deg = rng.choice([-1, 1]) * rng.uniform(*span)
        if 79 < abs(deg) < 110:  # (the ear)
            continue
        a = S.edge_on(deg, 0.0006, rng.uniform(-0.003, 0.003)); l = rng.uniform(*long); s = np.sign(deg); b = a + V(s * 0.25 * l, 0.75 * l, -0.3 * l); c = a + V(s * 0.75 * l, 1.05 * l, -0.8 * l)
        H.strip([a, S.on(b, 0.0022)[0], S.on(c, 0.0030)[0]], [wide * 0.7, wide, wide * 0.3], S.out, 5, root=1.0, cross=2)

def tucked(m, S, under):
    """the strips where a hat sits: flat to the head"""
    k = ramp(-0.006, 0.006, under(m["v"]))
    i = np.where(k > 0)[0]
    if len(i):
        flat = S.on(m["v"][i], 0.0015)
        m["v"][i] += (flat - m["v"][i]) * k[i, None]
    return m


def band(at, axis, R=0.0105, r=0.0072, n=11):
    """a gathered band round a tie"""
    z = V(*axis) / np.linalg.norm(V(*axis))
    x = np.cross(V(0, 1, 0), z)
    x /= np.linalg.norm(x)
    y = np.cross(z, x)

    def f(P):
        q = P - at
        a, b, c = q @ x, q @ y, q @ z
        th = np.arctan2(b, a)
        k = 1 + 0.17 * np.cos(n * th) + 0.06 * np.cos(2 * n * th + 1)
        return (np.hypot(np.hypot(a, b) - R, c * 0.80) - r * k) * 0.8

    return f


# ---------- the styles
def rank(S, R):
    """how high up each root is: 0 at the hairline, 1 at the top"""
    low = S.eye[1] + np.interp(np.abs(S.turn(R)), S.line[:, 0], S.line[:, 1])
    return np.clip((R[:, 1] - low) / np.maximum(S.top - low, 0.01), 0, 1)


def front(S, half, apex=0.012, full=0.085):
    """the part of the scalp a fringe grows from: a triangle from the top of the head to the hairline"""
    return lambda p, more=0.0: (np.abs(p[:, 0]) < half * ramp(apex, full, p[:, 2] - S.mid[2]) + more) & (p[:, 2] - S.mid[2] > apex)


def round_(S, p):
    """level, round the head, away from the face"""
    th = np.radians(S.turn(p))
    return np.column_stack([np.cos(th), np.zeros(len(p)), -np.sin(th)]) * np.sign(th)[:, None]


def first(S, rng, n, half, rows, jit=0.0018):
    """roots close together along the front of the hairline, and in rows behind it: where hair's combed off the face you see where it starts"""
    return np.array([S.edge_on(d + rng.uniform(-1, 1) * half / n, 0.0, r + rng.uniform(-jit, jit)) for r in rows for d in np.linspace(-half, half, n)])


def parted(H, S, G, rng, part, n, half, rows=(0.0005, 0.0060, 0.0125, 0.0200, 0.0280)):
    """where it starts over the forehead: fine strands from the hairline, each to its own side of the parting, in under the longer ones"""
    R = first(S, rng, n, half, rows)
    sg = np.where(R[:, 0] - part >= 0, 1.0, -1.0)
    l = rng.uniform(0.052, 0.075, len(R))

    def aside(p, n):
        y = p[:, 1:2] - S.eye[1]
        d = np.column_stack([sg, np.zeros(len(p)), np.zeros(len(p))]) + V(0, 0.55, -0.15) * ramp(0.100, 0.066, y) + downhill(n) * ramp(0.030, 0.062, np.abs(p[:, :1] - part))
        return d - n * (d * n).sum(1)[:, None]

    P = G.grow(R, aside, lambda p: l - np.linalg.norm(p - R, axis=1), 0.0034 + 0.0022 * rank(S, R) + rng.uniform(0, 0.0008, len(R)), rise=0.016, stiff=0.60, hug=(-0.20, -0.18))
    for q in P:
        if len(q) > 3:
            H.strip(q, [0.0010, 0.0026, 0.0036, 0.0038, 0.0032, 0.0014], S.away, 6, deep=0.12, root=0.92, cross=2)


def fringe(H, S, G, rng, zone, half, low=0.0175, n=70, high=(0.0055, 0.0120), lean=0.0, locks=12, much=0.5, rag=0.0035, wide=0.0066, hang=0.030, side=0.020):
    """from the top of the head down over the forehead to the brows, longer at its ends"""
    R = G.roots(n, zone)
    k = 1 - ramp(0.010, 0.095, R[:, 2] - S.mid[2])
    x0 = R[:, 0] / half
    tip = S.eye[1] + low + rag * (0.7 * np.sin(x0 * 9.5 + 1.0) + rng.uniform(-0.6, 0.6, len(R))) - side * np.maximum(0, np.abs(x0) - 0.72) / 0.28

    def way(p, n):
        d = downhill(n) + V(0, 0, 1.25) * n[:, 1:2] ** 2
        d[:, 0] += x0 * 0.34 * ramp(0.2, 0.9, n[:, 1]) + lean
        return d

    P = G.grow(R, way, lambda p: p[:, 1] - tip, high[0] + (high[1] - high[0]) * k + rng.uniform(0, 0.0012, len(R)), rise=hang, stiff=0.72, hug=(-0.10, -0.06))
    P, _ = G.lock(P, locks, much)
    G.strips(H, P, wide, k, 0.011, 0.26, 0.74)


def sides(S, R, part, crown=-0.030, guard=62, back=0.0):
    """combed from a parting along the top, and from the crown behind it, down all round; kept off the face"""
    sg = np.where(R[:, 0] - part >= 0, 1.0, -1.0)
    C = V(part * 0.5, S.top, S.mid[2] + crown)

    def way(p, n):
        k = ramp(crown - 0.020, crown + 0.020, p[:, 2] - S.mid[2])[:, None]
        r = (p - C) * [1, 0, 1]
        r /= np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6)
        off = np.column_stack([sg, np.zeros(len(p)), np.full(len(p), -back)]) * k + r * (1 - k)
        a = np.abs(S.turn(p))
        return downhill(n) + off * (1.3 * ramp(0.35, 0.98, n[:, 1:2])) + round_(S, p) * (ramp(guard + 6, guard - 14, a) * ramp(0.085, 0.050, p[:, 1] - S.eye[1]))[:, None] * 1.1

    return way


def temple(H, S, rng, n=3, low=-0.036):
    """a few strands before the ears"""
    for s in (1, -1):
        ear = S.edge_on(s * 76, 0.004, 0.010)
        wisp(H, S, [ear + V(0, 0.016, 0), ear + V(s * 0.004, -0.016, 0.002), ear + V(s * 0.005, -0.050, 0.005), ear + V(s * 0.001, low - 0.046, 0.008)], rng, n, 0.0030)


def all_over(S, G, rng, n, zone, part, crown=-0.030):
    """roots for hair that falls from a parting: all over, closer together along the parting and round the crown, where each has further to go"""
    there = lambda p: ~zone(p, -0.004)
    near = lambda p: there(p) & (np.where(p[:, 2] - S.mid[2] > crown, np.abs(p[:, 0] - part), np.hypot(p[:, 0] - part * 0.5, p[:, 2] - S.mid[2] - crown)) < 0.016) & (p[:, 1] > S.top - 0.03)
    return np.concatenate([G.roots(n, there), G.roots(n // 3, near)])


def bob(S, rng):
    """to the jaw, turned in at its ends, with a full fringe"""
    H, G = Hair(), Groom(S, rng)
    zone = front(S, 0.056)
    for L in range(2):
        R = all_over(S, G, rng, (70, 150)[L], zone, 0.004)
        k = rank(S, R)
        comb = sides(S, R, 0.004)
        end = -0.108 - 0.012 * ramp(120, 50, np.abs(S.turn(R))) + rng.uniform(-0.004, 0.004, len(R))

        def way(p, n):
            return comb(p, n) - S.away(p) * ramp(-0.070, -0.112, p[:, 1:2] - S.eye[1]) * 0.95

        P = G.grow(R, way, lambda p: p[:, 1] - S.eye[1] - end, (0.0035 + 0.0040 * k, 0.0050 + 0.0095 * k**0.8)[L] + rng.uniform(0, 0.0014, len(R)), rise=(0.015, 0.045)[L])
        P, _ = G.lock(P, 34, 0.45, 2.0, (1, 0.2, 1), np.sign(R[:, 0] - 0.004))
        G.strips(H, P, 0.0092, k * (0.35, 1.0)[L], 0.017, 0.5)
    fringe(H, S, G, rng, zone, 0.056, locks=15, much=0.35)
    temple(H, S, rng, low=-0.034)
    return dict(top=H), {}, {}


def tied(H, S, G, rng, ties, zone, n=120, high=(0.0036, 0.0062), puff=0.006, part=0.0, layers=2):
    """everything but the fringe combed to a tie, or each half to its own (ties: 1: the screen's right, -1; or 0: just one)"""
    for s, tie in ties.items():
        mine = (lambda p: ~zone(p)) if s == 0 else (lambda p, s=s: ~zone(p) & ((p[:, 0] - part) * s > 0.0006))
        for L in range(layers):
            R = G.roots(n, mine)
            if s:
                R = np.concatenate([R, G.roots(n // 2, lambda p: mine(p) & (np.abs(p[:, 0] - part) < 0.012))])
            R = R[np.linalg.norm(R - tie, axis=1) > 0.014]
            e = tie + rng.normal(0, 0.0022, (len(R), 3))
            far = np.linalg.norm(R - tie, axis=1)

            def way(p, n):
                d = e - p
                d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
                return d - n * (d * n).sum(1)[:, None] * 0.9

            # a little fuller over the crown, flat at the hairline
            hi = high[L] + rng.uniform(0, 0.0016, len(R)) + puff * np.exp(-(((R[:, 2] - S.mid[2] - 0.005) / 0.045) ** 2)) * ramp(0.25, 0.9, rank(S, R)) * (0.5 + 0.5 * L)
            P = G.grow(R, way, lambda p: np.linalg.norm(p - e, axis=1) - 0.0075, hi, rise=0.030, stiff=0.60, hug=(-0.20, -0.18))
            P = [np.vstack([q, e[i]]) for i, q in enumerate(P)]
            G.strips(H, P, 0.0072, (0.25 + 0.75 * L) * np.clip(1 - far / 0.24, 0.35, 1), 0.016, 0.62, 0.70)


def framing(H, S, G, rng, low=-0.062, n=7, deg=(40, 62), wide=0.0036):
    """longer locks from the temples, down in front of the ears, curving in towards the jaw"""
    for s in (1, -1):
        R = np.array([S.edge_on(s * d, 0.0, 0.004 + 0.006 * (i % 2)) for i, d in enumerate(np.linspace(*deg, n))])
        u = np.linspace(0, 1, n)
        end = low - 0.030 * u + rng.uniform(-0.006, 0.006, n)

        def way(p, n):
            y = p[:, 1] - S.eye[1]
            # out round the cheekbone, then in
            return downhill(n) + V(0, -0.35, 0) + round_(S, p) * (0.95 * ramp(0.010, 0.050, y) - 0.30 * ramp(-0.020, -0.060, y))[:, None]

        P = G.grow(R, way, lambda p: p[:, 1] - S.eye[1] - end, 0.0075 + 0.0020 * u + rng.uniform(0, 0.001, n), rise=0.022, stiff=0.80, hug=(-0.050, 0.0))
        P, who = G.lock(P, 2, 0.45, 1.8)
        P = waved(S, P, who, rng, 0.0022, 0.075, 0.02)
        G.strips(H, P, wide, np.full(n, 0.9), 0.012, 0.18, 0.80)


def ponytail(S, rng):
    H, G = Hair(), Groom(S, rng)
    tie = S.on(V(0, S.eye[1] + 0.088, S.mid[2] - 0.085), 0.006)[0]
    zone = front(S, 0.050)
    tied(H, S, G, rng, {0: tie}, zone)
    baby(H, S, rng, 90, long=(0.008, 0.020), wide=0.0018)
    # thin enough to see the forehead through, in small locks
    fringe(H, S, G, rng, zone, 0.054, 0.0165, 56, (0.0058, 0.0105), locks=11, much=0.66, rag=0.0042, wide=0.0046, hang=0.026, side=0.016)
    framing(H, S, G, rng)
    core = [tie, tie + V(0, 0.020, -0.024), tie + V(0, 0.010, -0.058), tie + V(0, -0.044, -0.084), tie + V(0, -0.118, -0.086), tie + V(0, -0.190, -0.076), tie + V(0, -0.255, -0.084)]
    T = Hair(300, True)
    tail(T, core, rng, 74, 0.030, wide=0.0068)
    return dict(top=H, tail=T), dict(tail=dict(pts=[core[i] for i in (0, 2, 3, 4, 5)] + [core[-1] + V(0, -0.02, 0)])), dict(tie=(tie + V(0, 0.006, -0.008), V(0, 0.45, -0.9)))


def twintails(S, rng):
    H, G = Hair(), Groom(S, rng)
    ties = {s: S.on(V(s * 0.080, S.eye[1] + 0.062, S.mid[2] - 0.030), 0.006)[0] for s in (1, -1)}
    zone = front(S, 0.052)
    tied(H, S, G, rng, ties, zone, 72, puff=0.004)
    baby(H, S, rng, 80, long=(0.008, 0.018), wide=0.0018)
    fringe(H, S, G, rng, zone, 0.055, 0.0170, 66, locks=14, much=0.50, wide=0.0056, hang=0.028)
    framing(H, S, G, rng, -0.050, 6)
    parts, chains, tt = dict(top=H), {}, {}
    for s, n in ((1, "tailR"), (-1, "tailL")):
        t = ties[s]
        core = [t, t + V(s * 0.026, 0.014, -0.004), t + V(s * 0.050, -0.010, -0.006), t + V(s * 0.060, -0.070, -0.002), t + V(s * 0.056, -0.140, 0.008), t + V(s * 0.052, -0.205, 0.014), t + V(s * 0.062, -0.255, 0.018)]
        T = Hair(300 + 100 * s, True)
        tail(T, core, rng, 52, 0.0245, wide=0.0062, wave=0.010, seg=18)
        parts[n] = T
        chains[n] = dict(pts=[core[i] for i in (0, 2, 3, 4, 6)])
        tt["tie" + n[-1]] = (t + V(s * 0.008, 0.003, 0), V(s * 0.86, 0.45, -0.1))
    return parts, chains, tt


def buns(S, rng):
    H, G = Hair(), Groom(S, rng)
    ties = {s: S.on(V(s * 0.056, S.eye[1] + 0.106, S.mid[2] - 0.022), 0.006)[0] for s in (1, -1)}
    zone = front(S, 0.050)
    tied(H, S, G, rng, ties, zone, 72, puff=0.003)
    baby(H, S, rng, 80, long=(0.008, 0.018), wide=0.0018)
    fringe(H, S, G, rng, zone, 0.053, 0.0175, 62, locks=12, much=0.55, wide=0.0054, hang=0.028)
    framing(H, S, G, rng, -0.066, 7)
    for s in (1, -1):
        up = S.out(ties[s][None])[0]
        c = ties[s] + up * 0.020
        x = np.cross(up, V(0, 0, 1))
        x /= np.linalg.norm(x)
        y = np.cross(up, x)
        for i in range(64):
            # strands wound round a ball
            tilt, a0 = rng.uniform(-0.95, 0.95), rng.uniform(0, 6.3)
            R, slant = 0.0262 * (1 + rng.uniform(-0.03, 0.05)), rng.uniform(-0.35, 0.35)
            ang = np.linspace(a0, a0 + rng.uniform(2.0, 3.4), 8)
            h = R * np.sin(tilt * 1.35) + slant * 0.010 * np.sin(ang)
            r = np.sqrt(np.maximum(1e-8, R * R * 1.05 - np.minimum(h**2, R * R * 0.98)))
            P = c + (x * np.cos(ang)[:, None] + y * np.sin(ang)[:, None]) * r[:, None] + up * (h * 0.86)[:, None]
            H.strip(P, [0.0034, 0.0062, 0.0062, 0.0034], lambda C, c=c: C - c, 12, deep=0.35 * (i % 2), root=0.85)
        for i in range(5):
            a = rng.uniform(0, 6.3)
            d = x * np.cos(a) + y * np.sin(a)
            wisp(H, S, [c + d * 0.024 + up * 0.006, c + d * 0.033 + up * 0.012, c + d * 0.040 + up * (0.010 + 0.01 * rng.uniform(-1, 1))], rng, 1, 0.0016, 0.001, 6)
    return dict(top=H), {}, {"tie" + k: (ties[s] + S.out(ties[s][None])[0] * 0.003, S.out(ties[s][None])[0], 0.0215, 0.0046, 15) for k, s in (("R", 1), ("L", -1))}


def waved(S, P, who, rng, deep=0.008, length=0.085, frm=0.06):
    """a soft wave down each strand, the same for all of a lock's"""
    ph = rng.uniform(0, 6.3, int(who.max()) + 1)
    o = []
    for q, w in zip(P, who):
        if len(q) < 3:
            o.append(q)
            continue
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        out = S.away(q)
        side = np.cross(np.gradient(q, axis=0), out)
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
        a = deep * ramp(frm, frm + 0.10, s)
        t = s / length * 2 * np.pi + ph[w]
        o.append(q + side * (a * (np.sin(t) - np.sin(ph[w])))[:, None] + out * (a * 0.45 * (1 + np.cos(t)))[:, None])
    return o


def long(S, rng):
    """loose, parted near the middle, past the shoulders with a soft wave; the front drawn aside like curtains; the back swings"""
    import figure as F
    import fit

    G = Groom(S, rng, fit.fit(F.WHO).skin)
    H, B = Hair(), Hair(300, True)
    none = lambda p, more=0.0: (np.abs(S.turn(p)) < 30) & (p[:, 1] - S.eye[1] < 0.098)
    for L in range(2):
        R = all_over(S, G, rng, (84, 170)[L], none, 0.008)
        k, a = rank(S, R), np.abs(S.turn(R))
        comb = sides(S, R, 0.008, guard=66, back=0.10)
        # where each comes down: by how far round it starts
        fore = a < 96
        # (in front it's cut in layers, above the shoulders: it goes with the head)
        end = np.where(fore, -0.106 - 0.022 * ramp(96, 60, a) + rng.uniform(-0.012, 0.006, len(R)), -0.300 + rng.uniform(-0.030, 0.015, len(R)))

        def way(p, n):
            y = p[:, 1:2] - S.eye[1]
            # (from the back of the head it hangs straight down: it doesn't follow the neck in)
            k = (ramp(0.035, -0.015, y[:, 0]) * np.where(fore, 0.0, 1.0))[:, None]
            # behind the shoulders, not over them
            return comb(p, n) * (1 - k) + V(0, -1, 0) * k + (V(0, 0, -1.0) * ramp(-0.100, -0.050, p[:, 2:3]) + V(-1, 0, 0) * np.sign(p[:, :1]) * np.clip(np.abs(p[:, :1]) - 0.090, 0, 0.1) * 12) * ramp(-0.05, -0.11, y) * np.where(fore, 0.10, 1.0)[:, None]

        P = G.grow(R, way, lambda p: p[:, 1] - S.eye[1] - end, (0.0035 + 0.0040 * k, 0.0050 + 0.0090 * k**0.8)[L] + rng.uniform(0, 0.0014, len(R)), rise=(0.015, 0.045)[L], most=90, off=0.020)
        # (one that went astray round the crown isn't kept)
        wide = np.array([np.abs(q[np.abs(q[:, 1] - S.eye[1] + 0.035) < 0.065, 0]).max(initial=0) for q in P])
        P = [q if w < 0.104 else q[:1] for q, w in zip(P, wide)]
        P, who = G.lock(P, 40, 0.50, 1.8, (1, 0.3, 1), np.sign(R[:, 0] - 0.008) * (1 + fore))
        P = waved(S, P, who, rng, 0.0055, 0.095, 0.14)
        for h, m in ((H, fore), (B, ~fore)):
            G.strips(h, [q for q, x in zip(P, m) if x], 0.0088, (k * (0.35, 1.0)[L])[m], 0.020, 0.40)
    # the curtains
    for s in (1, -1):
        u = np.linspace(0, 1, 13)
        R = np.array([S.on(V(0.008 + s * (0.0015 + 0.012 * x), S.top, S.mid[2] + 0.085 - 0.050 * x), 0.0)[0] for x in u])
        end = -0.040 - 0.060 * u + rng.uniform(-0.006, 0.006, 13)

        def way(p, n):
            y = p[:, 1] - S.eye[1]
            return downhill(n) + V(s * 0.95, 0, 0.55) * n[:, 1:2] ** 2 + round_(S, p) * (1.05 * ramp(0.085, 0.035, y) * ramp(-0.050, 0.0, y) - 0.25 * ramp(-0.02, -0.07, y))[:, None]

        P = G.grow(R, way, lambda p: p[:, 1] - S.eye[1] - end, 0.0115 + 0.0030 * (1 - u) + rng.uniform(0, 0.001, 13), rise=0.035, stiff=0.78, hug=(-0.020, 0.030))
        P, _ = G.lock(P, 3, 0.5, 1.6)
        G.strips(H, P, 0.0058, np.full(13, 0.95), 0.014, 0.24, 0.78)
    parted(H, S, G, rng, 0.008, 40, 42)
    baby(H, S, rng, 70, span=(0, 90), long=(0.005, 0.013), wide=0.0011)
    return dict(top=H, back=B), dict(back=dict(pts=[V(0, S.eye[1] + y, z) for y, z in ((-0.030, S.mid[2] - 0.095), (-0.095, -0.112), (-0.165, -0.122), (-0.235, -0.122), (-0.310, -0.122))], stiff=34)), {}


def close(H, S, G, rng, n=420, top=0.100, back=0.0, long=(0.020, 0.042), high=(0.0018, 0.0058)):
    """short at the sides and behind, lying the way it's brushed: forwards (back: -) or backwards (+)"""
    # (none between the whiskers and the ear)
    by_ear = lambda p: (np.abs(S.turn(p)) > 80) & (np.abs(S.turn(p)) < 110) & (p[:, 1] - S.eye[1] < 0.034)
    R = G.roots(n, lambda p: (p[:, 1] - S.eye[1] < top) & (np.abs(S.turn(p)) > 34) & ~by_ear(p))
    k = np.clip((R[:, 1] - S.eye[1] + 0.066) / (top + 0.066), 0, 1)
    l = (long[0] + (long[1] - long[0]) * k) * rng.uniform(0.85, 1.2, len(R))
    lean = rng.normal(0, 0.10, R.shape)
    way = lambda p, n: downhill(n) * (1 - 0.5 * max(0.0, back)) + round_(S, p) * back + lean
    low = S.eye[1] + np.interp(np.abs(S.turn(R)), S.line[:, 0], S.line[:, 1]) - 0.004
    P = G.grow(R, way, lambda p: np.minimum(l - np.linalg.norm(p - R, axis=1), np.where(np.abs(S.turn(R)) > 100, p[:, 1] - low, 1)), high[0] + (high[1] - high[0]) * k + rng.uniform(0, 0.0008, len(R)), rise=0.012, step=0.0045, hug=(-0.20, -0.18))
    # (finest round the ears, where you'd see each one's end)
    a = np.abs(S.turn(R))
    ear = ramp(54, 70, a) * ramp(122, 106, a) * ramp(0.060, 0.030, R[:, 1] - S.eye[1])
    G.strips(H, P, 0.0036 * (1 - 0.55 * ear), 0.45 + 0.35 * k, 0.012, 0.12, 0.96, least=2)


def crop(S, rng):
    """his: short at the sides, longer on top and parted a little to one side, its front swept over the forehead to both"""
    H, G = Hair(), Groom(S, rng)
    baby(H, S, rng, 110, span=(40, 180), long=(0.006, 0.012), wide=0.0020)
    close(H, S, G, rng, 600, 0.096, -0.30)
    part = -0.020
    C = V(part, S.top, S.mid[2] - 0.050)
    for L in range(2):
        R = np.concatenate([G.roots((60, 150)[L], lambda p: p[:, 1] - S.eye[1] > 0.070 + 0.018 * (p[:, 2] < S.mid[2])), G.roots((20, 60)[L], lambda p: (np.abs(p[:, 0] - part) < 0.016) & (p[:, 2] - S.mid[2] > -0.060) & (p[:, 1] - S.eye[1] > 0.086))])
        z, sg = R[:, 2] - S.mid[2], np.where(R[:, 0] > part, 1.0, -1.0)
        far = np.clip(np.abs(R[:, 0] - part) / 0.07, 0, 1)
        k = ramp(0.105, 0.02, z) * (1 - 0.5 * far)
        # the longest in front: to the brow's end on the one side, shorter on the other
        l = np.where(sg > 0, 0.104, 0.082) + 0.018 * ramp(0.0, 0.06, z) - 0.018 * far + rng.uniform(-0.010, 0.010, len(R))
        gone, last = np.zeros(len(R)), [R.copy()]

        def way(p, n):
            gone[:] += np.linalg.norm(p - last[0], axis=1)
            last[0] = p.copy()
            r = (p - C) * [1, 0, 1]
            r /= np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6)
            f = ramp(-0.050, 0.015, p[:, 2:3] - S.mid[2])
            d = (r * (1 - f) + V(0, 0, 0.80) * f) * (1.15 * ramp(0.05, 0.9, n[:, 1:2])) + downhill(n) * 0.8
            # aside, more and more as it comes over the forehead
            d += np.column_stack([sg, np.zeros(len(p)), np.zeros(len(p))]) * f * (0.42 + 0.50 * ramp(0.112, 0.060, p[:, 1:2] - S.eye[1]))
            return d

        stop = lambda p: np.minimum(l - gone, np.where(np.abs(S.turn(p)) < 52, p[:, 1] - S.eye[1] - 0.024, p[:, 1] - S.eye[1] - 0.040))
        # up at the parting, and over
        hi = (0.0065 + 0.0035 * k, 0.0125 + 0.0095 * k)[L] + rng.uniform(-0.0008, 0.0022, len(R))
        P = G.grow(R, way, stop, hi, rise=(0.016, 0.024)[L], stiff=0.72, hug=(-0.20, -0.18))
        P, _ = G.lock(P, 34, 0.66, 1.5, side=sg)
        G.strips(H, P, 0.0058, (0.25 + 0.75 * L) * (0.50 + 0.50 * k), 0.011, 0.18, 0.70, least=6)
    parted(H, S, G, rng, part, 30, 40)
    return dict(top=H), {}, {}


def slick(S, rng):
    """his: up from the forehead and back, close at the sides"""
    H, G = Hair(), Groom(S, rng)

    def way(p, n):
        f = ramp(-0.060, 0.030, p[:, 2:3] - S.mid[2])
        d = V(0, 0, -1.0) * (0.35 + 0.65 * f) + downhill(n) * (1 - f)
        d = d - n * (d * n).sum(1)[:, None]
        d[:, 0] += p[:, 0] * 2.5
        return d

    baby(H, S, rng, 110, span=(30, 180), long=(0.006, 0.012), wide=0.0020)
    close(H, S, G, rng, 540, 0.100, 0.85)
    for L in range(2):
        # (behind the first rows, which cover where these start)
        R = G.roots((70, 170)[L], lambda p: p[:, 1] - S.eye[1] > 0.086 - 0.002 * (p[:, 2] < S.mid[2]))
        k = ramp(-0.05, 0.09, R[:, 2] - S.mid[2])
        end = 0.030 + 0.030 * rng.uniform(0, 1, len(R))

        # up off the forehead first
        hi = (0.0060 + 0.0060 * k, 0.0105 + 0.0120 * k)[L] * (1 - 0.45 * np.minimum(1, np.abs(R[:, 0]) / 0.062) ** 2) + rng.uniform(0, 0.0016, len(R))
        P = G.grow(R, way, lambda p: np.where(p[:, 2] - S.mid[2] > -0.050, 1.0, p[:, 1] - S.eye[1] - end), hi, rise=0.020, stiff=0.66, hug=(-0.20, -0.18))
        P, _ = G.lock(P, 46, 0.40, 1.6)
        G.strips(H, P, 0.0068, (0.25 + 0.75 * L) * (0.5 + 0.5 * k), 0.014, 0.35, 0.72)
    # the first rows, fine and close: flat where they leave the forehead, over the rest further back
    R = first(S, rng, 52, 60, (0.0005, 0.0060, 0.0130))
    a = np.minimum(1, np.abs(R[:, 0]) / 0.062)
    l = rng.uniform(0.085, 0.130, len(R))
    gone, last = np.zeros(len(R)), [R.copy()]

    def stop(p):
        gone[:] += np.linalg.norm(p - last[0], axis=1)
        last[0] = p.copy()
        return l - gone

    P = G.grow(R, way, stop, 0.0235 * (1 - 0.45 * a**2) + rng.uniform(0, 0.0020, len(R)), rise=0.046, stiff=0.66, hug=(-0.20, -0.18))
    P, _ = G.lock(P, 30, 0.30, 1.6)
    for q in P:
        if len(q) > 4:
            H.strip(q[np.unique(np.r_[np.arange(0, len(q) - 1, 2), len(q) - 1])], [0.0012, 0.0030, 0.0042, 0.0046, 0.0040, 0.0016], S.away, 9, deep=0.06, root=0.94)
    baby(H, S, rng, 60, span=(0, 56), long=(0.006, 0.013), wide=0.0011)
    return dict(top=H), {}, {}
