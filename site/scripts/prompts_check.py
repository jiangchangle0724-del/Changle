"""我从来没有 played at random by hands that press everything, and every card of its deck measured, against
the local dev servers (HANDOFF.md). It found a game that couldn't go on and a page wider than the phone
which the tidy scripts had walked past (docs/briefs/prompts.md).

usage: python3 scripts/prompts_check.py [base_url] play  [seed] [steps] [390x664] [reduced] [family]
       python3 scripts/prompts_check.py [base_url] table [seed] [steps] [phones] [family]
       python3 scripts/prompts_check.py [base_url] fit   [family] [fest] [tv] [390x664 ...]
       python3 scripts/prompts_check.py [base_url] flick
       python3 scripts/prompts_check.py [base_url] who   [seed] [steps] [390x664] [reduced] [family]
       python3 scripts/prompts_check.py [base_url] hunt  [seed] [steps] [phones] [family]
       python3 scripts/prompts_check.py [base_url] side
       python3 scripts/prompts_check.py [base_url] iphone
  play   one phone: faces, throws, the button, the last card back, the settings, a reload, the other language.
         Every ten steps the card lies straight, the page is as wide as the phone and the button leads on
  table  the same online: answers, the host's settings, cards of their own, a reload, a phone without signal
         for a moment, somebody gone and back. Every ten steps all of them are on the same card, and the next comes
  fit    every card in both languages, with and without a twist's flag, on a dozen screens and at the sizes the
         big screen lays them, and the ones that name somebody with short names and long: nothing past an edge or
         under the tag, no character left alone on a line. Run it after adding cards or changing how they are printed
         (tv: at the big screen's sizes only; fest: 限定's cards only)
  family the same in 全家模式: 全家版's cards, its little acts, a finger for each card (the host's phone only, online)
  who    谁干的 on one phone, the same hands: handing in, taking back, skipping, pointing, a reload, away to the
         cards and back. Every ten steps the page fits the phone and the button leads on
  hunt   谁干的 on every phone. Every ten steps all of them are at the same place, and it goes on from there
  side   phones on their side, as low as the browser's own bars leave them, one phone and a table of five: at every
         step nothing is under the header or the buttons, nobody has to scroll to their button, and it holds its words
  iphone what only an iPhone does: no sound till something is tapped, and a swipe is no tap (the first one moves nothing
         about); every tap on a button ticks in the hand once (lib/tick.tsx) and does what it did once; and every button
         can be pressed on all of it (a figure's box, taller than the figure, once lay over the way back)
  flick  quick flicks and slow drags on a phone that draws four frames a second, twelve, and as many as it likes:
         every flick throws the card, no slow short drag does (src/lib/trail.ts)
CHROME=/path/to/chrome for a browser other than Playwright's own.
"""
import json, os, random, re, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_argv, sys.argv = sys.argv, [a for a in sys.argv if a.startswith("http") or a.endswith(".py")]
import party_test as P  # noqa: E402
sys.argv = _argv
from party_test import room, until, view  # noqa: E402

ARGS = [a for a in sys.argv[1:] if not a.startswith("http")]
WHAT = ARGS[0] if ARGS else "play"
NUMBERS = [int(a) for a in ARGS[1:] if a.isdigit()]
SEED = NUMBERS[0] if NUMBERS else 1
STEPS = NUMBERS[1] if len(NUMBERS) > 1 else 120
FAMILY = "family" in ARGS
NAMES = ["小明", "Ann", "阿杰", "Steve", "小雨", "Leo", "婷婷", "Alexandra", "大伟", "Mia", "老王", "Kevin", "佳佳", "Olivia", "阿成"]
GAME = P.BASE + "g/never-have-i-ever/play"
rnd = random.Random(SEED)
bad = 0


def wrong(*what):
    global bad
    bad += 1
    print("FAIL", *what, flush=True)


def alone(browser, n, w, h, lang="zh", reduced=False):
    """one phone with `n` people at it, the game open"""
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=True, is_mobile=True, reduced_motion="reduce" if reduced else "no-preference")
    settings = {"lang": lang, "sound": False, "music": False, "family": FAMILY, "customPenalty": "", "players": [{"id": f"p{i}", "name": NAMES[i]} for i in range(n)]}
    ctx.add_init_script("localStorage.setItem('lazysusan.settings.v1',%s);sessionStorage.setItem('changle.entered','1');" % json.dumps(json.dumps(settings)))
    # (as a phone nobody's script drives has it: a browser that says it's driven gets none of the site's hints, and nobody
    # here saw the one that lay over the button. The one about the toolbar, on a phone on its side, is meant to come)
    ctx.add_init_script("Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});localStorage.setItem('changle.hint.toolbar.off','1');")
    ctx.route("**/api/ev", lambda r: r.abort())
    pg = ctx.new_page()
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)[:300]))
    pg.goto(GAME)
    pg.wait_for_selector(".pd-table", timeout=30000)
    pg.wait_for_timeout(900)
    return pg


def bare(pg):
    """nothing lies over the button, or cuts a piece off the three tabs (a hint waits a second and a half before it comes)"""
    pg.wait_for_timeout(2000)
    over = pg.evaluate("""() => {
      const b = document.querySelector('.pd-main'), r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), out = [];
      if (!b.contains(t)) out.push('over the button: ' + (t?.className || t?.tagName));
      const body = document.querySelector('.game-body').getBoundingClientRect(), badge = document.querySelector('.pd-ways em')?.getBoundingClientRect();
      if (badge?.height && (badge.top < body.top || badge.right > body.right)) out.push('新 is cut off');
      return out;
    }""")
    for what in over:
        wrong("on the cover,", what)


STATE = """() => {
  const all = [...document.querySelectorAll('.pd-table .pd-layer')], up = all.find((l) => l.classList.contains('is-up'));
  const kept = JSON.parse(localStorage.getItem('changle.game.prompts') || 'null'), t = kept && kept.data.t;
  const r = up && up.getBoundingClientRect(), d = document.querySelector('.pd-deck').getBoundingClientRect();
  return { cards: all.map((l) => l.className.replace('pd-layer ', '')).join(), x: r && Math.round(r.left + r.width / 2 - d.left - d.width / 2), y: r && Math.round(r.top - d.top), seen: up && +getComputedStyle(up).opacity,
    wide: Math.max(document.scrollingElement.scrollWidth, innerWidth), n: t && t.n, kind: t && t.up.kind, mode: t && t.mode, says: document.querySelector('.pd-main')?.textContent };
}"""


