"""The teachers' hands: a palm, four fingers and a thumb with a bone in every joint, so they point,
count, clap and hold hips as hands do. Drawn in the hand's own frame, at the wrist: fingers down (-y),
the palm facing +z, the thumb towards +x (the screen's right hand; the left is its mirror)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import numpy as np
from clay import V, ball, bend, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned

K = 1.10  # a little bigger than life, so fingers read across a room

# each finger: where its knuckle is, which way it goes, its three bones, how thick (root, tip)
_F = {
    "index": ((0.0265, -0.0860, 0.0000), 0.075, (0.0395, 0.0250, 0.0205), (0.00930, 0.00700)),
    "middle": ((0.0060, -0.0890, -0.0010), 0.010, (0.0435, 0.0280, 0.0210), (0.00950, 0.00710)),
    "ring": ((-0.0140, -0.0855, -0.0005), -0.055, (0.0400, 0.0260, 0.0205), (0.00910, 0.00690)),
    "little": ((-0.0320, -0.0775, 0.0010), -0.150, (0.0320, 0.0190, 0.0180), (0.00810, 0.00620)),
    "thumb": ((0.0235, -0.0270, 0.0080), 0.720, (0.0390, 0.0310, 0.0255), (0.01230, 0.00930)),
}
FINGERS = list(_F)


def joints(name):
    """a finger's knuckle, two joints and tip; and its frame (columns: x, y back along it, z its palm side)"""
    at, out, ls, _ = _F[name]
    at = V(*at) * K
    d = V(np.sin(out), -np.cos(out), 0.0)
    if name == "thumb":
        d = V(np.sin(out) * 0.94, -np.cos(out), 0.30)
        d /= np.linalg.norm(d)
        # (the thumb bends across the palm, not towards it)
        z = V(-0.52, -0.22, 0.60)
    else:
        z = V(0, 0, 1)
    z = z - d * (z @ d)
    z /= np.linalg.norm(z)
    y = -d
    P = [at]
    for l in ls:
        P.append(P[-1] + d * l * K)
    return P, np.column_stack([np.cross(y, z), y, z])


J = {f: joints(f) for f in FINGERS}


def hand(P, fat=0.0):
    """the bare hand (fat: a glove's thickness)"""
    Q = P / K
    # the palm: narrow at the wrist, wide at the knuckles, hollow in the middle
    # (its end goes up inside the arm, thinner than it, so a bent wrist doesn't show it)
    d = rod(Q, (0, 0.024, 0), (0, -0.012, 0), 0.0238 if fat else 0.0172, 0.0222)
    d = smin(d, rbox(Q, (-0.0010, -0.0530, 0.0005), (0.0360, 0.0370, 0.0118), 0.0114), 0.022)
    d = smin(d, rod(Q, (0.0230, -0.0800, 0.0000), (-0.0290, -0.0730, 0.0005), 0.0118, 0.0102), 0.010)
    # the thumb's ball, and the little finger's side
    d = smin(d, ell(Q, (0.0215, -0.0380, 0.0100), (0.0170, 0.0280, 0.0120)), 0.014)
    d = smin(d, ell(Q, (-0.0240, -0.0420, 0.0055), (0.0130, 0.0310, 0.0110)), 0.012)
    d = smax(d, -ell(Q, (-0.0020, -0.0560, 0.0250), (0.0170, 0.0240, 0.0135)), 0.012)
    d = d * K
    fs = []
    for f in FINGERS:
        (a, b, c, e), _ = J[f]
        r0, r1 = np.array(_F[f][3]) * K
        r = [r0, r0 * 0.94, (r0 + r1) / 2, r1]
        g = bend(P, [a, b, c, e - (e - c) / np.linalg.norm(e - c) * r1], r)
        # joints a little fuller, the pad under the tip
        g = smin(g, ball(P, b, r[1] * 0.985), 0.003)
        g = smin(g, ball(P, c, r[2] * 0.985), 0.003)
        if f != "thumb":
            # a knuckle on the back
            d = smin(d, ball(P, a + V(0, 0.002, -0.0040) * K, r0 * 0.96), 0.008 * K)
        fs.append(g)
    # (fingers join the palm, not each other)
    g = np.min(np.stack(fs[:4], 1), axis=1)
    d = smin(d, g, 0.0070 * K)
    d = smin(d, fs[4], 0.0130 * K)
    d = d - fat
    if fat:
        # a glove: open at the wrist, with a rolled edge
        r = np.hypot(Q[:, 0] / 1.02, Q[:, 2] / 0.98)
        d = smax(d, P[:, 1] - 0.0200, 0.002)
        d = smin(d, np.hypot(r * K - 0.0278, P[:, 1] - 0.0180) - 0.0034, 0.002)
    return d


def nails(P):
    """a nail on each finger's back"""
    out = None
    for f in FINGERS:
        (a, b, c, e), R = J[f]
        r = _F[f][3][1] * K
        q = turned(P, e, R)
        d = ell(q, (0, r * 0.95, -r * 0.55), (r * 0.70, r * 1.05, r * 0.62))
        out = d if out is None else np.minimum(out, d)
    return out
