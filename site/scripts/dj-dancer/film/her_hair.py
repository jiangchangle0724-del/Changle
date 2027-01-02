"""Where her hair goes, for who wants to know without Blender (box.py): some of its hairs' points, frame by frame."""
import numpy as np, pathlib
from where import *
def strands_file(): f = pathlib.Path(WORK/'strands.npz'); return f if f.exists() else None
def tips(D, meta):
    f = strands_file()
    if f: X = np.load(f, allow_pickle=True); p, b0, b1, w = X['p'][::90], X['b0'][::90], X['b1'][::90], X['w'][::90]
    else:
        X = np.load(HERE/'strands.npz'); q = np.concatenate([X['head'], X['bend']], 1).astype(np.int64); q[:, 1:] = np.cumsum(q[:, 1:], 1); p = (np.cumsum(q, 1)*4e-5+np.array([0, 1.2, 0])).astype(np.float32)[::30]; b0, b1, w = X['b0'][::30], X['b1'][::30], X['w'][::30].astype(np.float32)/255
    names = [str(x) for x in X['names']]; hb = [list(meta['bones']).index(n) for n in names]; P = np.concatenate([p, np.ones((*p.shape[:2], 1), np.float32)], -1); w = w[..., None]
    def at(t): B = np.asarray(D['bones'][t])[hb]; return (np.einsum('mkij,mkj->mki', B[b0], P)[..., :3]*(1-w)+np.einsum('mkij,mkj->mki', B[b1], P)[..., :3]*w).reshape(-1, 3)
    return at
