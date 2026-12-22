"""The finished pictures, as the site ships them: python export.py <folder with the .png> <site/src/split/worlds>"""
import os, sys
from PIL import Image
src, to = sys.argv[1:3]
back = sys.argv[3] if len(sys.argv) > 3 else None
for n in "table dinner snow home road sea city party camp fly newyear games shop sport music".split():
    p = os.path.join(src, n + ".png")
    if not os.path.exists(p) and back:
        p = os.path.join(back, n + ".png")
    im = Image.open(p)
    for name, size, q in ((n + ".webp", 560, 82), (n + "-lg.webp", 1000, 80), (n + "-sm.webp", 280, 80)):
        im.resize((size, size), Image.LANCZOS).save(os.path.join(to, name), quality=q, method=6, alpha_quality=85)
