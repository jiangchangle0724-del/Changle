#!/usr/bin/env python3
"""我从来没有's pictures for its card (看图就会, src/games/rules/frames.ts), and the one its link carries when
somebody shares it, all made of the game's own things: its cards, its gloves and the people of the house.

  python3 scripts/art/prompts_how.py [address] [cards who more family fold show link]     the site must be running (npm run dev), Playwright, Pillow and imagequant here

Writes public/art/v1/how/prompts-cards.{zh,en}.webp, prompts-who.{zh,en}.webp and prompts-more.webp, 1080 x 454;
for 全家版 prompts-family.{zh,en}.webp, prompts-fold.{zh,en}.webp and prompts-show.webp;
and public/og/never-have-i-ever.png, 1200 x 630. No picture has anyone drinking, so they do for a table with its
own penalty too. A picture that is live is never changed in place (docs/ART.md): give the new one a new name.
The link's picture is kept a day at most and may be.
"""
import io, json, os, sys

import imagequant
from PIL import Image
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173")
WANT = [a for a in ARGS if not a.startswith("http")] or ["cards", "who", "more", "family", "fold", "show", "link"]
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public")
HOW = os.path.join(PUBLIC, "art/v1/how")

# A stage over the page, w x h: light behind it all, then cards (x, y: the middle), people, gloves (turn: where the
# finger points, degrees from the top; `src`: another picture under art/v1), and tags, in that order unless `z` says otherwise.
STAGE = """async ({ w, h, light, cards, people, gloves, tags, words, lang }) => {
  await import('/src/games/PromptCard.css');
  document.querySelector('#stage')?.remove();
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.lang = lang === 'zh' ? 'zh-CN' : 'en';
  stage.style.cssText = `position:fixed;inset:0 auto auto 0;margin:0;padding:0;display:block;width:${w}px;height:${h}px;overflow:hidden;z-index:99999;background:${light}`;
  const loads = [];
  const put = (el, css) => { el.style.cssText += `;position:absolute;${css}`; stage.append(el); for (const im of el.querySelectorAll('img')) loads.push(im.decode()); if (el.tagName === 'IMG') loads.push(el.decode()); return el; };
  for (const c of cards ?? []) {
    const deck = document.createElement('div');
    deck.className = 'pd-deck';
    deck.innerHTML = `<div class="pd-card is-${c.look}" style="--card-w:${c.w}px"><span class="pd-rays"></span><img class="pd-toy" src="/art/v1/hero/${c.toy}.webp" alt=""><div class="pd-face"><span class="pd-cat">${c.cat}</span><p class="pd-lead">${c.lead}</p><p class="pd-text" data-size="${c.size ?? 2}" lang="${stage.lang}">${c.text}</p></div></div>`;
    put(deck, `left:${c.x - c.w / 2}px;top:${c.y - c.h / 2}px;width:${c.w}px;height:${c.h}px;rotate:${c.lean ?? 0}deg;z-index:${c.z ?? 1};filter:drop-shadow(0 ${c.h / 18}px ${c.h / 12}px rgba(8,6,20,.55))`);
    if (c.toyW) deck.querySelector('.pd-toy').style.width = c.toyW + 'px';
    if (c.fs) deck.querySelector('.pd-text').style.fontSize = c.fs + 'px';
  }
  // (one of the house's own people, in another color and with another face; bareheaded unless they have a `hat`: art/v1/guest)
  const doll = document.querySelector('.td-seat .td-doll');
  for (const p of people ?? []) {
    const box = document.createElement('span');
    const one = doll.cloneNode(true);
    one.dataset.face = p.face;
    one.dataset.body = 'all';
    for (const im of one.querySelectorAll('img')) {
      if (im.getAttribute('src').includes('/hat-') && !p.hat) { im.remove(); continue; }
      im.src = im.getAttribute('src').replace(/truth\\/[^-]+-/, `truth/${p.color}-`).replace(/hat-\\w+/, `hat-${p.hat}`);
      im.decoding = 'sync';
    }
    one.querySelector('.dp-look').style.transform = `translate(${p.look?.[0] ?? 0}px, ${p.look?.[1] ?? 0}px)`;
    one.querySelector('.dp-mouth').style.transform = `translate(${(p.look?.[0] ?? 0) * 0.4}px, ${(p.look?.[1] ?? 0) * 0.3}px)`;
    box.className = 'td';
    box.append(one);
    if (p.spot) put(document.createElement('i'), `left:${p.x - p.size}px;top:${p.y + p.size * 0.16}px;width:${p.size * 2}px;height:${p.size * 0.62}px;border-radius:50%;background:radial-gradient(closest-side, ${p.spot}, transparent);z-index:${p.z ?? 2}`);
    put(box, `margin:0;padding:0;display:block;min-height:0;left:${p.x - p.size / 2}px;top:${p.y - p.size / 2}px;width:${p.size}px;height:${p.size}px;rotate:${p.lean ?? 0}deg;z-index:${p.z ?? 2};filter:${p.dim ? `brightness(${p.dim}) ` : ''}drop-shadow(0 ${p.size / 14}px ${p.size / 9}px rgba(8,6,20,.6))`);
  }
  for (const g of gloves ?? []) {
    const im = new Image();
    im.src = `/art/v1/${g.src ?? 'hero/count-1'}.webp`;
    put(im, `left:${g.x - g.size / 2}px;top:${g.y - g.size / 2}px;width:${g.size}px;height:${g.size}px;max-width:none;rotate:${g.turn}deg;scale:${g.flip ? '-1 1' : '1'};z-index:${g.z ?? 3};filter:drop-shadow(0 ${g.size / 14}px ${g.size / 10}px rgba(8,6,20,.55))`);
  }
  for (const t of tags ?? []) {
    const el = document.createElement('span');
    el.textContent = t.text;
    el.lang = stage.lang;
    put(el, `left:${t.x}px;top:${t.y}px;translate:-50% -50%;rotate:${t.lean ?? 0}deg;padding:${t.fs * 0.22}px ${t.fs * 0.6}px ${t.fs * 0.26}px;border-radius:99px;background:#ff4d6d;color:#0e0c22;font:900 ${t.fs}px/1.1 var(--font-text);white-space:nowrap;z-index:9;box-shadow:0 6px 16px -4px rgba(8,6,20,.7)`);
  }
  if (words) {
    const el = document.createElement('div');
    el.innerHTML = '我从来没有<div style="margin-top:14px;font-size:39px;line-height:1.3;color:#4be38f">Never Have I Ever</div><div style="margin-top:46px;color:#b5b2cf;font:700 28px/1 var(--font-text)">changle.ca</div>';
    put(el, 'left:64px;top:206px;color:#f5f4fd;font:900 94px/1.14 var(--font-display);letter-spacing:.01em;white-space:nowrap;z-index:9');
  }
  document.body.append(stage);
  await Promise.all(loads);
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}"""


