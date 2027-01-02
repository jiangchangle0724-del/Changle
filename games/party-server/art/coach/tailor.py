"""Cloth turned over and laid on other cloth, cut as a tailor would: lapels, collars, flaps, bindings, a handkerchief's points. Each is a
sheet laid out from a line on a garment (its fold, its seam), so far from it all along, with a real edge of its own: not a shape looked for
on a grid, which comes out ragged when it's as thin as cloth. All of it on the clay figure; fit.py carries it to the person."""
import numpy as np
from clay import V, grad, turned
from locks import curve


def settle(S, P, level=0.0, rounds=6):
    """points brought onto a shape's surface (or so far off it), and which way it faces there"""
    for _ in range(rounds):
        g, s = grad(S, P, 0.0012)
        P = P - g * ((S(P) - level) / np.maximum(s, 0.4))[:, None]
    return P, grad(S, P, 0.0025)[0]


def evenly(P, n):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    return np.column_stack([np.interp(np.linspace(0, s[-1], n), s, P[:, k]) for k in range(3)])


def line(S, pts, n):
    """n points evenly along a smooth line through these, on a shape's surface"""
    P = evenly(curve([V(*p) for p in pts], 12), n)
    for _ in range(3):
        P = evenly(settle(S, P, 0.0, 4)[0], n)
    return settle(S, P, 0.0, 3)[0]


def lengths(P):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]


def stretch(P, a, b, n):
    """n points evenly along a line between two places on it (how far along, m)"""
    s = lengths(P)
    x = np.linspace(a, b, n)
    return np.column_stack([np.interp(x, s, P[:, k]) for k in range(3)])


def slanted(G, N, s, start, end, n):
    """a laid out sheet whose two ends are cut aslant: where each row starts and stops along the line (s: how far along each column is)"""
    m = G.shape[1]
    rows = start[None] + np.linspace(0, 1, n)[:, None] * (end - start)[None]
    i = np.clip(np.searchsorted(s, rows.ravel()).reshape(rows.shape) - 1, 0, len(s) - 2)
    f = ((rows - s[i]) / (s[i + 1] - s[i]))[..., None]
    j = np.arange(m)[None]
    M = N[i, j] * (1 - f) + N[i + 1, j] * f
    return G[i, j] * (1 - f) + G[i + 1, j] * f, M / np.linalg.norm(M, axis=2, keepdims=True)


def crossing(S, E, P, rounds=14):
    """points brought to where two shapes' surfaces cross: an edge cut by E on a garment S"""
    for _ in range(rounds):
        P, g = settle(S, P, 0.0, 2)
        e, k = grad(E, P, 0.0015)
        e = e * np.maximum(k, 1e-6)[:, None]
        e = e - g * (e * g).sum(1)[:, None]
        q = (e * e).sum(1)
        P = P - e * np.clip(E(P) / np.maximum(q, 0.05), -0.02, 0.02)[:, None] * 0.8
    return P


def fair(S, G, k=3, rounds=2):
    """a laid out sheet's rows without their wobbles, the further out the more, still on what it lies on"""
    n, m = G.shape[:2]
    w = np.hanning(2 * k + 3)[1:-1]
    w /= w.sum()
    u = np.linspace(0, 1, m)[None, :, None]
    for _ in range(rounds):
        E = np.concatenate([2 * G[:1] - G[k:0:-1], G, 2 * G[-1:] - G[-2 : -k - 2 : -1]])
        H = sum(E[i : i + n] * w[i] for i in range(2 * k + 1))
        G = settle(S, (G * (1 - u) + H * u).reshape(-1, 3), 0.0, 3)[0].reshape(n, m, 3)
    return G, grad(S, G.reshape(-1, 3), 0.0025)[0].reshape(n, m, 3)


def laid_out(S, fold, dist, away, step=0.003):
    """from each point of a line over the surface, square to the line, as far as asked: (along, across, 3) and which way the surface faces.
    away: a direction on the side it goes to"""
    P, g = settle(S, fold, 0.0, 2)
    t = np.gradient(P, axis=0)
    d = np.cross(t, g)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    if (d * away).sum(1).mean() < 0:
        d = -d
    k = int(np.ceil(dist.max() / step)) + 1
    way, face = [P], [g]
    for _ in range(k):
        P, g = settle(S, P + d * step, 0.0, 2)
        d = d - g * (d * g).sum(1)[:, None]
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        way.append(P)
        face.append(g)
    way, face = np.array(way), np.array(face)
    x = dist / step
    i = np.minimum(x.astype(int), k - 1)
    f = (x - i)[..., None]
    j = np.arange(len(fold))[:, None]
    G = way[i, j] * (1 - f) + way[i + 1, j] * f
    N = face[i, j] * (1 - f) + face[i + 1, j] * f
    return G, N / np.linalg.norm(N, axis=2, keepdims=True)


