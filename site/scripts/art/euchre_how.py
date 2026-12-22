#!/usr/bin/env python3
"""尤克牌's three photographs for its card (看图就会, src/games/rules/frames.ts), and the picture its link carries
when somebody shares it, all taken at the game's own table.

  python3 scripts/art/euchre_how.py [address] [how] [link]     the site must be running (npm run dev), Playwright and Pillow here

Writes public/art/v1/how/euchre-seats.webp (nothing in it is a word) and euchre-{trick,three}.{zh,en}.webp,
1080 x 454. A picture that is live is never changed in place (docs/ART.md): give the new one a new name. The
link's picture, public/og/euchre.png (1200 x 630), is kept a day at most and may be.
"""
import io, json, os, sys, time

from PIL import Image
from playwright.sync_api import sync_playwright

ASKED = [a for a in sys.argv[1:] if not a.startswith("http")]
BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173")
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")
RATIO = 454 / 1080
# only the table: no bars, no names, no words
BARE = ".ui-game-header, .eu-tag, .eu-say, .eu-score, .eu-ranks, .eu-asks, .eu-dock, .eu-puck, .eu-hurry { visibility: hidden !important }"
# who is with whom: a gold light behind my partner, a pink one behind the other two
SIDES = """
.eu-fig .eu-fig-light { opacity: 1 !important }
.eu-fig.is-2 .eu-fig-light { background: radial-gradient(circle, rgb(255 207 107 / 0.75), transparent 66%) !important }
.eu-fig:is(.is-1, .is-3) .eu-fig-light { background: radial-gradient(circle, rgb(255 92 162 / 0.7), transparent 66%) !important }
"""
HANDS = [["JH", "JD", "AH", "KH", "9S"], ["9D", "10D", "QS", "KC", "AC"], ["10C", "9C", "QD", "KS", "AD"], ["10S", "JS", "QC", "JC", "KD"]]


def hand(**more):
    """A hand under way: me (0) and 芒果 (2) against 芝麻 (1) and 芋圆 (3)."""
    st = dict(phase="play", dealer=0, hands=HANDS, kitty=["AS", "9H", "10H"], upcard=None, turn=1, trump="H", maker=0, alone=False, sitter=None, bids=[], trick=[], lastTrick=None, seen=[], buried=None)
    st.update(tricks=[0, 0], score=[0, 0], result=None, winner=None, handNo=1, target=10, tally={k: [0] * 4 for k in ("taken", "named", "made", "alone")})
    st.update(more)
    return st


def table(browser, st, lang="zh", css="", w=1500, h=1100, still=True, wait=1300):
    page = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": []}
    kept = {"v": 2, "at": int(time.time() * 1000), "table": "", "data": {"target": st["target"], "state": st, "owed": None}}
    page.add_init_script(
        "localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1'); localStorage.setItem('changle.game.euchre', %s);" % (json.dumps(json.dumps(settings)), json.dumps(json.dumps(kept)))
        # (the game waits for its picture to be taken)
        + "const later = window.setTimeout; window.hold = () => { window.setTimeout = (f, ms, ...a) => (ms > 450 ? 0 : later(f, ms, ...a)); };"
    )
    page.goto(f"{BASE}/g/euchre/play", wait_until="networkidle")
    page.add_style_tag(content=BARE + css)
    if still:
        page.evaluate("window.hold()")
    page.get_by_role("button", name="继续这局" if lang == "zh" else "Pick it up").click()
    page.wait_for_timeout(wait)
    x, y, r = page.evaluate("() => { const t = document.querySelector('.eu-table').getBoundingClientRect(); const R = t.width / 2.86; return [t.x + t.width / 2, t.y + t.height / 2 - 0.1 * R, R]; }")
    return page, x, y, r


