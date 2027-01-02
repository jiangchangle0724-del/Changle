"""A teacher's head, worn with every suit (../../assets/coach/head-<who>.gz, which src/client/stage/head.ts reads): skin from the
collar up, eyeballs, lashes, teeth and a tongue, each point with how every look moves it (MakeHuman's own shapes for faces, CC0),
and the lines the make-up is drawn along (stage/makeup.ts).
    python head.py            both of them
    python head.py girl       just hers"""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent)]
import numpy as np
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from scipy.spatial import cKDTree
import field
import figure as F
import human as H
import quads
from cloth import ramp
from human import BN, BODY, N, V, W, bw, unit

OUT = Path(__file__).resolve().parent.parent.parent / "assets" / "coach"
EX = "expression/units/asian/"
pair = lambda a, k=1.0: [(EX + a.replace("*", "left"), k), (EX + a.replace("*", "right"), k)]
# what each look is mixed from. R, L: the screen's right and left (their own left and right)
MORPHS = {
    "shutR": [(EX + "eye-left-closure", 1.0)],
    "shutL": [(EX + "eye-right-closure", 1.0)],
    "wide": pair("eye-*-opened-up"),
    "squint": pair("eye-*-slit"),
    "browUp": pair("eyebrows-*-up"),
    "browIn": pair("eyebrows-*-inner-up"),
    "browDown": pair("eyebrows-*-down"),
    "browR": [(EX + "eyebrows-left-up", 1.0), (EX + "eyebrows-left-extern-up", 0.5)],
    "jaw": [(EX + "mouth-open", 1.0)],
    "smile": [(EX + "mouth-retraction", 0.65), (EX + "mouth-corner-puller", 0.50)],
    "grin": [(EX + "mouth-upward-retraction", 1.0)],
    "part": [(EX + "mouth-part-later", 1.0)],
    "purse": [(EX + "mouth-pursing", 1.0)],
    "kiss": [(EX + "mouth-protusion", 1.0)],
    "down": [(EX + "mouth-depression", 1.0)],
    "cheek": pair("nose-*-elevation"),
}
# points on the rings of MakeHuman's mesh: round the eye on the screen's right (the lid's inner edge, its front edge, the fold over
# it); round the mouth, from where the lips meet outwards to past their red
RIM_IN, RIM, FOLD = 13352, 6785, 6874
LIPS = [537, 520, 474, 468, 509, 467, 466, 455, 362, 5342]
LOW = 540  # where they meet, on the lower lip
MAW = [554, 571, 588, 605, 622]  # inwards
LASH = {"girl": dict(n=(46, 12), len=(0.0050, 0.0016), wide=0.00017), "boy": dict(n=(26, 0), len=(0.0030, 0.0013), wide=0.00016)}

NB = quads.neighbours(BODY)
_twin = None


def twin():
    """each of the body's points' own on the other side"""
    global _twin
    if _twin is None:
        d, i = cKDTree(H.v0[bw]).query(H.v0[bw] * [-1, 1, 1])
        assert d.max() < 1e-3
        _twin = np.full(N, -1)
        _twin[bw] = bw[i]
    return _twin


def ring(i):
    l, closed = quads.rings(BODY, i, max(NB[i], key=lambda j: H.v0[j, 0]), NB)
    assert closed, i
    return l


# ---------- shaping what MakeHuman has no shape for
def head_share():
    """how much of each point is the head's"""
    k = W[:, [i for i, b in enumerate(BN) if H.is_head(b)]].sum(1)
    k += 0.70 * W[:, BN.index("neck03")] + 0.35 * W[:, BN.index("neck02")]
    k[W.sum(1) < 0.5] = 1
    return k


