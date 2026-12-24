#!/usr/bin/env python3
"""你画我猜's photographs for its card (看图就会, src/games/rules/frames.ts), and the picture its link carries
when somebody shares it, all made with the game's own light board and street (src/party/draw/neon/).

  python3 scripts/art/draw_how.py [address] [word guess dark link ask]     the site must be running (npm run dev), Playwright, Pillow and imagequant here

Writes public/art/v1/how/draw-word.{zh,en}.webp, draw-guess.{zh,en}.webp and draw-dark.webp, 1080 x 454, and
public/og/draw-and-guess.png, 1200 x 630; and public/og/guess-my-drawing.jpg, what a chat shows with a drawing somebody
sent for a friend to guess (画给朋友猜, src/party/draw/friend). No picture has anyone drinking, so they do for a table with its own
penalty too. A picture that is live is never changed in place (docs/ART.md): give the new one a new name. The
link's picture is kept a day at most and may be. Works without a graphics chip, in a minute.
"""
import io, json, math, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173").rstrip("/")
WANT = [a for a in ARGS if not a.startswith("http")] or ["word", "guess", "dark", "link", "ask"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

WHITE, RED, ORANGE, YELLOW, GREEN, BLUE, VIOLET, PINK = "#f5f4fd", "#ff4453", "#ff8c42", "#f5df3b", "#4be38f", "#31b9ff", "#b072ff", "#ff5fa2"
MID, THIN = 0.026, 0.015


def ring(cx, cy, rx, ry=None, n=36):
    ry = rx if ry is None else ry
    return [v for i in range(n + 1) for v in (cx + math.cos(math.tau * i / n) * rx, cy + math.sin(math.tau * i / n) * ry)]


def way(*q):
    out = []
    for (ax, ay), (bx, by) in zip(q, q[1:]):
        out += [v for k in range(8) for v in (ax + (bx - ax) * k / 8, ay + (by - ay) * k / 8)]
    return out + list(q[-1])


def line(c, w, p):
    return {"c": c, "w": w, "p": p}


CAT = [
    line(ORANGE, MID, ring(0.5, 0.56, 0.31, 0.27)),
    line(ORANGE, MID, way((0.245, 0.41), (0.22, 0.13), (0.42, 0.3))),
    line(ORANGE, MID, way((0.58, 0.3), (0.78, 0.13), (0.755, 0.41))),
    line(GREEN, MID, ring(0.39, 0.52, 0.032)),
    line(GREEN, MID, ring(0.61, 0.52, 0.032)),
    line(PINK, MID, way((0.455, 0.655), (0.5, 0.7), (0.545, 0.655))),
    line(WHITE, THIN, way((0.08, 0.55), (0.3, 0.6))),
    line(WHITE, THIN, way((0.08, 0.7), (0.3, 0.67))),
    line(WHITE, THIN, way((0.7, 0.6), (0.92, 0.55))),
    line(WHITE, THIN, way((0.7, 0.67), (0.92, 0.7))),
]
HOUSE = [
    line(BLUE, MID, way((0.2, 0.5), (0.2, 0.86), (0.8, 0.86), (0.8, 0.5))),
    line(RED, MID, way((0.1, 0.52), (0.5, 0.17), (0.9, 0.52), (0.1, 0.52))),
    line(YELLOW, MID, way((0.42, 0.86), (0.42, 0.62), (0.58, 0.62), (0.58, 0.86))),
    line(WHITE, MID, way((0.7, 0.34), (0.7, 0.19), (0.79, 0.19), (0.79, 0.42))),
]
SUN = [line(YELLOW, MID, ring(0.5, 0.5, 0.18))] + [
    line(ORANGE, MID, way((0.5 + 0.26 * math.cos(a), 0.5 + 0.26 * math.sin(a)), (0.5 + 0.39 * math.cos(a), 0.5 + 0.39 * math.sin(a)))) for a in (math.tau * i / 10 for i in range(10))
]

# A stage over the page: the wall with a board on it (its square: x, y, size), the drawing, the line under the
# finger, how the lights are, sparks, and whatever stands in front of it all (html).
WALL = """async ({ w, h, board, lines, live, look, sparks, html }) => {
  document.querySelector('#stage')?.remove();
  window.__still?.destroy();
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.className = 'dg is-solo';
  stage.style.cssText = `position:fixed;inset:0 auto auto 0;margin:0;padding:0;display:block;width:${w}px;height:${h}px;overflow:hidden;z-index:99999;background:var(--night)`;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = `position:absolute;inset:0;width:${w}px;height:${h}px`;
  stage.append(canvas);
  document.body.append(stage);
  const front = document.createElement('div');
  front.style.cssText = 'position:absolute;inset:0';
  front.innerHTML = html;
  stage.append(front);
  await document.fonts.ready;
  await Promise.all([...front.querySelectorAll('img')].map((i) => i.decode()));
  const { Neon, CALM } = await import('/src/party/draw/neon/neon.ts');
  const neon = (window.__still = new Neon(canvas));
  neon.wake = () => {};
  neon.resize(w, h, devicePixelRatio, 0.72);
  neon.place(board);
  neon.set(lines, !live);
  Object.assign(neon.look, CALM, look);
  if (live) {
    neon.begin(live.c, live.w, live.p[0], live.p[1]);
    neon.extend(live.p.slice(2));
  }
  const tip = neon.end();
  let seed = 7;
  const roll = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const s of sparks ?? []) {
    const at = s.fuse ? { x: tip.x, y: tip.y } : { x: board.x + s.x * board.size, y: board.y + s.y * board.size };
    for (let i = 0; i < s.many; i++) {
      const a = (s.to ?? -1.57) + (roll() - 0.5) * (s.wide ?? 2.4);
      const v = s.fast * (0.3 + roll());
      neon.spark({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.1 + roll(), size: 0.7 + roll() * 0.7, bright: 1.4, color: s.color });
    }
  }
  const t = performance.now();
  neon.frame(t + 20);
  neon.frame(t + 330);
}"""

# The street of a lap's end, laid out for a link: the game's name under the cat in the middle, a house each side.
STREET = """async ({ w, h, signs, plan, html }) => {
  document.querySelector('#stage')?.remove();
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.style.cssText = `position:fixed;inset:0 auto auto 0;width:${w}px;height:${h}px;overflow:hidden;z-index:99999;background:var(--night)`;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = `position:absolute;inset:0;width:${w}px;height:${h}px`;
  stage.append(canvas);
  document.body.append(stage);
  const front = document.createElement('div');
  front.style.cssText = 'position:absolute;inset:0';
  front.innerHTML = html;
  stage.append(front);
  await document.fonts.load('900 80px "Unbounded Variable"');
  await document.fonts.ready;
  const { Street, ON } = await import('/src/party/draw/neon/street.ts');
  const s = new Street(canvas, true);
  s.resize(w, h, devicePixelRatio);
  s.set(signs, plan);
  s.cam = 0;
  s.lit = signs.map(() => ({ ...ON }));
  s.frame();
  s.frame(performance.now() + 5000);
}"""


def bubble(text, x, y, right=False, size=23, far=270):
    return f'<p class="so-says" {"data-right" if right else ""} style="position:absolute;left:{x}px;top:{y}px;margin:0;animation:none;font-size:{size}px;padding:6px 17px;{"border-radius:19px 19px 5px 19px" if x > far else ""}">{text}</p>'


def dumpling(pose, x, y, size, flip=False):
    return f'<img src="/art/v1/mascot/{pose}.webp" alt="" style="position:absolute;left:{x - size / 2}px;top:{y - size / 2}px;width:{size}px;height:{size}px;filter:drop-shadow(0 8px 12px rgba(8,6,20,.7));{"scale:-1 1" if flip else ""}">'


def neon_word(text, x, y, size, zh, gel=PINK):
    return f'<b class="{"zh-display" if zh else "en-display"}" style="position:absolute;left:{x}px;top:{y}px;translate:-50% -50%;white-space:nowrap;font-size:{size}px;line-height:1;color:color-mix(in oklab,{gel} 16%,white);text-shadow:0 0 6px {gel},0 0 20px {gel},0 0 46px {gel}">{text}</b>'


def screen(browser, lang, w, h, dpr):
    page = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    page.on("pageerror", lambda e: print("  page error:", str(e)[:300], flush=True))
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(settings)))
    # (the page is only there for its fonts and styles: it needn't light a wall of its own)
    page.goto(f"{BASE}/g/draw-and-guess/play?c=solo", wait_until="networkidle")
    page.wait_for_selector(".so-hello")
    return page


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")


