"""The post's cover, 1080 x 1440: a song, and whose is it? Put together from the game's own 3D pieces.

usage: python3 scripts/tune_film/ours_cover.py        (after ours_covers.py) writes cover.jpg beside the takes
"""
import math, os
from PIL import Image
from playwright.sync_api import sync_playwright
from tape import HERE, OUT
SITE = os.path.normpath(os.path.join(HERE, "..", ".."))
A = f"file://{SITE}/public/art/v1"
U = f"file://{SITE}/node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2"
def guest(c, hat, face, x, y, w, rot=0, arms="", extra=""):
    arm = "".join(f'<img src="{A}/guest/arm-{c}.webp" class="arm {a}">' for a in arms.split())
    return f'<div class="g" style="left:{x}px;top:{y}px;width:{w}px;height:{w}px;transform:rotate({rot}deg)">{arm}<img src="{A}/guest/body-{c}.webp"><img src="{A}/guest/face-{face}.webp"><img src="{A}/guest/hat-{hat}.webp">{extra}</div>'
R = 1.135 / 2.6 * 972
bulbs = "".join(f'<i style="left:{540 + R * math.sin(k / 36 * 2 * math.pi):.1f}px;top:{742 - R * math.cos(k / 36 * 2 * math.pi):.1f}px;--c:{["#ffd98a", "#7ff5dc", "#ff9ecb", "#9fd0ff"][k % 4]}"></i>' for k in range(36))
html = f"""<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:Un;src:url("{U}");font-weight:200 900}}
*{{margin:0;box-sizing:border-box}} body{{width:1080px;height:1440px;overflow:hidden;position:relative;background:#0d0a20;font-family:Un,"Noto Sans CJK SC";color:#fff}}
.wash{{position:absolute;inset:0;background:radial-gradient(760px 640px at 50% 50%,rgba(33,190,168,.5),rgba(33,190,168,0) 70%),radial-gradient(900px 560px at 50% -4%,rgba(112,70,220,.75),rgba(112,70,220,0) 70%),radial-gradient(900px 520px at 50% 108%,rgba(194,48,138,.55),rgba(194,48,138,0) 70%)}}
.base{{position:absolute;left:54px;top:256px;width:972px;height:972px;opacity:.95}}
.vinyl{{position:absolute;left:157px;top:359px;width:766px;height:766px}}
.bulbs i{{position:absolute;width:22px;height:22px;margin:-11px;border-radius:50%;background:radial-gradient(#fff 20%,var(--c) 60%);box-shadow:0 0 18px 6px var(--c)}}
h1{{position:absolute;left:0;right:0;top:64px;text-align:center;font-weight:900;font-size:112px;line-height:1.22;letter-spacing:-1px;filter:drop-shadow(0 6px 0 rgba(12,6,40,.7)) drop-shadow(0 0 26px rgba(12,6,40,.95)) drop-shadow(0 0 50px rgba(12,6,40,.8))}}
h1 em{{font-style:normal;color:#ffe08a}}
.sleeve{{position:absolute;left:214px;top:452px;width:500px;height:500px;border-radius:30px;border:11px solid #fff;overflow:hidden;transform:rotate(-5deg);box-shadow:0 34px 70px rgba(4,3,14,.7)}}
.sleeve img{{width:100%;height:100%;display:block}}
.who{{position:absolute;left:606px;top:518px;width:430px;height:430px;transform:rotate(9deg);filter:drop-shadow(0 0 3px #ffe08a) drop-shadow(0 0 16px rgba(255,224,138,.95)) drop-shadow(0 0 44px rgba(255,200,90,.6))}}
.who img{{position:absolute;inset:0;width:100%;height:100%;filter:brightness(0)}}
.who b{{position:absolute;left:0;right:0;top:166px;text-align:center;font-weight:900;font-size:168px;line-height:1.2;color:#ffe7b8}}
.pill{{position:absolute;left:50%;top:985px;transform:translateX(-50%) rotate(-1.5deg);white-space:nowrap;background:#ffe3b0;color:#1b1030;font-weight:900;font-size:46px;line-height:1;padding:20px 38px 22px;border-radius:60px;box-shadow:0 16px 40px rgba(4,3,14,.6)}}
.pill u{{text-decoration:none;color:#c2308a}}
.g{{position:absolute;filter:drop-shadow(0 20px 22px rgba(4,3,14,.6))}} .g img{{position:absolute;inset:0;width:100%;height:100%}}
.arm{{transform-origin:50% 60.8%}} .arm.r{{transform:translateX(23.3%) rotate(32deg)}} .arm.l{{transform:translateX(-23.3%) rotate(-32deg)}}
.note{{position:absolute;font-size:0}} 
</style><div class="wash"></div><img class="base" src="{A}/deck/base.webp"><div class="bulbs">{bulbs}</div><img class="vinyl" src="{A}/deck/vinyl.webp">
<div class="who"><img src="{A}/guest/body-0.webp"><b>?</b></div><div class="sleeve"><img src="file://{OUT}/covers/tigers.png"></div>
<h1>你今年循环最多的歌<br><em style="margin-right:-46px">朋友猜得到吗？</em></h1><div class="pill">这是<u>谁</u>今年循环最多的一首？</div>
{guest(2, "bow", "right", -36, 1030, 400, -3)}{guest(0, "party", "wow", 208, 1052, 400, 2, "r")}{guest(4, "phones", "right", 452, 1050, 400, -2)}{guest(3, "bunny", "right", 708, 1036, 400, 6)}
<svg style="position:absolute;left:996px;top:1040px" width="70" height="96" viewBox="0 0 70 96"><g fill="#ffe08a"><ellipse cx="20" cy="78" rx="17" ry="13" transform="rotate(-20 20 78)"/><rect x="31" y="14" width="7" height="64"/><path d="M31 14c10 16 32 16 30 42 0-16-14-22-23-22z"/></g></svg>"""
open(f"{OUT}/cover.html", "w", encoding="utf-8").write(html)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--allow-file-access-from-files"]); g = b.new_page(viewport={"width": 1080, "height": 1440}); g.goto(f"file://{OUT}/cover.html"); g.wait_for_timeout(1200); g.screenshot(path=f"{OUT}/cover.png"); b.close()
Image.open(f"{OUT}/cover.png").convert("RGB").save(f"{OUT}/cover.jpg", "JPEG", quality=94, subsampling=0); print(f"{OUT}/cover.jpg")