def house(browser, lang, dpr):
    """真心话大冒险 open: the people the stage borrows are at its table."""
    page = browser.new_context(viewport={"width": 1200, "height": 900}, device_scale_factor=dpr, reduced_motion="reduce", locale="zh-CN" if lang == "zh" else "en-CA").new_page()
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(("Ann", "Ben", "Cat"))]}
    page.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('lazysusan.entered', '1');" % json.dumps(json.dumps(settings)))
    page.goto(f"{BASE}/g/truth-or-dare/play", wait_until="networkidle")
    page.wait_for_selector(".td-seat .td-doll")
    page.wait_for_timeout(600)
    return page


def take(page, w, h):
    return Image.open(io.BytesIO(page.screenshot(clip={"x": 0, "y": 0, "width": w, "height": h}))).convert("RGB")


def photo(page, name, stage, lang="zh"):
    page.evaluate(STAGE, {"w": 540, "h": 227, "lang": lang, **stage})
    im = take(page, 540, 227).resize((1080, 454), Image.LANCZOS)
    path = os.path.join(HOW, f"prompts-{name}.webp")
    for q in (88, 82, 76, 68):
        im.save(path, quality=q, method=6)
        if os.path.getsize(path) < 78_000:
            break
    print(name, os.path.getsize(path) // 1024, "KB", flush=True)


NIGHT = "radial-gradient(60% 120% at 50% 24%, #1d4a3c, #15172f 60%, #0e0c22)"
RED = "radial-gradient(58% 110% at 50% 80%, #6d2140, #241130 55%, #0e0c22)"
BLUE = "radial-gradient(56% 120% at 50% 60%, #1c4a78, #161736 58%, #0e0c22)"
HONEY = "radial-gradient(60% 130% at 50% 0%, #6b4a1c, #2a1a3e 52%, #0e0c22)"
LEAD = {"zh": "我曾经……", "en": "Never have I ever…"}
CARDS = {
    "zh": [("awk", "fail", "社死", "对着玻璃门<br>说了谢谢"), ("life", "cozy", "日常", "赖床赖到<br>差点迟到"), ("love", "heart", "恋爱", "翻过前任<br>的主页")],
    "en": [("awk", "fail", "Awkward", "waved at<br>a stranger"), ("life", "cozy", "Everyday", "hit snooze<br>five times"), ("love", "heart", "Love", "looked up<br>my ex")],
}


# (全家版's)
HOME = {
    "zh": [("kid", "rocket", "小时候", "尿了床<br>赖给别人"), ("home", "family", "家里", "半夜偷偷<br>煮泡面"), ("feast", "gift", "过节", "收到红包<br>躲起来数")],
    "en": [("kid", "rocket", "Growing up", "faked a<br>stomachache"), ("home", "family", "At home", "made noodles<br>at midnight"), ("feast", "gift", "Holidays", "peeked inside<br>a present")],
}


def fan(lang, places, cards=CARDS):
    return [{"look": k, "toy": toy, "cat": cat, "lead": LEAD[lang], "text": text, **at} for (k, toy, cat, text), at in zip(cards[lang], places)]


def three(lang):
    """three cards side by side, the one in the middle to read"""
    fs = 31 if lang == "zh" else 27
    # (the strip comes in on the picture a little: nothing to read within 24 of its sides)
    return [
        {"x": 106, "y": 132, "w": 178, "h": 160, "lean": -7, "toyW": 96, "fs": fs - 7},
        {"x": 274, "y": 124, "w": 202, "h": 180, "lean": 0, "z": 3, "toyW": 126 if lang == "zh" else 112, "fs": fs},
        {"x": 466, "y": 134, "w": 188, "h": 160, "lean": 7, "toyW": 98, "fs": fs - 7},
    ]


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
    pages = {lang: house(b, lang, 4) for lang in ("zh", "en")}

    if "cards" in WANT:
        # 1: read one out. Three of them, the one in the middle to read
        for lang, page in pages.items():
            photo(page, f"cards.{lang}", {"light": NIGHT, "cards": fan(lang, three(lang))}, lang)
    if "who" in WANT:
        # 2: whoever has. Two of them, and the rest are delighted
        for lang, page in pages.items():
            has = {"zh": "做过", "en": "I have"}[lang]
            photo(page, f"who.{lang}", {"light": RED, "people": [
                {"x": 62, "y": 138, "size": 86, "color": 3, "face": "laugh", "lean": -7},
                {"x": 270, "y": 122, "size": 84, "color": 1, "face": "laugh", "z": 1},
                {"x": 478, "y": 138, "size": 86, "color": 2, "face": "laugh", "lean": 7},
                {"x": 166, "y": 140, "size": 116, "color": 0, "face": "picked", "spot": "rgba(255,77,109,.62)"},
                {"x": 374, "y": 140, "size": 116, "color": 4, "face": "hit", "spot": "rgba(255,77,109,.62)"},
            ], "tags": [{"text": has, "x": 166, "y": 58, "fs": 21, "lean": -6}, {"text": has, "x": 374, "y": 58, "fs": 21, "lean": 6}]}, lang)
    if "more" in WANT:
        # 3: or the other two ways: everyone points at somebody, or wonders who's in the bag (scripts/art/bag.py)
        photo(pages["zh"], "more", {"light": BLUE, "people": [
            {"x": 138, "y": 138, "size": 104, "color": 6, "face": "near", "spot": "rgba(46,176,255,.6)"},
            {"x": 313, "y": 160, "size": 62, "color": 3, "face": "laugh", "lean": -7},
            {"x": 485, "y": 160, "size": 62, "color": 2, "face": "laugh", "lean": 7},
        ], "gloves": [
            {"x": 50, "y": 156, "size": 84, "turn": 80},
            {"x": 226, "y": 156, "size": 84, "turn": -80, "flip": True},
            {"x": 74, "y": 52, "size": 76, "turn": 124},
            {"x": 202, "y": 52, "size": 76, "turn": -124, "flip": True},
            {"src": "hero/bag-left", "x": 399, "y": 122, "size": 178, "turn": -3, "z": 4},
        ]})

    # 全家版: its own cards; whoever has folds a finger; the first with none left is on stage
    if "family" in WANT:
        for lang, page in pages.items():
            cards = fan(lang, three(lang), HOME)
            if lang == "en":
                cards[1]["fs"], cards[2]["fs"] = 25, 19
            photo(page, f"family.{lang}", {"light": NIGHT, "cards": cards}, lang)
    if "fold" in WANT:
        for lang, page in pages.items():
            has = {"zh": "做过", "en": "I have"}[lang]
            photo(page, f"fold.{lang}", {"light": NIGHT, "people": [
                {"x": 88, "y": 146, "size": 92, "color": 3, "face": "laugh", "lean": -5, "hat": "beanie"},
                {"x": 262, "y": 146, "size": 116, "color": 0, "face": "hit", "spot": "rgba(75,227,143,.5)", "hat": "flower"},
                {"x": 436, "y": 146, "size": 92, "color": 2, "face": "laugh", "lean": 5, "hat": "phones"},
            ], "gloves": [
                {"src": "prop/hand-5", "x": 138, "y": 92, "size": 70, "turn": 8},
                {"src": "prop/hand-4", "x": 336, "y": 82, "size": 92, "turn": 8},
                {"src": "prop/hand-3", "x": 488, "y": 92, "size": 70, "turn": 8},
            ], "tags": [{"text": has, "x": 250, "y": 46, "fs": 21, "lean": -6}]}, lang)
    if "show" in WANT:
        photo(pages["zh"], "show", {"light": HONEY, "people": [
            {"x": 270, "y": 136, "size": 132, "color": 0, "face": "laugh", "spot": "rgba(255,196,92,.72)", "z": 3, "hat": "flower"},
            {"x": 58, "y": 178, "size": 70, "color": 3, "face": "laugh", "lean": -8, "dim": 0.62, "hat": "beanie"},
            {"x": 484, "y": 178, "size": 70, "color": 2, "face": "laugh", "lean": 8, "dim": 0.62, "hat": "phones"},
        ], "gloves": [
            {"src": "hero/star", "x": 418, "y": 88, "size": 124, "turn": 6},
            {"src": "hero/mic", "x": 128, "y": 98, "size": 104, "turn": -10},
        ]})

    if "link" in WANT:
        page = house(b, "zh", 2)
        page.evaluate(STAGE, {"w": 1200, "h": 630, "lang": "zh", "light": "radial-gradient(64% 110% at 74% 46%, #1d5244, #15172f 60%, #0e0c22)", "words": True, "cards": fan("zh", [
            {"x": 738, "y": 352, "w": 268, "h": 322, "lean": -11, "toyW": 168, "fs": 40},
            {"x": 906, "y": 322, "w": 330, "h": 380, "lean": -1.5, "z": 3, "toyW": 226, "fs": 53},
            {"x": 1096, "y": 356, "w": 268, "h": 322, "lean": 10, "toyW": 176, "fs": 40},
        ])})
        link = take(page, 1200, 630).resize((1200, 630), Image.LANCZOS)
        # (a preview should weigh little: 256 colours, the ones an eye misses least)
        path = os.path.join(PUBLIC, "og/never-have-i-ever.png")
        imagequant.quantize_pil_image(link, dithering_level=0.8, max_colors=256).save(path, optimize=True)
        print("link", os.path.getsize(path) // 1024, "KB")
    b.close()