def play(browser):
    w, h = map(int, next((a for a in ARGS if "x" in a and a[0].isdigit()), "390x664").split("x"))
    pg = alone(browser, rnd.choice([2, 2, 3, 5, 8, 12]), w, h, reduced="reduced" in ARGS)
    bare(pg)
    cdp = pg.context.new_cdp_session(pg)

    def touch(kind, x=0, y=0):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if kind == "touchEnd" else [{"x": x, "y": y}]})

    def drag(dx, dy, ms, n):
        box = pg.locator(".pd-layer.is-up").bounding_box()
        if not box:
            return
        x = min(w - 20, max(20, box["x"] + box["width"] * rnd.uniform(0.3, 0.7)))
        y = box["y"] + box["height"] * rnd.uniform(0.25, 0.8)
        touch("touchStart", x, y)
        for i in range(1, n + 1):
            touch("touchMove", x + dx * i / n, y + dy * i / n)
            pg.wait_for_timeout(ms)
        touch("touchEnd")

    def stamps():
        while pg.locator(".stamp-layer").count():
            pg.wait_for_timeout(600)
            try:
                pg.locator(".stamp-layer button").first.click(timeout=3000)
            except Exception:
                pass
            pg.wait_for_timeout(rnd.choice([60, 500]))

    did = []
    for i in range(STEPS):
        stamps()
        a = rnd.choices(["throw", "flick", "half", "tap", "main", "undo", "count", "card", "settings", "reload", "language"], [4, 4, 2, 12, 5, 3, 0.8, 1, 1.6, 0.35, 0.35])[0]
        did.append(a)
        try:
            if a == "throw":
                drag(rnd.choice([-1, 1]) * 190, rnd.randint(-40, 40), 8, 8)
            elif a == "flick":
                drag(rnd.choice([-1, 1]) * 70, rnd.randint(-30, 10), 4, 4)
            elif a == "half":
                drag(rnd.choice([-1, 1]) * 50, 10, 20, 5)
            elif a == "tap":
                faces = pg.locator(".pd-one:not([aria-disabled])")
                if faces.count():
                    faces.nth(rnd.randrange(faces.count())).tap(timeout=1500)
            elif a in ("main", "card", "language"):
                pg.locator({"main": ".pd-main", "card": ".pd-layer.is-up", "language": ".ui-lang"}[a]).first.tap(timeout=1500)
            elif a == "undo" and pg.locator(".pd-undo:not([disabled])").count():
                pg.locator(".pd-undo").first.tap(timeout=1500)
            elif a == "count" and pg.locator(".pd-aside:not(.is-away) button:has(img)").count():
                pg.locator(".pd-aside button").tap(timeout=1500)
                pg.wait_for_timeout(rnd.choice([200, 3000]))
                if pg.locator(".pd-count").count():
                    pg.locator(".pd-count").tap(timeout=1500)
            elif a == "settings":
                pg.locator(".game-setup").tap(timeout=1500)
                pg.wait_for_timeout(500)
                for _ in range(rnd.choice([1, 1, 2, 3])):
                    f = pg.locator(".game-setup-body").locator(".set-way:nth-child(-n+2), .seg button:not([disabled]), .pd-pick:not([disabled]):not(.is-write), .ui-switch:not([disabled])")
                    if not f.count():
                        break
                    k = rnd.randrange(f.count())
                    did[-1] += ":" + f.nth(k).text_content().strip()[:8]
                    f.nth(k).tap(timeout=1500)
                    pg.wait_for_timeout(rnd.choice([30, 250]))
                if pg.locator(".game-setup-done").count():
                    pg.locator(".game-setup-done button").click(timeout=2500)
                pg.wait_for_timeout(450)
            elif a == "reload":
                pg.wait_for_timeout(300)
                pg.reload()
                pg.wait_for_selector(".game-resume .game-actions button, .pd-table", timeout=30000)
                pg.wait_for_timeout(300)
                r = pg.locator(".game-resume .game-actions button")
                if r.count():
                    r.nth(min(rnd.choice([0, 1, 1, 1]), r.count() - 1)).click()
                pg.wait_for_selector(".pd-table", timeout=5000)
                pg.wait_for_timeout(300)
        except Exception as e:
            # (the whole screen says who drinks, or the count is on: a hand that comes late meets that instead)
            if not any(x in str(e) for x in ("stamp-layer", "pd-count")):
                print("    ", i, did[-1], str(e).splitlines()[0][:90])
        pg.wait_for_timeout(rnd.choice([0, 20, 60, 150, 400, 900]))
        if i % 10 == 9:
            pg.wait_for_timeout(1300)
            stamps()
            pg.wait_for_timeout(1400)
            if pg.locator(".stamp-layer").count():
                continue
            s = pg.evaluate(STATE)
            pg.locator(".pd-main").tap(timeout=2000)
            for ms in (700, 900, 0):
                pg.wait_for_timeout(ms)
                stamps()
            t = pg.evaluate(STATE)
            if s["cards"] != "is-next,is-up" or abs(s["x"]) > 3 or abs(s["y"]) > 8 or s["seen"] < 0.99:
                wrong("the card doesn't lie straight", s, did[-12:])
            if s["wide"] != w:
                wrong("the page is wider than the phone", s, did[-12:])
            if all(s[k] == t[k] for k in ("n", "kind", "says")):
                wrong("the button leads nowhere", s, did[-12:])
    if pg._errs:
        wrong("page errors", pg._errs[:3])
    print(f"one phone, seed {SEED}, {STEPS} steps, {w}x{h}: card {pg.evaluate(STATE)['n']}, {bad} wrong")


