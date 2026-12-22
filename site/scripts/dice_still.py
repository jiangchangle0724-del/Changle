"""七八九's still picture (public/art/v1/dice/table.webp): the 3D table of src/games/dice/world.ts,
photographed without the dice and the glass. It is on the screen before three.js has arrived, and
stays there on a phone that can't draw it live, so it is taken from the very same place: 28 sides of
a die across and 24 down, the eye's middle in its middle (STILL in src/games/dice/Stage.tsx).

    npm run dev -- --port 5173 --host 127.0.0.1     # in one terminal
    python3 scripts/dice_still.py                   # in another; run it again when the table changes
"""
import base64, io, pathlib, sys
from PIL import Image
from playwright.sync_api import sync_playwright

SITE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173"
OUT = pathlib.Path(__file__).parent.parent / "public/art/v1/dice/table.webp"
WIDE, TALL, PX = 28, 24, 56

TAKE = """async ([wide, tall, px]) => {
  const [{ createWorld }, { Table }] = await Promise.all([import("/src/games/dice/world.ts"), import("/src/games/dice/table.ts")]);
  const canvas = document.createElement("canvas");
  const world = createWorld(canvas);
  world.resize(wide * px, tall * px, 1);
  world.place({ x: 0, y: 0, w: wide * px, h: tall * px });
  await world.warm();
  // (what lies under the glass stays: its coaster, its shadow, its light on the lacquer)
  world.scene.traverse((o) => { if (o.name === "die" || (o.parent?.name === "glass" && o.name !== "under")) { o.visible = false; Object.defineProperty(o, "visible", { get: () => false, set: () => {} }); } });
  const look = new Table().frame(performance.now());
  world.render({ ...look, level: 0.5, lights: 0.5, eye: { ...look.eye, wide, tall } }, 4000);
  return canvas.toDataURL("image/png");
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page()
    page.goto(SITE + "/privacy", wait_until="domcontentloaded")
    png = page.evaluate(TAKE, [WIDE, TALL, PX])
    b.close()
OUT.parent.mkdir(parents=True, exist_ok=True)
Image.open(io.BytesIO(base64.b64decode(png.split(",")[1]))).convert("RGB").save(OUT, "WEBP", quality=82, method=6)
print(OUT, OUT.stat().st_size // 1024, "KB")
