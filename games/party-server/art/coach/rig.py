"""The teachers' bones as they stand in the model, and how everything they wear hangs on them. Each bone:
its parent, where it is, and its frame (columns: x, y, z), limbs with -y along them. Besides the bones a
body has, the ones that keep it round where it bends: half-way ones at the shoulders, elbows, hips and
knees, and two that turn along a forearm with the hand (src/client/stage/body.ts moves them all)."""
import numpy as np
from clay import V, rx, ry, rz
import figure as F
import hand as D
from cloth import ARM, LEG, ramp

I3 = np.eye(3)
BONES, PARENT, REST = [], {}, {}


def bone(name, parent, p, r=I3):
    BONES.append(name)
    PARENT[name] = parent
    REST[name] = (np.asarray(p, dtype=np.float64), r)


HAND_R, N = {}, {}
_BODY = 0


def index():
    N.clear()
    N.update({b: i for i, b in enumerate(BONES)})


@F.after
def stand():
    """the body's own bones, for whoever it is now"""
    global _BODY
    BONES.clear(), PARENT.clear(), REST.clear()
    HIPS = V(0, F.HIP_Y, 0)
    bone("root", None, (0, 0, 0))
    bone("hips", "root", HIPS)
    bone("spine", "hips", HIPS + V(0, F.SPINE_Y, 0))
    bone("chest", "spine", F.CHEST)
    bone("neck", "chest", F.NECK_AT)
    bone("head", "neck", F.HEAD_AT)
    for s, side in (("R", 1), ("L", -1)):
        A, L = rz(side * F.ARM_OUT), rz(side * F.LEG_OUT)
        bone("sh" + s, "chest", F.SH[s])
        bone("dl" + s, "sh" + s, F.SH[s], A)
        bone("up" + s, "sh" + s, F.SH[s], A)
        bone("el" + s, "up" + s, F.EL[s], A)
        bone("lo" + s, "up" + s, F.EL[s], A)
        bone("fo" + s, "lo" + s, (F.EL[s] + F.WR[s]) / 2, A)
        bone("wr" + s, "lo" + s, F.WR[s], A)
        # the palm faces the body
        y = A[:, 1]
        z = -side * A[:, 0]
        H = np.column_stack([np.cross(y, z), y, z])
        HAND_R[s] = H
        bone("hand" + s, "lo" + s, F.WR[s], H)
        m = np.diag([side, 1, 1]).astype(float)
        for f in D.FINGERS:
            pts, R = D.J[f]
            # (the left hand is the right one's mirror)
            R2 = m @ R @ m
            for k in range(3):
                bone(f"{f}{k}{s}", "hand" + s if k == 0 else f"{f}{k - 1}{s}", F.WR[s] + H @ (m @ pts[k]), H @ R2)
        bone("hp" + s, "hips", F.HJ[s], L)
        bone("th" + s, "hips", F.HJ[s], L)
        bone("kh" + s, "th" + s, F.KN[s], L)
        bone("kn" + s, "th" + s, F.KN[s], L)
        ft = ry(side * 0.14)
        bone("foot" + s, "kn" + s, F.AN[s], ft)
        bone("toe" + s, "foot" + s, F.AN[s] + ft @ V(0, -F.ANKLE_Y + 0.022, 0.088 + F.SHOE_Z), ft)
    _BODY = len(BONES)
    index()


def reset():
    """only the body's own bones again"""
    stand()


def chain(name, parent, pts):
    """bones that swing by themselves along points (a ponytail): returns their names"""
    out = []
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = np.asarray(b) - np.asarray(a)
        d = d / np.linalg.norm(d)
        x = np.cross(-d, V(0, 0, 1))
        x = V(1, 0, 0) if np.linalg.norm(x) < 1e-3 else x / np.linalg.norm(x)
        n = f"{name}{i}"
        bone(n, parent if i == 0 else f"{name}{i - 1}", a, np.column_stack([x, -d, np.cross(x, -d)]))
        out.append(n)
    index()
    return out


# ---------- how a point hangs: a row of weights over all the bones
def zero(v):
    return np.zeros((len(v), len(BONES)))


def rigid(b):
    def w(v):
        out = zero(v)
        out[:, N[b]] = 1
        return out

    return w


def trunk_w(v, out, rest):
    y = v[:, 1]
    low = ramp(F.HIP_Y + F.SPINE_Y + 0.055, F.HIP_Y + 0.010, y)
    high = ramp(F.HIP_Y + F.SPINE_Y + 0.010, F.CHEST[1] + 0.060, y)
    out[:, N["hips"]] += rest * low
    out[:, N["chest"]] += rest * high * (1 - low)
    out[:, N["spine"]] += rest * (1 - high) * (1 - low)


