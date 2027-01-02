"""python3 make.py film [film ...]: a film from nothing to the page's file (films.json says what each is). Stopped and started again, it
goes on where it was. FILMS_MADE in site/src/party/dj/film/films.ts has to change with the files: tests/dancer-film.test.ts says to what.
A real dancer's dance (`own-…`: ../mocap/onto.py put it in WORK/dance) isn't a loop: it's drawn once through and cut into `parts` films that go
on from one to the next. `python3 make.py film:1,2`: only those of its parts, as soon as their frames are there.
For many machines at once (.github/workflows/dj-film.yml): `--take` stops after what's danced, `--draw 3/8` draws every eighth frame from the
third on, `--films` makes the films of frames that are there."""
import json, re, subprocess, sys
from where import *
W, H, SAMPLES = 720, 940, 28; F = json.load(open(HERE/'films.json')); FACES, LOOKS = json.load(open(HERE/'faces.json')), F.pop('_looks'); ONLY = next((a for a in ('--take', '--draw', '--films') if a in sys.argv), None); SHARE = sys.argv.pop(sys.argv.index('--draw')+1).split('/') if ONLY == '--draw' else None
for f in F.values():
    # (what her face does in a dance, and how she's lit: by name, where more than one film has it)
    if isinstance(f['take'].get('face'), str): f['take']['face'] = FACES[f['take']['face']]
    if isinstance(f.get('look'), str): f['look'] = LOOKS[f['look']]
ONE = sys.argv.pop(sys.argv.index('--only')+1) if '--only' in sys.argv else None; sys.argv = [a for a in sys.argv if a != '--only']     # (only these of its frames, to look at: stills.py)
own = {m[0]: float(m[1]) for m in re.findall(r'id: "(\w+)", bpm: ([\d.]+)', open(SITE/'src/party/dj/dancer/dances.ts').read())}
def aside(t): t = t-(t.max()+t.min())/2; return [round(float(x), 4) for x in t]     # (how far to the side her hips are, frame by frame: the camera went with them, and the page puts her back)
def run(*a): print('--', *a, flush=True); subprocess.run([sys.executable, *map(str, a)], check=True, cwd=HERE)
if not (WORK/'strands.npz').exists() and not (HERE/'strands.npz').exists(): run('strands.py')
def long(name, only):
    """a dance played once through: its take, its frames, and its films, one for each part"""
    import gzip, struct, numpy as np; from develop import film; from watch import dance
    f = F[name]; t = f['take']; b = gzip.open(dance(t['dance'])).read(); h = json.loads(b[4:4+struct.unpack('<I', b[:4])[0]]); take = WORK/f'{name}.take.npz'; W_, H_ = f.get('size', [W, H]); d = WORK/f'{name}-{H_}'; P = f['parts']
    if not take.exists(): run('take.py', name, json.dumps(t))
    if ONLY == '--take': return
    if 'gown' in f and not (WORK/f'{name}.gown.npz').exists(): run('gown.py', name, json.dumps(f['gown']))
    if ONE:
        q, (k, m) = ONE.split(','), map(int, SHARE or (0, 1)); few = ','.join(t for j, t in enumerate(q) if (NAMES.index(name)*len(q)+j) % m == k)
        if not few: return
    if not only and ONLY != '--films': run('dance.py', name, d, W_, H_, f.get('samples', SAMPLES), few if ONE else f'{SHARE[0]}::{SHARE[1]}' if SHARE else ':', json.dumps(f.get('look', {})))
    if ONLY == '--draw' or ONE: return
    Z = np.load(take, allow_pickle=True); x = Z['travel']; n = len(x)-1; m = n//P; assert n == m*P, (n, P); x = x-(x[:n].max()+x[:n].min())/2; at = lambda i: str(d/f'{i:03d}'); foot = None; OUT.mkdir(exist_ok=True)
    # (a camera that stands still and sees her come and go, box.py: where each picture goes, and where she stands then)
    box = Z['box'] if 'box' in Z.files else None; row = lambda q, k=3: [[round(float(v), k) for v in r] for r in q]; still = (lambda a, z: {}) if box is None else lambda a, z: dict(eye=t['eye'], box=row(box[a:z]), ground=row(Z['ground'][a:z]))
    for k in range(P):
        if only and k+1 not in only: continue
        a, z, over = k*m, (k+1)*m, int(k+1 < P); head = dict(id=f'{name}-{k+1}', dance=f.get('as', name), outfit=f['wears'], beats=h['take']//P, bpm=h['bpm'], over=over, travel=[round(float(v), 4) for v in x[a:z+over]], foot=f.get('foot') or foot, **still(a, z+over))
        foot = film([at(i) for i in range(a, z+over)], str(OUT/f'{name}-{k+1}.film'), head, f.get('grade', {}), at(a-1) if a else None, at(z+1) if over else None, box)
NAMES = [a for a in sys.argv[1:] if not a.startswith('--')]
for name in NAMES:
    name, _, only = name.partition(':')
    if F[name]['take']['dance'].startswith('own-'): long(name, [int(q) for q in only.split(',')] if only else []); continue
    f = F[name]; t = dict(f['take']); bpm = own[t['dance']]; take = WORK/f'{name}.take.npz'
    if 'secs' not in t:
        # (whole frames to its loop, on the dance's own tempo)
        import gzip, struct; b = gzip.open(SITE/f"public/models/dancer/dance/{t['dance']}.bin.gz").read(); beats = t.get('beats') or json.loads(b[4:4+struct.unpack('<I', b[:4])[0]])['beats']; t['secs'] = round(beats/bpm*60*t['fps'])/t['fps']
    if not take.exists(): run('take.py', name, json.dumps(t))
    if ONLY == '--take': continue
    if 'gown' in f and not (WORK/f'{name}.gown.npz').exists(): run('gown.py', name, json.dumps(f['gown']))
    import numpy as np; m = json.loads(str(np.load(take, allow_pickle=True)['meta'])); d = WORK/f'{name}-{H}'
    if ONLY != '--films': run('dance.py', name, d, W, H, f.get('samples', SAMPLES), ONE or (f'{SHARE[0]}::{SHARE[1]}' if SHARE else ':'), json.dumps(f.get('look', {})))
    if ONLY == '--draw' or ONE: continue
    OUT.mkdir(exist_ok=True); run('develop.py', d, OUT/f'{name}.film', json.dumps(dict(id=name, dance=t['dance'], outfit=f['wears'], beats=m['beats'], bpm=bpm, travel=aside(np.load(take)['travel']))), json.dumps(f.get('grade', {})))
