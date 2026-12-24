"""
真心话大冒险 on a feast, as a film for a post with its own sound (film.py), and the picture that goes in front of it.
The bottle thrown by a finger, a truth answered and thrown to the right, a dare turned down and its penalty: the game
itself on one phone, with made-up names; the two cards are picked from the deck beforehand. Nothing in either says
where to find it: 小红书 takes such notes down.

  python3 scripts/film_truth.py xmas truth.mp4 [http://127.0.0.1:5173]      (or nye, cny; FILM_DRAFT=6 for a quick look)
  python3 scripts/film_truth.py xmas cover.png                              1242 x 1656
"""
import base64
import json
import sys

from playwright.sync_api import sync_playwright

import truth_play as TD
from film import GL, Film

PEOPLE = [("阿杰", 3, "beanie"), ("小美", 4, "santa"), ("Kevin", 1, "phones"), ("佳佳", 2, "bow"), ("Mia", 0, "bunny")]
PINK = "color:#ff8dbf"
NIGHTS = {
    "xmas": {
        "now": "2026-12-25T20:00:00-07:00",
        "hook": ("圣诞局没话聊？", "转瓶子，指到谁谁说"),
        "only": "<span style='%s'>圣诞限定题</span>，过了节就没了" % PINK,
        "tag": "圣诞限定题",
        "truth": "前任送的礼物，你现在还留着哪一件？",
        "dare": "在头顶举一样东西当槲寄生，",
        "penalty": "唱一句圣诞歌",
        "cover": "前任送的礼物，<br>你还留着哪一件？",
        "lights": ["#ff4a3d", "#35d07a", "#ffc64a"],
        "seed": 23,
    },
    "nye": {
        "now": "2026-12-31T21:00:00-07:00",
        "hook": ("跨年局干等零点？", "转瓶子，指到谁谁说"),
        "only": "<span style='%s'>跨年限定题</span>，就这几天有" % PINK,
        "tag": "跨年限定题",
        "truth": "过去这一年，让你心动过的有几个人？",
        "dare": "用最撩的声音从五倒数到一，",
        "penalty": "当一朵烟花",
        "cover": "让你心动过的，<br>今年有几个人？",
        "lights": ["#ffc64a", "#b9ccff", "#ff8dbf"],
        "seed": 23,
    },
    "cny": {
        "now": "2027-02-06T20:00:00-07:00",
        "hook": ("年夜饭吃完干嘛？", "转瓶子，指到谁谁说"),
        "only": "<span style='%s'>过年限定题</span>，过完十五就没了" % PINK,
        "tag": "过年限定题",
        "truth": "过年被亲戚问过最离谱的问题是什么？",
        "dare": "和右边的人演 30 秒年夜饭抢着买单，",
        "penalty": "学一声羊叫",
        "cover": "过年被亲戚问过<br>最离谱的问题？",
        "lights": ["#ff3b30", "#ffc247", "#ff6a3d"],
        "seed": 23,
    },
}


def seated(night, loud):
    """What the phone has on it before the page loads: who plays, and that nobody needs showing how."""
    people = [{"id": f"p{i}", "name": n, "c": c, "h": "party" if night != "xmas" and h == "santa" else h} for i, (n, c, h) in enumerate(PEOPLE)]
    kept = {"lang": "zh", "sound": loud, "music": loud, "customPenalty": NIGHTS[night]["penalty"], "players": people}
    return f"localStorage.setItem('lazysusan.settings.v1', {json.dumps(json.dumps(kept, ensure_ascii=False))}); localStorage.setItem('changle.truth.spun.v1', '1'); sessionStorage.setItem('changle.entered', '1');"


INTO = "history.pushState({ inSite: true }, '', '/g/truth-or-dare/play'); dispatchEvent(new Event('changle:navigate'));"


