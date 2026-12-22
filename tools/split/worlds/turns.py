"""
Each world's 48 sides (spin.py), on one sheet as the site ships it, for site/src/split/TurningWorld.tsx:
python turns.py <folder of spins> <site/src/split/worlds> [world…]
"""
import os
import sys

from PIL import Image

import worlds

ACROSS, FRAMES = 8, 48  # (TurningWorld.tsx counts on these)
src, to = sys.argv[1:3]
for name in sys.argv[3:] or worlds.WORLDS:
    sides = [os.path.join(src, name, f"{i:02d}.png") for i in range(FRAMES)]
    if not all(map(os.path.exists, sides)):
        print(name, "not all there yet")
        continue
    size = Image.open(sides[0]).width
    sheet = Image.new("RGBA", (ACROSS * size, FRAMES // ACROSS * size))
    for i, side in enumerate(sides):
        sheet.paste(Image.open(side).convert("RGBA"), (i % ACROSS * size, i // ACROSS * size))
    # (AVIF: WebP packs a glow's transparency exactly, at twice the size, or in steps that show)
    out = os.path.join(to, f"{name}-turn.avif")
    sheet.save(out, quality=50, speed=4)
    print(name, os.path.getsize(out) // 1024, "KB", flush=True)
