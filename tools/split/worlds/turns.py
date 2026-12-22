"""
Each world's 48 sides (spin.py), on one sheet as the site ships it, for site/src/split/TurningWorld.tsx:
python turns.py <folder of spins> <site/src/split/worlds> [world…]
"""
import os
import sys

from PIL import Image

ACROSS, FRAMES = 8, 48  # (TurningWorld.tsx counts on these)
HEAVIEST = 500_000  # (site/tests/split-worlds.test.ts allows 520,000)
src, to = sys.argv[1:3]
for name in sys.argv[3:] or sorted(os.listdir(src)):
    sides = [os.path.join(src, name, f"{i:02d}.png") for i in range(FRAMES)]
    if not all(map(os.path.exists, sides)):
        print(name, "not all there yet")
        continue
    size = Image.open(sides[0]).width
    sheet = Image.new("RGBA", (ACROSS * size, FRAMES // ACROSS * size))
    for i, side in enumerate(sides):
        sheet.paste(Image.open(side).convert("RGBA"), (i % ACROSS * size, i // ACROSS * size))
    # (AVIF: WebP packs a glow's transparency exactly, at twice the size, or in steps that show)
    # and a world with a lot going on (the party) is packed a little harder, to be no heavier than the rest
    out = os.path.join(to, f"{name}-turn.avif")
    for quality in (50, 46, 42):
        sheet.save(out, quality=quality, speed=4)
        if os.path.getsize(out) <= HEAVIEST:
            break
    print(name, os.path.getsize(out) // 1024, "KB at", quality, flush=True)