def shut_lips(w, press=0.0003, at=2.4):
    """lips that touch where you'd see it, near their front: whatever gap the shapes left there is taken up, half by each"""
    src, w = w, w.copy()
    mid = (src[LIPS[0], 1] + src[LOW, 1]) / 2
    side = {}
    for i in LIPS + MAW:
        r = ring(i)
        P = src[r]
        x = np.abs(P[:, 0])
        for j in r:
            side[j] = 1 if src[j, 1] > mid + (P[x.argmax(), 1] - mid) * min(1, abs(src[j, 0]) / x.max()) else -1

    def gap(i):
        r = ring(i)
        P, up = src[r], np.array([side[j] > 0 for j in r])
        x = np.abs(P[:, 0])
        o, q, wide = np.argsort(x[up]), np.argsort(x[~up]), x.max()
        return lambda a: np.clip(np.interp(a, x[up][o], P[up, 1][o]) - np.interp(a, x[~up][q], P[~up, 1][q]), -0.01, 0.02) * (1 - (min(a, wide) / wide) ** 6)

    G = [gap(i) for i in LIPS[:5]]
    lo, f = int(at), at - int(at)
    main = lambda a: G[lo](a) * (1 - f) + G[lo + 1](a) * f + press
    for k, i in enumerate(LIPS):
        for j in ring(i):
            a = abs(src[j, 0])
            g = main(a) if k >= at else min(main(a), G[k](a) + press * 2)
            w[j, 1] -= side[j] * g / 2 * (1.0 if k <= at else max(0.0, 1 - ((k - at) / (len(LIPS) + 0.5 - at)) ** 1.3))
    for k, i in enumerate(MAW[:4]):
        for j in ring(i):
            w[j, 1] -= side[j] * (G[0](abs(src[j, 0])) + press) / 2 * (0.8 - 0.2 * k)
    return w


def upper(w, mouth):
    """which points are the upper lip's side of the mouth"""
    r = ring(LIPS[0])
    P = w[r]
    x = np.abs(P[:, 0])
    o = np.argsort(x)
    mid = np.interp(np.abs(w[:, 0]), x[o], np.convolve(np.pad(P[o, 1], 4, mode="edge"), np.ones(9) / 9, "valid"))
    up = w[:, 1] > mid
    for i in LIPS + MAW:
        q = ring(i)
        m, X = len(q), w[q][:, 0]
        a, b = int(np.argmin(X)), int(np.argmax(X))
        one, two = ([q[(a + k) % m] for k in range(((b - a) % m) + 1)], [q[(b + k) % m] for k in range(((a - b) % m) + 1)])
        if w[one][:, 1].mean() < w[two][:, 1].mean():
            one, two = two, one
        up[two], up[one] = False, True
    return up


def maw():
    """how deep inside the mouth each point is: 0 outside and where the lips meet, 1 a centimetre in and further"""
    k, seen, edge, n = np.zeros(N), set(ring(LIPS[0])) | set(ring(LIPS[1])), [j for j in ring(MAW[0])], 1
    while edge:
        seen |= set(edge)
        k[edge] = min(1, n / 3)
        edge, n = list({j for i in edge for j in NB[i]} - seen), n + 1
    return k


def narrow(w):
    """the mouth's inside drawn in, away from the cheeks: wide open, it would come through them"""
    w = w.copy()
    k = maw()
    w[:, 0] *= 1 - 0.34 * k
    return w


def slim(w, jaw=0.0, chin=0.0):
    """the jaw drawn in a little: across only, most about the mouth's height, nothing at the eyes"""
    w = w.copy()
    lo, eye = w[H.CHINV][:, 1].min(), H.joints(w)[H.ENDS[BN.index("eye.L"), 0]][1]
    h = (w[:, 1] - lo) / (eye - lo)
    w[:, 0] *= 1 - (jaw * np.exp(-(((h - 0.30) / 0.46) ** 2)) + chin * np.exp(-(((h + 0.02) / 0.16) ** 2))) * head_share()
    return w


_body = {}


def person(sex):
    """one of the two, as shaped (w0: MakeHuman's pose) and standing on our bones (w)"""
    if sex not in _body:
        import who

        face = dict(who.FACE[sex])
        own = face.pop("own", {})
        w0 = narrow(slim(shut_lips(H.shape(sex, face)), own.get("jaw", 0), own.get("chin", 0)))
        w = H.stand(sex, w0, **who.STAND[sex])
        # how much bigger the head is than MakeHuman's
        s = np.linalg.norm(np.ptp(w[H.HEADV], axis=0)) / np.linalg.norm(np.ptp(w0[H.HEADV], axis=0))
        _body[sex] = dict(w0=w0, w=w, s=s)
    F.be(sex)
    return _body[sex]


