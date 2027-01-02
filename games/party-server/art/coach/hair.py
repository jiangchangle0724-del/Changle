"""Hair as what it is: many thin strips of strands, in layers, lying on the head and hanging from it. Each strip is a ribbon whose
strands are drawn by the page (stage/hair.ts): here only where it runs, how wide it is, which way it faces, and how deep in it lies."""
import numpy as np
from clay import V, smin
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
            self.v.append(C + B * (w * a)[:, None] - N_ * (w * bow * a * a)[:, None]); n = N_ + B * a * (0.55 if cross > 2 else 0.35); self.n.append(n / np.linalg.norm(n, axis=1, keepdims=True))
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
        self.eye = V(0, e[1], e[2]); self.mid = V(0, e[1] + 0.022, e[2] - 0.078); self.line = np.array(line, float)
        m = v[:, 1] > e[1] - 0.13; tt = t[m[t].all(1)]; self.f = Field(v, n, tt, 0.004, 0.045); self.top = v[np.unique(tt)][:, 1].max()
        g = np.linspace(0.02, 0.24, 90); self._g = g
        # how far the skin is from the middle, each way
    def out(self, C):
        d = C - self.mid; return d / np.linalg.norm(d, axis=1, keepdims=True)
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
LINE_B = [[0, 0.076], [14, 0.077], [30, 0.071], [46, 0.054], [58, 0.026], [70, -0.006], [78, -0.022], [88, 0.004], [102, 0.002], [118, -0.030], [140, -0.058], [180, -0.066]]

def lay(S, a, b, lifts, arch=0.0, mids=None):
    """a line over the head from a to b, off it by lifts"""
    n = len(lifts); k = np.linspace(0, 1, n)[:, None]; P = np.asarray(a) * (1 - k) + np.asarray(b) * k
    P = P + S.out(P) * (arch * np.sin(np.pi * k)); Q = S.on(P, np.array(lifts)); return Q

def combed(H, S, tie, rng, n=64, layers=2, wide=0.0088, span=(0, 180), lift=0.0030, loose=0.0016, frm=None):
    """from all along the hairline back to a tie"""
    for L in range(layers):
        for i, x in enumerate(np.linspace(-1, 1, n - 6 * L) + rng.uniform(-0.4, 0.4, n - 6 * L) / n):
            deg = np.sign(x) * (span[0] + (span[1] - span[0]) * abs(x)); up = -0.0030 + rng.uniform(0, 0.005) + 0.006 * (layers - 1 - L)
            a = S.edge_on(deg, 0.0012, up); hi = lift + 0.0026 * L + rng.uniform(0, loose)
            e = tie + S.out(tie[None])[0] * rng.uniform(-0.003, 0.003) + V(*rng.normal(0, 0.003, 3))
            k = np.linspace(0, 1, 6)[:, None]; P = a * (1 - k) + e * k; P = P + S.out(P) * 0.05 * np.sin(np.pi * k); Q = S.on(P, hi * np.clip(k[:, 0] * 5, 0.35, 1)); Q[0] = a; Q[-1] = e
            H.strip(Q, [wide * 0.75, wide, wide * 0.95, wide * 0.72, wide * 0.42], S.out, 12, deep=0.55 * (1 - L / max(1, layers - 1)) if layers > 1 else 0, root=0.62)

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

