"""What the teachers wear on their heads. Q: from under the chin, before the head's scale (figure.py),
like the hair. Each: pieces (name, colour, shape, box, step, triangles, ribs), and how far inside a hat's
edge a point is, so the hair lies flat under it."""
import numpy as np
from clay import V, ball, bend, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned
import figure as F
from cloth import ramp
from locks import curve

MID = V(0, 0.152, -0.012)
R = V(0.1000, 0.1060, 0.1120)
BOX = ((-0.20, -0.02, -0.22), (0.20, 0.42, 0.24))


def world(f):
    return lambda P: f((P - F.CHIN) / F.HS) * F.HS


def piece(name, slot, f, step=0.0028, tris=1500, rib=None, box=BOX):
    lo, hi = V(*box[0]) * F.HS + F.CHIN, V(*box[1]) * F.HS + F.CHIN
    return (name, slot, world(f), tuple(lo), tuple(hi), step, tris, "head", rib)


def dome(Q, out, grow=(0, 0, 0)):
    return ell(Q, MID, R + out + V(*grow))


def flower(c, n, size=1.0, seed=0.0, petals=5):
    """a flower facing n"""
    n = V(*n) / np.linalg.norm(n)
    x = np.cross(V(0, 1, 0.01), n); x /= np.linalg.norm(x)
    y = np.cross(n, x)

    def f(Q):
        q = (Q - V(*c)) / size
        u, v, w = q @ x, q @ y, q @ n
        th = np.arctan2(v, u) + seed
        r = np.hypot(u, v)
        rr = 0.036 * (0.62 + 0.38 * np.abs(np.cos(petals / 2 * th)) ** 0.7)
        e = np.stack([r - rr + 0.005, np.abs(w - 0.010 * (r / 0.03) ** 2) - 0.0030], 1)
        e = np.linalg.norm(np.maximum(e, 0), axis=1) + np.minimum(e.max(1), 0) - 0.0048
        return e * 0.8 * size

    def heart(Q):
        q = (Q - V(*c)) / size
        return (np.linalg.norm(np.stack([q @ x, q @ y, (q @ n - 0.006) * 1.4], 1), axis=1) - 0.0092) * size * 0.8

    return f, heart


# ---------- hats
def cap(back=False):
    s = -1.0 if back else 1.0
    tilt = 0.10

    def line(Q):
        """how far above the cap's edge"""
        return Q[:, 1] - 0.182 - tilt * s * (Q[:, 2] + 0.01)

    def crown(Q):
        d = dome(Q, 0.0170, (0, 0.006, 0))
        a = np.arctan2(Q[:, 0], Q[:, 2] + 0.012)
        d = d + 0.0010 * np.exp(-(((a * 6 / (2 * np.pi)) % 1.0 - 0.5) / 0.035) ** 2) * ramp(0.0, 0.03, line(Q))
        d = smax(d, -line(Q), 0.004)
        inner = dome(Q, 0.0125, (0, 0.006, 0))
        d = smax(d, -np.maximum(inner, -0.02 - line(Q)), 0.002)
        if back:
            # the gap over the strap
            g = np.hypot(Q[:, 0], (line(Q) - 0.004)) - 0.032
            d = smax(d, -np.maximum(g, -Q[:, 2]), 0.004)
        return d

    def peak(Q):
        z = s * (Q[:, 2] + 0.012)
        y = Q[:, 1] - 0.190 - tilt * 0.09
        drop = 0.55 * np.maximum(0, z - 0.095) ** 1.35 + 3.2 * Q[:, 0] ** 2
        out = np.hypot(Q[:, 0] / 0.098, np.maximum(z - 0.060, 0) / 0.128) - 1
        d = np.maximum(out * 0.090, 0.088 - np.hypot(Q[:, 0] * 0.86, z))
        d = smax(d, np.abs(y + drop) - 0.0036, 0.0036)
        return np.maximum(d * 0.85, 0.02 - z)

    def strap(Q):
        d = np.maximum(dome(Q, 0.0165, (0, 0.006, 0)), -dome(Q, 0.0125, (0, 0.006, 0)))
        return np.maximum(smax(d, np.abs(line(Q) - 0.008) - 0.0070, 0.002), np.maximum(-Q[:, 2] if back else Q[:, 2], np.abs(Q[:, 0]) - 0.05))

    top = MID + V(0, R[1] + 0.0225, 0)
    out = [piece("hat", "hat", crown, tris=3600), piece("peak", "hat2", peak, tris=1100), piece("button", "hat2", lambda Q: ell(Q, top, (0.0100, 0.0050, 0.0100)), 0.0018, 160)]
    if back:
        out.append(piece("strap", "hat2", strap, 0.0020, 300))
    return out, line, (0.10, 0.137)