def table(browser):
    many = NUMBERS[2] if len(NUMBERS) > 2 else 3
    host, guests, code = P.seat_table(browser, NAMES[:many])
    if FAMILY:
        host.add_init_script("{ const k = 'lazysusan.settings.v1'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), family: true })); }")
        host.reload()
        until(lambda: room(host))
        host.wait_for_timeout(800)
    everyone, away, did = [host] + guests, {}, []
    P.start_game(host, everyone, "prompts")

    def tap(what):
        try:
            what.first.tap(timeout=1200)
        except Exception:
            pass

    def here():
        return [g for g in everyone if g not in away]

    def back(all_of_them=False, step=0):
        for g, (url, when) in list(away.items()):
            if all_of_them or step >= when:
                g.goto(url, wait_until="load")
                until(lambda: view(g))
                del away[g]

    def drive():
        """to the next card the way people would find it; False when 45 seconds aren't enough"""
        was, end = view(host)["n"], time.time() + 45
        while time.time() < end:
            P.clear_stamps(here(), wait=False)
            v = view(host)
            if v["n"] != was and v["phase"] == "answer":
                return True
            for g in here():
                if v["phase"] != "answer":
                    f = g.locator(".pdn-foot .btn:not([disabled])")
                    if f.count():
                        tap(f)
                        break
                elif g.locator(".pdn-answer:not([disabled])").count():
                    tap(g.locator(".pdn-answer:not([disabled])"))
                elif v["mode"] == "likely" and g.locator(".pd-one:not([aria-disabled])").count():
                    tap(g.locator(".pd-one:not([aria-disabled])"))
            if view(host)["phase"] == "answer":
                tap(host.get_by_role("button", name="直接开")) if host.get_by_role("button", name="直接开").count() else None
            host.wait_for_timeout(350)
        return False

    for i in range(STEPS):
        P.clear_stamps(here(), wait=False)
        g, v = rnd.choice(here()), view(host)
        a = rnd.choices(["act", "settings", "own", "reload", "offline", "leave"], [20, 1.4, 0.8, 0.7, 0.6, 0.35])[0]
        did.append(f"{a} {g._name} {v['phase']}")
        try:
            if a == "act":
                x = g.locator(".pdn-foot .btn:not([disabled])") if v["phase"] != "answer" else g.locator(".pdn-answer") if v["mode"] == "never" else g.locator(".pd-one:not([aria-disabled])")
                if x.count():
                    tap(x.nth(rnd.randrange(x.count())))
            elif a == "settings":
                host.locator(".game-setup").first.tap(timeout=1500)
                host.wait_for_timeout(450)
                for _ in range(rnd.choice([1, 2, 3])):
                    f = host.locator("dialog[open]").locator(".set-way:nth-child(-n+2), .seg button:not([disabled]), .pd-pick:not([disabled]):not(.is-write), .ui-switch:not([disabled])")
                    if f.count():
                        tap(f.nth(rnd.randrange(f.count())))
                        host.wait_for_timeout(rnd.choice([60, 300]))
                tap(host.locator("dialog[open]").get_by_role("button", name="好了", exact=True))
            elif a == "own" and g.locator('.pdn-pen[aria-label="自己出题"]').count():
                tap(g.locator(".pdn-pen"))
                g.wait_for_timeout(500)
                g.locator("dialog[open] .po-pen").tap(timeout=1500)
                g.locator("dialog[open] .po-pen").fill(rnd.choice(["在厕所睡着过", "把盐当成糖", "坐过站还假装没事"]) + str(rnd.randrange(99)), timeout=1500)
                tap(g.locator("dialog[open]:has(.po) .ui-button-primary"))
                g.wait_for_timeout(400)
                g.keyboard.press("Escape")
            elif a == "reload":
                g.reload()
                until(lambda: view(g))
            elif a == "offline":
                g.context.set_offline(True)
                g.wait_for_timeout(rnd.choice([400, 2500]))
                g.context.set_offline(False)
                until(lambda: view(g))
            elif a == "leave" and g is not host and len(here()) > 2:
                away[g] = (g.url, i + rnd.randrange(3, 12))
                g.goto("about:blank")
        except Exception as e:
            did.append("     " + str(e).splitlines()[0][:80])
        back(step=i)
        host.wait_for_timeout(rnd.choice([0, 30, 120, 500]))
        if i % 10 == 9:
            back(all_of_them=True)
            for g in everyone:
                if g.locator("dialog[open]").count():
                    g.keyboard.press("Escape")
                    g.wait_for_timeout(250)
            went = drive()
            host.wait_for_timeout(900)
            seen = [tuple((view(g) or {}).get(k) for k in ("n", "phase", "mode")) for g in everyone]
            if not went:
                wrong("no next card in 45 seconds", seen, did[-20:])
            if len(set(seen)) != 1:
                wrong("not all on the same card", seen, did[-20:])
            sizes = [g.evaluate("Math.max(document.scrollingElement.scrollWidth, innerWidth)") for g in everyone]
            if set(sizes) != {390}:
                wrong("a page is wider than its phone", sizes, did[-20:])
    errs = [(g._name, e[:200]) for g in everyone for e in g._errs if not re.search("WebSocket|ERR_|Failed to load|(local|session)Storage' property|vibrate", e)]  # (the blank page of somebody who left has no storage)
    if errs:
        wrong("page errors", errs[:3])
    if FAMILY and not view(host)["family"]:
        wrong("not a family table", view(host)["packs"])
    print(f"table {code}, seed {SEED}, {STEPS} steps, {many} phones: card {view(host)['n']}, {bad} wrong")


