"""python3 take.py name '{"outfit":"gown","dance":"ballet3","fps":24,...}': a dance's loop as the page dances it, every frame's points and
bones (page.ts). Needs the local site up (FILM_PAGE, vite) and Playwright's Chromium. -> WORK/name.take.npz"""
import base64, json, sys, numpy as np
from playwright.sync_api import sync_playwright
from where import *
name, ask = sys.argv[1], json.loads(sys.argv[2]); F = lambda s, t=np.float32: np.frombuffer(base64.b64decode(s), t)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]); pg = b.new_page(); pg.on("pageerror", lambda e: print("ERR", str(e)[:400])); pg.goto(PAGE+"/scripts/dj-dancer/film/page.html"); pg.wait_for_function("document.title === 'ready'", timeout=60000)
    s = pg.evaluate("(a) => window.start(a)", ask); n = s['n']
    for _ in range(s['warm']*n): pg.evaluate("() => void window.next(false)")
    R = [pg.evaluate("() => window.next(true)") for _ in range(n)]; b.close()
D = {'travel': np.array([r['travel'] for r in R]), 'bones': np.array([F(r['bones']) for r in R], np.float64).reshape(n, -1, 4, 4).transpose(0, 1, 3, 2), 'fps': ask['fps']}; meta = dict(parts=[], bones=s['bones'], tone=s['tone'], eye=s['eye'], beats=s['beats'], ask=ask)
for k, m in enumerate(s['parts']):
    P = np.array([F(r['points'][k]) for r in R]).reshape(n, -1, 3) if R[0]['points'][k] else np.zeros((n, 0, 3), np.float32); D[f'P{k}'] = P; D[f'{k}_idx'] = F(m['idx'], np.uint32).reshape(-1, 3); meta['parts'].append(dict(name=m['name'], mat=m['mat']))
    if m.get('uv'): D[f'{k}_uv'] = F(m['uv']).reshape(-1, 2)
    for a, q in m['attr'].items(): v = F(q); D[f'{k}_{a}'] = v.reshape(-1, {'rest': 3, 'si': 4, 'sw': 4}.get(a, 1))
D['meta'] = np.array(json.dumps(meta)); np.savez(WORK/f'{name}.take.npz', **D); B = D['bones']; print(name, n, 'frames of', s['beats'], 'beats; the last is', np.abs(B[-1]-B[0]).max().round(3), 'from the first, a frame', np.abs(B[1]-B[0]).max().round(3))