def ours(w_rows=slice(None)):
    """how MakeHuman's points hang on our bones, by its own weights: for the neck and the head"""
    import rig

    o = np.zeros((N, rig._BODY))
    for i, b in enumerate(BN):
        k = b.split(".")[0]
        m = {"neck01": dict(chest=0.62, neck=0.38), "neck02": dict(chest=0.16, neck=0.68, head=0.16), "neck03": dict(neck=0.46, head=0.54)}.get(k) or (dict(head=1.0) if H.is_head(b) else dict(chest=1.0))
        for n, q in m.items():
            o[:, rig.N[n]] += W[:, i] * q
    o[W.sum(1) < 0.5, rig.N["head"]] = 1
    return (o / o.sum(1, keepdims=True))[w_rows]


def young(d, lip, rounds=14):
    """a look's shifts, evened out over the cheeks and round the mouth: skin this young moves without a crease"""
    free = (lip >= 9) & (np.abs(d).max(1) + 1 > 0)
    free[np.setdiff1d(np.arange(N), bw)] = False
    e = np.array([(a, b) for a in np.where(free)[0] for b in NB[a]])
    k = np.bincount(e[:, 0], minlength=N)
    for _ in range(rounds):
        s = np.stack([np.bincount(e[:, 0], d[e[:, 1], i], minlength=N) for i in range(3)], 1)
        d = np.where(free[:, None], d * 0.4 + 0.6 * s / np.maximum(k, 1)[:, None], d)
    return d


# ---------- the pieces that aren't skin
def along(P, k):
    """points at these shares of a line's length: which stretch, how far into it"""
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    x = np.asarray(k) * s[-1]
    i = np.clip(np.searchsorted(s, x, side="right") - 1, 0, len(P) - 2)
    return i, (x - s[i]) / np.maximum(s[i + 1] - s[i], 1e-9)


def lids(w, S):
    """the front edge of a lid, from the nose to the temple: (upper, lower) as points of the mesh"""
    side = 1 if S == "R" else -1
    r = ring(RIM) if S == "R" else [twin()[i] for i in ring(RIM)]
    P, m = w[r], len(r)
    a, b = int(np.argmin(P[:, 0] * side)), int(np.argmax(P[:, 0] * side))
    path = lambda i, j, d: [r[(i + d * k) % m] for k in range(((j - i) * d) % m + 1)]
    A, B = path(a, b, 1), path(a, b, -1)
    return (A, B) if w[A][:, 1].mean() > w[B][:, 1].mean() else (B, A)


