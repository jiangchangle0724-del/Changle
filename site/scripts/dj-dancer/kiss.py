"""The mark her kiss leaves on the glass (src/party/dj/Coach.tsx): a lipstick print, worked out from nothing: two lips' outlines, their creases left
white, more colour where they press. python3 kiss.py [out.webp]"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, map_coordinates

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]/'public/models/dancer/film/kiss.webp'
W, H, S = 400, 320, 3; rng = np.random.default_rng(18); w, h = W*S, H*S
Y, X = np.mgrid[0:h, 0:w].astype(float); x = (X-w/2)/(w*.455); y = -(Y-h*.465)/(w*.455)
# (nobody's lips press down evenly: the whole print a little askew)
n = lambda s, k: (lambda a: (a-a.mean())/a.std()*k)(blur(rng.standard_normal((h, w)), s*S))
x = x+n(40, .012); y = y+n(40, .012)+.03*x; a = np.clip(np.abs(x), 0, 1)
up = .50*(1-a**1.85)**.92-.125*np.exp(-(x/.125)**2)+.065*np.exp(-((a-.28)/.16)**2); ui = .046*(1-a**4)-.030*np.exp(-(x/.16)**2)+.022*np.exp(-((a-.5)/.2)**2)+.010
lo = -.60*(1-a**2.25)**.84; li = -.040*(1-a**4)-.045*np.exp(-(x/.28)**2)-.008
ss = lambda q, e0, e1: (lambda t: t*t*(3-2*t))(np.clip((q-e0)/(e1-e0), 0, 1))
ink = np.zeros((h, w))
for outer, inner, bend, press in ((up, ui, .16, .92), (lo, li, .10, 1.)):
    v = np.clip((y-inner)/np.where(np.abs(outer-inner) < 1e-4, 1e-4, outer-inner), -1, 2); inside = ss(v, -.02, .05)*(1-ss(v, .955, 1.01))*(1-ss(a, .93, .985))
    # the creases: fine lines fanning out from between her lips, each its own width, wider towards the outline, some of them short
    u = x/(1+bend*np.clip(v, 0, 1)); line = np.zeros((h, w)); at = -1.
    while at < 1:
        at += rng.uniform(.018, .052); wide = rng.uniform(.0016, .0062); a0, a1 = rng.uniform(-.1, .35), rng.uniform(.70, 1.25); wob = rng.uniform(-.018, .018)
        line = np.maximum(line, np.exp(-((u-at-wob*v*v)/(wide*(.6+.9*np.clip(v, 0, 1))))**2)*ss(v, a0, a0+.18)*(1-ss(v, a1-.2, a1))*rng.uniform(.55, 1.))
    # (most of it where her lips are fullest and along the outline; patches it missed)
    full = .62+.30*np.exp(-((v-.55)/.34)**2)+.34*ss(v, .80, .97)-.10*np.exp(-(x/.22)**2)*(outer.mean() < 0); ink = np.maximum(ink, inside*np.clip(full*press+n(13, .12)+n(2.2, .06), 0, 1.05)*(1-.93*line))
ink = np.clip(ink, 0, 1); ink *= ss(ink, .10, .30)
c = np.array([.90, .085, .225])*(1.08-.30*ink[..., None]**1.8); alpha = np.clip(ink*1.02, 0, .97)
im = Image.fromarray((np.dstack([np.clip(c, 0, 1), alpha])*255+.5).astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS); OUT.parent.mkdir(parents=True, exist_ok=True); im.save(OUT, quality=88, method=6, alpha_quality=90); print(OUT, im.size, OUT.stat().st_size)
