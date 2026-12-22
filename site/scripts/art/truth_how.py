#!/usr/bin/env python3
"""真心话大冒险's photographs for its card (看图就会, src/games/rules/frames.ts), and the picture its link carries
when somebody shares it, all made of the game's own things: the glass bottle, the table, the people, the cards.

  python3 scripts/art/truth_how.py [address] [spin pick pay link]     the site must be running (npm run dev), Playwright, Pillow and imagequant here

Writes public/art/v1/how/truth-{spin,pay}.webp and truth-pick.{zh,en}.webp, 1080 x 454, and
public/og/truth-or-dare.png, 1200 x 630. No picture has anyone drinking, so they do for a table with its own
penalty too. A picture that is live is never changed in place (docs/ART.md): give the new one a new name. The
link's picture is kept a day at most and may be.
"""
import io, json, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if not a.startswith("http")] or ["spin", "pick", "pay", "link"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

# A stage over the page, w x h: the table seen from above (x, y: its middle; d: across; turn: where the bottle's
# mouth points, degrees from the top), people round it or anywhere, and light on the floor behind it all.
STAGE = """async ({ w, h, light, table, people, cards, words }) => {
  document.querySelector('#stage')?.remove();
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.className = 'td';
  stage.style.cssText = `position:fixed;inset:0 auto auto 0;margin:0;padding:0;display:block;width:${w}px;height:${h}px;overflow:hidden;z-index:99999;background:${light}`;
  const put = (el, css) => { el.style.cssText += `;position:absolute;${css}`; stage.append(el); return el; };
  if (table) {
    const m = await import('/src/games/truthGlass.ts');
    const token = (n) => getComputedStyle(document.documentElement).getPropertyValue(n);
    const canvas = document.createElement('canvas');
    const g = m.TruthGlass.create(canvas);
    const room = m.GLASS_ROOMS[table.heat ?? 1];
    g.resize(Math.min(1600, Math.round(table.d * 1.3 * devicePixelRatio)));
    g.room(token(room.gel), token(room.gel2), token(room.hot));
    g.table(await m.tableTop());
    g.paper(m.drawLabel({ heat: table.heat ?? 1, dry: true, color: token }));
    while (g.state() === 'building') await new Promise((r) => setTimeout(r, 30));
    g.draw({ ...m.RESTING, ang: (table.turn * Math.PI) / 180, beam: table.beam ?? 0.3, cork: table.cork ?? 0, vel: table.vel ?? 0 }, 0.4);
    const img = new Image();
    img.src = canvas.toDataURL('image/png');
    await img.decode();
    g.dispose();
    const s = table.d * 1.3;
    put(img, `left:${table.x - s / 2}px;top:${table.y - s / 2}px;width:${s}px;height:${s}px;max-width:none`);
  }
  // (one of the game's own people, in another color and with another face)
  const doll = document.querySelector('.td-seat .td-doll');
  for (const p of people ?? []) {
    const box = document.createElement('span');
    const one = doll.cloneNode(true);
    one.dataset.face = p.face;
    one.dataset.body = 'all';
    for (const im of one.querySelectorAll('img')) { im.src = im.getAttribute('src').replace(/truth\\/[^-]+-/, `truth/${p.color}-`); im.decoding = 'sync'; await im.decode(); }
    one.querySelector('.dp-look').style.transform = `translate(${p.look?.[0] ?? 0}px, ${p.look?.[1] ?? 0}px)`;
    one.querySelector('.dp-mouth').style.transform = `translate(${(p.look?.[0] ?? 0) * 0.4}px, ${(p.look?.[1] ?? 0) * 0.3}px)`;
    box.append(one);
    if (p.spot) put(document.createElement('i'), `left:${p.x - p.size}px;top:${p.y + p.size * 0.16}px;width:${p.size * 2}px;height:${p.size * 0.62}px;border-radius:50%;background:radial-gradient(closest-side, ${p.spot}, transparent)`);
    put(box, `left:${p.x - p.size / 2}px;top:${p.y - p.size / 2}px;width:${p.size}px;height:${p.size}px;rotate:${p.lean ?? 0}deg;filter:drop-shadow(0 ${p.size / 14}px ${p.size / 9}px rgba(8,6,20,.6))`);
  }
  for (const c of cards ?? []) {
    const card = document.querySelector(`.td-pick[data-kind=${c.kind}]`).cloneNode(true);
    card.style.animation = 'none';
    put(card, `left:${c.x - c.w / 2}px;top:${c.y - (c.w * 1.42) / 2}px;width:${c.w}px;height:${c.w * 1.42}px;rotate:${c.lean}deg;margin:0;transform:none`);
  }
  if (words) {
    const el = document.createElement('div');
    el.innerHTML = '真心话<br>大冒险<div style="margin-top:16px;font-size:46px;line-height:1.3;color:#ff8fbe">Truth or Dare</div><div style="margin-top:44px;color:#b5b2cf;font:700 28px/1 var(--font-text)">changle.ca</div>';
    put(el, 'left:72px;top:112px;color:#f5f4fd;font:900 124px/1.14 var(--font-display);letter-spacing:.02em');
  }
  document.body.append(stage);
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}"""


def game(browser, lang, dpr):
    """The game under way, the two cards up: everything the stage borrows is on the page."""
    page = browser.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(("Ann", "Ben", "Cat"))]}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(settings)))
    page.goto(f"{BASE}/g/truth-or-dare/play", wait_until="networkidle")
    page.locator(".td-dock button").last.click()
    page.wait_for_selector(".td-pick")
    page.wait_for_timeout(800)
    return page


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")


