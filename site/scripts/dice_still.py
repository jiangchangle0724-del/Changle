"""七八九's pictures of its own table, all taken from the 3D one (src/games/dice/world.ts):

    public/art/v1/dice/table.webp   the still picture: on the screen before three.js has arrived, and for
                                    good on a phone that can't draw it live. Without the dice and the
                                    glass, from the very same place: 28 sides of a die across and 24 down,
                                    the eye's middle in its middle (STILL in src/games/dice/Stage.tsx)
    public/art/v1/how/dice-*.webp   how it's played, on the game's card (src/games/rules/frames.ts)

    npm run dev -- --port 5173 --host 127.0.0.1     # in one terminal
    python3 scripts/dice_still.py                   # in another; run it again when the table changes
"""
import base64, io, pathlib, sys
from PIL import Image
from playwright.sync_api import sync_playwright

SITE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173"
ART = pathlib.Path(__file__).parent.parent / "public/art/v1"
WIDE, TALL, PX = 28, 24, 56

START = """async () => {
  const [{ createWorld }, { Table }] = await Promise.all([import("/src/games/dice/world.ts"), import("/src/games/dice/table.ts")]);
  const canvas = document.createElement("canvas");
  const world = createWorld(canvas);
  await world.warm();
  const table = new Table();
  // (the same moment every time, whatever the clock says)
  let clock = 5000;
  window.shoot = ({ w, h, bare, dice, eye, look = {} }) => {
    world.resize(w, h, 1);
    world.place({ x: 0, y: 0, w, h });
    // (what lies under the glass stays: its coaster, its shadow, its light on the lacquer)
    world.scene.traverse((o) => { if (o.name === "die" || (o.parent?.name === "glass" && o.name !== "under")) o.layers.set(bare ? 1 : 0); });
    if (dice) table.throw(dice.show, dice.fling, clock);
    const L = table.frame((clock += dice ? dice.ms : 16));
    const one = { ...L, ...look, eye: { ...L.eye, ...eye } };
    // (twice: the shadows of what has moved are drawn with the next picture)
    world.render(one, clock);
    world.render(one, clock);
    return canvas.toDataURL("image/png");
  };
}"""

W, H = 1080, 454
GLASS = {"x": 0.9, "y": 2.55, "z": 5.1, "up": 11, "wide": 9, "tall": 6.2}
FRONT = {"susan": 3.14159, "bottle": 0, "flow": 0, "fall": [0, 1], "lights": 0.8}
PICTURES = {
    "dice/table": dict(w=WIDE * PX, h=TALL * PX, bare=True, eye=dict(wide=WIDE, tall=TALL), look=dict(level=0.5, lights=0.5)),
    # (no beer in this one: every table sees it, whatever its penalty)
    "how/dice-throw": dict(w=W, h=H, dice=dict(show=[5, 3], fling=dict(x=55, z=-60, seed=16), ms=610), eye=dict(x=0, y=0.7, z=0.15, up=52, wide=8, tall=4.7), look=dict(level=0, lights=0.9)),
    "how/dice-pour": dict(w=W, h=H, eye=dict(GLASS, x=1.5, y=3.05, tall=7.4), look=dict(FRONT, level=0.6, head=0.05, fizz=1, bottle=1, flow=1, fall=[1, 0])),
    "how/dice-spill": dict(w=W, h=H, eye=dict(GLASS, x=0), look=dict(FRONT, level=1, head=0.1, fizz=0.6, spill=0.8, mood=0.7, tone="fire")),
    "how/dice-sweets": dict(w=W, h=H, eye=dict(GLASS, x=0), look=dict(FRONT, sweets=[1, 1, 1, 1, 0.38])),
    "how/dice-toomany": dict(w=W, h=H, eye=dict(GLASS, x=0.7), look=dict(FRONT, sweets=[1, 1, 1, 1, 1, 1, 1], spill=0.42, danger=1, mood=0.7, tone="fire")),
}

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page()
    page.goto(SITE + "/privacy", wait_until="domcontentloaded")
    page.evaluate(START)
    for name, how in PICTURES.items():
        png = page.evaluate("(how) => window.shoot(how)", how)
        out = ART / f"{name}.webp"
        out.parent.mkdir(parents=True, exist_ok=True)
        Image.open(io.BytesIO(base64.b64decode(png.split(",")[1]))).convert("RGB").save(out, "WEBP", quality=82, method=6)
        print(out.relative_to(ART), out.stat().st_size // 1024, "KB")
    b.close()
