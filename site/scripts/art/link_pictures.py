#!/usr/bin/env python3
"""What a chat shows with a link to a game (/g/<slug>), for the four games no script of their own draws one for:
到此一游 (its own table, photographed: games/been-there/scripts/photo.cjs), 神回复 (its two comics and its stage),
七八九 (its bowl and dice, out of the 3D table: src/games/dice/world.ts) and 打碟 (its turntable, and everybody dancing).

  python3 scripts/art/link_pictures.py [address] [been-there punchline seven-eight-nine dj-booth]

The site must be running (npm run dev); Playwright, Pillow and imagequant here. 到此一游 needs its table photographed
first (in games/been-there, with `npm run dev` there), and TABLE=/tmp/table.png here:

  VIEW='{"width":1480,"height":760}' CROP='{"x":253,"y":92,"width":856,"height":449.4}' SHARP=2 npx tsx scripts/photo.cjs wide /tmp/table.png

Writes public/og/<slug>.png, 1200 x 630.
WeChat and some others show only the square in the middle (x 285 to 915): the name and what the game is are in there.
DRAFT=<folder> puts them there instead, to look at.
"""
import base64, io, json, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
HERE = os.path.dirname(os.path.abspath(__file__))
TRIP = os.path.join(HERE, "../../../games/been-there/src/client")
OUT = os.environ.get("DRAFT") or os.path.join(HERE, "../../public/og")
W, H = 1200, 630
SITE = '<b style="position:absolute;right:34px;top:28px;font:700 24px/1 var(--font-text);letter-spacing:.03em;opacity:.86">changle.ca</b>'


def data(path, kind):
    return f"data:image/{kind};base64," + base64.b64encode(open(path, "rb").read()).decode()


def name(zh, en, color, y=36, size=108, shade="10, 7, 32"):
    glow = f"text-shadow:0 6px 28px rgba({shade},.95),0 0 90px rgba({shade},.9)"
    return f"""<div style="position:absolute;left:0;right:0;top:{y}px;text-align:center;{glow}">
      <div lang="zh-CN" style="font:900 {size}px/1.08 var(--font-text);letter-spacing:.03em;text-indent:.03em">{zh}</div>
      <div lang="en" style="margin-top:{size * 0.07}px;font:800 {size * 0.4}px/1.1 var(--font-display);letter-spacing:-.02em;color:{color}">{en}</div></div>"""


def trip(page):
    logo = json.load(open(os.path.join(TRIP, "art/logo.json")))
    zh, en = logo["zh"], logo["enSmall"]
    return f"""<img src="{data(os.environ['TABLE'], 'png')}" style="position:absolute;inset:0;width:1200px;height:630px">
      <i style="position:absolute;inset:0;background:linear-gradient(rgba(14,13,36,.95),rgba(14,13,36,.84) 24%,rgba(14,13,36,0) 47%),radial-gradient(120% 95% at 50% 62%,transparent 60%,rgba(14,13,36,.55))"></i>
      <svg viewBox="0 0 330 142" style="position:absolute;left:390px;top:26px;width:420px;fill:#ffcb55"><path d="{zh['d']}" transform="translate({(330 - zh['w']) / 2} 0)"/><path d="{en['d']}" transform="translate({(330 - en['w']) / 2} 104)" opacity=".86"/></svg>{SITE}"""


def punchline(page):
    at = "/art/v1/show"
    curtain = "".join(f'<img src="{at}/curtain.webp" style="position:absolute;left:{i * 88 - 10}px;top:-116px;width:90px;height:180px">' for i in range(14))
    return f"""<i style="position:absolute;inset:0;background:#31b9ff"></i>
      <i style="position:absolute;inset:0;background:#e765f0;clip-path:polygon(0 0,54% 0,46% 100%,0 100%)"></i>
      <i style="position:absolute;inset:0;background:#14102a;clip-path:polygon(54% 0,55% 0,47% 100%,46% 100%)"></i>
      <i style="position:absolute;inset:0;background:radial-gradient(closest-side at 28% 78%,rgba(255,255,255,.5),transparent),radial-gradient(closest-side at 72% 78%,rgba(255,255,255,.5),transparent)"></i>
      <div style="filter:drop-shadow(0 10px 16px rgba(14,12,34,.55))">{curtain}</div>
      <i style="position:absolute;left:50%;top:590px;width:1100px;height:90px;translate:-50% 0;border-radius:50%;background:radial-gradient(closest-side,rgba(20,16,42,.5),transparent)"></i>
      <img src="{at}/a-talk.webp" style="position:absolute;left:218px;top:240px;width:386px">
      <img src="{at}/b-wow.webp" style="position:absolute;left:598px;top:240px;width:386px">
      <img src="{at}/vs.webp" style="position:absolute;left:512px;top:470px;width:176px;filter:drop-shadow(0 8px 10px rgba(14,12,34,.4))">
      <img src="{at}/word-zh.webp" style="position:absolute;left:310px;top:68px;width:580px;filter:drop-shadow(0 12px 14px rgba(14,12,34,.45))">
      <b lang="en" style="position:absolute;left:50%;top:276px;translate:-50% 0;padding:7px 24px 9px;border-radius:40px;background:#14102a;color:#f5df3b;font:800 34px/1.1 var(--font-display);letter-spacing:-.02em">Punchline</b>
      <b style="position:absolute;right:34px;top:96px;font:800 24px/1 var(--font-text);letter-spacing:.03em;color:#14102a">changle.ca</b>"""