# every card, drawn by the game's own component in the deck that's on the screen
MEASURE = """async ({ lang, names, family, fest, size, only }) => {
  // (the page's own copies: Vite gives a file that changed since it started another address)
  const loaded = performance.getEntriesByType('resource').map((r) => r.name), at = (path) => loaded.find((n) => n.split('?')[0].endsWith(path)) ?? path;
  const [react, client, card, whoCard, data, store] = await Promise.all(['/deps/react.js', '/deps/react-dom_client.js', '/src/games/PromptCard.tsx', '/src/games/WhoCard.tsx', '/src/data/prompts.ts', '/src/store.tsx'].map((x) => import(at(x))));
  const h = (react.default ?? react).createElement, { createRoot } = client.default ?? client;
  if (size) document.querySelector('.pd-deck').style.cssText = `flex: none; width: ${size[0]}px; height: ${size[1]}px; min-height: 0`;
  const layer = document.querySelector('.pd-layer.is-up'), deck = document.querySelector('.pd-deck').getBoundingClientRect();
  layer.style.transform = 'none';
  const host = document.createElement('div');
  host.style.cssText = 'display:contents';
  layer.replaceChildren(host);
  const root = createRoot(host), out = [];
  const turn = new MessageChannel(), later = () => new Promise((r) => ((turn.port1.onmessage = r), turn.port2.postMessage(0)));
  let n = 0, room = 1e9;
  const packs = family ? data.FAMILY_ALL : data.CATS.map((x) => x.id), all = [];
  for (const mode of only === 'acts' ? [] : ['never', 'likely'])
    for (const c of data.CARDS[mode]) {
      if (c.off || (fest && !c.season) || !packs.includes(data.catAt(c, packs))) continue;
      const who = c.zh.includes('{who}');
      for (const name of who ? names : [''])
        for (const twist of who || family || only === 'hands' ? [null] : [null, mode === 'never' ? 'one' : lang === 'en' ? 'last' : 'eyes']) all.push([c, name, twist, h(card.PromptCard, { mode, card: { zh: c.zh, en: c.en, cat: data.catAt(c, packs), season: c.season }, lang, name, twist })]);
    }
  // 谁干的: the same cards read out with somebody standing on them, and the longest anyone can write
  const deed = (c) => all.push([c, '', 'who', h(whoCard.WhoCard, { card: { zh: c.zh, en: c.en, cat: 'life', season: c.season }, lang, tag: lang === 'zh' ? '匿名 · 15 / 15' : 'Anonymous · 15 of 15' })]);
  if (only !== 'acts') {
    for (const c of data.CARDS.never) if (!c.off && (!fest || c.season) && packs.includes(data.catAt(c, packs)) && !c.zh.includes('{who}')) deed(c);
    const long = lang === 'zh' ? '趁大家都睡着的时候偷偷把冰箱里最后一块蛋糕吃掉了，第二天还跟着一起找是谁吃的呢' : "told my mom I was at the library for three whole years and never set foot in it";
    deed({ zh: long, en: long });
  }
  if (family && !fest && only !== 'hands') for (const c of data.SHOWS) for (const name of [...names, '外婆、小表妹和 Alexandra']) all.push([c, name, null, h(card.ShowCard, { lang, who: name, act: c })]);
  for (const [c, name, twist, drawn] of all) {
    root.render(h(store.StoreProvider, null, h('div', { style: { display: 'contents' }, 'data-n': n }, drawn)));
    for (let k = 0; host.firstElementChild?.dataset.n !== String(n); k++) {
      if (k > 5000) throw new Error('the card was never drawn');
      await later();
    }
    const $ = (s) => layer.querySelector(s), box = (e) => e && e.getClientRects().length ? e.getBoundingClientRect() : null;
    const text = $('.pd-text'), tag = box($('.pd-cat')), flag = box($('.pd-twist')), first = flag ?? box($('.pd-lead')) ?? box(text);
    // what's written in each row
    const rows = [], walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    for (let t; (t = walk.nextNode()); )
      for (let i = 0; i < t.data.length; i++) {
        const r = document.createRange();
        r.setStart(t, i);
        r.setEnd(t, i + 1);
        const b = r.getBoundingClientRect(), y = (b.top + b.bottom) / 2;
        if (!b.width) continue;
        const row = rows.find((x) => Math.abs(x.y - y) < b.height / 2);
        row ? ((row.s += t.data[i]), (row.right = Math.max(row.right, b.right))) : rows.push({ y, s: t.data[i], right: b.right });
      }
    const above = first.top - (tag && !(flag && flag.left >= tag.right) ? tag.bottom : deck.top + 6);
    const right = deck.right - Math.max(...rows.map((r) => r.right));
    const lonely = rows.length > 1 && rows.some((r) => r.s.replace(/[\\s，。、“”？！…’']/g, '').length < 2);
    n++;
    room = Math.min(room, above);
    if (above < 0 || right < 6 || lonely) out.push([(lang === 'zh' ? c.zh : c.en).replace('{who}', name), twist ?? '', `above ${Math.round(above)}, right ${Math.round(right)}`, rows.map((r) => r.s)]);
  }
  return { deck: [Math.round(deck.width), Math.round(deck.height)], n, room: Math.round(room), out };
}"""


def fit(browser):
    screens = [(390, 664, 6), (390, 664, 8), (390, 664, 12), (390, 664, 15), (390, 753, 5), (375, 548, 6), (375, 548, 15), (360, 600, 5), (320, 568, 6), (402, 714, 6), (430, 800, 4), (844, 390, 6), (667, 375, 12), (820, 1180, 6)]
    # (online/games/TvPrompts.tsx: a card to answer, one turned over, beside the votes; with everyone's hands under it; an act)
    hands = [(1600, 900, [920, 400, "hands"]), (1600, 900, [860, 370, "hands"])]
    big = hands + ([(1600, 900, [960, 560, "acts"])] if FAMILY else [(1600, 900, size) for size in ([1240, 570], [860, 380], [760, 500])])
    screens = big if "tv" in ARGS else screens + big
    only = [tuple(map(int, a.split("x"))) for a in ARGS[1:] if re.fullmatch(r"\d+x\d+", a)]
    if only:
        screens = [x for x in screens if x[:2] in only]
    for w, h, n in screens:
        for lang in ("zh", "en"):
            size = n if isinstance(n, list) else None
            pg = alone(browser, 4 if size else n, w, h, lang)
            if not size:
                bare(pg)
            # (with a card up: the three ways over the cover are gone, and the card has their room)
            pg.locator(".pd-main").tap()
            pg.wait_for_timeout(900)
            r = pg.evaluate(MEASURE, {"lang": lang, "family": FAMILY, "fest": "fest" in ARGS, "size": size, "only": size[2] if size and len(size) > 2 else None, "names": ["Li", "阿杰", "Alexandra", "🐯虎妞", "STEVE WINWOOD", "温哥华最能喝的那个小王子"]})
            print(f"{'the big screen' if size else f'{w}x{h}, {n} people'}, {lang}: a card is {r['deck'][0]}x{r['deck'][1]}, {r['n']} looks, {r['room']}px to spare, {len(r['out'])} wrong", flush=True)
            for x in r["out"][:4]:
                wrong(*x)
            pg.context.close()


WHO = """() => {
  const kept = JSON.parse(localStorage.getItem('changle.game.prompts') || 'null'), w = kept && kept.data.who, main = document.querySelector('.pd-main');
  return { ways: document.querySelectorAll('.pd-ways').length, phase: w ? w.phase : 'cover', turn: w ? w.turn : 0, n: w ? w.n : 0, pile: w ? w.pile.length : 0, pointed: w ? w.pointed.length : 0, told: w && w.told && w.told.how,
    cards: document.querySelectorAll('.pd-table .pd-layer').length, wide: Math.max(document.scrollingElement.scrollWidth, innerWidth), tall: document.scrollingElement.scrollHeight - innerHeight, says: main && main.textContent, off: main && main.disabled };
}"""