def lashes(sex, w, raw, eyes, rng):
    """each a thin strip standing on the lid's edge: as it is with the eye open, and where it goes as the lid comes down"""
    how = LASH[sex]
    v, t, d, tag = [], [], {m: [] for m in MORPHS}, []
    for S, side in (("R", 1), ("L", -1)):
        e = eyes[S][0]
        for row, ids in enumerate(lids(w, S)):
            n = how["n"][row]
            u0, u1 = ((0.07, 0.985), (0.30, 0.93))[row]
            ks = np.linspace(u0, u1, n) + rng.uniform(-0.3, 0.3, n) / n
            for u, i, f in zip(ks, *along(w[ids], ks)):
                at = lambda X: X[ids[i]] * (1 - f) + X[ids[i + 1]] * f
                # (short at the nose, longest towards the temple)
                long = how["len"][row] * (0.30 + 0.90 * ramp(0.0, 0.72, u) - 0.22 * ramp(0.86, 1.0, u)) * rng.uniform(0.86, 1.1)
                wide = how["wide"] * (1.0, 0.62)[row]
                fw = unit(unit((at(w) - e) * [1, 0, 1]) * 0.55 + V(0, 0, 0.75))
                ou, lean = V(side, 0, 0), (u - 0.42) * (1.15, 0.9)[row]

                def strand(root, shut):
                    if row == 0:
                        # (they stand out towards you more than up: from ahead they're a dark edge, not a fringe on the lid)
                        a, b = fw * 0.98 + V(0, 0.06 - 0.58 * shut, 0) + ou * lean * 0.75, V(0, 0.62 - 0.45 * shut, 0) + fw * 0.14 + ou * lean * 0.45
                    else:
                        a, b = fw * 0.75 + V(0, -0.42, 0) + ou * lean * 0.5, V(0, -0.28, 0) + ou * lean * 0.3 + fw * 0.15
                    P = [root + (a * s + b * s * s * 0.85) * long for s in (0.0, 0.36, 0.70, 1.0)]
                    o = []
                    for j, p in enumerate(P):
                        c = np.cross(unit(P[min(j + 1, 3)] - P[max(j - 1, 0)]), unit(p - e + V(0, 0, 0.35)))
                        c = c / max(np.linalg.norm(c), 1e-9) * wide * (1.0, 0.86, 0.55, 0.06)[j]
                        o += [p - c, p + c]
                    return np.array(o)

                root = at(w) - fw * 0.0004
                o = strand(root, 0.0)
                t += [[len(v) * 8 + 2 * j + x for x in tr] for j in range(3) for tr in ((0, 1, 2), (2, 1, 3))]
                v.append(o)
                tag += [0, 0, 0.36, 0.36, 0.7, 0.7, 1, 1]
                for m in MORPHS:
                    d[m].append(strand(root + at(raw[m]), 1.0) - o if m == "shut" + S else np.repeat(at(raw[m])[None], 8, 0))
    v, t = np.concatenate(v), np.array(t)
    return v, t, {m: np.concatenate(x) for m, x in d.items()}, np.array(tag, float)


def ball(c, r, rings=13, seg=26, to=1.42):
    """an eyeball's front"""
    v, t = [V(0, 0, 1)], [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
    for i in range(1, rings + 1):
        a = to * i / rings
        v += [V(np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)) for b in 2 * np.pi * np.arange(seg) / seg]
    for i in range(rings - 1):
        for j in range(seg):
            a, b = 1 + i * seg + j, 1 + i * seg + (j + 1) % seg
            t += [(a, a + seg, b), (b, a + seg, b + seg)]
    v = np.array(v)
    return c + r * v, np.array(t), v


def teeth(mouth, back, lower, k=1.10):
    """a row of teeth round its arch, just behind the lips: points, triangles, how much of each is gum, how dark it is between two"""
    wide = np.array([8.2, 6.6, 7.4, 6.8, 6.6, 9.2, 8.8]) * (0.86 if lower else 1.0) * 1.06 * k / 1000  # from the middle out (m)
    e = np.r_[0, np.cumsum(wide)]
    tall = (0.0086 if lower else 0.0098) * k
    a, b = 0.0212 * k * (0.92 if lower else 1.0), 0.040 * k
    th = np.linspace(0, np.pi / 2, 400)
    ax, az = a * np.sin(th), b * (np.cos(th) - 1)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(ax), np.diff(az)))]
    rows, per = [0.0, 0.10, 0.30, 0.62, 0.92, 1.05, 1.35, 1.8], 8
    half = [e[i] + (e[i + 1] - e[i]) * (j + 0.5) / per for i in range(7) for j in range(per)]
    cols = [-u for u in half[::-1]] + half
    v, gum, dark = [], [], []
    for u in cols:
        d = min(abs(u), e[-1] - 1e-6)
        i = int(np.searchsorted(e, d, side="right") - 1)
        f = (d - e[i]) / (e[i + 1] - e[i]) * 2 - 1
        x, z, q = np.interp(d, s, ax), np.interp(d, s, az), np.interp(d, s, th)
        n = np.array([np.sin(q) / a, np.cos(q) / b])
        n /= np.linalg.norm(n)
        edge = (0.0, 0.0006, -0.0005, 0.0, 0.0002, 0.0004, 0.0006)[i] + 0.0008 * f**4 + 0.0002 * i
        for r in rows:
            o = ((1 - 0.55 * f**4) * 0.0015 if r <= 1 else 0.0016) * (1 - 7.2 * max(0, 0.10 - r)) + 0.0004 * np.sin(np.pi * min(1, r))
            h = edge + r * tall if r <= 1.05 else r * tall
            v.append(V(np.sign(u) * (x + n[0] * o), mouth[1] + back[1] + (-h if lower else h), mouth[2] + back[2] + z + n[1] * o))
            gum.append(np.clip((r - 0.92 - 0.10 * (1 - f * f)) / 0.06, 0, 1))
            dark.append(1 - 0.62 * max(0, 1 - np.abs(d - e).min() / 0.00085))
    m, t = len(rows), []
    for i in range(len(cols) - 1):
        for j in range(m - 1):
            p, q, r, o = i * m + j, (i + 1) * m + j, i * m + j + 1, (i + 1) * m + j + 1
            t += [(p, r, q), (q, r, o)] if lower else [(p, q, r), (q, o, r)]
    return np.array(v), np.array(t), np.array(gum, float), np.array(dark)