DICE = """async (how) => {
  const [{ createWorld }, { Table }] = await Promise.all([import("/src/games/dice/world.ts"), import("/src/games/dice/table.ts")]);
  const canvas = document.createElement("canvas"), world = createWorld(canvas), table = new Table();
  await world.warm();
  world.resize(how.w, how.h, 1);
  world.place({ x: 0, y: 0, w: how.w, h: how.h });
  // (no glass: everybody's table sees this one, whatever it drinks)
  world.scene.traverse((o) => o.layers.set(o.name === "glass" || o.parent?.name === "glass" ? 1 : 0));
  let clock = 5000;
  table.throw(how.dice.show, how.dice.fling, clock);
  const L = table.frame((clock += how.dice.ms));
  const one = { ...L, ...how.look, eye: { ...L.eye, ...how.eye } };
  world.render(one, clock);
  world.render(one, clock);
  return canvas.toDataURL("image/png");
}"""


def dice(page):
    how = json.loads(os.environ.get("DICE", "null")) or {"w": 2400, "h": 1260, "dice": {"show": [4, 3], "fling": {"x": 55, "z": -60, "seed": 16}, "ms": 9000}, "eye": {"x": 0, "y": 1.2, "z": -1.6, "up": 40, "wide": 15, "tall": 8.6}, "look": {"level": 0, "lights": 0.9}}
    png = page.evaluate(DICE, how)
    return f"""<img src="{png}" style="position:absolute;inset:0;width:1200px;height:630px">
      <i style="position:absolute;inset:0;background:linear-gradient(rgba(16,9,40,.85),rgba(16,9,40,.35) 32%,transparent 48%)"></i>{name("七八九", "Seven Eight Nine", "#5fe6ea")}{SITE}"""


DANCE = """async (people) => {
  const { load, person, guestPics, pen, inks } = await import("/src/games/posterKit.ts");
  const pics = await guestPics(people);
  const c = Object.assign(document.createElement("canvas"), { width: 2400, height: 1260 }), ctx = c.getContext("2d");
  ctx.scale(2, 2);
  ctx.imageSmoothingQuality = "high";
  const { ink, body } = inks(), { glow } = pen(ctx, body);
  for (const p of people) {
    glow(p.x, p.y, p.size * 0.42, ink, 0.8, 0.2);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((p.lean * Math.PI) / 180);
    person(ctx, pics, p, p.mood, false, 0, 0, p.size);
    ctx.restore();
  }
  return c.toDataURL("image/png");
}"""


def dj(page):
    crowd = [
        {"c": 3, "h": "bunny", "mood": "cheer", "x": 262, "y": 528, "size": 190, "lean": -7},
        {"c": 2, "h": "party", "mood": "cheer", "x": 938, "y": 528, "size": 190, "lean": 7},
        {"c": 4, "h": "bow", "mood": "cheer", "x": 104, "y": 584, "size": 214, "lean": 6},
        {"c": 1, "h": "phones", "mood": "cheer", "x": 1096, "y": 584, "size": 214, "lean": -6},
    ]
    people = page.evaluate(DANCE, crowd)
    # (the blur goes round the shape: on the same element it would be cut off along its edge)
    beam = lambda x, lean, c, a: f'<div style="position:absolute;inset:0;filter:blur(14px);mix-blend-mode:screen;opacity:{a}"><i style="position:absolute;left:{x - 200}px;top:-60px;width:400px;height:760px;background:linear-gradient({c},transparent 94%);clip-path:polygon(46% 0,54% 0,100% 100%,0 100%);rotate:{lean}deg;transform-origin:50% 0"></i></div>'
    return f"""<i style="position:absolute;inset:0;background:radial-gradient(90% 90% at 50% 100%,#5a2a9c,#2a1260 45%,#120a30)"></i>
      {beam(150, -16, '#ff59d6', .75)}{beam(1050, 16, '#31b9ff', .75)}{beam(400, 15, '#b072ff', .6)}{beam(800, -15, '#ffb82e', .4)}
      <i style="position:absolute;left:50%;top:520px;width:1200px;height:200px;translate:-50% 0;border-radius:50%;background:radial-gradient(closest-side,rgba(255,89,214,.5),transparent)"></i>
      <img src="/art/v1/hero/dj.webp" style="position:absolute;left:306px;top:86px;width:580px;filter:drop-shadow(0 22px 26px rgba(10,5,30,.6))">
      <img src="{people}" style="position:absolute;inset:0;width:1200px;height:630px">{name("打碟", "DJ Booth", "#ff7fe0")}{SITE}"""


PICTURES = {"been-there": trip, "punchline": punchline, "seven-eight-nine": dice, "dj-booth": dj}
SHOW = """async (html) => {
  document.getElementById("shot")?.remove();
  const at = Object.assign(document.createElement("div"), { id: "shot", innerHTML: html });
  at.style.cssText = "position:fixed;left:0;top:0;width:1200px;height:630px;overflow:hidden;z-index:99999;background:#0e0c22;color:#f5f4fd";
  document.body.append(at);
  await Promise.all([...at.querySelectorAll("img")].map((i) => i.decode()));
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}"""

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2, reduced_motion="reduce", locale="zh-CN").new_page()
        page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
        page.goto(f"{BASE}/privacy", wait_until="networkidle")
        for slug in [a for a in ARGS if a in PICTURES] or [a for a in PICTURES if a != "been-there" or "TABLE" in os.environ]:
            page.evaluate(SHOW, PICTURES[slug](page))
            im = Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((W, H), Image.LANCZOS)
            to = os.path.join(OUT, f"{slug}.png")
            # (WeChat and iMessage fetch it before they show the link: a palette keeps it small)
            imagequant.quantize_pil_image(im.convert("RGBA"), dithering_level=1.0, max_colors=256, min_quality=0, max_quality=100).save(to, optimize=True)
            print(slug, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
