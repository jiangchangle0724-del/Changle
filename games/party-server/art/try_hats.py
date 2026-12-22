import sys, time
import numpy as np, bpy
import dancer as D, mesh as M, studio as S, kit
import wardrobe as W
from PIL import Image
groups = sys.argv[2].split(",") if len(sys.argv) > 2 and sys.argv[2] else sorted({p["group"] for p in W.PARTS if p["group"] != "face"})
PAL = dict(skin="#fbf8ff", ink="ink", white="#ffffff", cheek="#ff9cc5", pip="pink", tongue="#ff5c8d", top="#8f7bff", trim="#ffffff", pants="#2c2560", waist="#ff4d6d", glove="#ffffff", glow="#ffe14a", shoe="#ff5fa2", sole="#ffffff", hat="#ff5fa2", hat2="#ffd84a", skirt="#ff9cc5", sleeve="#b072ff", flower="#ff5fa2", lapel="ink", hair="#1c1626", gold="gold", glass="#0d0b1c", leaf="#4be38f")
SHOW = {"face": {"pip", "eyeR", "eyeL", "cheekR", "cheekL", "smile"}}
shots = []
t0 = time.time()
cache = {}
def build(p):
    k = id(p)
    if k not in cache: cache[k] = M.build(p)
    return cache[k]
kit.reset()
base = [("skin", D.head, D.HC - 0.27, D.HC + 0.27, 1700, 0.004), ("skin", D.neck, D.HEAD - 0.32, D.HEAD + 0.2, 160, 0.004), ("top", D.top, (-0.75, 0.86, -0.2), (0.75, 1.52, 0.2), 1600, 0.004), ("trim", D.collar, (-0.18, 1.3, -0.16), (0.18, 1.48, 0.18), 300, 0.003), ("pants", D.pants, (-0.35, 0.04, -0.2), (0.35, 1.0, 0.2), 1300, 0.004)]
bm = [(s, M.shape(f, lo, hi, n, st)) for s, f, lo, hi, n, st in base]
total = 0
for g in groups:
    kit.reset()
    mats = {k: S.surface(k, c) for k, c in PAL.items()}
    for s, (v, n, t) in bm: S.mesh("b", v, n, t, mats[s])
    for p in W.PARTS:
        if p["group"] == "face" and W.FEATS[p["feat"]] in SHOW["face"] or p["group"] == g:
            v, n, t = build(p); S.mesh(p["group"], v, n, t, mats[p["slot"]])
            if p["group"] == g: total += len(v)
    low = g in ("skirt", "sash", "obi")
    out = f"/tmp/chk/hat-{g}.png"
    S.look(out, (0, 0, 0.86 if low else (1.2 if g == "kimono" else 1.58)), 1.0 if low or g != "kimono" else 1.7, (300, 300), yaw=18, pitch=8, samples=10)
    shots.append(out); print(g, round(time.time() - t0, 1), flush=True)
print("wardrobe vertices", total)
n = len(shots); cols = 7; rows = -(-n // cols)
sh = Image.new("RGB", (cols * 300, rows * 300), (38, 34, 70))
for i, f in enumerate(shots):
    im = Image.open(f).convert("RGBA"); sh.paste(im, ((i % cols) * 300, (i // cols) * 300), im)
sh.save(sys.argv[1], quality=90)
