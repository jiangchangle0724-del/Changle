"""python3 take.py name '{"outfit":"gown","dance":"ballet3","fps":24,...}': a dance's loop as the page dances it, every frame's points and
bones (page.ts). Needs the local site up (FILM_PAGE, vite) and Playwright's Chromium. -> WORK/name.take.npz
A real dancer's (../mocap/onto.py; WORK/dance, never on the site) is danced once through, not round: one frame more is kept at its end."""
import base64, json, sys, numpy as np
from playwright.sync_api import sync_playwright
from where import *
from watch import dances
name, ask = sys.argv[1], json.loads(sys.argv[2]); F = lambda s, t=np.float32: np.frombuffer(base64.b64decode(s), t)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]); pg = b.new_page(); pg.on("pageerror", lambda e: print("ERR", str(e)[:400])); dances(pg); pg.goto(PAGE+"/scripts/dj-dancer/film/page.html"); pg.wait_for_function("document.title === 'ready'", timeout=60000)
    s = pg.evaluate("(a) => window.start(a)", ask); n = s['n']
    K = 0 if s['own'] else min(14, n//4)
    for _ in range(s['lead']-K): pg.evaluate("() => void window.next(false)")
    # (frame by frame into numbers: a long one's words fill the memory)
    get = lambda r: dict(travel=r['travel'], ground=r['ground'], bones=F(r['bones']), points=[F(x) if x else None for x in r['points']]); R = [get(pg.evaluate("() => window.next(true)")) for _ in range(K+n+(1 if s['own'] else 0))]; b.close(); got = len(R)
def shut(x):
    """x: from K frames before the loop on. Her hair and her skirts swing on their own and never come round quite the same: over the loop's last K frames they go over to how they were before its first"""
    if not K: return x
    y = x[K:].copy(); e = ((np.arange(K)+1)/(K+1)).reshape(-1, *[1]*(x.ndim-1)); e = e*e*(3-2*e); y[n-K:] = x[n:]*(1-e)+x[:K]*e; return y
D = {'travel': np.array([r['travel'] for r in R])[K:], 'bones': shut(np.array([r['bones'] for r in R], np.float64).reshape(got, -1, 4, 4).transpose(0, 1, 3, 2)), 'fps': ask['fps']}; meta = dict(parts=[], bones=s['bones'], tone=s['tone'], eye=s['eye'], beats=s['beats'], ask=ask, own=s['own'])
for k, m in enumerate(s['parts']):
    P = shut(np.array([r['points'][k] for r in R]).reshape(got, -1, 3)) if R[0]['points'][k] is not None else np.zeros((got-K, 0, 3), np.float32); D[f'P{k}'] = P.astype(np.float32); D[f'{k}_idx'] = F(m['idx'], np.uint32).reshape(-1, 3); meta['parts'].append(dict(name=m['name'], mat=m['mat']))
    if m.get('uv'): D[f'{k}_uv'] = F(m['uv']).reshape(-1, 2)
    for a, q in m['attr'].items(): v = F(q); D[f'{k}_{a}'] = v.reshape(-1, {'rest': 3, 'si': 4, 'sw': 4}.get(a, 1))
if ask.get('eye'): import box; D['ground'] = np.array([r['ground'] for r in R])[K:]; D['box'] = box.boxes(D, meta, ask['eye'], n if s['own'] else 0); meta['eye_at'] = ask['eye']
D['meta'] = np.array(json.dumps(meta)); np.savez(WORK/f'{name}.take.npz', **D); B = D['bones']; far = lambda i, j: max(float(np.linalg.norm(D[f'P{k}'][i]-D[f'P{k}'][j], axis=1).max()) for k in range(len(meta['parts'])) if D[f'P{k}'].shape[1]); step = [far(i, (i+1) % (got-K)) for i in range(n)]; print(name, n, 'frames of', s['beats'], 'beats; the farthest anything goes in a frame, cm: usually', round(100*float(np.median(step)), 1), 'at most', round(100*max(step), 1), *(() if s['own'] else ('round the join', round(100*step[-1], 1))))