def who(browser):
    w, h = map(int, next((a for a in ARGS if "x" in a and a[0].isdigit()), "390x664").split("x"))
    n = rnd.choice([3, 3, 4, 6, 9, 15])
    pg = alone(browser, n, w, h, reduced="reduced" in ARGS)
    bare(pg)
    pg.locator(".pd-ways button").last.tap()
    pg.wait_for_timeout(900)
    cdp = pg.context.new_cdp_session(pg)
    did, rounds = [], 0

    def throw(dx, ms, k):
        box = pg.locator(".pd-layer.is-up").bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.7
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, k + 1):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / k, "y": y}]})
            pg.wait_for_timeout(ms)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    def shut():
        if pg.locator(".game-setup-done button").count():
            pg.locator(".game-setup-done button").click(timeout=2500)
            pg.wait_for_timeout(450)
        while pg.locator("dialog[open]").count():
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(450)

    for i in range(STEPS):
        s = pg.evaluate(WHO)
        a = rnd.choices(["main", "aside", "face", "throw", "back", "own", "count", "settings", "away", "reload", "language"], [16, 3, 9, 5, 1, 0.8, 0.5, 0.7, 0.4, 0.4, 0.3])[0]
        did.append(f"{a} {s['phase']}")
        try:
            if a in ("main", "language"):
                pg.locator({"main": ".pd-main:not([disabled])", "language": ".ui-lang"}[a]).first.tap(timeout=1200)
            elif a == "aside" and pg.locator(".game-actions .btn").count() > 1 and s["phase"] != "guess":
                pg.locator(".game-actions .btn").first.tap(timeout=1200)
            elif a == "face" and pg.locator(".pd-one:not([aria-disabled])").count():
                f = pg.locator(".pd-one:not([aria-disabled])")
                f.nth(rnd.randrange(f.count())).tap(timeout=1200)
            elif a == "throw" and s["phase"] == "pick":
                throw(rnd.choice([-190, -80, 50, 80, 190]), rnd.choice([5, 14]), 6)
            elif a == "back" and s["phase"] in ("pass", "middle") and pg.locator(".wd-write").count():
                pg.locator(".wd-write").tap(timeout=1200)
            elif a == "own" and s["phase"] == "pick":
                pg.locator(".wd-write").tap(timeout=1200)
                pg.wait_for_timeout(500)
                if rnd.random() < 0.7:
                    pg.locator(".po-pen").tap(timeout=1200)
                    pg.locator(".po-pen").fill(rnd.choice(["在厕所睡着过", "把盐当成糖", "坐过站还假装没事", "told my mom I was at the library for three whole years and never set foot in it"]))
                    pg.locator("dialog[open]:has(.po) .ui-button-primary").tap(timeout=1200)
                pg.wait_for_timeout(500)
                shut()
            elif a == "count" and s["phase"] == "guess":
                pg.locator(".wd-count").tap(timeout=1200)
                pg.wait_for_timeout(rnd.choice([200, 3000]))
                if pg.locator(".pd-count").count():
                    pg.locator(".pd-count").tap(timeout=1200)
            elif a == "settings":
                pg.locator(".game-setup").tap(timeout=1200)
                pg.wait_for_timeout(500)
                f = pg.locator(".game-setup-body .pd-pick:not([disabled])")
                f.nth(rnd.randrange(f.count())).tap(timeout=1200)
                pg.wait_for_timeout(200)
                shut()
            elif a == "away":
                # to the cards and back: what's been handed in is still there
                was = pg.evaluate(WHO)
                pg.locator(".game-setup").tap(timeout=1200)
                pg.wait_for_timeout(500)
                pg.locator(".set-way").nth(rnd.randrange(2)).tap(timeout=1200)
                pg.wait_for_timeout(900)
                pg.locator(".game-setup").tap(timeout=1200)
                pg.wait_for_timeout(500)
                pg.locator(".set-way").nth(2).tap(timeout=1200)
                pg.wait_for_timeout(900)
                now = pg.evaluate(WHO)
                if (was["n"], was["pile"]) != (now["n"], now["pile"]):
                    wrong("away and back, and something is gone", was, now, did[-12:])
            elif a == "reload":
                pg.wait_for_timeout(300)
                pg.reload()
                pg.wait_for_selector(".game-resume .game-actions button, .pd-table", timeout=30000)
                pg.wait_for_timeout(300)
                r = pg.locator(".game-resume .game-actions button")
                if r.count():
                    r.last.click()
                pg.wait_for_selector(".pd-table", timeout=5000)
                pg.wait_for_timeout(300)
        except Exception as e:
            if "pd-count" not in str(e):
                print("    ", i, did[-1], str(e).splitlines()[0][:90])
        pg.wait_for_timeout(rnd.choice([0, 20, 60, 150, 400, 900]))
        if i % 10 == 9:
            shut()
            pg.wait_for_timeout(2700)
            s = pg.evaluate(WHO)
            if s["cards"] != (2 if s["phase"] == "pick" else 1):
                wrong("not one card on the table", s, did[-12:])
            if s["wide"] != w or s["tall"] > 1:
                wrong("the page doesn't fit the phone", s, did[-12:])
            # (a few places further each time, or it never gets to the end of a round)
            for _ in range(4):
                s = pg.evaluate(WHO)
                if s["phase"] == "guess" and not s["pointed"]:
                    pg.locator(".pd-one:not([aria-disabled])").nth(rnd.randrange(n)).tap(timeout=1500)
                    pg.wait_for_timeout(200)
                    s = pg.evaluate(WHO)
                if s["off"]:
                    wrong("the button is off", s, did[-12:])
                    break
                pg.wait_for_timeout(400)
                pg.locator(".pd-main").tap(timeout=2000)
                pg.wait_for_timeout(2600 if s["phase"] == "guess" else 900)
                t = pg.evaluate(WHO)
                if all(s[k] == t[k] for k in ("phase", "turn", "n", "pile", "told", "says")):
                    wrong("the button leads nowhere", s, did[-12:])
                    break
                rounds += t["phase"] == "over"
    if pg._errs:
        wrong("page errors", pg._errs[:3])
    print(f"谁干的 on one phone, seed {SEED}, {STEPS} steps, {n} people, {w}x{h}: {rounds} rounds seen to the end, at {pg.evaluate(WHO)['phase']}, {bad} wrong")


