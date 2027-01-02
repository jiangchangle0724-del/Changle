"""Does anything she has on under a short skirt come out through it, as the camera sees it? Ten seconds for a dance, before an hour of drawing.
  FILM_WORK=… python3 holes.py tease-slip [every n-th picture, 6]
Rays from the camera over her hips: one that meets the shorts or her leg first, with the skirt close behind (less than 15 mm), is a hole, unless her bodice or its trim lies over it."""
import sys
from her import *; import numpy as np; from mathutils.bvhtree import BVHTree
take, step = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 6; f = Film(WORK/f'{take}.take.npz', None, 240, 320, 1, {'least': 1}); faces = lambda k: f.Z[f'{k}_idx'].astype(int).reshape(-1, 3)
b = f.names.index('body'); r = f.get('body', 'rest'); on = (r[:, 1] > .5) & (r[:, 1] < 1.02) & (np.abs(r[:, 0]) < .28); legs = faces(b); legs = legs[on[legs].all(1)]; pants = f.names.index('shorts') if 'shorts' in f.names else None
skirts = [x for x in f.simple if x[0].startswith('skirt')]; over = [k for n, k, _ in f.simple if n.split('#')[0] in ('dress', 'band')]; woven = {}; seen = []
if not skirts: sys.exit(f'{take}: no skirt')
for n, k, fi in skirts: q = f.Z.get(f'{k}_rest'); woven[k] = weld((f.at(k, 0) if q is None else q).astype(float), faces(k), 2e-5)[1]
for t in range(0, len(f.Z['bones'])-f.own, step):
    V, F, n0 = [], [], 0
    for n, k, fi in skirts: X = f.off_her(n, k, f.at(k, t)[fi], t); V.append(X); F.append(woven[k]+n0); n0 += len(X)
    V = np.concatenate(V); c = V.mean(0); eye = Vector((0, 1.25, max(4.4, c[2]+3))); S = BVHTree.FromPolygons(V.tolist(), np.concatenate(F).tolist()); O = [BVHTree.FromPolygons(f.at(k, t).tolist(), faces(k).tolist()) for k in over]
    U, L = f.at(b, t), legs
    if pants is not None: U, L = np.concatenate([U, f.at(pants, t)]), np.concatenate([L, faces(pants)+len(U)])
    B = BVHTree.FromPolygons(U.tolist(), L.tolist()); bad = []
    for y in np.arange(-.26, .24, .007):
        for x in np.arange(-.27, .27, .007):
            d = (Vector((c[0]+x, c[1]+y, c[2]))-eye).normalized(); _, m, _, h = B.ray_cast(eye, d)
            if h is None: continue
            _, m2, _, h2 = S.ray_cast(eye, d)
            if h2 is not None and h < h2 < h+.015 and abs(m2.dot(m)) > .3 and not any((z := o.ray_cast(eye, d)[3]) is not None and z < h+.0005 for o in O): bad.append((round(float(x), 2), round(float(y), 2)))
    seen.append((len(bad), t, bad[len(bad)//2] if bad else None))
seen.sort(key=lambda x: -x[0]); print(f'{take}: {len(seen)} pictures, holes in {sum(1 for x in seen if x[0])}, half square centimetres in all {sum(x[0] for x in seen)}; the worst (how many, picture, where from the skirt\'s middle): {[x for x in seen[:6] if x[0]]}', flush=True)
