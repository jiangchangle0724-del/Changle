"""Where on the TV each picture of a film goes, and how big it is there (Jan 1; Steve: "把人物做得更有3D 感一些，可以让人物前进后退类似的"). The camera of these films
stands still, level, at `eye` (her own metres), and she comes up to it; a picture is as much of what it sees as she fills then, so she's as sharp a metre and
a half away as she is at her place. All in metres at her place, from the middle of what the camera sees: [to the right, up, high]; the page (DancerFilm.tsx)
puts each one there. What goes past the TV's own edges is left out (`TV`: left, right, bottom, top of it, from there)."""
import json, numpy as np
from where import *
SHAPE = 720/940; HIGH = 2.453; PX = 760/HIGH; STAND = (194, 827)     # (the TV's stage is 1600 by 900; she dances at 194 along it, her feet at 827: src/styles/dj.css)
def tv(eye): x, y = STAND; top = y-eye[1]*PX; return (-x-16)/PX, (1000-x)/PX, (top-900-12)/PX, (top+8)/PX
def seen(P, eye): k = eye[2]/np.maximum(eye[2]-P[..., 2], .05); return np.stack([(P[..., 0]-eye[0])*k, (P[..., 1]-eye[1])*k], -1)
def even(x, s): from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(x, s, axis=0, mode='nearest')
def boxes(D, meta, eye, n, margin=.045):
    from scipy.ndimage import maximum_filter1d; from her_hair import tips; N = len(D['bones']); L, Rr, B, T = tv(eye); lo, hi = np.zeros((N, 2)), np.zeros((N, 2)); hair = tips(D, meta)
    for t in range(N):
        q = np.concatenate([seen(D[f'P{k}'][t][::2], eye) for k in range(len(meta['parts'])) if D[f'P{k}'].shape[1]]+[seen(hair(t), eye)]); lo[t], hi[t] = q.min(0), q.max(0)
    lo = np.maximum(lo-margin, [L, B]); hi = np.minimum(hi+margin, [Rr, T]); need = np.maximum(hi[:, 1]-lo[:, 1], (hi[:, 0]-lo[:, 0])/SHAPE); H = np.maximum(even(maximum_filter1d(np.maximum(need, HIGH), 17, mode='nearest'), 5.), need); half = np.stack([H*SHAPE, H], 1)/2; c = even((lo+hi)/2, 6.)
    # (her middle followed softly, but never so softly that a hand or her hair is cut off)
    for _ in range(60):
        a, b = hi-half, lo+half; out = np.minimum(np.maximum(c, np.minimum(a, b)), np.maximum(a, b))-c
        if np.abs(out).max() < 1e-3: break
        c += out; c = even(c, 1.2) if _ < 50 else c
    print('pictures', round(H.min(), 2), 'to', round(H.max(), 2), 'm high; she is off the picture by at most', round(float(np.maximum(0, np.maximum(hi-c-half, c-half-lo)).max()), 3), 'm'); return np.round(np.concatenate([c, H[:, None]], 1), 4)
def put(x, y, w, h, b): X = b[0]+(x/w-.5)*b[2]*w/h; Y = b[1]-(y/h-.5)*b[2]; return X, Y
def back(X, Y, w, h, b): return ((X-b[0])/(b[2]*w/h)+.5)*w, (.5-(Y-b[1])/b[2])*h
