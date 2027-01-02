"""Shoes, in the foot's own frame: the ankle at the origin, the floor at -ANKLE_Y, toes to +z; the
screen's right foot (its inner side towards -x)."""
import numpy as np
from clay import V, ball, bend, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned
from figure import ANKLE_Y
from locks import curve

HEEL, TOE = -0.074, 0.172


def print_of(Q, half, grow=0.0):
    """a footprint from above as a distance: a round heel, a waist, the ball, a round toe turned in a little"""
    x, z = Q[:, 0], Q[:, 2]
    t = np.clip((z - (HEEL + 0.036)) / (TOE - HEEL - 0.080), 0, 1)
    mid = 0.006 * np.sin(np.pi * t) - 0.010 * t ** 3
    w = np.interp(t, [0, 0.35, 0.75, 1.0], [half * 0.84, half * 0.83, half * 1.02, half * 0.90])
    zz = HEEL + 0.036 + t * (TOE - HEEL - 0.080)
    return np.hypot(x - mid, z - zz) - w - grow


def spring(z):
    """the toe lifts off the floor a little"""
    return 0.014 * np.clip((z - 0.090) / 0.080, 0, 1) ** 2


def slab(Q, half, y0, y1, r, grow=0.0):
    """that footprint between two heights off the floor (either can change along the foot)"""
    y = Q[:, 1] + ANKLE_Y - spring(Q[:, 2])
    y0, y1 = (f(Q[:, 2]) if callable(f) else f for f in (y0, y1))
    q = np.stack([print_of(Q, half, grow) + r, np.abs(y - (y0 + y1) / 2) - ((y1 - y0) / 2 - r)], 1)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r


# ---------- a chunky trainer
W = 0.0455


def tread(Q):
    d = slab(Q, W, 0.0, 0.012, 0.005, 0.0005)
    return smax(d, 0.0022 - np.abs((Q[:, 2] % 0.018) - 0.009) - np.maximum(0, Q[:, 1] + ANKLE_Y - 0.006), 0.001)


def midsole(Q):
    top = lambda z: 0.031 + 0.012 * np.clip((0.030 - z) / 0.10, 0, 1) + 0.004 * np.clip((z - 0.10) / 0.06, 0, 1)
    d = slab(Q, W, 0.008, top, 0.008, 0.0028 )
    # a groove all round, and a wave at the heel
    y = Q[:, 1] + ANKLE_Y - spring(Q[:, 2])
    line = 0.0205 + 0.004 * np.sin((Q[:, 2] + 0.02) * 62) * np.clip((0.035 - Q[:, 2]) / 0.05, 0, 1)
    return d + 0.0016 * np.exp(-((y - line) / 0.0018) ** 2)


def upper0(Q):
    """the shoe itself, before its overlays"""
    toe = ell(Q, (-0.002, -0.041, 0.108), (0.0435, 0.0400, 0.0580))
    mid = ell(Q, (0.001, -0.034, 0.045), (0.0400, 0.0540, 0.0840))
    heel = ell(Q, (0, -0.030, -0.030), (0.0385, 0.0620, 0.0440))
    throat = rod(Q, (0, -0.012, 0.030), (0, 0.016, -0.004), 0.0330, 0.0400)
    d = smin(smin(toe, mid, 0.030), smin(heel, throat, 0.022), 0.022)
    return smax(d, -ANKLE_Y + 0.022 - Q[:, 1], 0.004)


def top_at(x, z, lift=0.0):
    """the shoe's upper side over (x, z)"""
    y = np.linspace(0.06, -0.06, 500)
    d = upper0(np.column_stack([np.full(500, x), y, np.full(500, z)]))
    return V(x, y[np.argmax(d < 0)] + lift, z)


def rim(Q):
    """how far above the opening's edge: low at the ankle bones, higher at the tongue and the heel"""
    z = Q[:, 2]
    return Q[:, 1] - (0.018 + 0.016 * np.clip((-z - 0.030) / 0.030, 0, 1) + 0.010 * np.clip((z - 0.010) / 0.030, 0, 1))


def upper(Q):
    d = smax(upper0(Q), rim(Q), 0.008)
    # the padded collar, and the hole the ankle goes in
    pad = np.hypot(upper0(Q) + 0.0030, rim(Q) + 0.004) - 0.0080
    d = smin(d, pad, 0.006)
    hole = np.maximum(ell(Q, (0, 0.030, -0.006), (0.0300, 0.0420, 0.0400)), -0.004 - Q[:, 1])
    return smax(d, -hole, 0.005)


def tongue(Q):
    q = turned(Q, (0, 0.016, 0.034), rx(-0.52))
    return rbox(q, (0, 0.004, 0), (0.0235, 0.0360, 0.0070), 0.0066)


def toecap(Q):
    d = np.maximum(upper0(Q) - 0.0024, -upper0(Q) - 0.003)
    return smax(d, 0.122 - 0.9 * np.abs(Q[:, 0]) ** 1.5 * 6 - Q[:, 2], 0.0025)