def arm_w(v, out, s, k):
    """the part k of each point that's the arm's, spread along it"""
    t, off, _ = ARM[s](v)
    U = F.UPPER_ARM
    up = ramp(-0.005, 0.085, t)
    lo = ramp(U - 0.012, U + 0.056, t)
    nl = 1 - ramp(U - 0.056, U + 0.012, t)
    el = np.clip(1 - lo - nl, 0, 1)
    out[:, N["dl" + s]] += k * (1 - up)
    out[:, N["up" + s]] += k * up * nl
    out[:, N["el" + s]] += k * up * el
    # along the forearm, more and more of the hand's turn
    # (but a sleeve that stands off it hangs as it is, however the hand turns)
    near = 1 - ramp(0.056, 0.074, off)
    f = np.clip((t - U - 0.040) / (F.FOREARM * 0.5 - 0.040), 0, 1) * near
    g = np.clip((t - U - F.FOREARM * 0.5) / (F.FOREARM * 0.42), 0, 1) * near
    out[:, N["lo" + s]] += k * up * lo * (1 - f)
    out[:, N["fo" + s]] += k * up * lo * f * (1 - g)
    out[:, N["wr" + s]] += k * up * lo * g


def top_w(v, sleeve=True):
    """sleeve: False for what has none (a waistcoat): the arm takes a little of it along over the shoulder, hardly any of it under the arm"""
    out = zero(v)
    rest = np.ones(len(v))
    for s in "RL":
        t, off, th = ARM[s](v)
        # (a wide sleeve is the arm's too, however far from it)
        wide = 0.110 * ramp(0.16, 0.28, t)
        # (under the arm the chest keeps hold of it longer: a raised arm draws it taut there, no ball of it comes out)
        low = ramp(0.0, -0.9, np.sin(th)) * ramp(0.060, 0.045, off)
        k = ramp(-0.070 + 0.030 * low, 0.045 + 0.050 * low, t) * (1 - ramp(0.080 + wide, 0.140 + wide, off))
        if not sleeve:
            k = k * (0.10 + 0.55 * ramp(-0.5, 0.7, np.sin(th)))
        arm_w(v, out, s, k)
        rest = rest - k
        side = 1 if s == "R" else -1
        # what lies on the shoulder goes up with it
        c = rest * ramp(0.050, 0.150, side * v[:, 0]) * ramp(1.20, 1.33, v[:, 1])
        out[:, N["sh" + s]] += c
        rest = rest - c
    trunk_w(v, out, np.clip(rest, 0, 1))
    return out


vest_w = lambda v: top_w(v, False)


def arm_only(s):
    def w(v):
        out = zero(v)
        arm_w(v, out, s, np.ones(len(v)))
        return out

    return w


def pants_w(v):
    out = zero(v)
    mine = {"R": ramp(-0.030, 0.030, v[:, 0]), "L": ramp(0.030, -0.030, v[:, 0])}
    rest = np.ones(len(v))
    for s in "RL":
        t, _, _ = LEG[s](v)
        T = F.THIGH
        k = ramp(-0.095, 0.020, t) * mine[s]
        th = ramp(-0.020, 0.095, t)
        lo = ramp(T - 0.012, T + 0.060, t)
        nl = 1 - ramp(T - 0.060, T + 0.012, t)
        kh = np.clip(1 - lo - nl, 0, 1)
        out[:, N["hp" + s]] += k * (1 - th)
        out[:, N["th" + s]] += k * th * nl
        out[:, N["kh" + s]] += k * th * kh
        out[:, N["kn" + s]] += k * th * lo
        rest = rest - k
    # (their top goes with the belt: hem_w)
    up = np.clip(rest, 0, 1) * 0.62 * ramp(0.900, 0.985, v[:, 1])
    out[:, N["hips"]] += np.clip(rest, 0, 1) - up
    out[:, N["spine"]] += up
    return out


def neck_w(v):
    out = zero(v)
    h = np.clip((v[:, 1] - (F.NECK[1] - 0.045)) / 0.130, 0, 1)
    a, b = ramp(0.0, 0.5, h), ramp(0.5, 1.0, h)
    out[:, N["chest"]], out[:, N["neck"]], out[:, N["head"]] = 1 - a, a * (1 - b), a * b
    return out


def collar_w(v):
    out = zero(v)
    h = ramp(1.385, 1.450, v[:, 1]) * 0.30
    out[:, N["chest"]], out[:, N["neck"]] = 1 - h, h
    return out


def hem_w(v):
    out = zero(v)
    k = ramp(0.900, 0.985, v[:, 1])
    out[:, N["hips"]], out[:, N["spine"]] = 1 - 0.62 * k, 0.62 * k
    return out


def ribbed_w(v):
    """a jacket's ribbed hem: its top goes with the jacket it's sewn to, its edge with the trousers"""
    k = ramp(v[:, 1].min() + 0.006, v[:, 1].max() - 0.008, v[:, 1])[:, None]
    return hem_w(v) * (1 - k) + top_w(v) * k


