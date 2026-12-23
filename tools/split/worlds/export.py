"""The finished pictures, as the site ships them: python export.py <folder with the .png> <site/src/split/worlds> [world…]"""
import os
import sys

from PIL import Image

src, to = sys.argv[1:3]
for n in sys.argv[3:] or sorted(f[:-4] for f in os.listdir(src) if f.endswith(".png")):
    im = Image.open(os.path.join(src, n + ".png"))
    for name, size, q in ((n + ".webp", 560, 82), (n + "-lg.webp", 1000, 80), (n + "-sm.webp", 280, 80)):
        im.resize((size, size), Image.LANCZOS).save(os.path.join(to, name), quality=q, method=6, alpha_quality=85)
