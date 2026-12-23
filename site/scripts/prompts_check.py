"""我从来没有 played at random by hands that press everything, and every card of its deck measured, against
the local dev servers (HANDOFF.md). It found a game that couldn't go on and a page wider than the phone
which the tidy scripts had walked past (docs/briefs/prompts.md).

usage: python3 scripts/prompts_check.py [base_url] play  [seed] [steps] [390x664] [reduced] [family]
       python3 scripts/prompts_check.py [base_url] table [seed] [steps] [phones] [family]
       python3 scripts/prompts_check.py [base_url] fit   [family] [tv]
       python3 scripts/prompts_check.py [base_url] flick
  play   one phone: faces, throws, the button, the last card back, the settings, a reload, the other language.
         Every ten steps the card lies straight, the page is as wide as the phone and the button leads on
  table  the same online: answers, the host's settings, cards of their own, a reload, a phone without signal
         for a moment, somebody gone and back. Every ten steps all of them are on the same card, and the next comes
  fit    every card in both languages, with and without a twist's flag, on a dozen screens and at the sizes the
         big screen lays them, and the ones that name somebody with short names and long: nothing past an edge or
         under the tag, no character left alone on a line. Run it after adding cards or changing how they are printed
         (tv: at the big screen's sizes only)
  family the same in 全家模式: 全家版's cards, its little acts, a finger for each card (the host's phone only, online)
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
    pg = ctx.new_page()
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)[:300]))
    pg.goto(GAME)
    pg.wait_for_selector(".pd-table", timeout=30000)
    pg.wait_for_timeout(900)
    return pg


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
                    f = pg.locator(".game-setup-body").locator(".seg button:not([disabled]), .pd-pick:not([disabled]):not(.is-write), .ui-switch:not([disabled])")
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
                pg.wait_for_timeout(700)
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
                    f = host.locator("dialog[open]").locator(".seg button:not([disabled]), .pd-pick:not([disabled]):not(.is-write), .ui-switch:not([disabled])")
                    if f.count():
                        tap(f.nth(rnd.randrange(f.count())))
                        host.wait_for_timeout(rnd.choice([60, 300]))
                tap(host.locator("dialog[open]").get_by_role("button", name="好了", exact=True))
            elif a == "own" and g.locator('.pdn-pen[aria-label="自己出题"]').count():
                tap(g.locator(".pdn-pen"))
                g.wait_for_timeout(500)
                g.locator("dialog[open] .po-pen").fill(rnd.choice(["在厕所睡着过", "把盐当成糖", "坐过站还假装没事"]) + str(rnd.randrange(99)), timeout=1500)
                tap(g.locator("dialog[open] button[type=submit]"))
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
MEASURE = """async ({ lang, names, family, size, only }) => {
  // (the page's own copies: Vite gives a file that changed since it started another address)
  const loaded = performance.getEntriesByType('resource').map((r) => r.name), at = (path) => loaded.find((n) => n.split('?')[0].endsWith(path)) ?? path;
  const [react, client, card, data, store] = await Promise.all(['/deps/react.js', '/deps/react-dom_client.js', '/src/games/PromptCard.tsx', '/src/data/prompts.ts', '/src/store.tsx'].map((x) => import(at(x))));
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
  const packs = family ? data.FAMILY_ALL : data.MILD.concat('spicy'), all = [];
  for (const mode of only === 'acts' ? [] : ['never', 'likely'])
    for (const c of data.CARDS[mode]) {
      if (c.off || !packs.includes(data.catAt(c, packs))) continue;
      const who = c.zh.includes('{who}');
      for (const name of who ? names : [''])
        for (const twist of who || family || only === 'hands' ? [null] : [null, 'flip']) all.push([c, name, twist, h(card.PromptCard, { mode, card: { zh: c.zh, en: c.en, cat: data.catAt(c, packs) }, lang, name, twist })]);
    }
  if (family && only !== 'hands') for (const c of data.SHOWS) for (const name of [...names, '外婆、小表妹和 Alexandra']) all.push([c, name, null, h(card.ShowCard, { lang, who: name, act: c })]);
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
    for w, h, n in screens:
        for lang in ("zh", "en"):
            size = n if isinstance(n, list) else None
            pg = alone(browser, 4 if size else n, w, h, lang)
            r = pg.evaluate(MEASURE, {"lang": lang, "family": FAMILY, "size": size, "only": size[2] if size and len(size) > 2 else None, "names": ["Li", "阿杰", "Alexandra", "🐯虎妞", "STEVE WINWOOD", "温哥华最能喝的那个小王子"]})
            print(f"{'the big screen' if size else f'{w}x{h}, {n} people'}, {lang}: a card is {r['deck'][0]}x{r['deck'][1]}, {r['n']} looks, {r['room']}px to spare, {len(r['out'])} wrong", flush=True)
            for x in r["out"][:4]:
                wrong(*x)
            pg.context.close()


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
    {"play": play, "table": table, "fit": fit, "flick": flick}[WHAT](b)
    b.close()
sys.exit(1 if bad else 0)
