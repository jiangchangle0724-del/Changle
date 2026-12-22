#!/usr/bin/env python3
"""流氓十三张's three photographs for its card (看图就会, src/games/rules/frames.ts), and the picture its link
carries when somebody shares it, all taken from the game itself.

  python3 scripts/art/rogue_how.py [address]      the site must be running (npm run dev), Playwright and Pillow here

Writes public/art/v1/how/rogue-{draw,cards,do}.webp, 1080 x 454. Nothing in them is a word or a drink, so one
set does for both languages and for a table with its own penalty. A picture that is live is never changed in
place (docs/ART.md): give the new one a new name. The link's picture, public/og/rogue-thirteen.png (1200 x 630),
is kept a day at most and may be.
"""
import io, json, os, sys

from PIL import Image
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173"
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
OUT = os.path.join(PUBLIC, "art/v1/how")
NAMES = ["Ann", "Ben", "Cat", "Dan", "Eve", "Fay", "Gus"]
RATIO = 454 / 1080
# only the table: no bar, no names, no words
BARE = """
.ui-game-header, .rgp-bar, .rgp-hand, .game-foot, .rgt-plate, .rgd-say { visibility: hidden !important }
.app, .rgp, .game-body, .game-screen { overflow: visible !important }
"""


def table(browser, **more):
    """A deck under way with seven people, Ben about to draw."""
    page = browser.new_context(viewport={"width": 1100, "height": 900}, device_scale_factor=2, has_touch=True, locale="zh-CN").new_page()
    people = [{"id": f"p{i}", "name": n} for i, n in enumerate(NAMES)]
    settings = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": people}
    log = [{"rank": r, "suit": s, "by": "Eve", "hit": []} for r, s in (("9", "heart"), ("J", "club"), ("7", "spade"))]
    kept = {"cards": list(range(30)), "card": None, "phase": "idle", "holders": {}, "turn": 1, "log": log, "tally": {}, "decks": 1, **more}
    game = {"v": 2, "at": 0, "table": "|".join(f"{p['id']}:{p['name']}" for p in people), "data": kept}
    page.add_init_script(
        "localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(settings))
        + "const g = %s; g.at = Date.now(); localStorage.setItem('changle.game.rogue', JSON.stringify(g));" % json.dumps(game)
    )
    page.goto(f"{BASE}/g/rogue-thirteen/play", wait_until="networkidle")
    page.get_by_role("button", name="继续这局").click()
    page.wait_for_timeout(900)
    page.add_style_tag(content=BARE)
    x, y, w = page.evaluate("() => { const t = document.querySelector('.rgt-top').getBoundingClientRect(); return [t.x, t.y, t.width]; }")
    return page, x + w / 2, y


def keep(page, name, x, y, w):
    shot = Image.open(io.BytesIO(page.screenshot(clip={"x": x, "y": y, "width": w, "height": w * RATIO}))).convert("RGB")
    shot.resize((1080, 454), Image.LANCZOS).save(os.path.join(OUT, f"rogue-{name}.webp"), quality=84, method=6)


with sync_playwright() as p:
    b = p.chromium.launch()

    # 1: whoever's turn it is pulls the top card (the hand that shows how, halfway down)
    page, cx, y = table(b)
    for _ in range(80):
        up, down = page.evaluate(
            "() => { const h = document.querySelector('.rgd-hand'); const at = (s) => document.querySelector(s).getBoundingClientRect().top; return [h ? Number(getComputedStyle(h).opacity) : 0, at('.rgd-top') - at('.rgd-stack')]; }"
        )
        if up > 0.9 and down > 14:
            break
        page.wait_for_timeout(45)
    keep(page, "draw", cx - 366, y + 95, 732)

    # 2: the cards, fanned; and again under the game's name, for its link
    page, _, _ = table(b)
    page.evaluate("() => [...document.querySelectorAll('header button')].filter((x) => x.offsetParent).at(-1).click()")
    page.wait_for_selector(".rgs-card")
    page.wait_for_timeout(600)
    page.set_viewport_size({"width": 1200, "height": 900})
    fan = """({ w, h, at, top, card, step, drop, turn, name }) => {
      document.querySelector('#fan')?.remove();
      const cards = [...document.querySelectorAll('.rgs-card .rgc')];
      const stage = document.createElement('div');
      stage.id = 'fan';
      stage.style.cssText = `position:fixed;inset:0 auto auto 0;width:${w}px;height:${h}px;overflow:hidden;z-index:99999;background:radial-gradient(70% 115% at 50% 100%, #6a2440, #1f1434 60%, #0e0c22)`;
      at.forEach((c, i) => {
        const k = i - (at.length - 1) / 2;
        const one = document.createElement('div');
        one.style.cssText = `position:absolute;left:${w / 2 + k * step - card / 2}px;top:${top + k * k * drop}px;width:${card}px;rotate:${k * turn}deg;filter:drop-shadow(0 ${card / 13}px ${card / 9}px rgba(0,0,0,.55))`;
        one.append(cards[c].cloneNode(true));
        stage.append(one);
      });
      if (name) {
        const words = document.createElement('div');
        words.style.cssText = 'position:absolute;inset:48px 0 auto;text-align:center;color:#f5f4fd;font:800 112px/1.12 var(--font-display);letter-spacing:.02em';
        words.innerHTML = '流氓十三张<div style="font-size:44px;line-height:1.3;letter-spacing:0;color:#ff8a7e">Rogue Thirteen</div>';
        const site = document.createElement('div');
        site.style.cssText = 'position:absolute;right:36px;top:28px;color:#b5b2cf;font:700 26px/1 var(--font-text)';
        site.textContent = 'changle.ca';
        stage.append(words, site);
      }
      document.body.append(stage);
    }"""
    page.evaluate(fan, {"w": 660, "h": 278, "at": [0, 2, 4, 5, 6, 7, 9], "top": 34, "card": 128, "step": 88, "drop": 6, "turn": 6, "name": False})
    page.wait_for_timeout(500)
    keep(page, "cards", 0, 0, 660)
    page.evaluate(fan, {"w": 1200, "h": 630, "at": [6, 7, 4, 0, 5, 2, 9], "top": 268, "card": 236, "step": 152, "drop": 9, "turn": 5.5, "name": True})
    page.wait_for_timeout(500)
    link = Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": 1200, "height": 630}))).convert("RGB").resize((1200, 630), Image.LANCZOS)
    # (a preview should weigh little: 256 colours, chosen first and then dithered to)
    colours = link.quantize(256, method=Image.Quantize.MEDIANCUT, kmeans=4)
    link.quantize(palette=colours, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(PUBLIC, "og/rogue-thirteen.png"), optimize=True)

    # 3: the nose is called, and everybody does
    page, cx, y = table(b, holders={"6": {"id": "p1", "name": "Ben"}})
    page.evaluate("() => document.querySelector('[data-power=nose] button').click()")
    page.wait_for_timeout(700)
    keep(page, "do", cx - 340, y + 146, 680)
