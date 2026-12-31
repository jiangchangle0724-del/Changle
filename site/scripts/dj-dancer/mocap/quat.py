"""Turns as quaternions (x y z w), many at once."""
import numpy as np
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qinv(a): return np.asarray(a, float)*np.array([-1, -1, -1, 1.])
def qrot(q, v): q = np.asarray(q, float); v = np.asarray(v, float); u, w = q[..., :3], q[..., 3:]; t = 2*np.cross(u, v); return v+w*t+np.cross(u, t)
def unit(v): v = np.asarray(v, float); return v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def qfromto(a, b):
    """the least turn that takes the way a to the way b"""
    a, b = unit(a), unit(b); q = np.concatenate([np.cross(a, b), 1+(a*b).sum(-1, keepdims=True)], -1); return unit(q) if np.all(q[..., 3] > 1e-6) else np.broadcast_to([1., 0, 0, 0], q.shape)
def frame(d, s): x = unit(d); y = unit(s-(s*x).sum(-1, keepdims=True)*x); return np.stack([x, y, np.cross(x, y)], -1)     # (x along d, y the way s goes across it)
def mat2q(M):
    m = np.asarray(M, float).reshape(-1, 3, 3); d = np.stack([m[:, i, i] for i in range(3)], -1); t = np.stack([1+d.sum(-1), *(1+2*d[:, i]-d.sum(-1) for i in range(3))], -1); k = t.argmax(-1); s = np.sqrt(np.maximum(t.max(-1), 1e-12))*2; q = np.zeros((len(m), 4))
    for c in range(4):
        j = np.where(k == c)[0]; a, S = m[j], s[j]
        if c == 0: q[j] = np.stack([a[:, 2, 1]-a[:, 1, 2], a[:, 0, 2]-a[:, 2, 0], a[:, 1, 0]-a[:, 0, 1], S*S/4], -1)/S[:, None]
        else:
            x, y, z = (c-1), c % 3, (c+1) % 3; v = np.zeros((len(j), 4)); v[:, x] = S*S/4; v[:, y] = a[:, y, x]+a[:, x, y]; v[:, z] = a[:, x, z]+a[:, z, x]; v[:, 3] = a[:, z, y]-a[:, y, z]; q[j] = v/S[:, None]
    return unit(q).reshape(np.shape(M)[:-2]+(4,))
def qslerp(a, b, t):
    a, b = np.asarray(a, float), np.asarray(b, float); d = (a*b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.clip(np.abs(d), 0, 1); h = np.arccos(d); s = np.maximum(np.sin(h), 1e-9); t = np.asarray(t, float)[..., None]; near = h < 1e-6
    return unit(np.where(near, a*(1-t)+b*t, a*np.sin((1-t)*h)/s+b*np.sin(t*h)/s))
def lowpass(x, sec, fps):
    """evened out over about `sec` seconds"""
    s = sec*fps/2.355; r = int(3*s)+1; k = np.exp(-.5*(np.arange(-r, r+1)/s)**2); k /= k.sum(); return np.apply_along_axis(lambda c: np.convolve(c, k, 'valid'), 0, np.concatenate([np.repeat(x[:1], r, 0), x, np.repeat(x[-1:], r, 0)]))
