"""一起跳's dance teachers: people, a little stylised (a bigger head and hands than life, so faces and
fingers read across a room), modelled here as clay (../clay.py). This file is the person: the bones
as they stand in the model, the head, the neck, the arms and hands, the legs, the body under the
clothes. Their faces are drawn on the page (src/client/stage/face.ts); hair.py and clothes.py dress them."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import numpy as np
from clay import V, ball, bend, cut, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned

# ---------- the bones: the moves' own sizes (src/client/coach/sizes.ts), narrower across the shoulders
HIP_Y, SPINE_Y, CHEST_Y, SHOULDER_Y = 0.875, 0.08, 0.14, 0.26
UPPER_ARM, FOREARM = 0.29, 0.27
HIP_DROP, THIGH, SHIN, ANKLE_Y = 0.04, 0.40, 0.40, 0.075
# how far ahead of the ankle a shoe's own middle is (shoes.py draws them round the ankle): a heel is less than five centimetres behind it
SHOE_Z = 0.018
ARM_OUT, LEG_OUT = np.radians(62), np.radians(5)
CHEST = V(0, HIP_Y + SPINE_Y + CHEST_Y, 0)
SIZES = {
    "girl": dict(SHOULDER_W=0.170, HIP_W=0.092, NECK_Y=0.285, HEAD_Y=0.085, HS=1.17),
    "boy": dict(SHOULDER_W=0.184, HIP_W=0.090, NECK_Y=0.288, HEAD_Y=0.088, HS=1.14),
}
SH, EL, WR, HJ, KN, AN = {}, {}, {}, {}, {}, {}
CHIN = np.zeros(3)
# Their heads and necks are people's since 2027 (head.py), smaller than the ones the clothes were cut round and a little higher: where
# the neck and the head really turn, and how high the chin is
CHIN_AT = {"girl": 1.473, "boy": 1.477}
NECK_AT, HEAD_AT = np.zeros(3), np.zeros(3)
WHO = None
SHOULDER_W = HIP_W = NECK_Y = HEAD_Y = HS = 0.0
NECK = HEAD = None
_after = []


def limb(side, at, out, l1, l2):
    d = V(side * np.sin(out), -np.cos(out), 0)
    return at, at + d * l1, at + d * (l1 + l2)


def be(who):
    """everything after this is modelled for her, or for him"""
    global WHO, SHOULDER_W, HIP_W, NECK_Y, HEAD_Y, HS, NECK, HEAD
    if who == WHO:
        return
    WHO = who
    globals().update(SIZES[who])
    NECK = CHEST + V(0, NECK_Y, -0.012)
    HEAD = NECK + V(0, HEAD_Y, 0.004)
    CHIN[:] = HEAD + V(0, -0.012, 0)
    NECK_AT[:] = V(0, CHIN_AT[who] - 0.082, -0.018)
    HEAD_AT[:] = V(0, CHIN_AT[who] + 0.026, -0.016)
    for s, side in (("R", 1), ("L", -1)):
        SH[s], EL[s], WR[s] = limb(side, CHEST + V(side * SHOULDER_W, SHOULDER_Y, 0), ARM_OUT, UPPER_ARM, FOREARM)
        HJ[s], KN[s], AN[s] = limb(side, V(side * HIP_W, HIP_Y - HIP_DROP, 0), LEG_OUT, THIGH, SHIN)
    for f in _after:
        f()


def after(f):
    """f runs now and whenever the figure changes"""
    _after.append(f)
    f()
    return f


# ---------- the head. Drawn around its own origin (under the chin), then HS times as big
EYE = (0.0445, 0.1090)  # where the eyes are drawn, from the chin (before HS)


def head0(Q):
    """the head alone, before its features: Q from under the chin, unscaled"""
    d = ell(Q, (0, 0.1520, -0.0120), (0.1000, 0.1060, 0.1120))
    d = smin(d, ell(Q, (0, 0.0980, 0.0140), (0.0830, 0.0900, 0.0850)), 0.050)
    X = np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
    if WHO == "boy":
        # a squarer jaw, a broader chin
        d = smin(d, ell(Q, (0, 0.0265, 0.0470), (0.0400, 0.0260, 0.0350)), 0.050)
        d = smin(d, ball(X, (0.0480, 0.0580, 0.0180), 0.0360), 0.036)
        return smin(d, ball(X, (0.0400, 0.0720, 0.0480), 0.0370), 0.030)
    d = smin(d, ell(Q, (0, 0.0265, 0.0480), (0.0300, 0.0250, 0.0340)), 0.056)
    return smin(d, ball(X, (0.0400, 0.0700, 0.0490), 0.0380), 0.030)


def head(P):
    Q = (P - CHIN) / HS
    d = head0(Q)
    X = np.column_stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]])
    # the eyes sit in a little; the brow over them
    d = smax(d, -ell(X, (0.0440, 0.1080, 0.1190), (0.0330, 0.0260, 0.0260)), 0.026)
    # the nose: a soft bridge, a small round tip
    d = smin(d, rod(Q, (0, 0.108, 0.0900), (0, 0.0800, 0.1010), 0.0045, 0.0072), 0.020)
    d = smin(d, ell(Q, (0, 0.0750, 0.1035), (0.0088, 0.0074, 0.0088)), 0.011)
    d = smin(d, ball(X, (0.0078, 0.0732, 0.0965), 0.0050), 0.007)
    # the mouth's own small swell
    d = smin(d, ell(Q, (0, 0.0475, 0.0800), (0.0230, 0.0170, 0.0165)), 0.022)
    # ears
    e = turned(X, (0.0965, 0.0980, -0.0080), rz(-0.16) @ ry(-0.42))
    ear = smax(ell(e, (0, 0, 0), (0.0100, 0.0300, 0.0190)), -ell(e, (0.0085, 0.0030, 0.0020), (0.0060, 0.0190, 0.0105)), 0.004)
    d = smin(d, ear, 0.007)
    return d * HS


def neck(P):
    w = 0.006 if WHO == "boy" else 0.0
    return rod(P, NECK + V(0, -0.075, -0.006), CHIN + V(0, 0.060, -0.020), 0.0480 + w, 0.0430 + w)


# ---------- the body under the clothes
def body(P):
    X = np.column_stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]])
    d = ell(P, (0, 1.205, -0.006), (0.1280, 0.1500, 0.0900))
    d = smin(d, rod(X, (0.02, 1.338, -0.014), (0.128, 1.326, -0.010), 0.046, 0.044), 0.050)
    d = smin(d, rod(X, (0.0, 1.398, -0.022), (0.100, 1.352, -0.018), 0.040, 0.026), 0.050)
    d = smin(d, ell(X, (0.0560, 1.2200, 0.0560), (0.0500, 0.0520, 0.0420)), 0.034)
    d = smin(d, ell(P, (0, 1.040, -0.002), (0.1050, 0.1300, 0.0770)), 0.060)
    d = smin(d, ell(P, (0, 0.905, -0.004), (0.1450, 0.1050, 0.0980)), 0.060)
    d = smin(d, ball(X, (0.0640, 0.862, -0.046), 0.0800), 0.040)
    return d


def arm(s):
    a, e, w = SH[s], EL[s], WR[s]
    at = lambda t: a + (w - a) * t

    def f(P):
        d = bend(P, [a, at(0.24), e, at(0.66), w], [0.0440, 0.0415, 0.0345, 0.0350, 0.0245])
        return smin(d, ball(P, a + V(0, 0.004, 0), 0.0480), 0.03)

    return f


def leg(s):
    a, k, n = HJ[s], KN[s], AN[s]
    at = lambda t: a + (n - a) * t

    def f(P):
        d = bend(P, [a, at(0.25), k, at(0.64), n], [0.0860, 0.0740, 0.0500, 0.0490, 0.0330])
        d = smin(d, ell(P, tuple(at(0.63) + V(0, 0, -0.012)), (0.0480, 0.0900, 0.0480)), 0.03)
        return smin(d, ball(P, k + V(0, 0.004, 0.014), 0.0400), 0.03)

    return f


be("girl")