def skirt_w(v):
    """from the hips, going with whichever thigh is nearer, more towards the hem"""
    out = zero(v)
    down = np.clip((F.HIP_Y + 0.050 - v[:, 1]) / 0.30, 0, 1)
    side = ramp(-0.110, 0.110, v[:, 0])
    # (a raised knee lifts the front; behind, it goes on hanging from the hips. It begins little by little: no corner in a jacket's edge there)
    k = 0.66 * down ** 0.8 * ramp(-0.04, 0.24, down) * (0.40 + 0.60 * ramp(-0.080, 0.070, v[:, 2]))
    out[:, N["thR"]], out[:, N["thL"]], out[:, N["hips"]] = k * side, k * (1 - side), 1 - k
    return out


def robe_w(v):
    a, b = top_w(v), skirt_w(v)
    k = ramp(F.HIP_Y + 0.060, F.HIP_Y - 0.020, v[:, 1])[:, None]
    # (the sleeves hang low too: they're the arms')
    far = ramp(0.20, 0.26, np.abs(v[:, 0]))[:, None] * (v[:, 1] > 0.95)[:, None]
    k = k * (1 - far)
    return a * (1 - k) + b * k


def sash_w(v):
    a, b = hem_w(v), skirt_w(v)
    k = ramp(F.HIP_Y + 0.055, F.HIP_Y - 0.030, v[:, 1])[:, None]
    return a * (1 - k) + b * k


def boot_w(s):
    """a boot: what's above the ankle goes with the shin"""
    low = shoe_w(s)

    def w(v):
        out = low(v)
        p, r = REST["foot" + s]
        k = ramp(0.004, 0.060, ((v - p) @ r)[:, 1])[:, None]
        up = zero(v)
        up[:, N["kn" + s]] = 1
        return out * (1 - k) + up * k

    return w


def shoe_w(s):
    def w(v):
        out = zero(v)
        p, r = REST["foot" + s]
        z = ((v - p) @ r)[:, 2]
        k = ramp(0.058 + F.SHOE_Z, 0.118 + F.SHOE_Z, z)
        out[:, N["foot" + s]], out[:, N["toe" + s]] = 1 - k, k
        return out

    return w


def hand_w(s):
    def w(v):
        out = zero(v)
        p, r = REST["hand" + s]
        q = (v - p) @ r
        if s == "L":
            q = q * [-1, 1, 1]
        # the finger each point is nearest to, and how far along it
        best, who = np.full(len(v), 1e9), np.zeros(len(v), dtype=int)
        for i, f in enumerate(D.FINGERS):
            P, _ = D.J[f]
            for a, b in zip(P, P[1:]):
                d = b - a
                t = np.clip(((q - a) @ d) / (d @ d), 0, 1)
                o = np.linalg.norm(q - a - t[:, None] * d, axis=1)
                m = o < best
                best[m], who[m] = o[m], i
        for i, f in enumerate(D.FINGERS):
            P, R = D.J[f]
            m = who == i
            along = -((q[m] - P[0]) @ R[:, 1])
            L = [np.linalg.norm(b - a) for a, b in zip(P, P[1:])]
            e = 0.0065 if f != "thumb" else 0.0090
            k0 = ramp(-e * 1.3, e * 1.1, along)
            k1 = ramp(L[0] - e, L[0] + e, along)
            k2 = ramp(L[0] + L[1] - e, L[0] + L[1] + e, along)
            out[m, N["hand" + s]] = 1 - k0
            out[m, N[f"{f}0{s}"]] = k0 * (1 - k1)
            out[m, N[f"{f}1{s}"]] = k0 * k1 * (1 - k2)
            out[m, N[f"{f}2{s}"]] = k0 * k1 * k2
        # the wrist: turning with it, bending half
        k = ramp(0.030, -0.012, q[:, 1])
        out *= k[:, None]
        out[:, N["wr" + s]] += 1 - k
        return out

    return w


def chain_w(names, pts, before=None, first=0.35):
    """along a swinging chain: each point between the two bones nearest its place"""
    pts = [np.asarray(p, dtype=np.float64) for p in pts]

    def w(v):
        out = zero(v)
        best, at = np.full(len(v), 1e9), np.zeros(len(v))
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            d = b - a
            t = np.clip(((v - a) @ d) / (d @ d), 0, 1)
            o = np.linalg.norm(v - a - t[:, None] * d, axis=1)
            m = o < best
            best[m], at[m] = o[m], (i + t)[m]
        # (a bone holds the middle of its stretch; between two of them, both)
        x = at - 0.5
        n = len(names)
        for i, b in enumerate(names):
            k = np.clip(1 - np.abs(np.clip(x, 0, n - 1) - i), 0, 1)
            out[:, N[b]] += k
        if before is not None:
            k = ramp(first, 0.0, at)
            out *= (1 - k)[:, None]
            out[:, N[before]] += k
        return out

    return w