def beanie():
    def line(Q):
        # (pushed back a little: the hair in front shows)
        return Q[:, 1] - 0.183 - 0.11 * (Q[:, 2] + 0.01)

    def top(Q):
        a = np.arctan2(Q[:, 0], Q[:, 2] + 0.012)
        d = dome(Q, 0.0200, (0, 0.020, 0)) + 0.0009 * np.cos(40 * a)
        d = d - 0.006 * ramp(0.10, 0.14, line(Q)) * np.sin(3 * a + 1)
        return smax(d, 0.010 - line(Q), 0.006)

    def cuff(Q):
        d = np.maximum(dome(Q, 0.0245, (0, 0.012, 0)), -dome(Q, 0.0100, (0, 0.012, 0)))
        return smax(d, np.abs(line(Q) - 0.018) - 0.0260, 0.009)

    def pom(Q):
        q = Q - (MID + V(0, R[1] + 0.052, -0.004))
        r = np.linalg.norm(q, axis=1)
        n = q / np.maximum(r, 1e-6)[:, None]
        return (r - 0.0290 - 0.0026 * np.sin(n[:, 0] * 11 + 1) * np.sin(n[:, 1] * 12) * np.sin(n[:, 2] * 11 + 2)) * 0.85

    return [piece("hat", "hat", top, tris=2800), piece("hatcuff", "rib3", cuff, tris=1800, rib="head"), piece("pom", "hat2", pom, 0.0024, 1200)], line, (0.14, 0.145)


def fedora():
    def line(Q):
        return Q[:, 1] - 0.190 - 0.10 * (Q[:, 2] + 0.01) + 0.06 * Q[:, 0]

    def crown(Q):
        y = line(Q)
        k = 1 - 0.75 * np.clip(y, 0, 0.13)
        d = (np.hypot(Q[:, 0] / (0.112 * k), (Q[:, 2] + 0.012) / (0.126 * k)) - 1) * 0.110
        d = smax(d, y - 0.098, 0.022)
        # the crease along the top, the pinch at the front
        d = smax(d, -ell(Q, (0, 0.306, -0.030), (0.034, 0.030, 0.095)), 0.014)
        X = np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
        d = smax(d, -ell(X, (0.082, 0.276, 0.092), (0.036, 0.040, 0.034)), 0.016)
        return smax(d, -y, 0.003)

    def band(Q):
        y = line(Q)
        k = 1 - 0.75 * np.clip(y, 0, 0.13)
        d = (np.hypot(Q[:, 0] / (0.112 * k), (Q[:, 2] + 0.012) / (0.126 * k)) - 1) * 0.110
        return smax(np.maximum(d - 0.0030, -d - 0.004), np.abs(y - 0.016) - 0.0130, 0.002)

    def brim(Q):
        y = line(Q)
        x, z = Q[:, 0], Q[:, 2] + 0.012
        r = np.hypot(x / 0.172, z / 0.186)
        up = 0.030 * np.maximum(0, np.abs(x) / 0.172 - 0.45) ** 1.5 + 0.022 * np.maximum(0, -z / 0.186 - 0.4) - 0.020 * np.maximum(0, z / 0.186 - 0.5)
        d = smax((r - 1) * 0.160, np.abs(y - 0.001 - up * r) - 0.0028, 0.0028)
        return np.maximum(d * 0.85, (1 - np.hypot(x / 0.104, z / 0.118)) * 0.100)

    return [piece("hat", "hat", crown, tris=3000), piece("hatband", "hat2", band, 0.0022, 900), piece("brim", "hat", brim, tris=2200)], line, (0.14, 0.150)