def bangs(H, S, rng, low=0.0, n=13, each=5, half=0.058, wide=0.0040, layers=2, see=0.10, side=0.5, back=0.030, puff=0.0, draw=0.62):
    """a light fringe from the top of the head down to the brows: small locks whose strands come together towards their ends, longer at the temples"""
    for L in range(layers):
        for g in range(n):
            # a lock: where it ends, and how far
            c = ((g + 0.5 + 0.5 * L) / n * 2 - 1) + 0.03 * rng.uniform(-1, 1)
            far, sg = abs(c), np.sign(c) or 1.0
            q = rng.uniform(-1, 1)
            tip = S.eye[1] + 0.0185 + low + 0.0035 * q - 0.006 * far**2 - 0.032 * max(0, far - 0.75)
            lean = 0.0045 * side * far * sg + 0.0025 * q
            for i in range(each):
                if rng.random() < see:
                    continue
                o = ((i + rng.uniform(0.2, 0.8)) / each * 2 - 1) / n * 1.25
                x, e = c + o, c + o * (1 - draw)
                hi = 0.0085 + 0.0022 * L + puff + rng.uniform(-0.0010, 0.0012)
                y1 = tip + rng.uniform(-0.0035, 0.0050) + 0.006 * abs(o) * n * (1 - draw)
                P = [
                    S.on(V(x * half * 0.34, S.top + 0.03, S.mid[2] + back * 0.5 + 0.014 * (1 - far) - 0.010 * L), 0.0010)[0],
                    S.on(V(x * half * 0.66, S.eye[1] + 0.094, S.mid[2] + 0.080), hi)[0],
                    S.on(V(x * half * 0.88, S.eye[1] + 0.062, S.mid[2] + 0.100), hi + 0.0010)[0],
                    S.on(V((x * 0.45 + e * 0.55) * half + lean * 0.4, (S.eye[1] + 0.062 + y1) / 2, S.mid[2] + 0.100), hi - 0.0005)[0],
                    S.on(V(e * half * (1.02 + 0.06 * side) + lean, y1, S.mid[2] + 0.100), 0.0045 + 0.001 * L)[0],
                ]
                H.strip(P, [wide * 0.9, wide * 1.15, wide, wide * 0.72, wide * 0.34], S.out, 12, deep=0.45 * (1 - L), root=0.72)


def wisp(H, S, pts, rng, n=4, wide=0.0034, jit=0.003, seg=14, wave=0.0025):
    """a few strands together, apart from the rest (before an ear, over a temple)"""
    for i in range(n):
        o = V(*rng.normal(0, jit, 3)); P = [np.asarray(p) + o * (0.25 + 0.75 * k / (len(pts) - 1)) + V(np.sin(k * 1.9 + i) * wave, 0, np.cos(k * 1.3 + i * 2) * wave) * (k / len(pts)) for k, p in enumerate(pts)]
        H.strip(P, [wide * 0.6, wide, wide * 0.8, wide * 0.3], S.out, seg, root=0.8)

def baby(H, S, rng, n=70, span=(0, 100), long=(0.010, 0.024), wide=0.0022):
    """short fine hairs where the hairline starts"""
    for i in range(n):
        deg = rng.choice([-1, 1]) * rng.uniform(*span); a = S.edge_on(deg, 0.0006, rng.uniform(-0.003, 0.003)); l = rng.uniform(*long); s = np.sign(deg); b = a + V(s * 0.25 * l, 0.75 * l, -0.3 * l); c = a + V(s * 0.75 * l, 1.05 * l, -0.8 * l)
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
def temple(H, S, rng, n=7, low=-0.036, fan=0.026, off=0.0070):
    """a longer lock at each temple, and a few strands before the ears"""
    for s in (1, -1):
        for i in range(n):
            k = i / max(1, n - 1); q = rng.uniform(-1, 1)
            a = S.on(V(s * (0.016 + 0.006 * k), S.top + 0.02, S.mid[2] + 0.030 - 0.010 * k), 0.0015)[0]; b = S.on(V(s * (0.046 + 0.006 * k), S.eye[1] + 0.078, S.mid[2] + 0.070), 0.0110)[0]; c = S.on(V(s * (0.062 + 0.004 * k), S.eye[1] + 0.036, S.mid[2] + 0.066), 0.0110)[0]
            d = S.on(V(s * (0.069 + 0.003 * k), S.eye[1] - 0.004 - 0.008 * k, S.mid[2] + 0.056), off + 0.0015)[0]; e = S.on(V(s * (0.072 + 0.003 * k), S.eye[1] + low - fan * k + 0.005 * q, S.mid[2] + 0.046), off)[0]
            H.strip([a, b, c, d, e], [0.0036, 0.0050, 0.0044, 0.0032, 0.0012], S.out, 14, deep=0.3 * (i % 2), root=0.75)
        ear = S.edge_on(s * 77, 0.003, 0.004); wisp(H, S, [ear + V(0, 0.012, 0), ear + V(s * 0.004, -0.018, 0.002), ear + V(s * 0.005, -0.050, 0.006), ear + V(s * 0.001, -0.078, 0.010)], rng, 4, 0.0026)