def film(browser, base, night, out):
    n = NIGHTS[night]
    mild = night == "cny"
    f = Film(browser, seed=n["seed"], sound=True)
    f.page.add_init_script(seated(night, True))

    def before(pg):
        # the two cards of the evening, and then the game (without loading the page again: it keeps them)
        pg.wait_for_selector(".hero")
        pg.evaluate("""async ([truth, dare]) => {
          const { FESTIVE } = await import('/src/data/truthFestive.ts');
          for (const [k, says] of [['truth', truth], ['dare', dare]]) { const keep = FESTIVE[k].filter((c) => c.zh.startsWith(says)); FESTIVE[k].splice(0, FESTIVE[k].length, ...keep); }
          const css = document.createElement('style');
          css.textContent = '.ui-game-header, .td-hint, .td-setup { visibility: hidden !important }';
          document.head.append(css);
          %s
        }""" % INTO, [n["truth"], n["dare"]])
        pg.wait_for_selector('.td-glass[data-by="gl"]', timeout=60_000)
        # the heat is set before the camera rolls (for a moment after a change the game takes no tap)
        pg.clock.run_for(1500)
        pg.evaluate("document.querySelector('.td-setup').click()")
        pg.wait_for_selector(".td-heat button", state="attached")
        pg.evaluate("i => document.querySelectorAll('.td-heat button')[i].click()", 0 if mild else 1)
        pg.clock.run_for(600)
        pg.evaluate("document.querySelector('.game-setup-done button').click()")
        pg.clock.run_for(900)

    f.open(f"{base}/?now={n['now']}", '.td-glass[data-by="gl"]', before)

    def flick():
        # from the right side round over the bottom, as a thumb does it
        x, y = f.at(".td-table")
        r = 92
        f.finger([(x + r, y - 34), (x + r + 4, y), (x + r - 14, y + 44), (x + r - 52, y + 78), (x + r - 100, y + 92)], 0.2)

    def swipe(side):
        x, y = f.at(".td-drag", 0, 0.5, 0.42)
        f.finger([(x - side * 40, y), (x + side * 30, y + 4), (x + side * 120, y + 10), (x + side * 190, y + 16)], 0.24)

    f.run(
        [
            (0.0, lambda: f.say(f"{n['hook'][0]}<br><span style='{PINK}'>{n['hook'][1]}</span>")),
            (1.3, flick),
            (6.1, lambda: f.say("真心话，还是大冒险？")),
            (7.2, lambda: f.tap('button.td-pick[data-kind="truth"]')),
            (7.5, lambda: f.say("")),
            (11.2, lambda: swipe(1)),
            (12.0, lambda: f.say(n["only"])),
            (12.8, lambda: f.tap(".td-dock .ui-button", 0)),
            (18.4, lambda: f.tap('button.td-pick[data-kind="dare"]')),
            (18.7, lambda: f.say("")),
            (22.7, lambda: swipe(-1)),
            (25.3, lambda: f.tap(".stamp-foot button")),
            (25.8, lambda: f.say("一部手机，一桌人<br>免费，不用下载")),
        ],
        28.6,
        out,
    )


COVER = """<style>
#cover { position: fixed; inset: 0; z-index: 99999; overflow: hidden; background: radial-gradient(120% 62% at 50% -6%, #8a2f72, transparent 70%), radial-gradient(90% 40% at 50% 108%, #5a1f55, transparent 72%), #0e0a26; font-family: var(--font-text); }
#cover .c-bok { position: absolute; border-radius: 50%; filter: blur(7px); }
#cover .c-snow { position: absolute; border-radius: 50%; background: radial-gradient(closest-side, #fff, #ffffffcc 35%, transparent); }
#cover h1 { position: absolute; left: 0; right: 0; top: 78px; margin: 0; text-align: center; color: #fff; font-weight: 900; font-size: 82px; line-height: 1.16; letter-spacing: -1px; white-space: nowrap; text-shadow: 0 4px 24px rgba(8, 6, 28, .75); }
#cover h1 b { display: block; color: #ffd257; font-size: 59px; letter-spacing: 0; margin-top: 4px; }
#cover .c-table { position: absolute; left: 50%; top: 212px; width: 596px; transform: translateX(-50%); }
#cover .c-card { position: absolute; left: 34px; right: 34px; top: 600px; height: 206px; border-radius: 30px; transform: rotate(-2.2deg); padding: 40px 26px 18px; display: grid; place-items: center; text-align: center; font-weight: 900; font-size: 54px; line-height: 1.28; color: #0e0a26; background: radial-gradient(130% 90% at 12% 0, #ffffff8c, transparent 58%), radial-gradient(90% 70% at 100% 110%, #0e0a263d, transparent 70%), #31b9ff; box-shadow: 0 0 0 2px #ffffff80 inset, 0 18px 40px rgba(8, 6, 28, .6), 0 0 60px #31b9ff80; }
#cover .c-card::after { content: ""; position: absolute; inset: 9px; border: 2.5px solid #ffffff8c; border-radius: 23px; }
#cover .c-top { position: absolute; left: 0; top: 0; }
#cover .c-on { position: absolute; left: 0; top: 0; border-radius: 30px 30px 0 0; }
#cover .c-tag { position: absolute; right: 20px; top: -30px; z-index: 2; padding: 9px 24px 10px; border-radius: 40px; background: #0e0a26; color: #fff; font-size: 27px; line-height: 1.2; white-space: nowrap; box-shadow: 0 0 0 2.5px var(--lit), 0 8px 20px rgba(8, 6, 28, .5); }
#cover .c-tag em { font-style: normal; color: var(--lit); }
</style>
<div id="c-air"></div><img class="c-table" alt=""><h1>HOOK<b>THEN</b></h1>
<div class="c-card"><span class="c-tag">真心话大冒险 · <em>TAG</em></span><span>ASKS</span></div>"""