def cowboy():
    def line(Q):
        return Q[:, 1] - 0.186 - 0.06 * (Q[:, 2] + 0.01)

    def crown(Q):
        y = line(Q)
        k = 1 - 0.9 * np.clip(y, 0, 0.14)
        d = (np.hypot(Q[:, 0] / (0.112 * k), (Q[:, 2] + 0.012) / (0.128 * k)) - 1) * 0.110
        d = smax(d, y - 0.118 - 0.10 * (Q[:, 2] + 0.012), 0.024)
        d = smax(d, -ell(Q, (0, 0.332, -0.012), (0.026, 0.040, 0.100)), 0.014)
        X = np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
        d = smax(d, -ell(X, (0.078, 0.296, 0.084), (0.034, 0.050, 0.038)), 0.016)
        return smax(d, -y, 0.003)

    def band(Q):
        y = line(Q)
        k = 1 - 0.9 * np.clip(y, 0, 0.14)
        d = (np.hypot(Q[:, 0] / (0.112 * k), (Q[:, 2] + 0.012) / (0.128 * k)) - 1) * 0.110
        return smax(np.maximum(d - 0.0034, -d - 0.004), np.abs(y - 0.014) - 0.0095, 0.002)

    def brim(Q):
        y = line(Q)
        x, z = Q[:, 0], Q[:, 2] + 0.012
        r = np.hypot(x / 0.200, z / 0.226)
        up = 0.105 * np.maximum(0, np.abs(x) / 0.200 - 0.42) ** 1.35 - 0.030 * np.maximum(0, np.abs(z) / 0.226 - 0.45)
        d = smax((r - 1) * 0.190, np.abs(y - 0.001 - up) - 0.0032, 0.0032)
        return np.maximum(d * 0.75, (1 - np.hypot(x / 0.104, z / 0.120)) * 0.100)

    def star(Q):
        q = Q - V(0, 0.206, 0.1230)
        th = np.arctan2(q[:, 0], q[:, 1])
        r = np.hypot(q[:, 0], q[:, 1])
        a = np.abs(((th * 5 / (2 * np.pi)) % 1.0) - 0.5) * 2
        return np.maximum((r - (0.0068 + 0.0072 * a ** 1.4)) * 0.7, np.abs(q[:, 2]) - 0.0045)

    big = ((-0.24, 0.10, -0.27), (0.24, 0.40, 0.27))
    return [piece("hat", "hat", crown, tris=3000), piece("hatband", "hat2", band, 0.0022, 900), piece("brim", "hat", brim, tris=2800, box=big), piece("star", "gold", star, 0.0014, 220)], line, (0.16, 0.150)


def party():
    c = V(0.030, 0.252, 0.018)
    A = rz(-0.20) @ rx(0.10)

    def cone(Q):
        q = turned(Q, c, A)
        h = q[:, 1]
        r = np.hypot(q[:, 0], q[:, 2])
        return smax((r - 0.058 * (1 - h / 0.165)) * 0.92, -h, 0.003)

    def spots(Q):
        q = turned(Q, c, A)
        h = q[:, 1]
        r = np.hypot(q[:, 0], q[:, 2])
        d = (r - 0.058 * (1 - h / 0.165)) * 0.92
        u = np.arctan2(q[:, 0], q[:, 2]) * 3 / np.pi + h * 9
        return np.maximum(np.maximum(d - 0.0016, -d - 0.003), (np.abs((u % 1.0) - 0.5) - 0.20) * 0.03)

    def pom(Q):
        q = turned(Q, c + A @ V(0, 0.166, 0), np.eye(3))
        r = np.linalg.norm(q, axis=1)
        n = q / np.maximum(r, 1e-6)[:, None]
        return (r - 0.0170 - 0.0026 * np.sin(n[:, 0] * 14 + 1) * np.sin(n[:, 1] * 15) * np.sin(n[:, 2] * 14)) * 0.8

    return [piece("hat", "hat", cone, 0.0024, 1100), piece("hatspots", "hat2", spots, 0.0020, 1300), piece("pom", "hat2", pom, 0.0020, 700)], None, None