def heelcup(Q):
    d = np.maximum(upper0(Q) - 0.0026, -upper0(Q) - 0.003)
    d = smax(d, Q[:, 2] + 0.026 + 0.5 * (Q[:, 1] + 0.03), 0.0025)
    return smax(d, rim(Q) + 0.012, 0.002)


def stay(Q):
    """the eyelet panel each side of the laces"""
    d = np.maximum(upper0(Q) - 0.0022, -upper0(Q) - 0.003)
    x, z = np.abs(Q[:, 0]), Q[:, 2]
    d = smax(d, np.abs(x - 0.0215) - 0.0080, 0.002)
    return smax(d, np.maximum(0.018 - z, z - 0.100), 0.003)


def swoop(Q):
    """two slanting stripes on each side"""
    d = np.maximum(upper0(Q) - 0.0024, -upper0(Q) - 0.003)
    z, y = Q[:, 2], Q[:, 1]
    k = z + 0.85 * (y + 0.028)
    d = smax(d, np.minimum(np.abs(k - 0.004), np.abs(k - 0.026)) - 0.0056, 0.0015)
    d = smax(d, y + 0.010, 0.0015)
    return np.maximum(d, 0.024 - np.abs(Q[:, 0]))


_L = [[top_at(x, z, 0.0030) for x in (-0.0235, -0.012, 0.0, 0.012, 0.0235)] for z in (0.040, 0.055, 0.070, 0.085)]
_K = top_at(0, 0.027, 0.0075)
_B = [curve([_K, _K + V(s * 0.016, 0.0115, 0.006), _K + V(s * 0.034, 0.0065, 0.012), _K + V(s * 0.032, -0.0065, 0.015), _K + V(s * 0.012, -0.0035, 0.008), _K], 4) for s in (1, -1)]
_E = [curve([_K, _K + V(s * 0.012, -0.004, 0.012), _K + V(s * 0.028, -0.016, 0.026), _K + V(s * 0.034, -0.029, 0.034)], 4) for s in (1, -1)]


def laces(Q):
    out = None
    for pts, r in [(l, 0.0042) for l in _L] + [(b, 0.0034) for b in _B] + [(e, 0.0032) for e in _E]:
        d = bend(Q, pts, [r] * len(pts))
        out = d if out is None else np.minimum(out, d)
    return smin(out, ball(Q, _K, 0.0060), 0.003)


def sock(Q):
    d = rod(Q, (0, -0.015, -0.004), (0, 0.085, -0.004), 0.0360, 0.0370)
    return d


TRAINER = [
    ("tread", "sole2", tread, 0.0024, 700),
    ("midsole", "sole", midsole, 0.0024, 1300),
    ("upper", "shoe", upper, 0.0024, 1500),
    ("tongue", "shoe2", tongue, 0.0024, 220),
    ("toecap", "shoe2", toecap, 0.0020, 520),
    ("heelcup", "shoe2", heelcup, 0.0020, 420),
    ("stay", "shoe2", stay, 0.0018, 460),
    ("swoop", "shoe3", swoop, 0.0018, 500),
    ("laces", "lace", laces, 0.0018, 900),
]


# ---------- a dress shoe: slim, polished, a low heel
def _last(Q, toe=0.0):
    d = smin(ell(Q, (-0.003, -0.044, 0.110), (0.0390, 0.0310, 0.0640 + toe)), ell(Q, (0.001, -0.036, 0.040), (0.0375, 0.0460, 0.0820)), 0.030)
    return smin(d, smin(ell(Q, (0, -0.030, -0.032), (0.0345, 0.0540, 0.0400)), rod(Q, (0, -0.020, 0.012), (0, 0.004, -0.002), 0.0330, 0.0370), 0.020), 0.022)


def derby(Q):
    d = smax(_last(Q), -ANKLE_Y + 0.016 - Q[:, 1], 0.003)
    top = Q[:, 1] - (-0.002 + 0.006 * np.clip((-Q[:, 2] - 0.03) / 0.03, 0, 1))
    d = smax(d, top, 0.004)
    hole = np.maximum(ell(Q, (0, 0.012, -0.006), (0.0300, 0.0400, 0.0400)), -0.010 - Q[:, 1])
    # the toecap's seam and the facing's
    seam = np.exp(-(((Q[:, 2] - 0.118 + 3.0 * Q[:, 0] ** 2) / 0.0022) ** 2)) * 0.0010
    return smax(d + seam, -hole, 0.004)


def derby_sole(Q):
    d = slab(Q, W * 0.88, 0.006, 0.0160, 0.004, 0.0010)
    heel = np.maximum(slab(Q, W * 0.88, 0.0, 0.0200, 0.003, 0.0004), Q[:, 2] + 0.018)
    return np.minimum(d, heel)