def photo(page, name, **stage):
    page.evaluate(WALL, {"w": 540, "h": 227, **stage})
    im = take(page, 540, 227).resize((1080, 454), Image.LANCZOS)
    path = os.path.join(HOW, f"draw-{name}.webp")
    for q in (88, 82, 76, 70, 62):
        im.save(path, quality=q, method=6)
        if os.path.getsize(path) < 78_000:
            break
    print(name, os.path.getsize(path) // 1024, "KB", flush=True)


with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ("zh", "en"):
        zh = lang == "zh"
        page = screen(b, lang, 1200, 640, 4)
        if "word" in WANT:
            # 1: only the drawer sees the word, and the drawing grows a line at a time
            whisker = CAT[8]
            photo(
                page,
                f"word.{lang}",
                board={"x": 256, "y": 25, "size": 177},
                lines=CAT[:8],
                live={**whisker, "p": whisker["p"][:12]},
                look={"fuse": 0.7, "frame": 0.95, "tip": 1, "lit": 1.08, "spill": 1.05, "haze": 0.2},
                sparks=[{"fuse": True, "many": 16, "fast": 120, "wide": 5, "color": "#ffcf6b"}],
                html=neon_word("猫" if zh else "Cat", 126, 98, 92 if zh else 62, zh)
                + f'<span style="position:absolute;left:126px;top:172px;translate:-50% -50%;white-space:nowrap;color:var(--moon);font:700 19px/1.2 var(--font-text);text-shadow:var(--breath)">{"只有你看得到" if zh else "Only you see it"}</span>'
                + dumpling("point", 472, 138, 146, True),
            )
        if "guess" in WANT:
            # 2: everyone else says what they see
            photo(
                page,
                f"guess.{lang}",
                board={"x": 181, "y": 25, "size": 177},
                lines=CAT,
                look={"fuse": 0.38, "frame": 0.95, "tip": 1, "lit": 1.15, "spill": 1.15, "haze": 0.22},
                sparks=[{"fuse": True, "many": 14, "fast": 120, "wide": 5, "color": "#ffcf6b"}],
                html=dumpling("point", 88, 150, 150) + bubble("老虎？" if zh else "A tiger?", 32 if zh else 26, 30) + dumpling("cheer", 450, 150, 150) + bubble("猫！" if zh else "A cat!", 420 if zh else 404, 30, True),
            )
        if "dark" in WANT and zh:
            # 3: a minute is up and nobody has it: the sign shorts out
            photo(
                page,
                "dark",
                board={"x": 181, "y": 25, "size": 177},
                lines=CAT,
                look={"fuse": 1, "frame": 0, "lit": 0.17, "spill": 0.5, "haze": 0.1, "gel": "#ff4453", "gelLight": 0.05},
                sparks=[{"x": 0.75, "y": 0.2, "many": 46, "fast": 190, "wide": 4.4, "color": "#ffcf6b"}, {"x": 0.24, "y": 0.8, "many": 22, "fast": 110, "wide": 4.4, "color": "#ffb38a"}],
                html=neon_word("0", 92, 112, 92, False, RED) + dumpling("dizzy", 446, 132, 160),
            )
        page.context.close()
    if "link" in WANT:
        page = screen(b, "zh", 1200, 640, 2)
        house = lambda own, x, w, top, shop, tint: {"x": x, "w": w, "top": top, "foot": 66, "own": own, "shop": shop, "tint": tint}
        page.evaluate(
            STREET,
            {
                "w": 1200,
                "h": 630,
                "signs": [{"word": "房子", "lines": HOUSE, "color": BLUE}, {"word": "你画我猜", "lines": CAT, "color": ORANGE}, {"word": "太阳", "lines": SUN, "color": YELLOW}],
                "plan": {
                    "long": 1200,
                    "city": 60,
                    "ground": 524,
                    "reach": 2.4,
                    "lots": [house(1, -40, 420, 46, 3, "#a9adbd"), house(4, 380, 440, 16, 0, "#b8a29a"), house(2, 820, 420, 58, 5, "#c2a184")],
                    "signs": [
                        {"x": 66, "y": 108, "size": 234, "word": {"x": 183, "y": 396, "h": 44, "max": 330}},
                        {"x": 462, "y": 36, "size": 276, "word": {"x": 600, "y": 372, "h": 88, "max": 410}},
                        {"x": 900, "y": 116, "size": 234, "word": {"x": 1017, "y": 400, "h": 44, "max": 330}},
                    ],
                },
                "html": '<b class="en-display" style="position:absolute;left:600px;top:558px;translate:-50% -50%;white-space:nowrap;font-size:36px;line-height:1;color:#f5f4fd;text-shadow:0 0 14px #0e0c22,0 0 6px #0e0c22">Draw &amp; Guess</b>'
                '<span style="position:absolute;left:600px;top:600px;translate:-50% -50%;color:#d9d6ee;font:700 24px/1 var(--font-text);text-shadow:0 0 12px #0e0c22,0 0 5px #0e0c22">changle.ca</span>',
            },
        )
        im = take(page, 1200, 630).resize((1200, 630), Image.LANCZOS)
        path = os.path.join(PUBLIC, "og/draw-and-guess.png")
        # (a preview should weigh little: 256 colours, the ones an eye misses least)
        imagequant.quantize_pil_image(im, dithering_level=0.5, max_colors=256).save(path, optimize=True)
        print("link", os.path.getsize(path) // 1024, "KB", flush=True)
        page.context.close()
    if "ask" in WANT:
        # a drawing not half done yet, and nobody can tell. (Some chats show the middle square only: the words fit in it)
        page = screen(b, "zh", 1200, 640, 2)
        ear = CAT[2]
        page.evaluate(
            WALL,
            {
                "w": 1200,
                "h": 630,
                "board": {"x": 437, "y": 40, "size": 326},
                "lines": CAT[:2],
                "live": {**ear, "p": ear["p"][:20]},
                "look": {"fuse": 0.62, "frame": 0.95, "tip": 1.1, "lit": 1.2, "spill": 1.25, "haze": 0.22},
                "sparks": [{"fuse": True, "many": 22, "fast": 190, "wide": 5, "color": "#ffcf6b"}],
                "html": dumpling("point", 236, 262, 290)
                + bubble("茶壶？", 196, 66, size=38, far=600)
                + dumpling("wow", 966, 262, 290)
                + bubble("兔子？", 880, 66, size=38, far=600)
                + neon_word("猜猜我画的是什么？", 612, 462, 66, True)
                + '<b class="en-display" style="position:absolute;left:600px;top:532px;translate:-50% -50%;white-space:nowrap;font-size:34px;line-height:1;color:#f5f4fd;text-shadow:0 0 14px #0e0c22,0 0 6px #0e0c22">Guess what I drew</b>'
                '<span style="position:absolute;left:600px;top:586px;translate:-50% -50%;color:#d9d6ee;font:700 24px/1 var(--font-text);text-shadow:0 0 12px #0e0c22,0 0 5px #0e0c22">changle.ca</span>',
            },
        )
        im = take(page, 1200, 630).resize((1200, 630), Image.LANCZOS)
        path = os.path.join(PUBLIC, "og/guess-my-drawing.jpg")
        im.save(path, quality=88, subsampling=0, progressive=True)
        print("ask", os.path.getsize(path) // 1024, "KB", flush=True)
    b.close()
