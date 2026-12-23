"""一起跳's dancer: 骰子团子 grown up. The mascot's soft white die for a head, a dancer's body under it, and
a wardrobe. Everything is modelled here (clay.py's shapes), in the coach's own bones and sizes
(src/client/coach/sizes.ts), and packed for the pages (pack.py) and for the covers (covers.ts)."""
import numpy as np
from clay import V, ball, bend, cut, disc, ell, rbox, ring, rod, rx, ry, rz, smax, smin, turned

# ---------- the bones, as they stand in the model (arms out and a little down, legs a little apart)
HIP_Y, SPINE_Y, CHEST_Y, SHOULDER_Y = 0.875, 0.08, 0.14, 0.26
SHOULDER_W, UPPER_ARM, FOREARM = 0.19, 0.29, 0.27
HIP_W, HIP_DROP, THIGH, SHIN, ANKLE_Y = 0.10, 0.04, 0.40, 0.40, 0.075
NECK_Y, HEAD_Y = SHOULDER_Y + 0.04, 0.05
ARM_OUT = np.radians(62)  # the arm's turn out from hanging straight down
LEG_OUT = np.radians(5)

BONES = ["root", "hips", "spine", "chest", "neck", "head", "shR", "upR", "loR", "handR", "shL", "upL", "loL", "handL", "thR", "knR", "footR", "thL", "knL", "footL"]
CHEST = V(0, HIP_Y + SPINE_Y + CHEST_Y, 0)
HEAD = CHEST + V(0, NECK_Y + HEAD_Y, 0)


def limb(side, at, out, l1, l2):
    d = V(side * np.sin(out), -np.cos(out), 0)
    return at, at + d * l1, at + d * (l1 + l2)


SH, EL, WR = {}, {}, {}
HJ, KN, AN = {}, {}, {}
for s, side in (("R", 1), ("L", -1)):
    SH[s], EL[s], WR[s] = limb(side, CHEST + V(side * SHOULDER_W, SHOULDER_Y, 0), ARM_OUT, UPPER_ARM, FOREARM)
    HJ[s], KN[s], AN[s] = limb(side, V(side * HIP_W, HIP_Y - HIP_DROP, 0), LEG_OUT, THIGH, SHIN)

# each bone's rest frame: its origin and its turn (a limb's -y runs along it)
REST = {"root": (V(0, 0, 0), np.eye(3)), "hips": (V(0, HIP_Y, 0), np.eye(3)), "spine": (V(0, HIP_Y + SPINE_Y, 0), np.eye(3)), "chest": (CHEST, np.eye(3)), "neck": (CHEST + V(0, NECK_Y, 0), np.eye(3)), "head": (HEAD, np.eye(3))}
for s, side in (("R", 1), ("L", -1)):
    A, L = rz(side * ARM_OUT), rz(side * LEG_OUT)
    REST["sh" + s] = (SH[s], np.eye(3))
    REST["up" + s], REST["lo" + s], REST["hand" + s] = (SH[s], A), (EL[s], A), (WR[s], A)
    REST["th" + s], REST["kn" + s] = (HJ[s], L), (KN[s], L)
    REST["foot" + s] = (AN[s], np.eye(3))

# ---------- the colours a piece can be (src/client/stage/dress.ts has the same list)
SLOTS = ["skin", "ink", "white", "cheek", "pip", "tongue", "top", "trim", "pants", "waist", "glove", "glow", "shoe", "sole", "hat", "hat2", "skirt", "sleeve", "flower", "lapel", "hair", "gold", "glass", "leaf"]

H = V(0.236, 0.212, 0.204)  # half the head
HC = HEAD + V(0, 0.172, 0.008)  # its middle: it sits down in the collar


def head(P):
    d = rbox(P, HC, H, 0.150)
    # a little fuller low in the cheeks, as the mascot is
    return smin(d, ell(P, HC + V(0, -0.080, 0.012), (0.236, 0.122, 0.206)), 0.05)


def neck(P):
    return rod(P, CHEST + V(0, 0.18, 0), HEAD + V(0, 0.05, 0), 0.070)


