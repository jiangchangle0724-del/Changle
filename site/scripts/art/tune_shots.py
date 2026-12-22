"""猜歌名 as it looks on a phone, for its 3D pictures: how_tune.py puts these on a phone, on sleeves and on slabs.

    python3 scripts/art/tune_shots.py http://127.0.0.1:5173/ <folder>      the site must be running (npm run dev)

Into <folder>/zh and <folder>/en: shelf and play (a phone on its side; the pads without their people, who stand on
them in 3D), sleeve-<record>, and title-0 to title-3 with title-right (the second one, lit) .png"""
import os, sys

BASE, OUT = sys.argv[1], sys.argv[2]
sys.argv = [sys.argv[0], BASE]
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import tune_quiz_check as T  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

PEOPLE = {"zh": ["小雨", "阿杰", "Mia"], "en": ["Ann", "Ben", "Mia"]}
# (songs anyone at the table knows, four by one singer: what the game itself puts side by side)
TITLES = {
    "zh": [("七里香", "周杰伦"), ("晴天", "周杰伦"), ("稻香", "周杰伦"), ("告白气球", "周杰伦")],
    "en": [("Shake It Off", "Taylor Swift"), ("Love Story", "Taylor Swift"), ("Blank Space", "Taylor Swift"), ("Cruel Summer", "Taylor Swift")],
}
SLEEVES = {"hits": "人人会唱|Everybody Knows", "ktv": "KTV", "xmas": "圣诞|Christmas", "y2k": "千禧金曲|Mandopop 2000s", "canto": "港乐经典|Cantopop", "kpop": "K-Pop", "en": "欧美大热|Pop Hits", "gold": "爸妈金曲|Mum & Dad",
           "throwback": "欧美老歌|Throwbacks", "viral": "刷屏神曲|Viral", "love": "情歌|Love Songs"}
STILL = "*, *::before, *::after { animation: none !important; transition: none !important; }"

# one of the crate's sleeves, or one title, by itself on nothing
ALONE = """([html, width, vars]) => {
  document.querySelector('#alone')?.remove();
  const box = document.createElement('div');
  box.id = 'alone';
  box.style.cssText = `position:fixed;left:0;top:0;z-index:99999;width:${width}px;${vars}`;
  box.innerHTML = html;
  document.body.append(box);
  document.documentElement.style.background = document.body.style.background = 'transparent';
  for (const e of document.body.children) if (e !== box) e.style.visibility = 'hidden';
}"""
TITLE = """<div class="fo" style="display:block"><button class="fo-one %s" style="--hue:%s;width:340px;height:92px;opacity:1">
  <span class="fo-letter" style="width:58px;height:66px;font-size:28px;border-radius:17px">%s</span>
  <span class="fo-words"><strong style="font-size:27px">%s</strong><small style="font-size:17px">%s</small></span></button></div>"""
CHECK = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'

with sync_playwright() as p:
    b = T.browser_of(p)
    for lang in ("zh", "en"):
        to = os.path.join(OUT, lang)
        os.makedirs(to, exist_ok=True)
        pg = T.open_shelf(b, "shots", players=[{"id": f"p{i}", "name": n} for i, n in enumerate(PEOPLE[lang])], level="easy", total=5, lang=lang)
        pg.wait_for_timeout(900)
        found = {}
        for rec, words in SLEEVES.items():
            found[rec] = pg.evaluate("(words) => [...document.querySelectorAll('.crate-row .sl')].find(s => words.split('|').some(w => s.querySelector('.sl-name').textContent.trim().startsWith(w)))?.outerHTML", words)
        pg.set_viewport_size({"width": 844, "height": 390})
        pg.wait_for_timeout(900)
        pg.screenshot(path=f"{to}/shelf.png")
        T.main_button(pg).click()
        T.step(pg, "play")
        pg.wait_for_timeout(1500)
        pg.add_style_tag(content=".bz-pad .bd, .bz-score { visibility: hidden !important; }")
        pg.screenshot(path=f"{to}/play.png")
        pg.set_viewport_size({"width": 600, "height": 600})
        pg.add_style_tag(content=STILL)
        for rec, html in found.items():
            if not html:
                print("no sleeve", lang, rec)
                continue
            pg.evaluate(ALONE, [html, 480, "--slot:480px;"])
            pg.wait_for_timeout(250)
            pg.locator("#alone .sl-card").screenshot(path=f"{to}/sleeve-{rec}.png", omit_background=True)
        hues = ["#ff5fa2", "#31b9ff", "#ffb82e", "#4be38f"]
        for name, i, right in [(f"title-{i}", i, False) for i in range(4)] + [("title-right", 1, True)]:
            t, by = TITLES[lang][i]
            pg.evaluate(ALONE, [TITLE % ("is-right" if right else "", hues[i], CHECK if right else "ABCD"[i], t, by), 340, ""])
            pg.wait_for_timeout(150)
            pg.locator("#alone .fo-one").screenshot(path=f"{to}/{name}.png", omit_background=True)
        print(lang, sorted(os.listdir(to)))
        pg.context.close()
    b.close()
