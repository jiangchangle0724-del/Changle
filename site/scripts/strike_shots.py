#!/usr/bin/env python3
"""趁热打铁's three pictures for its card (看图就会, src/games/rules/frames.ts) and the one a link to it carries: the game's
own table, played up to the moment that says it, seen from where it is seen best. No words in the three, so one of each
does for both languages.

  python3 scripts/strike_shots.py [address] [fire scoop goal link]     the site must be running (npm run dev); Playwright and Pillow here

Writes public/art/v1/how/strike-{fire,scoop,goal}-2.webp, 1080 x 454, and public/og/strike-while-hot.jpg, 1200 x 630
(WeChat shows the square in its middle). A picture that is live is never changed in place (docs/ART.md): give the new one a
new name (TAKE, and src/games/rules/frames.ts). DRAFT=<folder> puts them there instead, to look at.
"""
import base64, io, os, sys

from PIL import Image, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("DRAFT") or os.path.join(HERE, "../public/art/v1/how")
HAND = os.path.join(HERE, "../public/art/v1/prop")
W, H = 1080, 454
TAKE = "-2"  # (2: the spout points where it fires, 2026-12-31)
GPU = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio"]

# `lay`: the table (party/strike/sim.ts). `play`: on the page, brings it to its moment, one tick at a time. `cam`: where from.
# `hand`: the site's glove over it, which one, how large, where its fingertip is and how it is turned.
# (a wide card shows the middle two thirds of the height: what matters is within y 80 to 374)
SHOTS = {
    # white-hot beads one after another from the near spout, into the round iron
    "fire": {
        "lay": {"seed": 7, "n": 1, "mode": 0, "lead": 0.2, "level": 0},
        "play": """(s, go, sim) => {
          const at = (i, x, z) => Object.assign(s.g.pucks[i], { x, z, vx: 0, vz: 0, w: 0, a: i ? 0.5 : -0.2 });
          go(16); at(0, 0.7, 2.4); at(1, -3.1, -3.4); s.g.men[1].load.length = 0;
          s.want[0] = Math.atan2(0.7 - s.g.men[0].x, 9.7 - 2.4); go(20); s.fingers.set(1, 0); go(37);
          for (const b of s.g.beads) if (b.on === sim.LANE && b.man === 0) b.T = 1;
          s.g.pucks[0].heat = 1;
        }""",
        "cam": {"eye": [-3.6, 4.0, 13.6], "at": [0.5, 0.1, 4.2], "up": [0, 1, 0], "fov": 0.56},
        "hand": ("hand-1", 250, (414, 168), -44),
    },
    # the beads that came home glow in the fire, the spout waits over them
    "scoop": {
        "lay": {"seed": 11, "n": 1, "mode": 0, "lead": 0.2, "level": 0},
        "play": """(s, go, sim) => {
          go(50); s.g.pucks.forEach((p, i) => Object.assign(p, { x: i ? 3 : -3, z: -3, vx: 0, vz: 0 }));
          const lie = [[-2.9, 10.2, 1], [-2.1, 9.75, 1], [-1.35, 10.25, 0.5], [-0.95, 9.7, 1], [1.0, 10.25, 1], [1.45, 9.7, 1], [2.15, 10.2, 0.3], [2.85, 9.8, 1]];
          const own = s.g.men[0].load.splice(0); s.g.men[1].load.length = 2;
          own.slice(0, lie.length).forEach((b, i) => Object.assign(s.g.beads[b], { on: sim.FIRE, by: 0, to: 0, x: lie[i][0], z: lie[i][1], T: lie[i][2] }));
        }""",
        "cam": {"eye": [0.3, 5.6, 13.7], "at": [0.15, 0, 9.35], "up": [0, 1, 0], "fov": 0.5},
        "hand": ("hand-5", 210, (836, 112), 12),
    },
    # the iron goes in and the far fire bursts
    "goal": {
        "lay": {"seed": 5, "n": 1, "mode": 0, "lead": 0.2, "level": 0},
        "play": """(s, go) => {
          go(16); s.g.men[1].load.length = 2;
          Object.assign(s.g.pucks[1], { x: -3, z: 4, vx: 0, vz: 0 });
          Object.assign(s.g.pucks[0], { x: 0.5, z: -7.2, vx: 0, vz: -6, a: 0, heat: 1 });
          let k = 0; while (k++ < 400 && !s.goal) go(1); go(13);
          Object.assign(s.g.pucks[1], { x: -1.75, z: -8.35, vx: 0, vz: 0, a: 0.35, heat: 0.62, tint: 0 });
        }""",
        "cam": {"eye": [2.6, 6.2, 8.5], "at": [0.1, 0.9, -8.4], "up": [0, 1, 0], "fov": 0.31},
        "hand": None,
    },
}
SETTLE = """async ([shot, play]) => {
  const s = window.__strike;
  const { Alone } = await import("/src/party/strike/play.ts");
  const sim = await import("/src/party/strike/sim.ts");
  s.stop();
  s.pace.off = true;
  s.pace.quality = 1;
  s.begin({ play: new Alone(shot.lay), here: [0], who: shot.lay.level });
  s.resize();
  const go = (n) => { for (let i = 0; i < n; i++) s.tick(1 / 60); };
  (0, eval)(play)(s, go, sim);
  s.words = [];
  s.phase = "over";
  s.shake = 0;
  s.cam = shot.cam;
  // (the front row of the crowd stands before the eye that looks up after a goal: from here it would stand on the table)
  const draw = s.art.draw;
  s.art.draw = (v) => draw({ ...v, clear: true });
  s.paint();
  s.art.draw = draw;
  return s.canvas.toDataURL("image/png");
}"""