def hunt(browser):
    many = NUMBERS[2] if len(NUMBERS) > 2 else 4
    host, guests, code = P.seat_table(browser, NAMES[:many])
    if FAMILY:
        host.add_init_script("{ const k = 'lazysusan.settings.v1'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), family: true })); }")
        host.reload()
        until(lambda: room(host))
        host.wait_for_timeout(800)
    everyone, away, did, rounds = [host] + guests, {}, [], 0
    P.start_game(host, everyone, "prompts")
    host.locator(".game-setup").first.tap()
    host.wait_for_timeout(500)
    host.locator(".set-way").nth(2).tap()
    until(lambda: view(host).get("hunt"))
    host.locator("dialog[open]").get_by_role("button", name="好了", exact=True).tap()
    host.wait_for_timeout(600)
    at = lambda g: (view(g) or {}).get("hunt") or {}
    here = lambda: [g for g in everyone if g not in away]

    def tap(what):
        try:
            what.first.tap(timeout=1200)
        except Exception:
            pass

    def back(all_of_them=False, step=0):
        for g, (url, when) in list(away.items()):
            if all_of_them or step >= when:
                g.goto(url, wait_until="load")
                until(lambda: view(g))
                del away[g]

    def drive():
        """one place further, the way people would find it; False when 45 seconds aren't enough"""
        was, end = (at(host).get("phase"), at(host).get("n")), time.time() + 45
        while time.time() < end:
            P.clear_stamps(here(), wait=False)
            now = (at(host).get("phase"), at(host).get("n"))
            if now != was:
                return True
            for g in here():
                if now[0] == "hand" and not at(g).get("given"):
                    tap(g.locator(".pdn-answer.nw-give"))
                elif now[0] == "hand" and g.locator(".wd-ask.is-more > .pd-undo").count():
                    tap(g.locator(".wd-ask.is-more > .pd-undo"))
                elif now[0] == "guess" and not at(g).get("pick"):
                    tap(g.locator(".pd-one:not([aria-disabled])").nth(rnd.randrange(many)))
                elif now[0] != "guess":
                    tap(g.locator(".pdn-foot .btn-primary, .pdn-foot .btn", has_text=re.compile("念第一件|不等了|下一件|看结案|再来一轮")))
            host.wait_for_timeout(350)
        return False

    for i in range(STEPS):
        P.clear_stamps(here(), wait=False)
        g = rnd.choice(here())
        phase = at(g).get("phase")
        a = rnd.choices(["act", "back", "own", "settings", "away", "reload", "offline", "leave"], [20, 1.5, 1, 0.6, 0.35, 0.8, 0.6, 0.35])[0]
        did.append(f"{a} {g._name} {phase}")
        try:
            if a == "act":
                x = g.locator(".pd-one:not([aria-disabled])") if phase == "guess" else g.locator(".pdn-answer, .pdn-foot .btn:not([disabled]), .wd-cold button")
                if x.count():
                    x.nth(rnd.randrange(x.count())).tap(timeout=1200)
            elif a in ("back", "own") and g.locator(".wd-write").count():
                undo = "撤回" in g.locator(".wd-write").inner_text()
                if a == "back" and undo:
                    tap(g.locator(".wd-write"))
                elif a == "own" and not undo:
                    tap(g.locator(".wd-write"))
                    g.wait_for_timeout(500)
                    g.locator("dialog[open] .po-pen").tap(timeout=1500)
                    g.locator("dialog[open] .po-pen").fill(rnd.choice(["在厕所睡着过", "把盐当成糖", "坐过站还假装没事"]) + str(rnd.randrange(99)), timeout=1500)
                    tap(g.locator("dialog[open]:has(.po) .ui-button-primary"))
                    g.wait_for_timeout(400)
                    g.keyboard.press("Escape")
            elif a == "settings":
                host.locator(".game-setup").first.tap(timeout=1500)
                host.wait_for_timeout(450)
                f = host.locator("dialog[open] .pd-pick:not([disabled])")
                tap(f.nth(rnd.randrange(f.count())))
                host.wait_for_timeout(200)
                tap(host.locator("dialog[open]").get_by_role("button", name="好了", exact=True))
            elif a == "away":
                # the host tries another way to play for a card, and comes back to it
                host.locator(".game-setup").first.tap(timeout=1500)
                host.wait_for_timeout(450)
                tap(host.locator(".set-way").nth(rnd.randrange(2)))
                until(lambda: not at(host))
                host.wait_for_timeout(rnd.choice([100, 900]))
                tap(host.locator(".set-way").nth(2))
                until(lambda: at(host))
                tap(host.locator("dialog[open]").get_by_role("button", name="好了", exact=True))
            elif a == "reload":
                g.reload()
                until(lambda: view(g))
            elif a == "offline":
                g.context.set_offline(True)
                g.wait_for_timeout(rnd.choice([400, 2500]))
                g.context.set_offline(False)
                until(lambda: view(g))
            elif a == "leave" and g is not host and len(here()) > 3:
                away[g] = (g.url, i + rnd.randrange(3, 12))
                g.goto("about:blank")
        except Exception as e:
            did.append("     " + str(e).splitlines()[0][:80])
        back(step=i)
        host.wait_for_timeout(rnd.choice([0, 30, 120, 500]))
        if i % 10 == 9:
            back(all_of_them=True)
            for g in everyone:
                if g.locator("dialog[open]").count():
                    g.keyboard.press("Escape")
                    g.wait_for_timeout(250)
            # (a few places further each time, or it never gets to the end of a round)
            went = True
            for _ in range(4):
                went = went and drive()
                rounds += at(host).get("phase") == "over"
            host.wait_for_timeout(900)
            seen = [(at(g).get("phase"), at(g).get("n"), at(g).get("left"), len(at(g).get("gave", []))) for g in everyone]
            if not went:
                wrong("it stands still for 45 seconds", seen, did[-20:])
            if len(set(seen)) != 1:
                wrong("not all at the same place", seen, did[-20:])
            sizes = [g.evaluate("Math.max(document.scrollingElement.scrollWidth, innerWidth)") for g in everyone]
            if set(sizes) != {390}:
                wrong("a page is wider than its phone", sizes, did[-20:])
            # nobody points at themself, and their own face says so (a tap on it did nothing, and an iPhone ticked)
            if any(g.locator(".pd-one.is-me:not([aria-disabled])").count() for g in everyone):
                wrong("somebody's own face can be tapped", seen, did[-20:])
            # nobody's phone is told whose it is before it's out
            v = at(host).get("verdict")
            if at(host).get("phase") == "guess" and v or v and v["how"] == "cold" and v["by"]:
                wrong("the phones know who did it", v)
    errs = [(g._name, e[:200]) for g in everyone for e in g._errs if not re.search("WebSocket|ERR_|Failed to load|(local|session)Storage' property|vibrate", e)]
    if errs:
        wrong("page errors", errs[:3])
    print(f"谁干的 at table {code}, seed {SEED}, {STEPS} steps, {many} phones: {rounds} rounds seen to the end, {bad} wrong")


SIDE = """() => {
  const out = [], body = document.querySelector('.game-body'), q = body.getBoundingClientRect(), says = (e) => e.textContent.trim() || e.getAttribute('aria-label');
  if (body.scrollHeight > body.clientHeight) out.push(`the column is ${body.scrollHeight - body.clientHeight}px too tall`);
  for (const e of document.querySelectorAll('.pd-ways button, .pd-ways em, .pd-one-name, .pdn-top button, .pdn-foot button')) {
    const r = e.getBoundingClientRect();
    if (r.height && (r.top < q.top - 0.5 || r.bottom > q.bottom + 0.5)) out.push(`${says(e)} is cut off (${Math.round(r.top)} to ${Math.round(r.bottom)}, of ${Math.round(q.top)} to ${Math.round(q.bottom)})`);
  }
  for (const e of document.querySelectorAll('.game-foot .btn, .pd-ways button, .react-btn')) {
    const r = e.getBoundingClientRect(), seen = [...e.childNodes].filter((k) => k.nodeType === 3 ? k.textContent.trim() : k.className !== 'pd-main-who' && !['none', 'absolute'].includes(getComputedStyle(k)[getComputedStyle(k).display === 'none' ? 'display' : 'position']));
    if (!r.height || e.closest('.is-away') || !seen.length) continue;
    const words = document.createRange();
    words.setStartBefore(seen[0]);
    words.setEndAfter(seen.at(-1));
    const t = words.getBoundingClientRect();
    if (t.left < r.left + 3 || t.right > r.right - 3 || (e.matches('.btn') && t.height > 40 && !/^(我是|I'm) /.test(says(e)))) out.push(`${says(e)} fills its button`);
  }
  const dock = document.querySelector('.react-dock')?.getBoundingClientRect(), deck = document.querySelector('.pd-deck').getBoundingClientRect();
  if (dock && dock.left < deck.right && dock.top < deck.bottom + 8) out.push('the reactions lie on the card');
  return out;
}"""