def headband():
    def f(Q):
        y = Q[:, 1] - 0.186 + 0.10 * (Q[:, 2] + 0.01)
        # (the hair under it lies flat: it's close to the head itself)
        d = np.maximum(dome(Q, 0.0020), -dome(Q, -0.0090))
        return smax(d, np.abs(y) - 0.0160, 0.006)

    def line(Q):
        return 0.012 - np.abs(Q[:, 1] - 0.186 + 0.10 * (Q[:, 2] + 0.01))

    return [piece("headband", "rib3", f, 0.0024, 1700, rib="head")], line, None


def phones():
    def arc(Q):
        a = np.arctan2(Q[:, 0], Q[:, 1] - 0.115)
        r = np.hypot(Q[:, 0], (Q[:, 1] - 0.115) * 0.94)
        q = np.stack([np.abs(r - 0.1320) - 0.0045, np.abs(Q[:, 2] + 0.012) - 0.0105], 1)
        d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.0040
        return np.maximum(d, np.abs(a) - 1.62)

    X = lambda Q: np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])

    def cups(Q):
        q = X(Q) - V(0.1290, 0.108, -0.010)
        r = np.hypot(q[:, 1] / 1.12, q[:, 2])
        m = np.stack([r - 0.0330, np.abs(q[:, 0] - 0.006) - 0.0120], 1)
        return np.linalg.norm(np.maximum(m, 0), axis=1) + np.minimum(m.max(1), 0) - 0.0070

    def pads(Q):
        q = X(Q) - V(0.1150, 0.108, -0.010)
        r = np.hypot(q[:, 1] / 1.12, q[:, 2])
        return np.hypot(r - 0.0290, q[:, 0]) - 0.0110

    return [piece("arc", "hat2", arc, 0.0024, 1100), piece("cups", "hat", cups, 0.0024, 1200), piece("pads", "button", pads, 0.0024, 1000)], None, (0.12, 0.146)


def wealth():
    """the god of wealth's: a black gauze cap with gold round it, a jewel, two wings that tremble"""
    def line(Q):
        return Q[:, 1] - 0.182 - 0.05 * (Q[:, 2] + 0.01)

    def low(Q):
        d = (np.hypot(Q[:, 0] / 0.1160, (Q[:, 2] + 0.012) / 0.1280) - 1) * 0.115
        return smax(d, np.abs(line(Q) - 0.034) - 0.0340, 0.010)

    def high(Q):
        d = (np.hypot(Q[:, 0] / 0.0900, (Q[:, 2] + 0.034) / 0.0860) - 1) * 0.086
        return smax(d, np.abs(line(Q) - 0.082) - 0.0480, 0.022)

    def gold(Q):
        y = line(Q)
        d = (np.hypot(Q[:, 0] / 0.1160, (Q[:, 2] + 0.012) / 0.1280) - 1) * 0.115
        s = np.maximum(d - 0.0040, -d - 0.004)
        a = np.arctan2(Q[:, 0], Q[:, 2] + 0.012)
        b = np.minimum(np.abs(y - 0.0075), np.abs(y - 0.0610 + 0.003 * np.cos(12 * a))) - 0.0048
        # a cloud in front
        X = np.abs(Q[:, 0])
        c = np.minimum(np.abs(np.hypot(X - 0.030, y - 0.034) - 0.0120) - 0.0036, np.abs(np.hypot(X - 0.056, y - 0.030) - 0.0085) - 0.0030)
        return smax(s, np.minimum(b, np.where(Q[:, 2] > 0, c, 1.0)), 0.0020)

    def jewel(Q):
        return ell(Q, (0, 0.219, 0.1190), (0.0135, 0.0160, 0.0080))

    def wings(Q):
        X = np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
        q = turned(X, (0.118, 0.216, -0.060), rz(0.14))
        d = rod(q, (0, 0, 0), (0.070, 0.004, 0), 0.0036)
        e = np.maximum(ell(q, (0.128, 0.006, 0), (0.062, 0.0250, 0.040)), np.abs(q[:, 2]) - 0.0034)
        return smin(d, smax(e, -np.maximum(ell(q, (0.128, 0.006, 0), (0.049, 0.0140, 0.060)), 0 * d - 1), 0.002), 0.004)

    def gauze(Q):
        X = np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
        q = turned(X, (0.118, 0.216, -0.060), rz(0.14))
        return np.maximum(ell(q, (0.128, 0.006, 0), (0.056, 0.0195, 0.040)), np.abs(q[:, 2]) - 0.0020)

    wide = ((-0.34, 0.10, -0.20), (0.34, 0.40, 0.20))
    return [piece("gauze", "hat", gauze, 0.0018, 500, box=wide), piece("hat", "hat", lambda Q: smin(low(Q), high(Q), 0.012), tris=3000), piece("hatgold", "gold", gold, 0.0020, 2400), piece("jewel", "hat2", jewel, 0.0018, 260), piece("wings", "gold", wings, 0.0022, 1500, box=wide)], line, (0.14, 0.150)


