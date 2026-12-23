"""木头人蹦迪's three pictures in 看图就会 (docs/ART.md), and the one its link shows when it is sent to someone: the
game's own 3D club (src/party/freeze/club), photographed as they dance, as the wood sweeps over them, and with one
of them pushed over.

Run Vite dev, then: python scripts/art/how_freeze.py [http://127.0.0.1:5173] [pose]
Writes public/art/v1/how/freeze2-{dance,wood,push}.webp, 1080 x 454 (phones keep them for a year once they are live: a
new look needs new names, src/games/rules/frames.ts; freeze-* were from before the statues had arms and legs, Dec 22),
and public/og/freeze-dance.png, 1200 x 630 (scripts/og_images.py leaves that one alone)."""
import base64, io, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173").rstrip("/")
POSE = next((int(a) for a in sys.argv[1:] if a.isdigit()), 3)
OUT = os.environ.get("OUT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
W, H = 1080, 454
CLUB = """async ([w, h, pose]) => {
  const [T, { RoundedBoxGeometry }, { makeClub }] = await Promise.all([import('/@id/three'), import('/@id/three/examples/jsm/geometries/RoundedBoxGeometry.js'), import('/src/party/freeze/club/club.ts')]);
  const canvas = Object.assign(document.createElement('canvas'), { style: `position:fixed;inset:0;z-index:99;width:${w}px;height:${h}px` });
  document.body.append(canvas);
  await document.fonts.ready;
  let now = 1000;
  const club = makeClub(T, RoundedBoxGeometry, canvas, { gels: { own: '#31b9ff', list: ['#31b9ff', '#ff5fa2', '#ffb82e', '#b072ff'], cold: ['#b072ff', '#5b9bff'] }, wide: false, calm: false, font: 'sans-serif', onEvent() {} });
  const guests = [['#b072ff', 'crown'], ['#4be38f', 'santa'], ['#ffb82e', 'cat'], ['#31b9ff', 'santa'], ['#ff5fa2', 'bunny'], ['#b6e83a', 'santa'], ['#ff6b5e', 'shades']].map(([color, prop], i) => ({ id: `p${i}`, color, prop }));
  club.guests(guests, now);
  club.resize(w, h, 1.5, { top: 10, bottom: 16, side: 14, right: 0 });
  window.at = {
    on(ms) { for (const end = now + ms; now < end; ) club.update((now = Math.min(end, now + 16.7))); },
    dance() { club.signs({ word: '♪' }, { word: '', pose }); club.show({ kind: 'dance', round: 3, tempo: { bpm: 120, start: now + 300 } }, now); },
    freeze() { club.show({ kind: 'freeze', at: now, pose, round: 3 }, now); },
    push(i) { club.guests(guests.map((g, k) => ({ ...g, moved: k === i })), now); },
    photo() { club.draw(); return canvas.toDataURL('image/png'); },
  };
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": W, "height": H})
    pg.goto(BASE + "/", wait_until="networkidle")
    pg.evaluate(CLUB, [W, H, POSE])

    def photo(name):
        im = Image.open(io.BytesIO(base64.b64decode(pg.evaluate("at.photo()").split(",")[1]))).convert("RGB").resize((W, H), Image.LANCZOS)
        path = os.path.join(OUT, f"freeze2-{name}.webp")
        for quality in range(84, 40, -4):
            im.save(path, "WEBP", quality=quality, method=6)
            if os.path.getsize(path) < 78_000:
                break
        print(name, os.path.getsize(path), "bytes, quality", quality)

    pg.evaluate("() => { at.dance(); at.on(6350); }")
    photo("dance")
    pg.evaluate("() => { at.on(260); at.freeze(); at.on(520); }")
    photo("wood")
    pg.evaluate("() => { at.on(2600); at.push(2); at.on(1100); }")
    photo("push")

    # the link's picture: the same moment as the second, with the game's name in the dark that is left of the club
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.goto(BASE + "/", wait_until="networkidle")
    pg.evaluate(CLUB, [1200, 630, POSE])
    pg.evaluate("() => { at.dance(); at.on(6610); at.freeze(); at.on(500); }")
    pg.evaluate(
        """async () => {
        const photo = at.photo();
        const page = document.createElement('div');
        page.style.cssText = `position:fixed;inset:0;z-index:100;background:center / cover url(${photo})`;
        page.innerHTML = `<div style="position:absolute;inset:0;background:radial-gradient(90% 100% at 0% 0%, rgba(5,4,13,.82), transparent 62%)"></div>
          <div style="position:absolute;left:56px;top:46px;color:#fff3df;font:900 104px/1.12 var(--font-display);text-shadow:0 4px 0 #6a3712,0 10px 40px rgba(5,4,13,.8)">木头人蹦迪
          <div style="font-size:46px;line-height:1.3;color:#ffc46b;text-shadow:none">Freeze Dance</div></div>
          <div style="position:absolute;left:58px;bottom:44px;color:#fff3df;font:800 34px/1.2 var(--font-display);text-shadow:0 2px 14px rgba(5,4,13,.95)">changle.ca</div>`;
        document.body.append(page);
        await document.fonts.ready;
      }"""
    )
    pg.wait_for_timeout(500)
    link = Image.open(io.BytesIO(pg.screenshot())).convert("RGB")
    path = os.path.join(OUT, "freeze-dance.png") if os.environ.get("OUT") else os.path.join(OUT, "../../../og/freeze-dance.png")
    # (a preview should weigh little: under 300 KB, as few colours as that takes)
    for n in (256, 208, 176, 144, 112, 96):
        link.quantize(palette=link.quantize(n, method=Image.Quantize.MEDIANCUT, kmeans=3), dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)
        if os.path.getsize(path) < 295_000:
            break
    print("link", os.path.getsize(path), "bytes,", n, "colours")
    b.close()