# ---------- all of it
def eyeballs(w):
    o = {}
    for S, n in (("R", "l"), ("L", "r")):
        q = w[np.unique(np.array(H.GROUP(f"helper-{n}-eye")))]
        o[S] = ((q.max(0) + q.min(0)) / 2, float(np.ptp(q, axis=0).max() / 2) * 0.985)
    return o


def collar(w):
    """which of the body's faces are the head's file's: from a little above the collarbones up, lower in front"""
    c = w[np.array(BODY)].mean(1)
    # (not the slope of the shoulders beside the neck: a shirt covers that, or bare.py shows it)
    return (c[:, 1] > F.NECK_AT[1] + 0.018 - 0.20 * (c[:, 2] - F.NECK_AT[2])) & (np.abs(c[:, 0]) < np.where(c[:, 1] > F.CHIN_AT[F.WHO] - 0.016, 0.12, 0.062))


def skin(sex):
    """the skin of the head, finer round the eyes, the nose and the mouth"""
    p = person(sex)
    w = p["w"]
    faces = [q for q, k in zip(BODY, collar(w)) if k]
    c = w[np.array(faces)].mean(1)
    mouth, eyes = w[[LIPS[0], LOW]].mean(0), eyeballs(w)
    near = (np.hypot((c[:, 0] - mouth[0]) / 1.5, c[:, 1] - mouth[1]) < 0.0215) & (c[:, 2] > mouth[2] - 0.022)
    near |= (np.abs(c[:, 0]) < 0.024) & (c[:, 1] > mouth[1] + 0.018) & (c[:, 1] < mouth[1] + 0.045) & (c[:, 2] > mouth[2] - 0.006)
    for e, _ in eyes.values():
        near |= (np.hypot((c[:, 0] - e[0]) / 1.25, c[:, 1] - e[1]) < 0.0155) & (c[:, 2] > e[2] - 0.006)
    M, fine = quads.refine(N, faces, near)
    v = M @ w
    t = quads.fan(fine, v)
    # (along its lower edge it faces as the whole body does there: bare.py goes on from it)
    n, all_ = quads.normals(v, t), quads.normals(w, quads.fan(BODY, w))
    k = collar(w)
    rim = np.intersect1d(np.array(BODY)[k], np.array(BODY)[~k])
    n[rim] = all_[rim]
    return dict(p=p, w=w, M=M, v=v, t=t, n=n, mouth=mouth, eyes=eyes)


