#!/usr/bin/env python3
"""国王游戏's three photographs for its card (看图就会, src/games/rules/frames.ts), and the picture its link carries
when somebody shares it: the game's own court (src/party/king/stage), stood and lit for each of them.

  python3 scripts/art/king_how.py [address] [pull|cloud|call|link ...]    the site must be running (npm run dev);
                                                                          Playwright and Pillow here, no graphics chip needed

Writes public/art/v1/how/king-{pull,cloud,call}.webp, 1080 x 454. Nothing in them is a word or a drink, so one set
does for both languages and for a table with its own penalty. A picture that is live is never changed in place
(docs/ART.md): give the new one a new name. The link's picture, public/og/kings-game.png (1200 x 630), is kept a
day at most and may be.
"""
import base64, io, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if not a.startswith("http")] or ["pull", "cloud", "call", "link"]
PUBLIC = os.environ.get("OUT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]

# the court on a page of its own, its clock in our hands
PAGE = """<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/node_modules/@fontsource-variable/unbounded/index.css">
<style>body{margin:0;background:#0e0c22}#box{position:relative;overflow:hidden}canvas{display:block;width:100%;height:100%}</style>
<div id="box"></div><div id="tags" hidden></div>
<script type="module">
  import { boot } from "/src/party/king/stage/boot.ts";
  import { PEOPLE } from "/src/party/king/who.ts";
  window.court = async (w, h, sharp, room) => {
    const box = document.getElementById("box");
    box.replaceChildren();
    Object.assign(box.style, { width: w + "px", height: h + "px" });
    const b = await boot({ box, tags: document.getElementById("tags"), calm: false, gone: () => false, sharp: () => sharp, cue() {}, onOut() {}, onFace() {}, onDone() {}, onLost() {}, patient: true });
    b.stage.inset(room, true);
    const go = (s) => { for (let i = 0; i < Math.round(s * 60); i++) b.stage.step(1 / 60); };
    const cast = (list) => b.stage.guests(list.map(([letter, color, wear]) => ({ id: letter, name: letter, letter, color: PEOPLE[color], wear })));
    /** the camera by hand: from where, at what, how wide a lens */
    const shoot = (cam) => {
      if (cam) {
        const c = b.stage.camera;
        c.clearViewOffset();
        c.fov = cam.fov;
        c.position.set(...cam.from);
        c.lookAt(...cam.at);
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
      }
      b.stage.render();
      return b.canvas.toDataURL("image/png");
    };
    return { b, go, cast, shoot };
  };
  window.ready = true;
</script>"""

CAST = [["A", 0, "cat"], ["B", 1, "beanie"], ["C", 3, "bunny"], ["D", 2, "sprout"], ["E", 4, "flower"]]


def picture(page, w, h, js, sharp=2, top=0):
    return page.evaluate("async ([w, h, sharp, cast, t]) => { const c = await court(w, h, sharp, { t, r: 0, b: 0, l: 0 }); c.cast(cast); const s = c.b.stage; %s }" % js, [w, h, sharp, CAST, top])


def opened(url):
    return Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGB")


# each: who's where, how long after, and where the camera stands
SHOTS = {
    # a slip drawn out of the cup, its number to whoever pulled it
    "pull": """
      s.show({ at: "cup", turn: "A", has: [], total: 7, gone: [], key: "1" }); c.go(3);
      s.deal.tell(3); s.deal.allow(true); c.go(0.2); s.deal.pullOne(); c.go(0.5); s.deal.peek(true); c.go(2.2);
      return c.shoot();""",
    # the crown on the king, a cloud under them, and everyone glad of it
    "cloud": """
      s.show({ at: "guess" }); c.go(2.4); s.show({ at: "crown", king: "C" }); c.go(3.5);
      return c.shoot();""",
    # the king points, two hold their numbers up
    "call": """
      s.show({ at: "order", king: "C" }); c.go(3); s.show({ at: "call", king: "C", called: [{ id: "A", n: 2 }, { id: "D", n: 5 }] }); c.go(7.5);
      s.scene.traverse((x) => { if (x.isHemisphereLight) x.intensity *= 2.2; });
      return c.shoot();""",
}
# the same moment as "cloud", with room for the name over it
LINK = """(url) => {
  document.body.innerHTML = `<div style="position:relative;width:1200px;height:630px;overflow:hidden;background:url(${url}) 0 0 / 1200px 630px;color:#f5f4fd;text-align:center">
    <div style="position:absolute;inset:0 0 45%;background:linear-gradient(rgba(14,12,34,.86) 30%,rgba(14,12,34,0))"></div>
    <div style="position:absolute;inset:34px 0 auto;font:900 118px/1.1 'Unbounded Variable','Noto Sans SC','Noto Sans CJK SC',sans-serif;letter-spacing:.02em;text-shadow:0 0 60px rgba(255,194,74,.6),0 4px 30px rgba(6,5,18,.8)">国王游戏
      <div style="font-size:44px;line-height:1.35;letter-spacing:0;color:#ffc24a;text-shadow:0 2px 18px rgba(6,5,18,.95)">King's Game</div></div>
    <div style="position:absolute;right:36px;top:28px;color:#cfcbe6;font:700 26px/1 'Unbounded Variable',sans-serif">changle.ca</div></div>`;
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=GL)
    page = b.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda e: print("page:", e))
    page.route("**/king-how.html", lambda r: r.fulfill(content_type="text/html", body=PAGE))
    page.goto(f"{BASE}/king-how.html")
    page.wait_for_function("() => window.ready", timeout=120000)
    for name in WANT:
        if name == "link":
            page.evaluate(LINK, picture(page, 1200, 630, SHOTS["cloud"], top=212))
            page.wait_for_timeout(600)
            link = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 1200, "height": 630}))).convert("RGB")
            # (a preview should weigh little: 256 colours, chosen first and then dithered to)
            colours = link.quantize(256, method=Image.Quantize.MEDIANCUT, kmeans=4)
            os.makedirs(os.path.join(PUBLIC, "og"), exist_ok=True)
            link.quantize(palette=colours, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(PUBLIC, "og/kings-game.png"), optimize=True)
            print(f"og/kings-game.png {os.path.getsize(os.path.join(PUBLIC, 'og/kings-game.png')) // 1024} KB", flush=True)
            page.reload()
            page.wait_for_function("() => window.ready", timeout=120000)
            continue
        im = opened(picture(page, 1080, 454, SHOTS[name])).resize((1080, 454), Image.LANCZOS)
        out = os.path.join(PUBLIC, "art/v1/how")
        os.makedirs(out, exist_ok=True)
        q = 86
        while True:
            im.save(os.path.join(out, f"king-{name}.webp"), quality=q, method=6)
            size = os.path.getsize(os.path.join(out, f"king-{name}.webp"))
            if size < 80_000 or q < 50:
                break
            q -= 4
        print(f"king-{name}.webp {size // 1024} KB (quality {q})", flush=True)