def notch(pg, wide):
    """an iPhone on its side: the notch takes this much on both sides, the home bar 21 at the bottom"""
    pg.context.new_cdp_session(pg).send("Emulation.setSafeAreaInsetsOverride", {"insets": {"left": wide, "right": wide, "bottom": 21} if wide else {}})


def side(browser):
    # (an Android phone with the address bar there, an iPhone SE and an iPhone 16 in Safari, the 16 from its home screen)
    low = [(780, 280, 0), (667, 331, 0), (852, 343, 59), (852, 393, 59)]
    for lang in ("zh", "en"):
        for w, h, wide in low:
            for n in (5, 12):
                pg = alone(browser, n, w, h, lang, reduced=True)
                notch(pg, wide)
                main = pg.locator(".pd-main")

                def look(step):
                    pg.wait_for_timeout(500)
                    for x in pg.evaluate(SIDE):
                        wrong(f"{w}x{h}, {lang}, {n} people, {step}:", x)

                look("the cover")
                main.tap()
                look("a card")
                pg.locator(".pd-one:not([aria-disabled])").first.tap()
                look("a face tapped")
                pg.evaluate("localStorage.removeItem('changle.game.prompts')")
                pg.reload()
                pg.wait_for_selector(".pd-ways")
                pg.locator(".pd-ways button").last.tap()
                look("谁干的")
                for _ in range(n * 2 + 6):
                    at = pg.evaluate(WHO)
                    if at["phase"] == "guess":
                        break
                    look(at["phase"])
                    main.tap()
                look("guess")
                pg.locator(".pd-one:not([aria-disabled])").first.tap()
                main.tap()
                pg.wait_for_timeout(2600)
                look("told")
                pg.context.close()
        print(f"one phone on its side, {lang}: {bad} wrong", flush=True)
    host, guests, code = P.seat_table(browser, NAMES[:5])
    everyone = [host] + guests
    P.start_game(host, everyone, "prompts")

    def look(step):
        for who, g in (("the host", host), ("a guest", guests[0])):
            for w, h, wide in low:
                notch(g, wide)
                g.set_viewport_size({"width": w, "height": h})
                g.wait_for_timeout(300)
                for x in g.evaluate(SIDE):
                    wrong(f"at a table, {who}, {w}x{h}, {step}:", x)
            notch(g, 0)
            g.set_viewport_size({"width": 390, "height": 664})
            g.wait_for_timeout(200)

    look("the cover")
    host.locator(".pdn-foot .btn").first.tap()
    until(lambda: view(host)["phase"] == "answer")
    look("answer")
    host.locator(".game-setup").first.tap()
    host.wait_for_timeout(500)
    host.locator(".set-way").nth(2).tap()
    until(lambda: view(host).get("hunt"))
    host.locator("dialog[open]").get_by_role("button", name="好了", exact=True).tap()
    host.wait_for_timeout(600)
    look("hand one in")
    for g in everyone:
        g.locator(".nw-give").tap()
    host.wait_for_timeout(1500)
    look("all in")
    host.locator(".pdn-foot .btn-primary").last.tap()
    until(lambda: view(host)["hunt"]["phase"] == "guess")
    host.wait_for_timeout(900)
    look("guess")
    for g in everyone:
        g.locator(".pd-one:not([aria-disabled])").first.tap()
    host.wait_for_timeout(4500)
    P.clear_stamps(everyone, wait=False)
    look("told")
    print(f"a table of five on its side: {bad} wrong")


IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1"
# (Safari's own rule for sound, the switch it ticks with, and how often one has been flipped)
SAFARI = """(() => {
  let tapped = false;
  addEventListener("click", () => void (tapped = true), true);
  const c = BaseAudioContext.prototype, its = (k) => Object.getOwnPropertyDescriptor(c, k).get, [state, time] = [its("state"), its("currentTime")], { resume } = AudioContext.prototype;
  const may = (x) => tapped || x instanceof OfflineAudioContext;
  Object.defineProperty(c, "state", { configurable: true, get() { return may(this) ? state.call(this) : "suspended"; } });
  Object.defineProperty(c, "currentTime", { configurable: true, get() { return may(this) ? time.call(this) : 0; } });
  AudioContext.prototype.resume = function () { return tapped ? resume.call(this) : new Promise(() => {}); };
  Object.defineProperty(HTMLInputElement.prototype, "switch", { value: false, writable: true, configurable: true });
  window.ticks = 0;
  addEventListener("change", (e) => e.target.matches("input[switch]") && (window.ticks += 1), true);
})()"""
# (what's wrong with the buttons there are: one that doesn't tick all over, or that something nobody sees lies over. A figure's
# box is taller than the figure: whoever stood on tiptoe took half the way back for themselves, till 2026-12-24)
BUTTONS = """() => [...document.querySelectorAll('.pd-table button, .game-actions button')].flatMap((b) => {
  if (!b.offsetWidth || b.disabled || b.ariaDisabled === 'true' || b.ariaPressed === 'true' || b.closest('[inert]')) return [];
  const says = b.textContent.trim() || b.ariaLabel, r = b.getBoundingClientRect(), q = b.querySelector(':scope > label')?.getBoundingClientRect(), out = [];
  if (!q || Math.abs(q.width - r.width) > 4 || Math.abs(q.height - r.height) > 4) out.push(says + " doesn't tick all over");
  const round = Math.min(parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0, r.height / 2, r.width / 2);
  let all = 0, free = 0;
  for (let x = 2; x < r.width; x += Math.max(3, r.width / 24)) for (let y = 2; y < r.height; y += Math.max(3, r.height / 14)) {
    const cx = Math.max(round - x, 0, x - r.width + round), cy = Math.max(round - y, 0, y - r.height + round);
    if (cx && cy && Math.hypot(cx, cy) > round - 1) continue;
    all += 1;
    free += b.contains(document.elementFromPoint(r.left + x, r.top + y));
  }
  if (free < all * (b.classList.contains('pd-one') ? 0.7 : 0.97)) out.push(`${says} can be pressed on ${Math.round((100 * free) / all)}% of it only`);
  return out;
})"""