def looks(h):
    """how far each point of the body goes for each of a face's shapes; which ring of the lips it's on (0: where they meet; 12: none; -1: inside); what's inside"""
    w, mouth = h["w"], h["mouth"]
    share = head_share()[:, None] * h["p"]["s"] * np.ones(3)
    share[:, 0] *= 1 - 0.34 * maw()
    raw = {m: sum(k * H.target(x) for x, k in p) * share for m, p in MORPHS.items()}
    # the mouth's inside; and how many rings out of where the lips meet each point is
    lip, seen, edge = np.full(N, 12.0), set(ring(LIPS[0])), [656, 659]
    for k, i in enumerate(LIPS):
        lip[ring(i)] = k
    deep = np.zeros(N)
    while edge:
        seen |= set(edge)
        deep[edge] = 1
        edge = list({j for i in edge for j in NB[i]} - seen)
    lip[deep > 0] = -1
    for m, thin in (("smile", 0.20), ("grin", 0.10), ("cheek", 0)):
        raw[m] = young(raw[m], lip)
        k = (lip >= 0) & (lip < 9)
        raw[m][k, 1] -= (w[k, 1] - mouth[1]) * thin
    # a smile as people have it: closed, its corners a little lower than MakeHuman's; showing teeth, wide, the lower lip round under them
    # (not down to a point), the upper one lifted off them
    x, y = np.abs(w[:, 0]), w[:, 1] - mouth[1]
    front = ramp(0.020, 0.008, mouth[2] - w[:, 2])
    raw["smile"][:, 1] *= 1 - 0.26 * front
    up = upper(w, mouth)
    low, high = np.where(up, 0, ramp(-0.036, -0.014, y)) * front, np.where(up, ramp(0.026, 0.011, y), 0) * front
    r = np.array(ring(LIPS[0]))
    for m, wider, rise, bend in (("smile", 0.0, 0.0, (1.8, 1.8)), ("grin", 0.0030, 0.0014, (2.1, 2.6))):
        g = raw[m]
        half = x[r].max()
        g[:, 0] += np.sign(w[:, 0]) * wider * np.clip(x / half, 0, 1) * np.maximum(low, high)
        P = (w + g)[r] - [0, mouth[1], 0]
        wide = np.abs(P[:, 0]).max()
        corner = P[np.abs(P[:, 0]) > wide * 0.97, 1].mean()
        for part, k, by_, n in ((up[r], high, rise, bend[0]), (~up[r], low, 0.0, bend[1])):
            q = P[part]
            o = np.argsort(np.abs(q[:, 0]))
            qx, qy = np.abs(q[o, 0]), q[o, 1]
            mid = qy[qx < 0.0035].mean()
            by = mid + by_ + (corner - mid - by_) * np.linspace(0, 1, 40) ** n - np.interp(np.linspace(0, 1, 40) * wide, qx, qy)
            g[:, 1] += np.interp(np.abs(w[:, 0] + g[:, 0]) / wide, np.linspace(0, 1, 40), by, right=0.0) * k
    # eyes shut: the upper lid comes all the way down to the lower one, over the ball and not through it
    for S, (c, rad) in h["eyes"].items():
        g = raw["shut" + S]
        U, L = lids(w, S)
        a, b = (w + g)[U], (w + g)[L]
        o, q = np.argsort(a[:, 0]), np.argsort(b[:, 0])
        gap = a[o, 1] - np.interp(a[o, 0], b[q, 0], b[q, 1]) + 0.0003
        k = np.clip(1 + gap / np.maximum(-g[np.array(U)[o], 1], 0.0015), 0.5, 2.2)
        near = np.linalg.norm((w - c) * [0.8, 1, 1], axis=1) < rad * 2.2
        down = near & (g[:, 1] < -1e-5) & (w[:, 1] > c[1] - 0.004)
        g[down] *= np.interp(w[down, 0], w[np.array(U)[o], 0], np.convolve(np.pad(k, 2, mode="edge"), np.ones(5) / 5, "valid"))[:, None]
        p = w + g - c
        d = np.linalg.norm(p, axis=1)
        out = near & (d < rad + 0.0009) & (p[:, 2] > 0) & (lip > 9)
        g[out] += p[out] / d[out, None] * (rad + 0.0009 - d[out])[:, None]
    return raw, lip, deep