def cover(browser, base, night, out):
    """The question large, and the table over it with the bottle at somebody who holds her breath."""
    n = NIGHTS[night]

    def page(w, h, dots, **more):
        pg = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dots, locale="zh-CN", service_workers="block", **more).new_page()
        pg.add_init_script(seated(night, False))
        pg.goto(f"{base}/?now={n['now']}", wait_until="networkidle")
        pg.evaluate("() => { %s }" % INTO)
        TD.ready(pg)
        return pg

    # the table by itself, on nothing: spun until it lands on the second one, and back at rest
    pg = page(405, 720, 3.6, is_mobile=True, has_touch=True)
    pg.wait_for_timeout(2000)
    for _ in range(20):
        TD.spin(pg)
        who = TD.up(pg)
        TD.pick(pg, "truth")
        TD.dock(pg).last.click()
        pg.wait_for_timeout(2600)
        if who == PEOPLE[1][0]:
            break
    pg.evaluate("document.querySelectorAll('.td-seat')[1].dataset.face = 'near'")
    pg.add_style_tag(content="html, body, #root, .app, .screen, .td, .td * { background-color: transparent !important } html, body, #root, .app { background: none !important } .truth-room, .stage-light, .room-light, .ui-game-header, .td-hint, .td-setup, .td-dock, .td-lastcard, .td-seat-name { visibility: hidden !important }")
    pg.wait_for_timeout(600)
    x, y, w, h = pg.evaluate("(() => { const r = document.querySelector('.td-table').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()")
    table = pg.screenshot(omit_background=True, clip={"x": 0, "y": y - 70, "width": 405, "height": h + 140})

    pg = page(621, 828, 2)
    html = COVER.replace("HOOK", n["hook"][0]).replace("THEN", n["hook"][1]).replace("TAG", n["tag"]).replace("ASKS", n["cover"])
    pg.evaluate("""async ([html, table, night, lights]) => {
      const box = document.createElement('div');
      box.id = 'cover';
      box.innerHTML = html;
      box.style.setProperty('--lit', lights[night === 'xmas' ? 1 : 0]);
      document.body.append(box);
      box.querySelector('.c-table').src = table;
      // (a longer hook in smaller type)
      const says = box.querySelector('h1'), run = document.createRange();
      run.selectNodeContents(says.firstChild);
      says.style.fontSize = `${Math.floor(82 * Math.min(1, 556 / run.getBoundingClientRect().width))}px`;
      const { paintGarland } = await import('/src/games/TruthFest.tsx');
      for (const [cls, w, h, scale, into] of [['c-top', 621, 110, 3.1, box], ['c-on', 553, 60, 1.75, box.querySelector('.c-card')]]) {
        const c = document.createElement('canvas');
        c.className = cls; c.width = w * 2; c.height = h * 2; c.style.cssText = `width:${w}px;height:${h}px`;
        const x = c.getContext('2d'); x.scale(2, 2);
        paintGarland(x, night, 0, cls === 'c-top' ? -4 : 0, w, scale, '#0e0a26');
        into.append(c);
      }
      const air = box.querySelector('#c-air');
      for (const [i, [left, top, size, faint]] of [[26, 36, 58, 0.42], [540, 60, 70, 0.36], [470, 14, 44, 0.4], [-20, 300, 80, 0.26], [560, 380, 86, 0.26]].entries())
        air.insertAdjacentHTML('beforeend', `<div class="c-bok" style="left:${left}px;top:${top}px;width:${size}px;height:${size}px;background:${lights[i %% 3]};opacity:${faint}"></div>`);
      let seed = 5; const r = () => (seed = (seed * 16807) %% 2147483647) / 2147483647;
      for (let i = 0; i < 46; i++) {
        const d = i %% 7 ? 4 + r() * 6 : 12 + r() * 9;
        air.insertAdjacentHTML('beforeend', `<i class="c-snow" style="left:${r() * 621}px;top:${r() * 828}px;width:${d}px;height:${d}px;opacity:${i %% 7 ? 0.75 : 0.35}"></i>`);
      }
    }""".replace("%%", "%"), [html, "data:image/png;base64," + base64.b64encode(table).decode(), night, n["lights"]])
    pg.wait_for_timeout(900)
    pg.screenshot(path=out)
    print(out)


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in NIGHTS:
        sys.exit(__doc__)
    with sync_playwright() as p:
        b = p.chromium.launch(args=GL)
        (cover if sys.argv[2].endswith(".png") else film)(b, sys.argv[3] if len(sys.argv) > 3 else "http://127.0.0.1:5173", sys.argv[1], sys.argv[2])
        b.close()
