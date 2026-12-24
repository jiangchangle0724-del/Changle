"""python3 dance.py name folder w h samples frames [json dials]: frames ("3", "3,40,80" or "0:125") of a take, path traced; those already in
the folder are left out, so it can be stopped and gone on with. WORK/name.take.npz, and WORK/name.gown.npz if it has a gown of its own."""
import json, os, sys, time
from her import *
def which(f, n): return [int(x) for x in f.split(',')] if ',' in f else list(range(n))[slice(*[int(x) if x else None for x in f.split(':')])] if ':' in f else [int(f)]
if __name__ == '__main__':
    name, out, w, h, spp, fr = sys.argv[1:7]; O = json.loads(sys.argv[7]) if len(sys.argv) > 7 else {}; g = WORK/f'{name}.gown.npz'; t0 = time.time(); f = Film(WORK/f'{name}.take.npz', g if g.exists() else None, int(w), int(h), int(spp), O); os.makedirs(out, exist_ok=True); print('built', round(time.time()-t0, 1), 's', flush=True)
    for t in which(fr, f.n):
        o = f'{out}/{t:03d}'
        if os.path.exists(o+'.vec.exr'): continue
        if (WORK/'stop').exists(): sys.exit(3)     # (one of these at a time fills the memory: `touch WORK/stop` to have it to yourself for a while)
        t1 = time.time(); f.frame(t); f.shoot(o); print('frame', t, round(time.time()-t1, 1), 's', flush=True)