def front(x, y):
    """how far forward the face is at (x, y) from the head's middle"""
    z = np.linspace(0.05, 0.30, 400)
    P = np.column_stack([np.full(400, HC[0] + x), np.full(400, HC[1] + y), HC[2] + z])
    d = head(P)
    k = np.argmax(d > 0)
    return z[k]


def torso(P):
    chest = ell(P, CHEST + V(0, 0.110, 0.004), (0.176, 0.170, 0.126))
    chest = smin(chest, rbox(P, CHEST + V(0, 0.185, -0.004), (0.182, 0.086, 0.100), 0.084), 0.05)
    # (loose at the waist, over the ribbed hem)
    waist = ell(P, CHEST + V(0, -0.070, 0.006), (0.164, 0.150, 0.128))
    d = smin(chest, waist, 0.075)
    return smax(d, (CHEST[1] - 0.160) - P[:, 1], 0.030)


def sleeve(s):
    return lambda P: bend(P, [SH[s], SH[s] * 0.5 + EL[s] * 0.5, EL[s], EL[s] * 0.35 + WR[s] * 0.65, WR[s] + (EL[s] - WR[s]) * 0.10], [0.080, 0.074, 0.069, 0.068, 0.056])


def top(P):
    d = torso(P)
    for s in "RL":
        d = smin(d, sleeve(s)(P), 0.055)
    return d


def pants(P):
    d = smin(ell(P, V(0, HIP_Y + 0.012, -0.004), (0.156, 0.105, 0.122)), ell(P, V(0, HIP_Y - 0.050, -0.012), (0.176, 0.096, 0.130)), 0.05)
    for s in "RL":
        a, k, f = HJ[s], KN[s], AN[s]
        d = smin(d, bend(P, [a, a * 0.5 + k * 0.5, k, k * 0.4 + f * 0.6, f + (k - f) * 0.19], [0.104, 0.097, 0.088, 0.087, 0.068]), 0.035)
    return smax(d, P[:, 1] - (HIP_Y + 0.082), 0.012)


def hem(P):
    """the top's ribbed hem, over the waist"""
    q = P - V(0, CHEST[1] - 0.160, 0.003)
    r = np.hypot(q[:, 0] / 0.155, q[:, 2] / 0.119)
    return np.hypot(np.maximum(np.abs((r - 1) * 0.124) - 0.006, 0), np.maximum(np.abs(q[:, 1]) - 0.017, 0)) - 0.011


def collar(P):
    q = turned(P, CHEST + V(0, 0.288, 0.008), rx(0.14))
    r = np.hypot(q[:, 0] / 0.106, q[:, 2] / 0.096)
    return np.hypot((r - 1) * 0.100, q[:, 1] / 1.3) - 0.026


def cuff(s):
    c = WR[s] + (EL[s] - WR[s]) * 0.075
    return lambda P: ring(turned(P, c, REST["lo" + s][1]), (0, 0, 0), 0.050, 0.0185, 1, 1.35)


def ankle(s):
    c = AN[s] + (KN[s] - AN[s]) * 0.150
    return lambda P: ring(turned(P, c, REST["kn" + s][1]), (0, 0, 0), 0.063, 0.0185, 1, 1.5)


# ---------- hands (the screen's right one; the left is its mirror). In the hand's own frame: fingers
# along -y, the palm faces +z, the thumb on the +x side: towards the front when the arm hangs, towards
# the head when it's raised
G = 1.42  # cartoon gloves: bigger than life, so they read across a room


