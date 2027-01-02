"""Something she does that no one recording has, put together from several (Jan 1; Steve: "可以让人物前进后退类似的，感觉人物像是能走出屏幕撩你的感觉"):
Microsoft's Rocketbox clips (MIT), one after another, each lined up with where the one before it left off, run into one another over a few frames, and
each as fast as asked; written as one long recording, which onto.py then puts on her as it does a dancer's.

spec: [{"clip": "f_walk_start", "from": 0, "to": 1.0, "rate": 1, "fade": .2, "turn": 0}, …] (seconds of the clip; rate: how fast; fade: seconds it runs
in over; turn: degrees she goes off to one side from here on, her left more; turns: how far round the clip itself takes her, a right turn -180)
usage: python3 act.py name spec.json   -> MOTION/name.json, .f32 (read.ts's kind: the rest pose, then every frame's bones, centimetres)"""
import json, sys
import numpy as np
from quat import *
from onto import MOTION
def clip(n): h = json.load(open(MOTION/f'{n}.json')); a = np.fromfile(MOTION/f'{n}.f32', np.float32).reshape(h['frames']+1, len(h['bones']), 7).astype(float); return h, a[0], a[1:]
def about(X, c, a, to):
    """every bone turned by `a` about the upright through `c`, and that put at `to` (on the ground)"""
    y = np.array([0, np.sin(a/2), 0, np.cos(a/2)]); c, to = np.array([c[0], 0, c[2]]), np.array([to[0], 0, to[2]]); P = qrot(np.broadcast_to(y, (*X.shape[:2], 4)), X[..., :3]-c)+to; return np.concatenate([P, qmul(np.broadcast_to(y, (*X.shape[:2], 4)), X[..., 3:])], -1)
def paced(X, fps, t):
    """the clip at these moments of it (seconds)"""
    f = np.clip(t*fps, 0, len(X)-1.001); i = f.astype(int); u = f-i; return np.concatenate([X[i, :, :3]*(1-u[:, None, None])+X[i+1, :, :3]*u[:, None, None], qslerp(X[i, :, 3:], X[i+1, :, 3:], np.broadcast_to(u[:, None], X[i].shape[:2]))], -1)
def act(spec, fps=30):
    # (each goes the way it was recorded, on from where the last one's went: by how her hips looked where they meet, she went off to one side)
    A, at, way = None, [], 0.
    for s in spec:
        h, rest, X = clip(s['clip']); pel = h['bones'].index('Bip01_Pelvis'); a, b, r = s.get('from', 0.), s.get('to', (len(X)-1)/h['fps']), s.get('rate', 1.); X = paced(X, h['fps'], np.arange(a, b+1e-6, r/fps)); k = max(1, round(s.get('fade', .2)*fps))
        if A is None: A, head = X, h; r0 = rest; at.append(0); way += np.radians(s.get('turns', 0.)); continue
        k = min(k, len(X)-1, len(A)-1); w = A[-k]; way += np.radians(s.get('turn', 0.)); X = about(X, X[0, pel, :3], way, w[pel, :3]); way += np.radians(s.get('turns', 0.)); u = (np.arange(k)+1)/(k+1); u = u*u*(3-2*u); at.append(len(A)-k)
        B = np.concatenate([A[-k:, :, :3]*(1-u[:, None, None])+X[:k, :, :3]*u[:, None, None], qslerp(A[-k:, :, 3:], X[:k, :, 3:], np.broadcast_to(u[:, None], A[-k:].shape[:2]))], -1); A = np.concatenate([A[:-k], B, X[k:]])
    return head, r0, A, [round(x/fps, 2) for x in at]
def save(name, head, rest, A, fps=30): json.dump({**head, 'name': name, 'fps': fps, 'frames': len(A)}, open(MOTION/f'{name}.json', 'w')); np.concatenate([rest[None], A]).astype(np.float32).tofile(MOTION/f'{name}.f32')
if __name__ == '__main__': h, r, A, at = act(json.load(open(sys.argv[2]))); save(sys.argv[1], h, r, A); print(sys.argv[1], len(A), 'frames,', round(len(A)/30, 2), 's; they begin at', at)
