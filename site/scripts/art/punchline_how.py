#!/usr/bin/env python3
"""神回复's three pictures for its card (看图就会, src/games/rules/frames.ts): its two comics, its stage and its big words
(public/art/v1/show), and everybody else voting.

  python3 scripts/art/punchline_how.py [address] [write vote win] [zh en]     the site must be running (npm run dev); Playwright, Pillow and imagequant here

Writes public/art/v1/how/punchline-{write,vote,win}.{zh,en}.webp, 1080 x 454. Nobody drinks in them, so one set does for
every table. A picture that is live is never changed in place (docs/ART.md): give the new one a new name.
DRAFT=<folder> puts them there instead, to look at.
"""
import io, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

from link_pictures import DANCE, SHOW

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
LANGS = [a for a in ARGS if a in ("zh", "en")] or ["zh", "en"]
OUT = os.environ.get("DRAFT") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/art/v1/how")
W, H = 1080, 454
AT = "/art/v1/show"

# A narrow phone shows only the middle five sixths (x 92 to 988), a wide card only the middle two thirds of the height (y 80 to 374)


def sides(cut=0.5, lean=0.04):
    a, b = cut + lean, cut - lean
    return f"""<i style="position:absolute;inset:0;background:#31b9ff"></i>
      <i style="position:absolute;inset:0;background:#e765f0;clip-path:polygon(0 0,{a:.1%} 0,{b:.1%} 100%,0 100%)"></i>
      <i style="position:absolute;inset:0;background:#14102a;clip-path:polygon({a:.1%} 0,{a + .009:.1%} 0,{b + .009:.1%} 100%,{b:.1%} 100%)"></i>
      <i style="position:absolute;inset:0;background:radial-gradient(closest-side at 24% 78%,rgba(255,255,255,.45),transparent),radial-gradient(closest-side at 76% 78%,rgba(255,255,255,.45),transparent)"></i>"""


def actor(who, x, foot, size, turn=0):
    return f'<img src="{AT}/{who}.webp" style="position:absolute;left:{x - size / 2}px;top:{foot - size * .985}px;width:{size}px;rotate:{turn}deg">'


def says(text, x, y, size, tail, pad=.7):
    """a white bubble with its middle at x, y; `tail`: where it points"""
    dx, dy = tail[0] - x, tail[1] - y
    return f"""<div style="position:absolute;inset:0;filter:drop-shadow(0 8px 12px rgba(20,16,42,.35))"><svg style="position:absolute;inset:0;width:100%;height:100%"><path d="M{x + dx * .25 - size * .4} {y} L{tail[0]} {tail[1]} L{x + dx * .25 + size * .4} {y}Z" fill="#fffdf8"/></svg>
      <b style="position:absolute;left:{x}px;top:{y}px;translate:-50% -50%;padding:{size * .3}px {size * pad}px {size * .36}px;border-radius:{size}px;background:#fffdf8;color:#14102a;font:900 {size}px/1.15 var(--font-text);white-space:nowrap;text-align:center">{text}</b></div>"""


dots = '<span style="display:flex;gap:.34em;padding:.34em .1em .26em">' + "".join(f'<i style="width:.42em;height:.42em;border-radius:50%;background:#14102a;opacity:{o}"></i>' for o in (1, .62, .3)) + "</span>"
big = lambda text, x, y, size: f'<b style="position:absolute;left:{x}px;top:{y}px;translate:-50% -50%;color:#14102a;font:900 {size}px/1.12 var(--font-text);text-align:center;white-space:nowrap">{text}</b>'


def write(page, zh):
    ask = "外星人发的第一条朋友圈" if zh else "An alien's first post"
    return sides() + actor("a-talk", 300, 470, 270) + actor("b-idle", 780, 470, 270) + says(dots, 196, 226, 44, (244, 276), .5) + says(dots, 890, 226, 44, (842, 276), .5) + says(ask, 540, 126, 46, (540, 188))


def vote(page, zh):
    a, b = ("吃饭前<br>先拍照", "Wi-Fi<br>密码多少？") if zh else ("They film<br>their lunch", "What's<br>the Wi-Fi?")
    size = 66 if zh else 58
    crowd = [{"c": c, "h": h, "mood": "cheer", "x": x, "y": y, "size": 118, "lean": lean} for c, h, x, y, lean in ((1, "bunny", 160, 424, -4), (3, "shades", 246, 432, 3), (5, "party", 332, 432, -3), (2, "sprout", 416, 424, 4), (4, "bow", 734, 430, -3), (0, "cat", 826, 430, 3))]
    people = page.evaluate(DANCE, crowd)
    return sides() + big(a, 288, 178, size) + big(b, 822, 178, size) + f"""<img src="{AT}/vs.webp" style="position:absolute;left:{540 - 85}px;top:248px;width:170px;filter:drop-shadow(0 8px 10px rgba(20,16,42,.4))">
      <img src="{people}" style="position:absolute;left:0;top:0;width:1200px;height:630px">"""


def win(page, zh):
    word = f'<img src="{AT}/word-{"zh" if zh else "en"}.webp" style="position:absolute;left:{330 if zh else 268}px;top:{88 if zh else 112}px;width:{400 if zh else 500}px;rotate:-3deg;filter:drop-shadow(0 12px 14px rgba(20,16,42,.45))">'
    return sides(.66) + actor("a-win", 212, 462, 330) + f'<img src="{AT}/crown.webp" style="position:absolute;left:139px;top:130px;width:138px;rotate:-5deg">' + actor("b-lose", 850, 446, 250, 9) + f'<img src="{AT}/hook.webp" style="position:absolute;left:792px;top:352px;width:420px;filter:drop-shadow(0 6px 8px rgba(20,16,42,.4))">' + word


PICTURES = {"write": write, "vote": vote, "win": win}

if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME"))
        page = b.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=2, reduced_motion="reduce", locale="zh-CN").new_page()
        page.on("pageerror", lambda e: print("page error:", str(e)[:300]))
        page.goto(f"{BASE}/privacy", wait_until="networkidle")
        for name in [a for a in ARGS if a in PICTURES] or PICTURES:
            for lang in LANGS:
                page.evaluate(SHOW, PICTURES[name](page, lang == "zh"))
                im = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": W, "height": H}))).convert("RGB").resize((W, H), Image.LANCZOS)
                to = os.path.join(OUT, f"punchline-{name}.{lang}.webp")
                im.save(to, quality=86, method=6)
                print(name, lang, os.path.getsize(to) // 1024, "KB", flush=True)
        b.close()