def photo(page, name, stage):
    page.evaluate(STAGE, {"w": 540, "h": 227, **stage})
    im = take(page, 540, 227).resize((1080, 454), Image.LANCZOS)
    for q in (86, 80, 72, 64):
        im.save(os.path.join(HOW, f"truth-{name}.webp"), quality=q, method=6)
        if os.path.getsize(os.path.join(HOW, f"truth-{name}.webp")) < 78_000:
            break
    print(name, os.path.getsize(os.path.join(HOW, f"truth-{name}.webp")) // 1024, "KB", flush=True)


NIGHT = "radial-gradient(60% 120% at 50% 20%, #3a1a45, #170f2b 62%, #0e0c22)"
RED = "radial-gradient(58% 110% at 50% 78%, #7a1f3c, #2a1130 55%, #0e0c22)"


def round_table(x, y, d, size, people):
    """People at their places round a table: (degrees from the top, color, face)."""
    from math import cos, radians, sin

    return [{"x": x + sin(radians(a)) * d * 0.525, "y": y - cos(radians(a)) * d * 0.525, "size": size, "color": c, "face": f, "look": [2 * -sin(radians(a)), 2 * cos(radians(a))] if f == "idle" else None} for a, c, f in people]


with sync_playwright() as p:
    b = p.chromium.launch()
    page = game(b, "zh", 4)

    if "spin" in WANT:
        # 1: the bottle has stopped, and it's them
        x, y, d = 270, 38, 268
        who = round_table(x, y, d, 74, [(118, 3, "laugh"), (242, 0, "laugh"), (62, 2, "laugh"), (298, 6, "laugh")]) + [{**round_table(x, y, d, 80, [(180, 1, "near")])[0], "spot": "rgba(75,227,143,.55)"}]
        photo(page, "spin", {"light": NIGHT, "table": {"x": x, "y": y, "d": d, "turn": 180}, "people": who})
    if "pay" in WANT:
        # 3: neither? The penalty is theirs, and everyone else is delighted
        who = [
            {"x": 84, "y": 138, "size": 88, "color": 3, "face": "laugh", "lean": -8},
            {"x": 456, "y": 138, "size": 88, "color": 2, "face": "laugh", "lean": 8},
            {"x": 172, "y": 112, "size": 78, "color": 0, "face": "laugh", "lean": 5},
            {"x": 368, "y": 112, "size": 78, "color": 5, "face": "laugh", "lean": -5},
            {"x": 270, "y": 126, "size": 134, "color": 4, "face": "hit", "spot": "rgba(255,77,109,.6)"},
        ]
        photo(page, "pay", {"light": RED, "people": who})
    pick = {"light": NIGHT, "cards": [{"kind": "truth", "x": 106, "y": 126, "w": 140, "lean": -7}, {"kind": "dare", "x": 434, "y": 126, "w": 140, "lean": 7}], "people": [{"x": 270, "y": 124, "size": 112, "color": 1, "face": "picked", "spot": "rgba(75,227,143,.45)"}]}
    if "pick" in WANT:
        # 2: truth, or dare? The cards have words on them: one picture for each language
        photo(page, "pick.zh", pick)
        photo(game(b, "en", 4), "pick.en", pick)

    if "link" in WANT:
        page = game(b, "zh", 2)
        x, y, d = 834, 372, 560
        who = round_table(x, y, d, 150, [(0, 0, "laugh"), (62, 2, "laugh"), (118, 5, "laugh"), (180, 1, "laugh"), (298, 4, "laugh")]) + [{**round_table(x, y, d, 164, [(240, 3, "near")])[0]}]
        page.evaluate(STAGE, {"w": 1200, "h": 630, "light": "radial-gradient(70% 110% at 70% 55%, #4a1d4e, #1b1130 58%, #0e0c22)", "table": {"x": x, "y": y, "d": d, "turn": 240}, "people": who, "words": True})
        link = take(page, 1200, 630).resize((1200, 630), Image.LANCZOS)
        # (a preview should weigh little: 256 colours, the ones an eye misses least)
        imagequant.quantize_pil_image(link, dithering_level=0.8, max_colors=256).save(os.path.join(PUBLIC, "og/truth-or-dare.png"), optimize=True)
        print("link", os.path.getsize(os.path.join(PUBLIC, "og/truth-or-dare.png")) // 1024, "KB")
    b.close()