def shell(G, N, lift, thick=0.0022, roll=None, lined=False):
    """a sheet from a grid of points and the way each faces: lifted, its edges turned down by its thickness. roll: its first row is a fold
    (round, not cut), going this far in under. lined: its other side is seen too"""
    n, m = G.shape[:2]
    lift = np.broadcast_to(lift, (n, m))[..., None]
    P = G + N * lift
    # which way it really faces once it's lifted unevenly
    a, b = np.gradient(P, axis=0), np.gradient(P, axis=1)
    f = np.cross(a, b)
    size = np.linalg.norm(f, axis=2, keepdims=True)
    f = np.where(size > 1e-10, f / np.maximum(size, 1e-12), N)
    if (f * N).sum(2).mean() < 0:
        f = -f
    f = np.where((f * N).sum(2, keepdims=True) < 0.2, N, f)
    v, nn, t = [P.reshape(-1, 3)], [f.reshape(-1, 3)], []
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
    i, j = i.ravel(), j.ravel()
    q = np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1], 1)
    t.append(np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
    k = n * m
    for which, (row, face, inward) in dict(
        first=(P[:, 0], f[:, 0], P[:, min(1, m - 1)] - P[:, 0]), last=(P[:, -1], f[:, -1], P[:, -2] - P[:, -1]), start=(P[0], f[0], P[1] - P[0]), end=(P[-1], f[-1], P[-2] - P[-1])
    ).items():
        out = -(inward - face * (inward * face).sum(1)[:, None])
        # (a pointed end: its rows meet; any of its neighbours' ways will do)
        w = np.linalg.norm(out, axis=1)
        good = w > 1e-7
        if not good.any():
            continue
        out[good] /= w[good][:, None]
        out[~good] = out[good].mean(0)
        if which == "first" and roll is not None:
            # round: half-way down it faces straight out, and then goes in under
            s = [row + out * 0.0010 - face * 0.0008, row + out * 0.0014 - face * roll * 0.5, row - face * roll]
            e = [out * 0.6 + face * 0.8, out, out * 0.7 - face * 0.7]
            ids = [{"first": np.arange(n) * m}[which]]
        else:
            s, e = [row, row - face * thick * 0.35 + out * 0.0005, row - face * thick], [face * 0.5 + out * 0.86, out, out]
            ids = []
        r = len(row)
        for x, y in zip(s, e):
            v.append(x)
            nn.append(y / np.linalg.norm(y, axis=1, keepdims=True))
            ids.append(np.arange(r) + k)
            k += r
        for a, b in zip(ids, ids[1:]):
            t.append(np.concatenate([np.stack([a[:-1], a[1:], b[1:]], 1), np.stack([a[:-1], b[1:], b[:-1]], 1)]))
    if lined:
        v.append((P - f * thick).reshape(-1, 3))
        nn.append(-f.reshape(-1, 3))
        t.append(np.concatenate([q[:, [0, 2, 1]], q[:, [0, 3, 2]]]) + k)
    return whole(np.concatenate(v), np.concatenate(nn), np.concatenate(t))


def whole(v, n, t):
    """its triangles all facing the way its points do; none without a size"""
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    flip = (f * n[t].sum(1)).sum(1) < 0
    t = t.copy()
    t[flip] = t[flip][:, ::-1]
    return v, n, t[np.linalg.norm(f, axis=1) > 2e-10]


def both(s):
    """a sheet and its mirror image"""
    v, n, t = s
    m = np.array([-1.0, 1, 1])
    return np.concatenate([v, v * m]), np.concatenate([n, n * m]), np.concatenate([t, t[:, ::-1] + len(v)])


def joined(*sheets):
    k, v, n, t = 0, [], [], []
    for a, b, c in sheets:
        v.append(a)
        n.append(b)
        t.append(c + k)
        k += len(a)
    return np.concatenate(v), np.concatenate(n), np.concatenate(t)


def plate(S, corners, lift=0.003, thick=0.0020, nu=6, nv=4, back=False, bulge=0.0):
    """a flat piece sewn on the front (or the back): its four corners as x, y seen from there, bottom left first, going round"""
    c = np.array(corners, dtype=float)
    u, w = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
    x = lambda k: (c[0, k] * (1 - u) + c[1, k] * u) * (1 - w) + (c[3, k] * (1 - u) + c[2, k] * u) * w
    X, Y = x(0), x(1)
    z = np.linspace(0.30, -0.10, 401) * (-1 if back else 1)
    Q = np.stack([np.repeat(X.ravel()[:, None], len(z), 1), np.repeat(Y.ravel()[:, None], len(z), 1), np.repeat(z[None], X.size, 0)], 2)
    d = S(Q.reshape(-1, 3)).reshape(X.size, len(z))
    G = np.column_stack([X.ravel(), Y.ravel(), z[np.argmax(d < 0, axis=1)]])
    for _ in range(4):
        # (only in and out: its outline stays as it's drawn)
        s = (S(G + V(0, 0, 0.001)) - S(G - V(0, 0, 0.001))) / 0.002
        G[:, 2] -= S(G) / np.where(np.abs(s) < 0.2, np.sign(s + 1e-9) * 0.2, s)
    N = grad(S, G, 0.003)[0]
    return shell(G.reshape(nu, nv, 3), N.reshape(nu, nv, 3), lift + bulge * np.sin(np.pi * u) * np.sin(np.pi * np.clip(w, 0, 1)), thick)


def near(v, r):
    """a made sheet as a shape, for the shade it throws and what it hides: as far as its nearest point, less its thickness"""
    from scipy.spatial import cKDTree

    tree = []

    def f(P):
        if not tree:
            tree.append(cKDTree(v()[0]))
        d = tree[0].query(P, distance_upper_bound=0.05)[0]
        return np.minimum(d, 0.05) - r

    return f