_DL = [[V(x, y - 6.0 * x * x, z) for x in (-0.020, -0.010, 0.0, 0.010, 0.020)] for z, y in ((0.034, 0.0105), (0.048, 0.0045), (0.062, -0.0020))]


def derby_laces(Q):
    d = np.full(len(Q), 1e9)
    for l in _DL:
        d = np.minimum(d, bend(Q, [V(p[0], top_on(derby, p[0], p[2]) + 0.0016, p[2]) for p in l], [0.0030] * 5))
    return d


_tops = {}


def top_on(f, x, z):
    k = (f.__name__, round(x, 5), round(z, 5))
    if k not in _tops:
        y = np.linspace(0.06, -0.07, 700)
        _tops[k] = y[np.argmax(f(np.column_stack([np.full(700, x), y, np.full(700, z)])) < 0)]
    return _tops[k]


DERBY = [
    ("upper", "shoe", derby, 0.0024, 1700),
    ("solepiece", "sole", derby_sole, 0.0024, 800),
    ("laces", "lace", derby_laces, 0.0016, 420),
]


# ---------- a boot: a shaft up the shin, a heel, a pointed toe
def boot(tall=0.155, point=0.012):
    wide = 0.0385 + 0.095 * tall + (0.0015 if tall > 0.1 else -0.0020)

    def up(Q):
        d = _last(Q, point)
        d = smax(d, -ANKLE_Y + 0.020 - Q[:, 1], 0.003)
        # (the calf is behind the ankle)
        back = -0.020 - 0.10 * tall
        shaft = rod(Q, (0, -0.010, -0.012), (0, tall, back), 0.0400, wide)
        d = smin(d, shaft, 0.024)
        d = d - 0.0024 * np.sin(Q[:, 1] * 210 + 3 * np.arctan2(Q[:, 0], Q[:, 2])) * np.exp(-((Q[:, 1] - 0.012) / 0.024) ** 2)
        # its top dips front and back
        rim_ = Q[:, 1] - tall + 0.020 * np.cos(2 * np.arctan2(Q[:, 0], Q[:, 2] - back)) * 0.5
        d = smax(d, rim_, 0.004)
        return smax(d, -np.maximum(shaft + 0.0042, tall - 0.05 - Q[:, 1]), 0.002)

    def stitch(Q):
        d = up(Q)
        X = np.abs(Q[:, 0])
        a = np.arctan2(Q[:, 0], Q[:, 2] + 0.026)
        w = np.abs(np.abs(np.sin(a)) * 0.05 - 0.018 - 0.016 * np.sin((Q[:, 1] - 0.03) * 42))
        s = np.maximum(np.maximum(d - 0.0016, -d - 0.003), w - 0.0026)
        del X
        return np.maximum(s, np.maximum(0.035 - Q[:, 1], Q[:, 1] - tall + 0.022))

    def under(Q):
        d = slab(Q, W * 0.88, 0.010, 0.0210, 0.004, 0.0010)
        heel = np.maximum(slab(Q, W * 0.86, 0.0, 0.0240, 0.003, -0.0020), Q[:, 2] + 0.022)
        return np.minimum(d, heel)

    return [("shaft", "shoe", up, 0.0026, 2400), ("shaftstitch", "shoe2", stitch, 0.0018, 1300), ("solepiece", "sole", under, 0.0024, 800)]


# ---------- soft cloth shoes, a strap over the top
def slipper(Q):
    d = smax(_last(Q), -ANKLE_Y + 0.010 - Q[:, 1], 0.003)
    lip = Q[:, 1] - (-0.022 - 0.22 * np.maximum(0, Q[:, 2] - 0.030))
    d = smax(d, np.where(Q[:, 2] > -0.03, np.maximum(lip, Q[:, 1] + 0.016), Q[:, 1] + 0.010), 0.004) if False else smax(d, Q[:, 1] + 0.014 + 0.10 * np.maximum(0, Q[:, 2]), 0.004)
    hole = np.maximum(ell(Q, (0, 0.000, 0.012), (0.0290, 0.0420, 0.0640)), -0.040 - Q[:, 1])
    return smax(d, -hole, 0.004)


def slipper_sole(Q):
    return slab(Q, W * 0.88, 0.0, 0.0130, 0.004, 0.0012)


def strap(Q):
    d = np.maximum(_last(Q) - 0.0036, -_last(Q) - 0.003)
    return np.maximum(smax(d, np.abs(Q[:, 2] - 0.036 + 0.3 * (Q[:, 1] + 0.03)) - 0.0062, 0.002), -0.046 - Q[:, 1])


def instep(Q):
    return smax(_last(Q) + 0.0030, -ANKLE_Y + 0.012 - Q[:, 1], 0.003)


SLIPPER = [("upper", "shoe", slipper, 0.0024, 1500), ("solepiece", "sole", slipper_sole, 0.0024, 600), ("strap", "shoe2", strap, 0.0018, 520)]