def ponytail(S, rng):
    H = Hair(); tie = S.on(V(0, S.eye[1] + 0.088, S.mid[2] - 0.085), 0.006)[0]
    combed(H, S, tie, rng, 74, 2, lift=0.0042, loose=0.0026); baby(H, S, rng, 90, long=(0.008, 0.020), wide=0.0018)
    bangs(H, S, rng); temple(H, S, rng)
    core = [tie, tie + V(0, 0.020, -0.024), tie + V(0, 0.010, -0.058), tie + V(0, -0.044, -0.084), tie + V(0, -0.118, -0.086), tie + V(0, -0.190, -0.076), tie + V(0, -0.255, -0.084)]
    T = Hair(300, True); tail(T, core, rng, 74, 0.030, wide=0.0068)
    return dict(top=H, tail=T), dict(tail=dict(pts=[core[i] for i in (0, 2, 3, 4, 5)] + [core[-1] + V(0, -0.02, 0)])), dict(tie=(tie + V(0, 0.006, -0.008), V(0, 0.45, -0.9)))

def to_sides(H, S, ties, rng, n=30, lift=0.0042):
    """parted down the middle, each half combed to its own tie"""
    for s in (1, -1):
        tie = ties[s]
        for L in range(2):
            for i in range(n):
                deg = s * (6 + 172 * (i + 0.5) / n + rng.uniform(-2, 2)); a = S.edge_on(deg, 0.0012, -0.003 + rng.uniform(0, 0.005) + 0.006 * (1 - L)); e = tie + V(*rng.normal(0, 0.0028, 3)); k = np.linspace(0, 1, 6)[:, None]
                P = a * (1 - k) + e * k; P = P + S.out(P) * 0.04 * np.sin(np.pi * k); Q = S.on(P, (lift + 0.0026 * L + rng.uniform(0, 0.0024)) * np.clip(k[:, 0] * 5, 0.35, 1)); Q[0] = a; Q[-1] = e
                H.strip(Q, [0.0062, 0.0086, 0.0080, 0.0060, 0.0036], S.out, 11, deep=0.5 * (1 - L), root=0.62)
            for i in range(40):
                # and from the parting itself: over the crown and down the back to the nape
                u = (i + rng.uniform(0.2, 0.8)) / 40
                f = np.radians(-38 + 168 * u)
                a = S.on(S.mid + V(s * 0.0015, np.cos(f) * 0.1, -np.sin(f) * 0.1), 0.0015 + 0.001 * L)[0]
                e = tie + V(*rng.normal(0, 0.0028, 3))
                k = np.linspace(0, 1, 7)[:, None]
                P = a * (1 - k) + e * k
                P = P + S.out(P) * 0.04 * np.sin(np.pi * k)
                Q = S.on(P, (lift + 0.0026 * L + rng.uniform(0, 0.0024)) * np.clip(k[:, 0] * 4, 0.3, 1))
                Q[0], Q[-1] = a, e
                H.strip(Q, [0.0070, 0.0092, 0.0086, 0.0064, 0.0036], S.out, 11, deep=0.5 * (1 - L), root=0.66)


def twintails(S, rng):
    H = Hair(); ties = {s: S.on(V(s * 0.080, S.eye[1] + 0.062, S.mid[2] - 0.030), 0.006)[0] for s in (1, -1)}
    to_sides(H, S, ties, rng); baby(H, S, rng, 80, long=(0.008, 0.018), wide=0.0018); bangs(H, S, rng, see=0.05, n=14); temple(H, S, rng, 6)
    parts, chains, tt = dict(top=H), {}, {}
    for s, n in ((1, "tailR"), (-1, "tailL")):
        t = ties[s]; core = [t, t + V(s * 0.026, 0.014, -0.004), t + V(s * 0.050, -0.010, -0.006), t + V(s * 0.060, -0.070, -0.002), t + V(s * 0.056, -0.140, 0.008), t + V(s * 0.052, -0.205, 0.014), t + V(s * 0.062, -0.255, 0.018)]
        T = Hair(300 + 100 * s, True); tail(T, core, rng, 52, 0.0245, wide=0.0062, wave=0.010, seg=18); parts[n] = T; chains[n] = dict(pts=[core[i] for i in (0, 2, 3, 4, 6)]); tt["tie" + n[-1]] = (t + V(s * 0.008, 0.003, 0), V(s * 0.86, 0.45, -0.1))
    return parts, chains, tt

