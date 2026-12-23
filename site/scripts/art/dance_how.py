#!/usr/bin/env python3
"""一起跳's three pictures for its card (看图就会, src/games/rules/frames.ts), out of the game's own stage.

First take the stage (in games/party-server, npm ci there; twenty seconds each):

  shot() { SIZE=$1 WORDS=0 OUT=/tmp/dance/$2.jpg node scripts/share.cjs "$3"; }; mkdir -p /tmp/dance
  shot 1080x454 teach "song=song-gong-xi-fa-cai&move=raise-arms&at=4&left=-0.12&looks=3,8,10,1"
  shot 1080x454 stars "song=song-apt&move=apt-drum&at=7.2&left=-0.12&looks=3,8,10,1"
  shot 800x450 tv "song=song-hao-yun-lai&move=raise-arms&at=4&left=0&looks=3,8,10,1"
  shot 300x640 phone "song=song-hao-yun-lai&move=raise-arms&at=4&left=0&looks="

then here: python3 scripts/art/dance_how.py /tmp/dance      (Playwright and Pillow)

Writes public/art/v1/how/dance-{screens,teach,stars}.webp, 1080 x 454. Nothing in them is a word: one for both languages.
A picture that is live is never changed in place (docs/ART.md): give the new one a new name. DRAFT=<folder> puts them there instead.
"""
import base64, io, math, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

SHOTS = sys.argv[1]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
W, H = 1080, 454
src = lambda name: "data:image/jpeg;base64," + base64.b64encode(open(os.path.join(SHOTS, name + ".jpg"), "rb").read()).decode()
full = lambda name, more="": f'<img src="{src(name)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;{more}">'


def star(x, y, r, turn):
    pts = " ".join(f"{math.cos(math.radians(a)) * d:.1f},{math.sin(math.radians(a)) * d:.1f}" for k in range(5) for a, d in ((k * 72 - 90, 1), (k * 72 - 54, 0.52)))
    return f'<g transform="translate({x} {y}) rotate({turn}) scale({r})"><polygon points="{pts}" fill="url(#gold)" stroke="url(#gold)" stroke-width=".34" stroke-linejoin="round"/><polygon points="{pts}" fill="none" stroke="#fff6c9" stroke-width=".05" stroke-linejoin="round" transform="scale(.86)" opacity=".7"/></g>'


# a TV, and a phone standing in front of it, on the same song
SCREENS = f"""{full('tv', 'filter:blur(26px) brightness(.42) saturate(1.1);transform:scale(1.15)')}
  <div style="position:absolute;left:166px;top:40px;width:574px;height:336px;border-radius:16px;padding:9px;box-sizing:border-box;background:linear-gradient(160deg,#565080,#15122a 22%,#0b0918);box-shadow:0 26px 60px rgba(6,3,16,.75),0 0 90px rgba(255,150,60,.35)"><img src="{src('tv')}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;display:block"></div>
  <i style="position:absolute;left:383px;top:376px;width:140px;height:20px;background:linear-gradient(#0b0918,#2b2646);clip-path:polygon(14% 0,86% 0,100% 100%,0 100%)"></i>
  <div style="position:absolute;left:742px;top:72px;width:172px;height:352px;rotate:5deg;border-radius:32px;padding:8px;box-sizing:border-box;background:linear-gradient(150deg,#8c87b4,#1b1834 26%,#2c2848);box-shadow:0 26px 44px rgba(6,3,16,.7),inset 0 0 0 1px rgba(255,255,255,.28)"><div style="position:relative;height:100%;border-radius:25px;overflow:hidden"><img src="{src('phone')}" style="width:100%;height:100%;object-fit:cover;display:block"><i style="position:absolute;left:50%;top:9px;width:48px;height:13px;translate:-50% 0;border-radius:9px;background:#0a0818"></i></div></div>"""
STARS = f"""{full('stars')}<svg viewBox="0 0 {W} {H}" style="position:absolute;inset:0;filter:drop-shadow(0 6px 10px rgba(40,4,30,.55)) drop-shadow(0 0 22px rgba(255,205,70,.55))"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset=".5" stop-color="#ffd23e"/><stop offset="1" stop-color="#ff9d2e"/></linearGradient></defs>
  {star(662, 128, 27, -12)}{star(728, 106, 31, -6)}{star(800, 98, 36, 0)}{star(872, 106, 31, 6)}{star(938, 128, 27, 12)}</svg>"""
PICTURES = {"screens": SCREENS, "teach": full("teach"), "stars": STARS}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
    page = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
    for name, html in PICTURES.items():
        page.set_content(f'<body style="margin:0;background:#0e0c22"><div style="position:fixed;inset:0;overflow:hidden">{html}</div>')
        page.evaluate("() => Promise.all([...document.images].map((i) => i.decode()))")
        to = os.path.join(OUT, f"dance-{name}.webp")
        Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((W, H), Image.LANCZOS).save(to, quality=84, method=6)
        print(name, os.path.getsize(to) // 1024, "KB")
    b.close()
