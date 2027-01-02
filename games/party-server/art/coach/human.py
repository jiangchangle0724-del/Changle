"""The two teachers' bodies: MakeHuman's base mesh (CC0; human.npz, which fetch_human.py takes out of a checkout), mixed from its
shapes into the two of them (who.py) and stood on our own bones (figure.py), whose lengths are the moves' own. Metres;
x to the screen's right, y up, z towards the room. Their .L is the screen's right."""
from pathlib import Path
import numpy as np
import figure as F
import hand as D

V = lambda *a: np.array(a, dtype=float)
_Z = np.load(Path(__file__).resolve().parent / "human.npz")
v0 = _Z["v"].astype(float)
N = len(v0)
BODY = _Z["f_body"].astype(int).tolist()
GROUP = lambda n: _Z["f_" + n].astype(int).tolist()
BN = [str(b) for b in _Z["bones"]]
W = np.zeros((N, len(BN)))
W[_Z["w_i"], _Z["w_b"]] = _Z["w_x"]
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
JP, JA, ENDS = _Z["joint_points"].astype(int), _Z["joint_at"].astype(int), _Z["ends"].astype(int)
_NAMES = [str(n) for n in _Z["t_names"]]
bw = np.unique(np.array(BODY))
SKULL = ("levator", "oculi", "orbicularis", "oris", "risorius", "special", "temporalis", "tongue")
is_head = lambda b: b.split(".")[0] in ("head", "jaw", "eye") or b.startswith(SKULL)
_got = {}


def target(n):
    """one of MakeHuman's shapes: how far each point goes (m)"""
    if n not in _got:
        k = _NAMES.index(n)
        a, b = _Z["t_at"][k : k + 2]
        d = np.zeros((N, 3))
        d[_Z["t_i"][a:b]] = _Z["t_d"][a:b]
        _got[n] = d / 10
    return _got[n]


def shape(sex, more):
    """a young East Asian woman or man, and whatever makes this one her or him (MakeHuman's own pose)"""
    s = "female" if sex == "girl" else "male"
    w = v0 / 10 + target(f"macrodetails/asian-{s}-young") + target(f"macrodetails/universal-{s}-young-averagemuscle-averageweight")
    for n, k in more.items():
        w = w + k * target(n)
    return w


unit = lambda a: a / np.linalg.norm(a)


def frame(y, z):
    """columns x, y, z from a y and roughly a z"""
    y = unit(y)
    z = unit(z - y * (z @ y))
    return np.column_stack([np.cross(y, z), y, z])


def about(axis, a):
    k = unit(axis)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def swing(a, b):
    a, b = unit(a), unit(b)
    c = np.cross(a, b)
    s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-9 else about(c, np.arctan2(s, a @ b))


FING = {"thumb": 1, "index": 2, "middle": 3, "ring": 4, "little": 5}
HEADV = bw[W[bw, BN.index("head")] > 0.5]


def joints(w):
    """where each of MakeHuman's joints is: the middle of its points"""
    return np.add.reduceat(w[JP], JA[:-1], axis=0) / np.diff(JA)[:, None]


def _chin():
    """the lowest points at the front of the jaw, in the middle"""
    w = shape("girl", {})
    b = bw[np.abs(w[bw, 0]) < 0.012]
    return b[np.linalg.norm(w[b] - joints(w)[ENDS[BN.index("jaw"), 1]], axis=1) < 0.022]


CHINV = _chin()