def goat():
    """a woolly cap with two curled horns and soft ears: 2027's own"""
    rng = np.random.default_rng(8)
    n = 90
    i = np.arange(n) + 0.5
    ph, th = np.arccos(1 - 1.12 * i / n), np.pi * (1 + 5 ** 0.5) * i
    C = np.column_stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)])
    C = MID + V(0, 0.004, -0.004) + C * (R + 0.0150)
    C = C[C[:, 1] > 0.148 + 0.38 * np.maximum(0, C[:, 2] + 0.01)]
    rr = rng.uniform(0.0190, 0.0245, len(C))

    def line(Q):
        return Q[:, 1] - 0.166 - 0.30 * np.maximum(0, Q[:, 2] + 0.01)

    def wool(Q):
        d = smax(dome(Q, 0.0180), 0.006 - line(Q), 0.010)
        for c, r in zip(C, rr):
            d = smin(d, np.linalg.norm(Q - c, axis=1) - r, 0.0065)
        return d

    X = lambda Q: np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
    H = []
    for k in np.linspace(0, 1, 16):
        a = -0.5 + k * 5.2
        r = 0.046 * (1 - 0.55 * k)
        H.append(V(0.094 + 0.034 * k + r * 0.25 * np.sin(a), 0.232 + r * np.sin(a) - 0.010 * k, -0.030 - r * np.cos(a) + 0.020 * k))

    def horns(Q):
        q = X(Q)
        rad = np.linspace(0.0210, 0.0050, len(H))
        d = bend(q, H, rad)
        s = np.linalg.norm(q - H[0], axis=1)
        return d + 0.0010 * np.sin(s * 480)

    def ears(Q):
        q = turned(X(Q), (0.122, 0.158, 0.006), rz(-0.55) @ ry(0.35))
        d = ell(q, (0.030, 0, 0), (0.0420, 0.0185, 0.0115))
        return smax(d, -ell(q, (0.034, 0.000, 0.011), (0.0300, 0.0110, 0.0080)), 0.004)

    return [piece("hat", "wool", wool, 0.0030, 5200), piece("horns", "gold", horns, 0.0022, 2200), piece("ears", "wool2", ears, 0.0024, 900)], line, (0.12, 0.158)


# ---------- glasses and small things
def _glasses(shape, slot="glass", frame="frame"):
    """two lenses, their rims, a bridge, the arms to the ears. shape: (x, y) from a lens's middle -> how far out"""
    cx, cy = 0.0445, 0.1075

    def z0(x):
        return 0.1165 - 2.6 * np.maximum(0, np.abs(x) - 0.010) ** 2

    def lens(Q):
        x = np.abs(Q[:, 0])
        d = shape(x - cx, Q[:, 1] - cy)
        return smax(d + 0.0010, np.abs(Q[:, 2] - z0(x)) - 0.0022, 0.0016)

    def rims(Q):
        x = np.abs(Q[:, 0])
        d = shape(x - cx, Q[:, 1] - cy)
        w = Q[:, 2] - z0(x)
        r = np.hypot(d - 0.0008, w) - 0.0034
        r = smin(r, bend(np.column_stack([x, Q[:, 1], Q[:, 2]]), [(0, cy + 0.0075, z0(0) + 0.001), (0.013, cy + 0.0050, z0(0.013))], [0.0030, 0.0030]), 0.002)
        return smin(r, bend(np.column_stack([x, Q[:, 1], Q[:, 2]]), [(0.0790, cy + 0.0080, z0(0.079)), (0.0965, cy + 0.0070, 0.075), (0.1035, 0.112, 0.000), (0.1040, 0.100, -0.016)], [0.0034, 0.0034, 0.0030, 0.0028]), 0.002)

    box = ((-0.12, 0.05, -0.04), (0.12, 0.18, 0.14))
    return [piece("lens", slot, lens, 0.0018, 900, box=box), piece("rims", frame, rims, 0.0018, 1700, box=box)]