def keep(page, name, x, y, w):
    """`x`, `y`: the picture's middle."""
    h = w * RATIO
    shot = Image.open(io.BytesIO(page.screenshot(clip={"x": x - w / 2, "y": y - h / 2, "width": w, "height": h}))).convert("RGB")
    path = os.path.join(HOW, f"euchre-{name}.webp")
    shot.resize((1080, 454), Image.LANCZOS).save(path, quality=84, method=6)
    print(os.path.relpath(path, PUBLIC), os.path.getsize(path) // 1024, "KB")


def how(b):
    # 1: my partner across the table, the other two between us
    page, x, y, r = table(b, hand(), css=SIDES + ".eu-coin { visibility: hidden }")
    keep(page, "seats", x, y - 0.44 * r, 3.3 * r)
    # 2: a card each, and the jack of trump beats the lot
    trick = [{"seat": 1, "card": "KS"}, {"seat": 2, "card": "QS"}, {"seat": 3, "card": "AS"}, {"seat": 0, "card": "JS"}]
    left = [["9S", "AH", "KH", "9H"], ["9D", "10D", "QC", "KC"], ["10C", "9C", "QD", "AD"], ["10S", "JC", "QH", "KD"]]
    for lang in ("zh", "en"):
        page, x, y, r = table(b, hand(phase="trick", trump="S", hands=left, trick=trick), lang, ".eu-coin, .eu-sockets { visibility: hidden }")
        keep(page, f"trick.{lang}", x, y + 0.07 * r, 2.56 * r)
    # 3: three of the five are ours: a point
    won = dict(phase="hand", hands=[[], [], [], []], tricks=[3, 2], score=[1, 0], handNo=2, result=dict(team=0, points=1, euchre=False, march=False, alone=False, makers=0))
    for lang in ("zh", "en"):
        page, x, y, r = table(b, hand(**won), lang, ".eu-end p { visibility: hidden }", still=False, wait=4200)
        keep(page, f"three.{lang}", x, y + 0.26 * r, 2.92 * r)


def link(b):
    """What a chat shows of the link: the table from my chair, five trumps in my hand, and the game's names beside it."""
    trick = [{"seat": 1, "card": "KH"}, {"seat": 2, "card": "10H"}, {"seat": 3, "card": "AH"}]
    st = hand(trump="S", turn=0, dealer=3, trick=trick, hands=[["JS", "JC", "AS", "KS", "QS"], HANDS[1][:4], HANDS[2][:4], HANDS[3][:4]], kitty=["9S", "9H", "JH"])
    page, *_ = table(b, st, w=1200, h=630, css=".eu-ranks, .eu-coin { visibility: hidden }")
    page.evaluate("""() => {
      // the whole table, a little nearer and to the right; the hand runs off the bottom
      const s = 1.2, right = 226, down = 62;
      const scene = document.querySelector('.eu-scene'), cards = document.querySelector('.eu-cards');
      scene.style.cssText += `transform-origin: 600px 630px; transform: translate(${right}px, ${down}px) scale(${s})`;
      cards.style.cssText += `transform-origin: 0 0; transform: translate(${right}px, ${(s - 1) * (parseFloat(cards.style.top) - 630) + down}px) scale(${s})`;
      const words = document.createElement('div');
      words.style.cssText = 'position: fixed; z-index: 9; left: 64px; top: 196px; color: var(--color-text); font: 800 124px / 1.1 var(--font-display); letter-spacing: 0.02em';
      words.innerHTML = '尤克牌<div style="font-size: 60px; line-height: 1.3; letter-spacing: 0; color: var(--gel-jade)">Euchre</div>';
      const site = document.createElement('div');
      site.style.cssText = 'position: fixed; z-index: 9; left: 68px; top: 44px; color: var(--color-text-2); font: 700 28px / 1 var(--font-text)';
      site.textContent = 'changle.ca';
      document.body.append(words, site);
    }""")
    page.wait_for_timeout(400)
    shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB").resize((1200, 630), Image.LANCZOS)
    # (a preview should weigh little: 256 colours, chosen first and then dithered to)
    colours = shot.quantize(256, method=Image.Quantize.MEDIANCUT, kmeans=4)
    path = os.path.join(PUBLIC, "og/euchre.png")
    shot.quantize(palette=colours, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)
    print("og/euchre.png", os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch()
        if not ASKED or "how" in ASKED:
            how(b)
        if not ASKED or "link" in ASKED:
            link(b)
        b.close()