def fingers(kind):
    """each finger's joints and thickness"""
    f = {
        "open": [((-0.024, -0.058, 0.002), (-0.040, -0.094, 0.005), (-0.050, -0.128, 0.012)), ((0.001, -0.064, 0.002), (0.002, -0.106, 0.005), (0.003, -0.144, 0.013)), ((0.026, -0.058, 0.002), (0.044, -0.090, 0.005), (0.056, -0.120, 0.012))],
        "fist": [((-0.025, -0.066, 0.006), (-0.026, -0.086, 0.024), (-0.024, -0.066, 0.040)), ((0.000, -0.070, 0.006), (0.000, -0.091, 0.025), (0.000, -0.068, 0.042)), ((0.025, -0.066, 0.006), (0.026, -0.085, 0.024), (0.024, -0.064, 0.040))],
    }
    f["thumb"] = f["fist"]
    f["point"] = [((-0.022, -0.066, 0.003), (-0.023, -0.110, 0.005), (-0.023, -0.152, 0.006))] + f["fist"][1:]
    f["vee"] = [((-0.022, -0.066, 0.003), (-0.034, -0.108, 0.006), (-0.044, -0.146, 0.007)), ((0.003, -0.070, 0.003), (0.012, -0.112, 0.006), (0.020, -0.150, 0.007)), f["fist"][2]]
    t = {
        "open": ((-0.030, -0.020, 0.004), (-0.064, -0.040, 0.014), (-0.084, -0.066, 0.020)),
        "fist": ((-0.034, -0.030, 0.014), (-0.036, -0.052, 0.038), (-0.010, -0.062, 0.050)),
        "thumb": ((-0.034, -0.040, 0.012), (-0.066, -0.046, 0.016), (-0.102, -0.046, 0.016)),
    }
    t["point"] = t["vee"] = t["fist"]
    return f[kind], t[kind]


def hand(kind):
    fs, th = fingers(kind)

    def f(Q):
        # (the fingers are listed from the thumb's side, which is +x: turned over here)
        P = Q / G * [-1, 1, 1]
        d = smin(ell(P, (0, -0.036, 0.004), (0.042, 0.042, 0.028)), rod(P, (0, 0.006, 0), (0, -0.030, 0.002), 0.029, 0.034), 0.02)
        for j in fs:
            d = smin(d, bend(P, j, [0.0180, 0.0175, 0.0180]), 0.008)
        d = smin(d, bend(P, th, [0.0190, 0.0180, 0.0180]), 0.012)
        return d * G

    return f


# ---------- shoes, in the foot's own frame (the ankle at the origin, the floor at -ANKLE_Y, toes to +z)
def outline(Q, half):
    """a sneaker's footprint seen from above, as a distance: heel round, toe rounder"""
    x, z = Q[:, 0], Q[:, 2]
    t = np.clip((z + 0.056) / 0.206, 0, 1)
    return np.hypot(x, z - (-0.056 + 0.206 * t)) - half * (0.90 + 0.16 * np.sin(np.pi * np.clip(t * 0.9 + 0.14, 0, 1)))


def slab(Q, half, y0, y1, r):
    """that footprint as a slab between two heights off the floor"""
    y = Q[:, 1] + ANKLE_Y
    q = np.stack([outline(Q, half) + r, np.abs(y - (y0 + y1) / 2) - ((y1 - y0) / 2 - r)], 1)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - r


def sole(Q):
    return slab(Q, 0.0725, 0.0, 0.044, 0.015)


def upper(Q):
    toe = ell(Q, (0, -0.034, 0.122), (0.064, 0.050, 0.078))
    mid = ell(Q, (0, -0.022, 0.050), (0.060, 0.066, 0.096))
    heel = ell(Q, (0, -0.014, -0.040), (0.058, 0.070, 0.064))
    leg = rod(Q, (0, -0.02, -0.014), (0, 0.042, -0.014), 0.056, 0.064)
    d = smin(smin(toe, mid, 0.03), smin(heel, leg, 0.03), 0.03)
    return smax(smax(d, -ANKLE_Y + 0.024 - Q[:, 1], 0.004), Q[:, 1] - 0.074, 0.014)


def toecap(Q):
    return smax(slab(Q, 0.0745, 0.012, 0.066, 0.014), 0.128 - Q[:, 2], 0.012)


def tongue(Q):
    return smin(rbox(turned(Q, (0, 0.044, 0.050), rx(-0.60)), (0, 0, 0), (0.030, 0.040, 0.013), 0.012), ball(Q, (0, 0.066, 0.034), 0.016), 0.01)


def lace(k):
    z, y = ((0.066, 0.050), (0.090, 0.036), (0.114, 0.022))[k]
    return lambda Q: bend(Q, [(-0.040, y - 0.014, z), (0, y + 0.006, z + 0.002), (0.040, y - 0.014, z)], [0.0074, 0.0082, 0.0074])