def stand(sex, w, head=0.250, chin=None, girth=1.13, arm=1.0, leg=1.0, finger=1.0, deep=0.94, mids=None):
    """w (MakeHuman's pose) -> on our bones. head: from the chin to the top (m); chin: how high; girth: everything's thickness
    against MakeHuman's; deep: the trunk front to back; mids: where the trunk's middle is, [(height, z)...]"""
    F.be(sex)
    J = joints(w)
    H = lambda n: J[ENDS[BN.index(n), 0]]
    Ta = lambda n: J[ENDS[BN.index(n), 1]]
    X = np.zeros((len(BN), N, 3))
    done = set()

    def put(b, M, a, to):
        X[BN.index(b)] = (w - a) @ M.T + to
        done.add(b)

    # ---- the trunk: one soft stretch, hips on hips and shoulders on shoulders
    hip, sho = H("upperleg01.L"), H("upperarm01.L")
    sy = (F.SH["R"][1] - F.HJ["R"][1]) / (sho[1] - hip[1])
    kx = F.HIP_W / hip[0], F.SHOULDER_W / sho[0]
    # its own middle at each height, front to back
    limb = np.array([b.startswith(("upperarm", "lowerarm", "wrist", "meta", "finger", "upperleg", "lowerleg", "foot", "toe")) for b in BN])
    tb = bw[W[bw][:, limb].sum(1) < 0.3]
    ys = np.linspace(hip[1] - 0.06, sho[1] + 0.09, 26)
    zm = []
    for y in ys:
        q = w[tb][np.abs(w[tb, 1] - y) < 0.018]
        zm.append((q[:, 2].max() + q[:, 2].min()) / 2 if len(q) else np.nan)
    zm = np.interp(ys, ys[~np.isnan(zm)], np.array(zm)[~np.isnan(zm)])
    zm = np.convolve(np.pad(zm, 3, mode="edge"), np.ones(7) / 7, mode="valid")
    my, mz = zip(*(mids or [(0.83, -0.006), (0.95, 0.008), (1.04, 0.012), (1.20, 0.002), (1.32, -0.006), (1.42, -0.014)]))

    def trunk(p):
        t = np.clip((p[:, 1] - hip[1]) / (sho[1] - hip[1]), -0.2, 1.3)
        y = F.HJ["R"][1] + (p[:, 1] - hip[1]) * sy
        return np.column_stack([p[:, 0] * (kx[0] + (kx[1] - kx[0]) * t), y, (p[:, 2] - np.interp(p[:, 1], ys, zm)) * girth * deep + np.interp(y, my, mz)])

    TR = trunk(w)
    for i, b in enumerate(BN):
        if b.split(".")[0] in ("root", "pelvis", "spine01", "spine02", "spine03", "spine04", "spine05", "clavicle", "shoulder01", "breast"):
            X[i] = TR
            done.add(b)
    # ---- the head, and the neck between the two
    low = w[CHINV][:, 1].min()
    s = head / (w[HEADV][:, 1].max() - low)
    HD = (w - V(0, low, H("head")[2])) * s + V(0, F.CHIN_AT[sex] if chin is None else chin, F.CHIN[2])
    for i, b in enumerate(BN):
        if is_head(b):
            X[i] = HD
            done.add(b)
    for b, k in (("neck01", 0.22), ("neck02", 0.52), ("neck03", 0.80)):
        X[BN.index(b)] = TR * (1 - k) + HD * k
        done.add(b)
    # ---- arms and legs
    for S, L, side in (("R", ".L", 1), ("L", ".R", -1)):
        a, e, r = H("upperarm01" + L), H("lowerarm01" + L), H("wrist" + L)
        ua, fa = e - a, r - e
        A = unit(F.EL[S] - F.SH[S])
        R1 = swing(ua, A)
        hinge = np.cross(ua, fa)
        R2 = R1 @ about(hinge, -np.arctan2(np.linalg.norm(hinge), ua @ fa))

        def stretch(R, d, l1, g):
            """turned by R, as thick as g says, and so long (l1) along d"""
            return R @ (np.eye(3) * g + np.outer(unit(d), unit(d)) * (l1 / np.linalg.norm(d) - g))

        ga = girth * arm
        for b in ("upperarm01", "upperarm02"):
            put(b + L, stretch(R1, ua, F.UPPER_ARM, ga), a, F.SH[S])
        # the hand: from the wrist to the knuckles, and which way the palm looks
        k1, k4, k2 = H("finger2-1" + L), H("finger5-1" + L), H("finger3-1" + L)
        yb = r - (k1 + k4 + k2) / 3
        HF = frame(yb, np.cross(k1 - k4, yb) * side)
        y = -A
        zt = -side * np.cross(y, V(0, 0, 1))
        OF = np.column_stack([np.cross(y, zt), y, zt])
        R3 = OF @ HF.T
        # how far the hand is turned round the forearm from where the straightened arm leaves it: shared along it
        q = R3 @ R2.T @ OF[:, 0]
        tw = np.arctan2(q @ np.cross(A, OF[:, 0]), q @ OF[:, 0])
        for b, k in (("lowerarm01", 0.25), ("lowerarm02", 0.75)):
            put(b + L, about(A, tw * k) @ stretch(R2, fa, F.FOREARM, ga), e, F.EL[S])
        flip = np.diag([side, 1, 1]).astype(float)
        hp = lambda p: F.WR[S] + OF @ (flip @ p)
        gh = girth * 1.02 * finger
        put("wrist" + L, stretch(R3, k2 - r, np.linalg.norm(D.J["middle"][0][0]), gh), r, F.WR[S])
        for i, nm in ((1, "index"), (2, "middle"), (3, "ring"), (4, "little")):
            d, to = H(f"finger{i + 1}-1{L}") - r, hp(D.J[nm][0][0]) - F.WR[S]
            put(f"metacarpal{i}{L}", stretch(swing(R3 @ d, to) @ R3, d, np.linalg.norm(to), gh), r, F.WR[S])
        for nm, i in FING.items():
            pts, FR = D.J[nm]
            P, O = [hp(p) for p in pts], OF @ flip @ FR @ flip
            js = [H(f"finger{i}-{k}{L}") for k in (1, 2, 3)] + [Ta(f"finger{i}-3{L}")]
            zf = np.cross(np.cross(js[1] - js[0], js[3] - js[2]), js[2] - js[0]) if nm == "thumb" else HF[:, 2]
            for k in range(3):
                d = js[k + 1] - js[k]
                put(f"finger{i}-{k + 1}{L}", stretch(O @ frame(-d, zf).T, d, np.linalg.norm(P[k + 1] - P[k]), gh), js[k], P[k])
        a, k_, n_ = H("upperleg01" + L), H("lowerleg01" + L), H("foot" + L)
        gl = girth * leg
        for b in ("upperleg01", "upperleg02"):
            put(b + L, stretch(swing(k_ - a, F.KN[S] - F.HJ[S]), k_ - a, F.THIGH, gl), a, F.HJ[S])
        for b in ("lowerleg01", "lowerleg02"):
            put(b + L, stretch(swing(n_ - k_, F.AN[S] - F.KN[S]), n_ - k_, F.SHIN, gl), k_, F.KN[S])
        # the foot as long, as wide and as high as the shoes are made for, its heel where theirs is, and turned out as they are
        ft = [b for b in BN if b.startswith(("foot", "toe")) and b.endswith(L)]
        fv = bw[W[bw][:, [BN.index(b) for b in ft]].sum(1) > 0.7]
        q = w[fv] - n_
        heel, tip = q[q[:, 2].argmin()], Ta("toe2-3" + L) - n_
        turn = about(V(0, 1, 0), -np.arctan2(tip[0] - heel[0], tip[2] - heel[2]))
        q = q @ turn.T
        lo, hi = q.min(0), q.max(0)
        size = np.array([0.0790 / (hi[0] - lo[0]), (F.ANKLE_Y - 0.0125) / -lo[1], 0.2140 / (hi[2] - lo[2])])
        out = about(V(0, 1, 0), side * 0.14)
        for b in ft:
            put(b, out @ np.diag(size) @ turn, n_, F.AN[S] + out @ V(-(lo[0] + hi[0]) / 2 * size[0] - side * 0.004, 0, -0.0470 - lo[2] * size[2]))
    assert len(done) == len(BN), [b for b in BN if b not in done]
    o = np.einsum("nb,bnk->nk", W, X)
    loose = W.sum(1) < 0.5
    o[loose] = HD[loose]
    return o