def shades():
    def s(x, y):
        # wayfarer-ish: flat on top, wider at the brow
        w = 0.0310 + 0.10 * y
        return smax(np.hypot(np.maximum(np.abs(x - 0.001) - w + 0.012, 0), np.maximum(np.abs(y) - 0.0110, 0)) - 0.0120, y - 0.0205, 0.004)

    return _glasses(s)


def stars():
    def s(x, y):
        th = np.arctan2(x, y - 0.001)
        r = np.hypot(x, y - 0.001)
        a = np.abs(((th * 5 / (2 * np.pi)) % 1.0) - 0.5) * 2
        return (r - (0.0190 + 0.0190 * a ** 1.25)) * 0.72

    return _glasses(s)


def bow(at=(0.050, 0.252, 0.040), size=1.0, slot="bow", tilt=-0.35):
    c = V(*at)

    def f(Q):
        q = turned(Q, c, rz(tilt) @ rx(-0.45)) / size
        X = np.column_stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]])
        d = ell(X, (0.034, 0.002, 0), (0.0300, 0.0215, 0.0125))
        d = smax(d, -ell(X, (0.042, 0.002, 0.010), (0.0190, 0.0110, 0.0100)), 0.005)
        for a, l in ((-1.05, 0.052),):
            t = turned(X, (0.006, -0.004, -0.002), rz(a))
            d = smin(d, rbox(t, (l / 2, 0, 0), (l / 2, 0.0110, 0.0032), 0.0028), 0.004)
        return smin(d, ell(q, (0, 0, 0.003), (0.0125, 0.0140, 0.0120)), 0.004) * size

    return [piece("bow", slot, f, 0.0020, 1500)]


def blossom(at=(0.088, 0.196, 0.052), size=1.15, leaf=True):
    n = V(*at) - MID
    f, h = flower(at, n / np.linalg.norm(n) + V(0, 0, 0.45), size, 0.4)
    out = [piece("bloom", "flower", f, 0.0018, 1500), piece("heart", "gold", h, 0.0016, 260)]
    if leaf:
        def leaves(Q):
            d = None
            for a in (2.3, 3.6):
                q = turned(Q, V(*at), rz(a) @ ry(0.5)) / size
                e = np.maximum(ell(q, (0.042, 0, -0.006), (0.0280, 0.0125, 0.0120)), np.abs(q[:, 2] + 0.006) - 0.0028)
                d = e if d is None else np.minimum(d, e)
            return d * size

        out.append(piece("leaves", "leaf", leaves, 0.0020, 420))
    return out


def seaweed():
    """green ribbons of kelp on a band"""
    def f(Q):
        a = np.arctan2(Q[:, 0], Q[:, 2] + 0.012)
        d = smax(np.maximum(dome(Q, 0.0060), -dome(Q, -0.0040)), np.abs(Q[:, 1] - 0.196) - 0.0080, 0.004)
        for i in range(9):
            t = -1.9 + i * 0.475
            h = 0.075 + 0.028 * np.sin(i * 2.1)
            b = MID + V(np.sin(t) * 0.100, 0.050, np.cos(t) * 0.110)
            pts = [b, b + V(np.sin(t) * 0.010 + 0.010 * np.sin(i), h * 0.35, np.cos(t) * 0.010), b + V(np.sin(t) * 0.016 - 0.012 * np.sin(i), h * 0.7, np.cos(t) * 0.014), b + V(np.sin(t) * 0.026 + 0.006 * np.sin(i * 3), h, np.cos(t) * 0.022)]
            c = curve(pts, 4)
            d = smin(d, bend(Q, c, list(np.linspace(0.0130, 0.0050, len(c)))), 0.004)
        del a
        return d

    return [piece("kelp", "leaf", f, 0.0026, 3200)], None, (0.12, 0.15)
