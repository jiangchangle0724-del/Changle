"""python3 make.py film [film ...]: a film from nothing to the page's file (films.json says what each is). Stopped and started again, it
goes on where it was. FILMS_MADE in site/src/party/dj/film/films.ts has to change with the files: tests/dancer-film.test.ts says to what."""
import json, re, subprocess, sys
from where import *
W, H, SAMPLES = 720, 940, 28; F = json.load(open(HERE/'films.json'))
own = {m[0]: float(m[1]) for m in re.findall(r'id: "(\w+)", bpm: ([\d.]+)', open(SITE/'src/party/dj/dancer/dances.ts').read())}
def aside(t): t = t-(t.max()+t.min())/2; return [round(float(x), 4) for x in t]     # (how far to the side her hips are, frame by frame: the camera went with them, and the page puts her back)
def run(*a): print('--', *a, flush=True); subprocess.run([sys.executable, *map(str, a)], check=True, cwd=HERE)
if not (WORK/'strands.npz').exists(): run('strands.py')
for name in sys.argv[1:]:
    f = F[name]; t = dict(f['take']); bpm = own[t['dance']]; take = WORK/f'{name}.take.npz'
    if 'secs' not in t:
        # (whole frames to its loop, on the dance's own tempo)
        import gzip, struct; b = gzip.open(SITE/f"public/models/dancer/dance/{t['dance']}.bin.gz").read(); beats = t.get('beats') or json.loads(b[4:4+struct.unpack('<I', b[:4])[0]])['beats']; t['secs'] = round(beats/bpm*60*t['fps'])/t['fps']
    if not take.exists(): run('take.py', name, json.dumps(t))
    if 'gown' in f and not (WORK/f'{name}.gown.npz').exists(): run('gown.py', name, json.dumps(f['gown']))
    import numpy as np; m = json.loads(str(np.load(take, allow_pickle=True)['meta'])); d = WORK/f'{name}-{H}'; run('dance.py', name, d, W, H, f.get('samples', SAMPLES), ':', json.dumps(f.get('look', {})))
    OUT.mkdir(exist_ok=True); run('develop.py', d, OUT/f'{name}.film', json.dumps(dict(id=name, dance=t['dance'], outfit=f['wears'], beats=m['beats'], bpm=bpm, travel=aside(np.load(take)['travel']))), json.dumps(f.get('grade', {})))
