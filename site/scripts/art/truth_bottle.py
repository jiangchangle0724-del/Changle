"""真心话大冒险's glass bottle, photographed lying still (src/games/TruthBottle.tsx lays it on the table of a phone that
can't draw glass live). It is the game's own glass (src/games/truthGlass.ts) at rest, its mouth up, with its shadow under it;
the label is left blank, the page lays the night's own over it (its proof, a feast's hat). One for each heat: the neon it
mirrors and the foil round its neck are the room's.

    python truth_bottle.py [http://127.0.0.1:5173]     into public/art/v1/truth/bottle-{1,2,3}.webp (Vite has to be running)

A picture already live never changes in place (docs/ART.md)."""
import base64, os, sys

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/truth")
BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173")
# in table radii, as in truthGlass.ts: the drawing's box round the bottle, and how wide this picture is to each side (its shadow too)
MID, LONG, WIDE, HALF = 0.03, 0.856, 0.222, 0.31
TALL = 1000  # pixels from the foot of the box to its top

SHOOT = """async (heat) => {
  const g = await import('/src/games/truthGlass.ts');
  const token = (n) => getComputedStyle(document.documentElement).getPropertyValue(n);
  const blank = Object.assign(document.createElement('canvas'), { width: 256, height: 320 });
  const x = blank.getContext('2d');
  x.fillStyle = token('--moon');
  x.fillRect(0, 0, 256, 320);
  const glass = g.TruthGlass.create(document.createElement('canvas'));
  const room = g.GLASS_ROOMS[heat];
  glass.resize(1600);
  glass.room(token(room.gel), token(room.gel2), token(room.hot));
  glass.paper(blank);
  glass.table(await g.tableTop());
  while (glass.state() === 'building') await new Promise((r) => setTimeout(r, 50));
  glass.draw(g.RESTING);
  const { gl, bottle } = glass, dots = new Uint8Array(bottle.w * bottle.h * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, bottle.fb);
  gl.readPixels(0, 0, bottle.w, bottle.h, gl.RGBA, gl.UNSIGNED_BYTE, dots);
  let s = '';
  for (let i = 0; i < dots.length; i += 8192) s += String.fromCharCode(...dots.subarray(i, i + 8192));
  return { w: bottle.w, h: bottle.h, dots: btoa(s) };
}"""


def smooth(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = b.new_page()
        pg.goto(BASE, wait_until="networkidle")
        for heat in (1, 2, 3):
            shot = pg.evaluate(SHOOT, heat)
            # (its rows go across the bottle, its columns from the foot to the mouth: turned, so that the mouth is up)
            dots = np.frombuffer(base64.b64decode(shot["dots"]), np.uint8).reshape(shot["h"], shot["w"], 4)
            glass = Image.fromarray(np.rot90(dots, 1).copy(), "RGBa")
            wide = round(TALL * 2 * HALF / (2 * LONG))
            glass = glass.resize((round(TALL * WIDE / LONG), TALL), Image.LANCZOS)
            over = np.zeros((TALL, wide, 4))
            at = (wide - glass.width) // 2
            over[:, at : at + glass.width] = np.asarray(glass, float) / 255
            # its shadow, as the table's own program throws it
            v, u = np.mgrid[0:TALL, 0:wide]
            t = MID + LONG * (1 - 2 * (v + 0.5) / TALL)
            u = HALF * (2 * (u + 0.5) / wide - 1)
            k = smooth(0.02, 0.50, t)
            w = np.abs(u) / (0.205 + (0.064 - 0.205) * (k * (0.86 + 0.14 * k)))
            dark = 0.60 * (1 - smooth(0.72, 1.42, w)) * smooth(-0.85, -0.75, t) * (1 - smooth(0.82, 0.88, t))
            out = over.copy()
            for c, ink in enumerate((8, 7, 26)):
                out[..., c] += (1 - over[..., 3]) * dark * ink / 255
            out[..., 3] += (1 - over[..., 3]) * dark
            to = os.path.join(ART, f"bottle-{heat}.webp")
            Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBa").convert("RGBA").save(to, quality=84, method=6)
            print(to, (wide, TALL), os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()


if __name__ == "__main__":
    main()