def iphone(browser):
    def become(pg):
        """from its next page on, this phone is an iPhone"""
        pg.context.new_cdp_session(pg).send("Emulation.setUserAgentOverride", {"userAgent": IPHONE})
        pg.context.add_init_script(SAFARI)

    def tap(pg, what, sel, nth=0, wait=900):
        was = pg.evaluate("ticks")
        pg.locator(sel).nth(nth).tap(timeout=5000)
        pg.wait_for_timeout(wait)
        got = pg.evaluate("ticks") - was
        if got != 1:
            wrong(f"{what} ticked {got} times")

    def all_over(pg, where):
        for x in pg.evaluate(BUTTONS):
            wrong(f"{where}: {x}")

    pg = alone(browser, 4, 390, 664)
    become(pg)
    pg.context.add_init_script("localStorage.setItem('lazysusan.settings.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('lazysusan.settings.v1')), sound: true }))")
    pg.reload()
    pg.wait_for_selector(".pd-ways")
    pg.wait_for_timeout(900)
    box = pg.locator(".pd-deck").bounding_box()
    hand, x, y = pg.context.new_cdp_session(pg), box["x"] + box["width"] / 2, box["y"] + box["height"] * 0.6
    hand.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for k in range(1, 9):
        pg.wait_for_timeout(16)
        hand.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x - 20 * k, "y": y}]})
    hand.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    pg.wait_for_timeout(1800)
    top = "() => Math.round(document.querySelector('.pd-deck').getBoundingClientRect().top)"
    first = pg.evaluate(top)
    if pg.evaluate(STATE)["n"] != 1:
        wrong("the first swipe drew no card")
    if pg.locator(".sound-nudge").count() and pg.locator(".sound-nudge").first.is_visible():
        wrong("the line about the sound came in with the first swipe")
    tap(pg, "a face", ".pd-one")
    if pg.evaluate(top) != first:
        wrong("the card jumps with the first tap")
    all_over(pg, "a card")
    tap(pg, "喝", ".pd-main", wait=1600)
    all_over(pg, "somebody has drunk")
    tap(pg, "the way back", ".pd-undo")
    tap(pg, "喝 again", ".pd-main", wait=1300)
    tap(pg, "下一张", ".pd-main")
    tap(pg, "数到三", ".pd-aside button", wait=4300)
    pg.evaluate("localStorage.removeItem('changle.game.prompts')")
    pg.reload()
    pg.wait_for_selector(".pd-ways")
    pg.wait_for_timeout(900)
    all_over(pg, "the cover")
    tap(pg, "谁干的", ".pd-ways button", 2)
    tap(pg, "开始", ".pd-main")
    for i in range(4):
        tap(pg, "我是", ".pd-main")
        if not i:
            all_over(pg, "in their hands")
            tap(pg, "没干过", ".game-actions .btn")
        tap(pg, "就交这件", ".wd-give", wait=1100)
        if i == 1:
            tap(pg, "撤回", ".wd-write", wait=1000)
            tap(pg, "就交这件 again", ".wd-give", wait=1100)
    tap(pg, "念第一件", ".pd-main", wait=1100)
    all_over(pg, "guessing")
    tap(pg, "a face", ".pd-one")
    tap(pg, "揭晓", ".pd-main", wait=3000)
    tap(pg, "下一件", ".pd-main")
    if pg.evaluate(WHO)["phase"] != "guess" or pg._errs:
        wrong("one phone ends up at", pg.evaluate(WHO), pg._errs[:3])
    pg.context.close()
    print(f"one iPhone: {bad} wrong", flush=True)
    host, guests, code = P.seat_table(browser, NAMES[:3])
    everyone = [host] + guests
    P.start_game(host, everyone, "prompts")
    for g in everyone:
        become(g)
        g.reload()
        g.wait_for_selector(".pdn-foot")
    host.wait_for_timeout(1000)
    all_over(host, "the host's cover")
    tap(host, "抽一张", ".pdn-foot .btn", wait=1300)
    for g in everyone:
        all_over(g, "answering")
        tap(g, "做过", ".pdn-answer")
    host.wait_for_timeout(3000)
    P.clear_stamps(everyone, wait=False)
    tap(host, "换", ".pdn-top .game-setup")
    host.locator(".set-way").nth(2).tap()
    host.wait_for_timeout(600)
    host.locator("dialog[open]").get_by_role("button", name="好了", exact=True).tap()
    until(lambda: view(host).get("hunt"))
    host.wait_for_timeout(900)
    all_over(host, "handing in")
    tap(host, "就交这件", ".nw-give", wait=1200)
    tap(host, "撤回", ".wd-write", wait=1200)
    for g in everyone:
        tap(g, "就交这件", ".nw-give", wait=1200)
    tap(host, "念第一件", ".pdn-foot .btn-lg", host.locator(".pdn-foot .btn-lg").count() - 1, wait=1400)
    for g in everyone:
        all_over(g, "guessing")
        tap(g, "a face", ".pd-one")
    print(f"three iPhones at table {code}: {bad} wrong")


def flick(browser):
    count = "() => Number((document.querySelector('header').innerText.match(/第 (\\d+) 张/) || [0, 0])[1])"
    for busy in (240, 80, 0):
        pg = alone(browser, 5, 390, 664)
        cdp = pg.context.new_cdp_session(pg)
        pg.evaluate("ms => { if (ms) setInterval(() => { for (const end = performance.now() + ms; performance.now() < end; ); }, ms + 8) }", busy)
        for far, fast, goes in ((-140, 2000, True), (-70, 1200, True), (-45, 900, True), (60, 1000, True), (-30, 150, False), (-60, 200, False)):
            went = 0
            for _ in range(4):
                was = pg.evaluate(count)
                cdp.send("Input.synthesizeScrollGesture", {"x": 200, "y": 230, "xDistance": far, "yDistance": 4, "speed": fast, "gestureSourceType": "touch", "preventFling": False})
                pg.wait_for_timeout(1300)
                went += pg.evaluate(count) != was
            print(f"a frame every {busy or 16} ms, {far}px at {fast}px/s: {went} of 4 went", flush=True)
            if went != (4 if goes else 0):
                wrong(f"should have been {4 if goes else 0}")
        pg.context.close()


with sync_playwright() as p:
    chrome = os.environ.get("CHROME")
    b = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
    {"play": play, "table": table, "fit": fit, "flick": flick, "who": who, "hunt": hunt, "side": side, "iphone": iphone}[WHAT](b)
    b.close()
sys.exit(1 if bad else 0)
