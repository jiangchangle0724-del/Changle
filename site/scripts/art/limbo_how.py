#!/usr/bin/env python3
"""林波舞's three photographs for its card (看图就会, src/games/rules/frames.ts), and the picture its link carries
when somebody shares it, all taken on the game's own 3D stage.

  python3 scripts/art/limbo_how.py [address]      the site must be running (npm run dev), Playwright and Pillow here

Writes public/art/v1/how/limbo-{chest,under,splash}.webp, 1080 x 454. Nothing in them is a word or a drink, so one
set does for both languages and for a table with its own penalty. A picture that is live is never changed in place
(docs/ART.md): give the new one a new name. The link's picture, public/og/limbo.png (1200 x 630), is kept a day at
most and may be.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173"
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")

# The stage on its own, over the home page: window.take(props) shows it, and __limboRun winds its clock on by hand.
MOUNT = """async () => {
  // (the page's own copy of React: another one's hooks would be strangers to it)
  const own = async (from, name) => (await (await fetch(from)).text()).match(new RegExp(`"([^"]*/deps/${name}\\\\.js[^"]*)"`))[1];
  const React = (await import(await own("/src/party/limbo/Stage.tsx", "react"))).default;
  const dom = (await import(await own("/src/main.tsx", "react-dom_client"))).default;
  const { StoreProvider } = await import("/src/store.tsx");
  const { LimboStage } = await import("/src/party/limbo/Stage.tsx");
  const el = React.createElement;
  const box = document.createElement("div");
  box.className = "app";
  box.style.cssText = "position:fixed;inset:0;z-index:99999;max-width:none;--gel:#b6e83a";
  document.body.append(box);
  document.querySelector("#root").style.display = "none";
  // `frame` is where the game would leave room for the picture: larger than the window, and it comes closer
  const Shot = () => {
    const free = React.useRef(null);
    const [p, set] = React.useState(null);
    window.take = set;
    if (!p) return null;
    const { frame, ...stage } = p;
    return el(React.Fragment, null, el(LimboStage, { side: 0, word: null, ...stage, free }), el("div", { ref: free, style: { position: "absolute", ...frame } }));
  };
  dom.createRoot(box).render(el(StoreProvider, null, el(Shot)));
}"""

COLORS = ["#ff8a1f", "#12b886", "#9b7bff", "#ffb224"]


def people(first, others, n=2):
    """Somebody under the bar (or in front of it) with the phone, and their friends behind."""
    cast = [{"phone": True, **first}] + [{"at": "crowd", "pose": others}] * n
    return [{"id": f"p{i}", "name": "", "color": COLORS[i], "seat": i, "hair": i, **who} for i, who in enumerate(cast)]


def frame(left, top, width, height):
    return {"left": left, "top": top, "width": width, "height": height}


def shoot(browser, size, *steps, turn=0, css=""):
    """Each step: the stage's props, then how many seconds of it go by. `turn`: how far a finger then turns the picture (pixels)."""
    page = browser.new_page(viewport={"width": size[0], "height": size[1]}, device_scale_factor=2, locale="zh-CN")
    page.add_init_script("window.__limboGl = true; window.__limboManual = true; sessionStorage.setItem('lazysusan.entered', '1');")
    # (a day with no Santa hats and no paper ones)
    page.goto(f"{BASE}/?now=2026-07-01T20:00", wait_until="networkidle")
    page.evaluate(MOUNT)
    page.wait_for_function("() => window.take")
    if css:
        page.add_style_tag(content=css)
    for props, seconds in steps:
        page.evaluate("(p) => window.take(p)", props)
        page.wait_for_function("() => window.__limboRun")
        page.wait_for_timeout(200)
        page.evaluate("(s) => void window.__limboRun(s, 30)", seconds)
    if turn:
        x, y = size[0] / 2, size[1] * 0.7
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + turn, y, steps=4)
        page.evaluate("() => void window.__limboRun(0.1, 30)")
    page.wait_for_timeout(1500)  # (the sky and the word come in on the page's own clock)
    shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize(size, Image.LANCZOS)
    page.close()
    return shot


def keep(name, shot):
    shot.save(os.path.join(PUBLIC, f"art/v1/how/limbo-{name}.webp"), quality=84, method=6)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    CARD = (1080, 454)

    # 1: the phone on the chest, screen out
    chest = {"level": 0, "angle": 20, "shot": "photo", "people": people({"at": "photo", "pose": "idle"}, "idle"), "frame": frame(-40, -230, 1080, 1050)}
    keep("chest", shoot(b, CARD, (chest, 3), turn=60))

    # 2: under the bar, and they clap
    under = {"level": 3, "angle": 45, "shot": "lean", "people": people({"at": "bar", "pose": "lean", "lean": 45}, "clap"), "frame": frame(20, -88, 1080, 526)}
    keep("under", shoot(b, CARD, (under, 4)))

    # 3: too far back, and in they go
    last = {"level": 5, "angle": 66, "shot": "fall", "frame": frame(24, -166, 1080, 592)}
    leaning = {**last, "people": people({"at": "bar", "pose": "lean", "lean": 60}, "idle")}
    falling = {**last, "people": people({"at": "bar", "pose": "fall", "lean": 80}, "idle")}
    keep("splash", shoot(b, CARD, (leaning, 3), (falling, 0.8)))

    # the link: the game's own word in its sky, and what you do under it
    name = {"text": "LIMBO", "id": "limbo", "over": "林波舞"}
    link = {"level": 2, "angle": 50, "shot": "bar", "word": name, "people": people({"at": "bar", "pose": "lean", "lean": 50}, "clap"), "frame": frame(-30, 72, 1200, 555)}
    css = """
      .lbs-over { background: none !important; color: #b6e83a !important; font: 800 52px/1.1 var(--font-display) !important }
      body::after { content: "changle.ca"; position: fixed; z-index: 100000; right: 36px; top: 28px; color: #d9d2ee; font: 700 26px/1 var(--font-text) }
    """
    shot = shoot(b, (1200, 630), (link, 4), css=css)
    # (a preview should weigh little, 300 KB at most: the last bit of every colour, which nobody sees, goes)
    shot.point(lambda v: v | 1).save(os.path.join(PUBLIC, "og/limbo.png"), optimize=True)