def glove(im, name, size, tip, turn):
    """The site's glove, its fingertip there, with its shadow on the table and the ring of a touch under it."""
    ring = Image.new("RGBA", im.size)
    d = ImageDraw.Draw(ring)
    for r, a in ((46, 70), (30, 150)):
        d.ellipse((tip[0] - r, tip[1] - r * 0.62, tip[0] + r, tip[1] + r * 0.62), outline=(255, 255, 255, a), width=5)
    im.alpha_composite(ring)
    g = Image.open(f"{HAND}/{name}.webp").convert("RGBA").resize((size, size), Image.LANCZOS)
    # (hand-1's fingertip is at 0.60, 0.21 of its square; the open hand's middle at 0.47, 0.3)
    at = (0.60, 0.21) if name == "hand-1" else (0.47, 0.32)
    pad = Image.new("RGBA", (size * 3, size * 3))
    pad.alpha_composite(g, (round(size * 1.5 - at[0] * size), round(size * 1.5 - at[1] * size)))
    pad = pad.rotate(turn, Image.BICUBIC)
    dark = Image.new("RGBA", pad.size, (6, 5, 18, 0))
    dark.putalpha(pad.getchannel("A").filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 0.55))
    for layer, dx, dy in ((dark, 10, 20), (pad, 0, 0)):
        full = Image.new("RGBA", im.size)
        full.paste(layer, (round(tip[0] - size * 1.5 + dx), round(tip[1] - size * 1.5 + dy)))
        im.alpha_composite(full)
    return im


# the link's: the name cast over the table, as it stands over the menu
LINK = """async () => {
  const s = window.__strike;
  const { Alone } = await import("/src/party/strike/play.ts");
  const { LANE } = await import("/src/party/strike/sim.ts");
  s.stop();
  s.pace.off = true;
  s.pace.quality = 1;
  const lay = { seed: 21, n: 3, mode: 0, lead: 0.2, level: 2 };
  s.attract(new Alone(lay, () => lay));
  s.resize();
  const go = (n) => { for (let i = 0; i < n; i++) s.tick(1 / 60); };
  go(60 * 7);
  s.goal = s.goal2 = null;
  s.env = 0;
  s.title(["趁热打铁"], { wide: 0.58, tall: 0.52, y: 0.3 });
  go(170);
  for (const b of s.g.beads) if (b.on === LANE) b.T = Math.max(b.T, 0.9);
  s.cam = { eye: [2.2, 6.4, 17.5], at: [0, 2.7, -2.5], up: [0, 1, 0], fov: 0.72 };
  document.querySelector("#root").style.cssText = "position:relative;z-index:0";
  const name = document.createElement("div");
  name.textContent = "Strike While Hot";
  name.style.cssText = "position:fixed;left:0;right:0;top:300px;z-index:99;text-align:center;font:800 44px/1 var(--font-display);color:#ffd9a0;text-shadow:0 0 26px rgba(255,120,30,.9),0 2px 14px #0e0c22";
  document.body.append(name);
  const css = document.createElement("style");
  css.textContent = ".sk>:not(.sk-view),.ui-game-header,.sk::after,.game-foot{display:none!important}.sk-view{z-index:5!important}";
  document.head.append(css);
  await document.fonts.ready;
  s.paint();
}"""

if __name__ == "__main__":
    names = [a for a in ARGS if a in SHOTS or a == "link"] or [*SHOTS, "link"]
    with sync_playwright() as p:
        b = p.chromium.launch(args=GPU)
        page = b.new_page(viewport={"width": W, "height": H})
        page.add_init_script("localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ lang: 'zh', sound: false, music: false, players: [] }))")
        page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
        page.goto(f"{BASE}/g/strike-while-hot/play")
        page.wait_for_function("window.__strike")
        page.wait_for_timeout(500)
        for name in names:
            if name == "link":
                page.set_viewport_size({"width": 1200, "height": 630})
                page.wait_for_timeout(300)
                page.evaluate(LINK)
                to = os.path.join(os.environ.get("DRAFT") or os.path.join(HERE, "../public/og"), "strike-while-hot.jpg")
                page.screenshot(path=to, type="jpeg", quality=86)
                print(name, os.path.getsize(to) // 1024, "KB", flush=True)
                continue
            shot = SHOTS[name]
            data = page.evaluate(SETTLE, [{k: shot[k] for k in ("lay", "cam")}, shot["play"]])
            im = Image.open(io.BytesIO(base64.b64decode(data.split(",")[1]))).convert("RGBA").resize((W, H), Image.LANCZOS)
            if shot["hand"]:
                im = glove(im, *shot["hand"])
            to = os.path.join(OUT, f"strike-{name}{TAKE}.webp")
            for q in (88, 82, 76, 70, 62, 54, 46):
                im.convert("RGB").save(to, quality=q, method=6)
                if os.path.getsize(to) < 78_000:
                    break
            print(name, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