def falls(H, S, rng, part, end, n=46, layers=3, wide=0.0084, frm=40, to=178, curl=0.0, fat=0.0, neck=0.060, seg=17, tuck=0.0, front=None, wave=0.0, start=0.0):
    """from a parting along the top down all round: in at the nape, out over the ears, its ends at `end` above (m, from between the eyes)"""
    for L in range(layers):
        for i in range(n):
            s = 1 if i % 2 else -1; deg = frm + (to - frm) * ((i // 2 + rng.uniform(0.1, 0.9)) / (n / 2)); th = np.radians(deg); q = rng.uniform(-1, 1)
            z0 = S.mid[2] + 0.058 * np.cos(th) - 0.014 + start; hi = 0.0060 + 0.0030 * L + fat * (0.6 + 0.4 * L / max(1, layers - 1)) + rng.uniform(0, 0.002)
            a = S.on(V(part + s * 0.0015, S.top + 0.03, z0), 0.002 + 0.001 * L)[0]; b = S.on(V(part * 0.5 + s * 0.050 * np.sin(th) + s * 0.016 * np.clip((172 - deg) / 50, 0.06, 1), S.eye[1] + 0.090, S.mid[2] + 0.060 * np.cos(th)), hi)[0]
            d = V(s * np.sin(th), 0, np.cos(th)); c = S.on(V(0, S.eye[1] + 0.042, S.mid[2]) + d * 0.1, hi + 0.001)[0]; e = S.on(V(0, S.eye[1] - 0.006, S.mid[2]) + d * 0.1, hi + 0.0015)[0]
            P = [a, b, c, e]; r0 = np.hypot(e[0], e[2] - S.mid[2]); stop = S.eye[1] + end + 0.010 * q + (front(deg) if front else 0); m = max(2, int(round((e[1] - stop) / 0.055)))
            ph = rng.uniform(0, 6.3)
            for j in range(1, m + 1):
                k = j / m; y = e[1] + (stop - e[1]) * k; r = r0 * (1 - k ** 0.8) + (max(neck + 0.006 * L + fat * 0.5, r0 * (0.86 if deg < 110 else 0.66))) * k ** 0.8 - curl * k ** 2.4; t2 = th - tuck * k * (1 if deg < 120 else 0.2)
                P.append(V(s * np.sin(t2) * r + wave * np.sin(ph + y * 60) * k, y, S.mid[2] + np.cos(t2) * r + wave * np.cos(ph + y * 60) * k))
            H.strip(P, [wide * 0.8, wide, wide * 1.05, wide, wide * 0.8, wide * 0.36], S.out if curl or end > -0.2 else (lambda C: (C - V(0, 0, S.mid[2])) * [1, 0.02, 1]), seg, deep=0.62 * (1 - L / max(1, layers - 1)), root=0.70)

def bob(S, rng):
    H = Hair(); falls(H, S, rng, 0.006, -0.112, n=52, layers=3, frm=44, curl=0.016, fat=0.0030, neck=0.066, front=lambda d: -0.010 * np.exp(-((d - 60) / 30) ** 2))
    bangs(H, S, rng, see=0.0, n=14, half=0.060, low=-0.001, puff=0.0015, back=0.012, draw=0.45); temple(H, S, rng, 5, low=-0.040, fan=0.040, off=0.0060)
    return dict(top=H), {}, {}

def long(S, rng):
    """loose, parted near the middle, over the shoulders' back; the ends swing"""
    H = Hair()
    baby(H, S, rng, 50, long=(0.008, 0.018), wide=0.0018)
    falls(H, S, rng, 0.010, -0.150, n=30, layers=2, frm=48, fat=0.0020, neck=0.066, wide=0.0084, to=98, front=lambda d: -0.030 * (d > 75))
    for s in (1, -1):
        # curtain bangs, out over the temples
        for i in range(16):
            k = i / 15
            q = rng.uniform(-1, 1)
            a = S.on(V(0.010 + s * 0.0015, S.top + 0.02, S.mid[2] + 0.050 - 0.020 * k), 0.002)[0]
            b = S.on(V(0.006 + s * (0.018 + 0.018 * k), S.eye[1] + 0.084, S.mid[2] + 0.090), 0.0125)[0]
            c = S.on(V(s * (0.036 + 0.020 * k), S.eye[1] + 0.046, S.mid[2] + 0.092), 0.0130)[0]
            d = S.on(V(s * (0.062 + 0.012 * k), S.eye[1] + 0.004 - 0.010 * k, S.mid[2] + 0.076), 0.0105)[0]
            H.strip([a, b, c, d, d + V(s * (0.008 + 0.003 * k), -0.046 - 0.050 * k + 0.006 * q, -0.012)], [0.0040, 0.0056, 0.0056, 0.0044, 0.0018], S.out, 15, deep=0.25 * (i % 3) / 2, root=0.75)
    B = Hair(300, True)
    for L in range(3):
        for i in range(44):
            x = (i + rng.uniform(0.1, 0.9)) / 44 * 2 - 1
            th = np.pi - x * np.radians(84)
            ph, w = rng.uniform(0, 6.3), 0.0075
            hi = 0.0060 + 0.0030 * L + rng.uniform(0, 0.002)
            sg = np.sign(x) or 1.0
            z0 = S.mid[2] + 0.050 * np.cos(th) - 0.014
            a = S.on(V(0.010 * max(0, 1 - abs(x)) + sg * 0.0015, S.top + 0.03, z0), 0.002 + 0.001 * L)[0]
            d = V(np.sin(th), 0, np.cos(th))
            b = S.on(V(x * 0.055, S.eye[1] + 0.088, S.mid[2] + 0.066 * np.cos(th)), hi)[0]
            c, e = S.on(V(0, S.eye[1] + 0.040, S.mid[2]) + d * 0.1, hi + 0.001)[0], S.on(V(0, S.eye[1] - 0.006, S.mid[2]) + d * 0.1, hi + 0.0015)[0]
            end = S.eye[1] - 0.315 + 0.055 * abs(x) ** 2 + rng.uniform(-0.035, 0.02)
            P = [a, b, c, e]
            for y in np.linspace(e[1] - 0.045, end, 7):
                # from the back of the head down over the shoulder blades
                k = np.clip((e[1] - y) / 0.12, 0, 1)
                wob = 0.0045 * k
                P.append(V(x * (0.076 + 0.020 * k) * (1 + 0.10 * np.clip((e[1] - y - 0.12) / 0.15, 0, 1)) + wob * np.sin(ph + y * 42), y, (S.mid[2] - 0.088) * (1 - k) + (-0.118 + 0.062 * abs(x) ** 2.2) * k - 0.004 * L + 0.003 * np.cos(ph + y * 42) + (1 - k) * 0.088 * (1 + np.cos(th)) * 0.9))
            B.strip(P, [w * 0.8, w, w * 1.1, w * 1.1, w * 1.05, w * 0.95, w * 0.8, w * 0.35], lambda C: np.where(C[:, 1:2] > S.eye[1] - 0.02, S.out(C), V(0, 0.05, -1) + V(1, 0, 0) * C[:, :1] * 9), 24, deep=0.55 * (1 - L / 2), root=0.7)
    return dict(top=H, back=B), dict(back=dict(pts=[V(0, S.eye[1] + y, z) for y, z in ((-0.030, S.mid[2] - 0.095), (-0.095, -0.112), (-0.165, -0.122), (-0.235, -0.122), (-0.310, -0.122))], stiff=34)), {}


def buns(S, rng):
    H = Hair(); ties = {s: S.on(V(s * 0.056, S.eye[1] + 0.106, S.mid[2] - 0.022), 0.006)[0] for s in (1, -1)}
    to_sides(H, S, ties, rng); baby(H, S, rng, 80, long=(0.008, 0.018), wide=0.0018); bangs(H, S, rng, see=0.05, n=13); temple(H, S, rng, 6, low=-0.046, fan=0.030)
    for s in (1, -1):
        up = S.out(ties[s][None])[0]; c = ties[s] + up * 0.020; x = np.cross(up, V(0, 0, 1)); x /= np.linalg.norm(x); y = np.cross(up, x)
        for i in range(64):
            # strands wound round a ball
            tilt = rng.uniform(-0.95, 0.95); a0 = rng.uniform(0, 6.3); R = 0.0262 * (1 + rng.uniform(-0.03, 0.05)); lean = rng.uniform(-0.35, 0.35); ang = np.linspace(a0, a0 + rng.uniform(2.0, 3.4), 8)
            h_ = R * np.sin(tilt * 1.35) + lean * 0.010 * np.sin(ang * 1.0); r_ = np.sqrt(np.maximum(1e-8, R * R * 1.05 - np.minimum(h_ ** 2, R * R * 0.98))); P = c + (x * np.cos(ang)[:, None] + y * np.sin(ang)[:, None]) * r_[:, None] + up * (h_ * 0.86)[:, None]
            H.strip(P, [0.0034, 0.0062, 0.0062, 0.0034], lambda C, c=c: C - c, 12, deep=0.35 * (i % 2), root=0.85)
        for i in range(5): a = rng.uniform(0, 6.3); d = x * np.cos(a) + y * np.sin(a); wisp(H, S, [c + d * 0.024 + up * 0.006, c + d * 0.033 + up * 0.012, c + d * 0.040 + up * (0.010 + 0.01 * rng.uniform(-1, 1))], rng, 1, 0.0016, 0.001, 6)
    return dict(top=H), {}, {"tie" + k: (ties[s] + S.out(ties[s][None])[0] * 0.003, S.out(ties[s][None])[0], 0.0215, 0.0046, 15) for k, s in (("R", 1), ("L", -1))}

def close_sides(H, S, rng, top, back, across=34, up=17):
    """the sides and the back: short and lying down, stroked one way (back: towards the face, -, or away from it, +)"""
    spots = [((i + rng.uniform(0, 1)) / across, (j + rng.uniform(0, 1)) / up) for j in range(up) for i in range(across)]
    # (from the bottom up: each row lies over the one under it)
    for u, y in spots:
        deg = (34 + 146 * u) * rng.choice([-1, 1])
        th, low = np.radians(deg), S.edge(deg)[1]
        a = S.on(V(np.sin(th) * 0.1, low + (S.eye[1] + top - low) * y, S.mid[2] + np.cos(th) * 0.1), 0.0010)[0]
        l = (0.015 + 0.022 * y) * rng.uniform(0.8, 1.2)
        side = V(-np.cos(th), 0, np.sin(th)) * np.sign(deg)
        d = V(0, -1 + 0.5 * max(0, back), 0) - side * back + V(*rng.normal(0, 0.13, 3))
        hi = 0.0022 + 0.0036 * y + rng.uniform(0, 0.0012)
        H.strip([a, S.on(a + d * l * 0.5, hi)[0], S.on(a + d * l, hi * 0.8)[0]], [0.0048, 0.0064, 0.0030], S.out, 4, deep=0.0, root=0.94, cross=2)


def crop(S, rng):
    """his: short at the sides, longer and loose on top, its front falling over the forehead in a few locks, a little to one side"""
    H = Hair()
    baby(H, S, rng, 110, span=(40, 180), long=(0.006, 0.012), wide=0.0020)
    close_sides(H, S, rng, 0.106, -0.35)
    # the top: from a whorl at the crown outwards, in locks
    w = V(-0.012, S.top, S.mid[2] - 0.052)
    for L in range(3):
        for g in range(46):
            ang = np.radians((g * 137.5 + 40 * L) % 360 - 180)
            r = 0.006 + 0.098 * np.sqrt((g + rng.uniform(0, 1)) / 46)
            root = S.on(w + V(np.sin(ang) * r * 0.68, 0.02, np.cos(ang) * r), 0.0015)[0]
            f = V(np.sin(ang) * 0.80 + 0.18, 0, np.cos(ang) * 0.9 + 0.42)
            f /= np.linalg.norm(f)
            l = (0.052 + 0.014 * rng.uniform(-1, 1)) * (1 - 0.30 * max(0, -np.cos(ang)))
            hi = 0.0110 + 0.0034 * L + rng.uniform(-0.002, 0.004)
            across = np.cross(f, V(0, 1, 0))
            for i in range(4):
                o = ((i + 0.5) / 4 * 2 - 1) * 0.0105
                a = S.on(root + across * o, 0.0015)[0]
                b = S.on(a + f * l * 0.40 + V(0, 0.006, 0), hi)[0]
                c = S.on(b + f * l * 0.38 - across * o * 0.45 - V(0, 0.005, 0), hi * 0.95)[0]
                e = S.on(c + f * l * (0.30 + 0.08 * rng.random()) - across * o * 0.45 - V(0, 0.015, 0), hi * 0.58 + rng.uniform(0, 0.002))[0]
                H.strip([a, b, c, e], [0.0042, 0.0058, 0.0046, 0.0014], S.out, 7, deep=0.5 * (1 - L / 2), root=0.66, cross=3 if L == 2 else 2)
    # over the forehead
    for L in range(2):
        for g in range(8):
            c = ((g + 0.5 + 0.5 * L) / 8 * 2 - 1) + 0.05 * rng.uniform(-1, 1)
            q = rng.uniform(-1, 1)
            tip, lean = S.eye[1] + 0.034 + 0.008 * q + 0.020 * max(0, -c) ** 1.5 + 0.005 * L, 0.018 + 0.007 * q
            for i in range(5):
                o = ((i + rng.uniform(0.2, 0.8)) / 5 * 2 - 1) * 0.15
                x, e = c + o, c + o * 0.16
                hi = 0.0155 + 0.0025 * L + rng.uniform(-0.001, 0.0015)
                P = [
                    S.on(V(x * 0.030 - 0.010, S.top + 0.02, S.mid[2] + 0.026 - 0.01 * L), 0.0020)[0],
                    S.on(V(x * 0.045 - 0.002, S.eye[1] + 0.100, S.mid[2] + 0.080), hi)[0],
                    S.on(V(x * 0.055 + lean * 0.35, S.eye[1] + 0.072, S.mid[2] + 0.098), hi - 0.0010)[0],
                    S.on(V(e * 0.060 + lean * 0.75, (S.eye[1] + 0.072 + tip) / 2, S.mid[2] + 0.1), hi * 0.72)[0],
                    S.on(V(e * 0.062 + lean, tip + 0.004 * rng.uniform(-1, 1), S.mid[2] + 0.1), 0.0060)[0],
                ]
                H.strip(P, [0.0040, 0.0056, 0.0050, 0.0034, 0.0011], S.out, 11, deep=0.4 * (1 - L), root=0.72)
    return dict(top=H), {}, {}


def slick(S, rng):
    """his: up from the forehead and back, close at the sides"""
    H = Hair()
    baby(H, S, rng, 110, span=(30, 180), long=(0.006, 0.012), wide=0.0020)
    close_sides(H, S, rng, 0.112, 0.95)
    for L in range(3):
        for i in range(52):
            x = (i + rng.uniform(0.1, 0.9)) / 52 * 2 - 1
            q, far = rng.uniform(-1, 1), abs(x)
            a = S.edge_on(x * 54, 0.0012, 0.0005 + 0.010 * (2 - L) / 2)
            puff = (0.0250 - 0.0165 * far**1.6) * (0.72 + 0.14 * L)
            b = S.on(a + V(x * 0.003, 0.020, 0.004), puff * 0.75)[0]
            c = S.on(V(x * 0.070, S.top + 0.01 - 0.030 * far**2, S.mid[2] + 0.030), puff)[0]
            d = S.on(V(x * 0.076, S.top - 0.034 * far**2, S.mid[2] - 0.030), puff * 0.66 + 0.001 * q)[0]
            e = S.on(V(x * 0.066 + 0.003 * q, S.eye[1] + 0.056 + 0.012 * q, S.mid[2] - 0.096), 0.0060 + 0.001 * L)[0]
            H.strip([a, b, c, d, e], [0.0050, 0.0074, 0.0078, 0.0066, 0.0022], S.out, 14, deep=0.5 * (1 - L / 2), root=0.70, cross=3 if L == 2 else 2)
    return dict(top=H), {}, {}