def make(sex, quick=False):
    import headpack
    import rig

    h = skin(sex)
    w, M, v, t, n, mouth, eyes = (h[k] for k in ("w", "M", "v", "t", "n", "mouth", "eyes"))
    rng = np.random.default_rng(5)
    raw, lip, deep = looks(h)
    lip, deep = M @ lip, M @ deep > 0.45
    inside = deep[t].all(1)
    # where it is in the picture: round the head, most of it for the front
    z0, lo, hi, th = eyes["R"][0][2] - 0.070, mouth[1] - 0.075, mouth[1] + 0.185, np.radians(100)

    def uvs(q):
        a = np.arctan2(q[:, 0], q[:, 2] - z0)
        b = np.abs(a)
        return np.column_stack([0.5 + np.sign(a) * np.where(b < th, 0.40 * b / th, 0.40 + 0.10 * (b - th) / (np.pi - th)), (q[:, 1] - lo) / (hi - lo)])

    def moved(q, tt, nn, by):
        return {m: (d, quads.normals(q + d, tt) - nn) for m, d in by.items() if np.abs(d).max() > 2e-5}

    balls = [lambda P, c=c, r=r: np.linalg.norm(P - c, axis=1) - r for c, r in eyes.values()]
    low = np.array(BODY)[~collar(w) & (w[np.array(BODY)][:, :, 1].mean(1) > 1.15)].tolist()
    ao = np.ones(len(v)) if quick else field.shade(v, n, [field.Field(v, n, t, 0.0022, 0.03), field.Field(w, quads.normals(w, quads.fan(BODY, w)), quads.fan(low, w), 0.004, 0.10)] + balls)
    # (soft, as it is under a nose and between lips: not a crack where two surfaces meet)
    ao = np.maximum(quads.smoothed(ao, t, 3), 0.34)
    ao = np.where((lip >= 0) & (lip < 9), np.maximum(ao, 0.70), ao)
    ao[deep] *= 0.55
    import bare

    # (the picture's laid on the face with its eyes shut, when nothing of the lids is folded away: what's painted on them stays as it was)
    asleep = w + raw["shutR"] + raw["shutL"]
    flat_ = M @ asleep
    wt = M @ (ours() if quick else bare.hang(sex)[:, : rig._BODY])
    D = moved(v, t, n, {m: M @ d for m, d in raw.items()})
    base = dict(v=v, nrm=n, w=wt / wt.sum(1, keepdims=True), ao=ao, uv=uvs(flat_), tag=np.clip((12 - lip) / 13, 0, 1), d=D)
    # (a point on the seam at the back is at both ends of the picture)
    tt = t[~inside].copy()
    ids = np.where((np.abs(v[:, 0]) < 1e-5) & (v[:, 2] < z0))[0]
    again = {i: len(v) + k for k, i in enumerate(ids)}
    right = v[tt].mean(1)[:, 0] > 0
    for r in np.where(right)[0]:
        tt[r] = [again.get(i, i) for i in tt[r]]
    twice = lambda a: np.concatenate([a, a[ids]])
    face = {k: twice(a) for k, a in base.items() if k != "d"}
    face["uv"][ids, 0], face["uv"][len(v) :, 0] = 0.0, 1.0
    parts = [dict(n="face", s="face", t=tt, **face, d={m: (twice(a), twice(b)) for m, (a, b) in D.items()}), dict(n="maw", s="maw", t=t[inside], **base)]
    on_head = lambda k: np.eye(rig._BODY)[[rig.N["head"]]].repeat(k, 0)
    for S, (c, r) in eyes.items():
        q, tt, nn = ball(c, r)
        parts.append(dict(n="eye" + S, s="eye", v=q, nrm=nn, t=tt, w=on_head(len(q)), ao=np.ones(len(q)), uv=uvs(q), tag=np.full(len(q), float(S == "R"))))
    q, tt, d, tag = lashes(sex, w, raw, eyes, rng)
    parts.append(dict(n="lashes", s="lash", v=q, nrm=quads.normals(q, tt), t=tt, w=on_head(len(q)), ao=np.ones(len(q)), uv=uvs(q), tag=tag, d={m: (a, np.zeros_like(a)) for m, a in d.items() if np.abs(a).max() > 2e-5}))
    low = np.unique(np.array(H.GROUP("helper-lower-teeth")))
    zs = w[low][:, 2]
    fr, bk = low[zs > np.quantile(zs, 0.8)], low[zs < np.quantile(zs, 0.2)]
    for lower, back in ((False, V(0, -0.0042, -0.0115)), (True, V(0, -0.0054, -0.0162))):
        q, tt, gum, dark = teeth(mouth, back, lower)
        nn = quads.normals(q, tt)
        # the lower row goes with the jaw, as MakeHuman's own teeth do
        k = np.clip((q[:, 2] - w[bk][:, 2].mean()) / (w[fr][:, 2].mean() - w[bk][:, 2].mean()), 0, 1.2)[:, None]
        by = {m: a[fr].mean(0) * k + a[bk].mean(0) * (1 - k) for m, a in raw.items()} if lower else {}
        parts.append(dict(n="teeth" + "UL"[lower], s="tooth", v=q, nrm=nn, t=tt, w=on_head(len(q)), ao=(0.12 + 0.88 * np.clip((q[:, 2] - mouth[2] + 0.040) / 0.030, 0, 1)) * dark, uv=uvs(q), tag=gum, d=moved(q, tt, nn, by)))
    g = np.array(H.GROUP("helper-tongue"))
    ids = np.unique(g)
    R, q4 = quads.refine(len(ids), np.searchsorted(ids, g).tolist(), np.ones(len(g), bool))
    q = R @ w[ids]
    tt = quads.fan(q4, q)
    nn = quads.normals(q, tt)
    parts.append(dict(n="tongue", s="tongue", v=q, nrm=nn, t=tt, w=on_head(len(q)), ao=0.15 + 0.75 * np.clip((q[:, 2] - mouth[2] + 0.045) / 0.040, 0, 1), uv=uvs(q), tag=np.zeros(len(q)), d=moved(q, tt, nn, {m: R @ a[ids] for m, a in raw.items()})))
    # ---- the face seen from ahead (m, from between the eyes): where that is in the picture, and the lines on it
    o = V(0, eyes["R"][0][1])
    used = np.unique(t[~inside])
    front = used[(quads.normals(flat_, t)[used, 2] > 0.05) & (v[used, 2] > z0 + 0.02)]
    P, uv = flat_[front][:, :2] - o, uvs(flat_[front])
    gx, gy = (-0.084, 0.084, 29), (-0.110, 0.110, 37)
    G = np.array([(x, y) for y in np.linspace(*gy) for x in np.linspace(*gx)])
    g = LinearNDInterpolator(P, uv)(G)
    bad = np.isnan(g[:, 0])
    g[bad] = NearestNDInterpolator(P, uv)(G[bad])
    flat = lambda q: [[round(float(x), 5), round(float(y), 5)] for x, y in np.asarray(q)[:, :2] - o]
    lines = {"lip": flat(quads.iso(v, t[~inside], lip, 7.45, v[:, :2])), "part": flat(w[ring(LIPS[0])])}
    for S in "RL":
        for name, i in (("rim", RIM), ("rimIn", RIM_IN), ("fold", FOLD)):
            lines[name + S] = flat(asleep[[j if S == "R" else twin()[j] for j in ring(i)]])
        # (and where the lids' edge is with the eye open, for the shade they throw on it)
        lines["open" + S] = flat(w[[j if S == "R" else twin()[j] for j in ring(RIM_IN)]])
    r5 = lambda q: [round(float(x), 5) for x in q]
    meta = dict(
        who=sex, eyes={S: r5([*c, r]) for S, (c, r) in eyes.items()}, uv=dict(z=r5([z0])[0], lo=r5([lo])[0], hi=r5([hi])[0], th=r5([th])[0]), mid=r5([0, o[1]]),
        map=dict(x=gx, y=gy, uv=[round(float(x), 4) for x in g.ravel()]), lines=lines, mouth=r5(mouth), chin=r5([v[used][np.abs(v[used][:, 0]) < 0.01][:, 1].min()])[0], top=r5([v[used][:, 1].max()])[0],
    )
    headpack.pack(parts, list(MORPHS), meta, OUT / f"head-{sex}.gz")


if __name__ == "__main__":
    for s in [a for a in sys.argv[1:] if a in ("girl", "boy")] or ["girl", "boy"]:
        make(s, "quick" in sys.argv)
