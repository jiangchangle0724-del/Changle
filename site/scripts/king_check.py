"""国王游戏 (src/party/king/), played for real: on one phone, then at an online table with a TV.

usage: python3 scripts/king_check.py [base_url] [zh|en] [one] [net] [3d]
  one   one phone: a slip pulled with a finger (scrubbed, pulled, held, let go), the passing on, the drum,
        an order picked, numbers called, the seal, the ones called, the edict's picture (留影), a refusal,
        a revolt, the next round;
        coming back to a round left halfway; a small phone and a phone on its side
  net   three phones, one that only watches and a TV: whose number is whose stays on its own phone
        until the lamps find them, and every screen plays the same show
  3d    the same with the court in 3D, drawn by the processor (slow; without a graphics chip the page
        draws the pictures' version, which is what the two above see)
Without any of the three: one and net. Against the local dev servers (HANDOFF.md). Pictures go to $SHOTS.
"""
import base64, json, os, re, sys, time
from playwright.sync_api import sync_playwright

import king_moves as K

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in ARGS if a in ("zh", "en")), "zh")
THREE = "3d" in ARGS
WHAT = [a for a in ARGS if a in ("one", "net")] or ["one", "net"]
OUT = os.environ.get("SHOTS", "/tmp/king_check")
os.makedirs(OUT, exist_ok=True)
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]
NAMES = ["小明", "Ann", "Ben", "小雨", "Cathy"]
ZH = LANG == "zh"
fails = []


def L(zh, en):
    return zh if ZH else en


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)


def page(browser, name, w=390, h=844, players=None, mobile=True, reduced=False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=mobile, is_mobile=mobile, reduced_motion="reduce" if reduced else "no-preference")
    pg = ctx.new_page()
    kept = {"lang": LANG, "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(players or [])]}
    pg.add_init_script(
        "sessionStorage.setItem('lazysusan.entered','1');"
        f"if(!localStorage.getItem('lazysusan.settings.v1')) localStorage.setItem('lazysusan.settings.v1', {json.dumps(json.dumps(kept))});"
        + ("window.__kingAnyGl=true;window.__kingSharp=0.4;" if THREE else "")
    )
    # (Cloudflare's visitor count is for people: AGENTS.md)
    pg.route("**/{cdn-cgi/rum,beacon.min.js}*", lambda r: r.abort())
    pg._name = name
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    # (the home page's table spins and buzzes by itself, before anyone's touched it: not this game's)
    pg.on("console", lambda m: pg._errs.append("console: " + m.text) if m.type == "error" and "navigator.vibrate" not in m.text else None)
    return pg


def until(fn, timeout=12000, step=100):
    end = time.time() + timeout / 1000 * (4 if THREE else 1)
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except Exception:
            pass
        time.sleep(step / 1000)
    return None


def btn(pg, zh, en):
    return pg.get_by_role("button", name=re.compile(L(zh, en)))


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{LANG}{'-3d' if THREE else ''}-{tag}-{pg._name}.png"))


AXE = open(os.path.join(os.path.dirname(__file__), "..", "node_modules", "axe-core", "axe.min.js")).read()


def reads(pg, what):
    """Nothing serious for whoever plays with a screen reader, or in bad light (axe, as CI runs it; the
    bar's table button is the online page's, not this game's)."""
    pg.evaluate(AXE)
    bad = pg.evaluate("""async () => {
      const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
      return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').flatMap(v => v.nodes.filter(n => !n.target.join(' ').includes('.table-btn')).map(n => v.id + ' ' + n.target.join(' ') + ' ' + (n.any[0]?.message ?? '').slice(0, 120)));
    }""")
    ok(not bad, f"{what}: readable and reachable {bad[:4]}")


def ready(pg):
    pg.wait_for_selector(f'.kg-court[data-mode="{"3d" if THREE else "flat"}"]', state="attached", timeout=90000)
    pg.wait_for_timeout(1500)


def lit(pg):
    """The 3D court is really drawn: the middle of the page isn't the night behind it."""
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(pg.screenshot(timeout=60000))).convert("RGB").resize((9, 9))
    return sum(im.getpixel((4, 5))) > 130


def give(pg, tag=None):
    """The king: an order for two if there is one (not one left to the reels: `reels`), its numbers, the seal."""
    pg.wait_for_selector(".kg-offers", timeout=60000)
    pg.wait_for_timeout(900)
    offers = pg.locator(".kg-offer")
    ok(offers.count() == 3, "three orders to choose from")
    if tag:
        shot(pg, tag + "-offers")
        reads(pg, "the three orders")
    plain = [i for i in range(3) if not offers.nth(i).locator(".is-fate, .is-dance").count()]
    offers.nth(next((i for i in plain if offers.nth(i).locator(".kg-coin").count() == 2), plain[0])).click()
    pg.wait_for_selector(".kg-numbers")
    seal = btn(pg, "盖章下旨", "Seal it")
    ok(seal.is_disabled(), "no seal before the numbers are called")
    # (someone may be in the order twice: as many as it takes, not as many as there are blanks)
    want = 0
    nums = pg.locator(".kg-numbers button")
    while seal.is_disabled() and want < 3:
        nums.nth(want).click()
        want += 1
    ok(pg.locator(".kg-order .is-blank").count() == 0 and nums.locator("visible=true").count() >= 3, f"{want} called, every blank filled")
    ok(pg.locator(".kg-numbers [aria-pressed=true]").count() == want, "and the coins say which")
    if tag:
        # (the seal lights up over a third of a second: read it when it's lit)
        pg.wait_for_timeout(500)
        shot(pg, tag + "-draft")
        reads(pg, "calling the numbers")
    seal.click()
    return want


def reels(pg, tag):
    """One from abroad says so, with its flag; and one left to the reels isn't told, or carried out, before they stop."""
    pg.wait_for_selector(".kg-offers", timeout=60000)
    pg.wait_for_timeout(900)

    def deal(sel):
        for _ in range(60):
            if pg.locator(sel).count():
                return pg.locator(sel).first
            btn(pg, "换三道", "Three more").click()
            pg.wait_for_timeout(300)

    ok(deal(".kg-offer .kg-from img"), "one of the three comes from another country")
    ok(until(lambda: pg.evaluate("() => { const i = document.querySelector('.kg-offer .kg-from img'); return i.complete && i.naturalWidth > 0; }")), f"with its flag ({pg.locator('.kg-offer .kg-from').first.inner_text()})")
    card = deal(".kg-offer:has(.is-fate)")
    ok(card, "one is left to the reels")
    pg.wait_for_timeout(500)
    shot(pg, tag + "-fate")
    reads(pg, "a card left to the reels")
    card.click()
    pg.wait_for_selector(".kg-numbers")
    seal = btn(pg, "盖章下旨", "Seal it")
    for i in range(3):
        if seal.is_enabled():
            break
        pg.locator(".kg-numbers button").nth(i).click()
    seal.click()
    ok(until(lambda: pg.locator(".kg-strip").count() >= 2, 30000), "they're found, and the reels turn")
    ok(pg.locator(".kg-dock .btn-primary:enabled").count() == 0 and not pg.locator(".kg-keepit, .kg-clock").count(), "nothing to do before they stop")
    shot(pg, tag + "-reels")
    ok(until(lambda: pg.locator(".kg-fate > .is-told").count() == 1, 12000), f"then it's read out ({pg.locator('.kg-fate > .is-told').inner_text() if pg.locator('.kg-fate > .is-told').count() else ''})".replace("\n", " "))
    ok(until(lambda: pg.locator(".kg-dock .btn-primary:enabled").count() == 1) and "{" not in pg.locator(".kg-order").inner_text(), "and they can get on with it")
    pg.wait_for_timeout(600)
    shot(pg, tag + "-told")
    reads(pg, "what the reels made of it")


def keepsake(pg, tag=None):
    """留影: the edict as a picture, with a photo of the real thing in it, saved, and away again."""
    src = lambda: pg.locator(".kg-keep img").get_attribute("src") if pg.locator(".kg-keep img").count() else None
    pg.locator(".kg-keepit button").click()
    first = until(src, 30000)
    size = pg.evaluate("() => { const i = document.querySelector('.kg-keep img'); return [i.naturalWidth, i.naturalHeight]; }")
    ok(bool(first) and size == [1080, 1440], f"the edict as a picture ({size}, {len(first or '') * 3 // 4096} KB)")
    if tag:
        pg.wait_for_timeout(700)
        shot(pg, tag + "-picture")
        reads(pg, "its picture")
        # (a stand-in photo: a plain gradient, larger than it needs to be and on its side)
        photo = pg.evaluate("() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1800; const g = c.getContext('2d'); const s = g.createLinearGradient(0, 0, 2400, 1800); s.addColorStop(0, '#f6b26b'); s.addColorStop(1, '#3d85c6'); g.fillStyle = s; g.fillRect(0, 0, 2400, 1800); return c.toDataURL('image/jpeg').split(',')[1]; }")
        with pg.expect_file_chooser() as chosen:
            btn(pg, "拍现场", "Real photo").click()
        chosen.value.set_files({"name": "photo.jpg", "mimeType": "image/jpeg", "buffer": base64.b64decode(photo)})
        ok(bool(until(lambda: src() not in (None, first), 30000)), "with a photo of it being done instead of the court")
        pg.wait_for_timeout(700)
        shot(pg, tag + "-photo")
        btn(pg, "换回大殿", "The court").click()
        ok(bool(until(lambda: src() == first, 30000)), "and the court again")
        with pg.expect_download() as saved:
            btn(pg, "保存图片", "Save it").click()
        ok(re.fullmatch(r"changle-king-\d{4}-\d\d-\d\d\.jpg", saved.value.suggested_filename) is not None, f"saved as {saved.value.suggested_filename}")
    pg.keyboard.press("Escape")
    ok(until(lambda: pg.locator(".ui-sheet[open]").count() == 0), "put away")


def one(browser):
    pg = page(browser, "phone", players=NAMES)
    pg.goto(BASE + "g/kings-game/play", wait_until="domcontentloaded")
    pg.wait_for_selector(".kg-window")
    ready(pg)
    shot(pg, "1-cup")
    reads(pg, "the cup")
    say = lambda: pg.locator(".kg-say").last.inner_text().replace("\n", "")
    ok(NAMES[0] in say(), f"the first one pulls ({say()})")

    # a finger: across, up, held, let go
    r = pg.locator(".kg-window").bounding_box()
    x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] * 0.42
    pg.mouse.move(x + 30, y)
    pg.mouse.down()
    for i in range(5):
        pg.mouse.move(x + 30 - i * 14, y)
        pg.wait_for_timeout(40)
    for i in range(1, 34):
        pg.mouse.move(x - 26, y - i * 9)
        pg.wait_for_timeout(16)
    ok(until(lambda: L("松手就藏起来", "Let go to hide it") in pg.locator(".kg-hint").last.inner_text()), "pulled out by the finger: it shows while it's held")
    btn(pg, "记住了", "Got it").wait_for(timeout=40000)
    shot(pg, "2-held")
    pg.mouse.up()
    ok(until(lambda: L("按住签可以再看", "Hold the stick to look again") in pg.locator(".kg-hint").last.inner_text()), "let go, and it hides")
    if not THREE:
        ok(pg.locator(".kf-mine.is-up").count() == 0, "its back to the room")
    btn(pg, "记住了", "Got it").click()
    ok(until(lambda: NAMES[1] in say()), "on to the next one")
    # a double tap passes it once
    K.pull(pg)
    btn(pg, "记住了", "Got it").dblclick()
    ok(until(lambda: NAMES[2] in say()), f"a double tap passes it on once ({say()})")

    # left halfway: the round's still there
    pg.goto(BASE, wait_until="domcontentloaded")
    pg.wait_for_timeout(500)
    pg.goto(BASE + "g/kings-game/play", wait_until="domcontentloaded")
    btn(pg, "继续这局", "Pick it up").click()
    pg.wait_for_selector(".kg-window")
    ready(pg)
    ok(NAMES[2] in say() and pg.locator(".kg-count .is-done").count() == 2, f"come back to: {say()}, two done")
    for _ in NAMES[2:]:
        K.pull(pg)
        btn(pg, "记住了", "Got it").click()
        pg.wait_for_timeout(900)

    ok(until(lambda: btn(pg, "敲！", "Drum!").count() == 1), "everyone has looked: the drum")
    pg.wait_for_timeout(600)
    K.drum(pg, 10)
    shot(pg, "3-drum")
    ok(until(lambda: re.search(L("是国王", "is king"), say()), 15000), f"the crown comes down ({say()})")
    shot(pg, "4-king")
    give(pg, "5")
    ok(until(lambda: pg.locator(".kg-dock .btn-primary:enabled").count() == 1, 20000), "the lamps find them")
    pg.wait_for_timeout(500)
    shot(pg, "6-called")
    reads(pg, "the order read out")
    ok(pg.locator(".kg-order .kg-who").count() == pg.locator(".kg-order .kg-coin.is-tiny").count() > 0, "and the edict has their names in it")
    keepsake(pg, "6")

    btn(pg, "有人不做", "Refused").click()
    pg.wait_for_selector(".kg-judge")
    pg.wait_for_timeout(400)
    shot(pg, "7-judge")
    reads(pg, "who won't")
    rebel = pg.locator(".kg-revolt")
    if rebel.count():
        rebel.first.click()
        ok(until(lambda: re.search(L("造反(成功|失败)", "Overthrown|revolt failed"), say()), 9000), f"the crown is tossed ({say()})")
        ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 9000), "and someone pays for it")
        pg.locator(".stamp-done").click()
    else:
        pg.locator(".kg-judge .btn").first.click()
        pg.locator(".stamp-done").click()
    ok(until(lambda: pg.locator(".kg-edict").count() == 1 and pg.locator(".stamp-layer").count() == 0), "back to the order")
    until(lambda: pg.locator(".kg-dock .btn-primary:enabled").count() == 1)
    pg.locator(".kg-dock .btn-primary").click()
    ok(until(lambda: L("第 2 轮", "Round 2") in pg.locator(".ui-game-status").inner_text(), 9000), "the next round")
    for _ in NAMES:
        K.pull(pg)
        btn(pg, "记住了", "Got it").click()
        pg.wait_for_timeout(900)
    until(lambda: btn(pg, "敲！", "Drum!").count() == 1)
    pg.wait_for_timeout(600)
    K.drum(pg, 10)
    reels(pg, "8")
    ok(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "nothing wider than the phone")
    ok(not pg._errs, f"no errors {pg._errs[:2]}")
    pg.context.close()

    # everything within reach on the smallest phone, and on a phone on its side
    for w, h in ((320, 568), (375, 667), (844, 390)):
        pg = page(browser, f"{w}x{h}", w, h, players=NAMES + ["阿杰", "Dora"])
        pg.goto(BASE + "g/kings-game/play", wait_until="domcontentloaded")
        pg.wait_for_selector(".kg-window")
        ready(pg)
        for _ in range(7):
            K.pull(pg)
            btn(pg, "记住了", "Got it").click()
            pg.wait_for_timeout(800)
        until(lambda: btn(pg, "敲！", "Drum!").count() == 1)
        K.drum(pg, 10)
        pg.wait_for_selector(".kg-offers", timeout=60000)
        pg.wait_for_timeout(1200)
        dock = pg.locator(".kg-dock").bounding_box()
        last = pg.locator(".kg-offer").last.bounding_box()
        shot(pg, "offers")
        if h > w:
            ok(last["y"] + last["height"] <= dock["y"] + 2, f"{w}x{h}: all three orders above the buttons ({last['y'] + last['height']:.0f} of {dock['y']:.0f})")
        small = pg.evaluate("[...document.querySelectorAll('.kg button, .kg-dock button')].map(b => b.getBoundingClientRect()).filter(r => r.width && Math.min(r.width, r.height) < 43.5).length")
        ok(small == 0, f"{w}x{h}: everything to press is at least 44")
        ok(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), f"{w}x{h}: nothing runs off the side")
        ok(not pg._errs, f"{w}x{h}: no errors {pg._errs[:2]}")
        pg.context.close()


view = lambda pg: pg.evaluate("() => window.__room && window.__room.game")
room = lambda pg: pg.evaluate("() => window.__room")
me = lambda pg: pg.evaluate("() => window.__room && window.__room.you")


def net(browser):
    tv = page(browser, "TV", 1600, 900, mobile=False)
    tv.goto(BASE + "tv?g=kings-game", wait_until="domcontentloaded")
    code = until(lambda: room(tv)["code"], 20000)
    ok(bool(code), f"a table on the TV ({code})")

    def join(name):
        g = page(browser, name)
        g.goto(BASE + f"t/{code}", wait_until="domcontentloaded")
        g.get_by_placeholder(L("你的名字", "Your name")).fill(name)
        g.get_by_role("button", name=L("坐下", "Sit down"), exact=True).click()
        until(lambda: room(g))
        return g

    phones = [join(n) for n in NAMES[:4]]
    # one sits out to watch (投到电视, in the table sheet)
    watcher = join("Wendy")
    watcher.locator(".table-btn").click()
    watcher.wait_for_timeout(500)
    watcher.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click()
    watcher.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
    watcher.keyboard.press("Escape")
    watcher.wait_for_timeout(400)
    host = next(g for g in phones if room(g)["host"] == me(g))
    ok(until(lambda: any(s["id"] == me(watcher) and s.get("watch") for s in room(host)["seats"])), "one of the five just watches")
    host.get_by_role("button", name=re.compile(L("^开始", "^Start"))).first.click()
    ok(until(lambda: view(host)["id"] == "king"), "King's Game is on")
    players = [g for g in phones if me(g) in view(host)["inRound"]]
    n = len(players)
    for g in players[:1] + [tv]:
        ready(g)
    ok(view(host)["slips"] == n + 1, f"{n} play, {n + 1} slips")
    if THREE:
        ok(until(lambda: lit(tv) and lit(watcher), 30000), "the court's drawn on the TV, and on the phone that only watches")
    shot(tv, "n1")

    for g in players:
        K.pull(g)
    marks = {g._name: view(g)["myToken"] for g in players}
    nums = sorted(x for x in marks.values() if x != "K")
    ok(list(marks.values()).count("K") == 1 and len(set(nums)) == n - 1 and max(nums) <= n, f"one crown, and numbers from 1 to {n} ({marks})")
    ok(view(tv)["myToken"] is None and view(tv)["king"] is None and "offer" in view(tv) and view(tv)["offer"] is None, "the TV knows none of it")
    # put away and opened again: still its own slip
    away = players[1]
    away.reload(wait_until="domcontentloaded")
    ok(bool(until(lambda: view(away)["myToken"] == marks[away._name])), "a phone that comes back has the same slip")
    K.pull(away)
    for g in players:
        btn(g, "记住了", "Got it").click()
        g.wait_for_timeout(150)
    ok(until(lambda: view(host)["phase"] == "crown"), "everyone has looked")
    ok(until(lambda: btn(players[0], "敲！", "Drum!").count() == 1), "every phone's a drum")
    ok(re.search(L("谁是国王", "Who's the king"), tv.locator(".tvk2-say").last.inner_text()) is not None, "nobody's named yet on the TV")
    K.drum(players[0], 5)
    king = next(g for g in players if me(g) == view(host)["king"])
    # with a big screen at the table that's where they find out: the phones say it after (behind.ts)
    named = lambda g, at: re.search(L("(是|连任)国王！", "king( again)?!"), g.locator(at).last.inner_text())
    ok(until(lambda: "tv" if named(tv, ".tvk2-say") else "phone" if any(named(g, ".kg-say") for g in players) else None, 20000) == "tv", "the TV says who's king before any phone does")
    ok(until(lambda: re.search(L("你(连任|是)国王|下旨", "You're king|Your Majesty"), king.locator(".kg-say").last.inner_text()), 20000), "the king's phone says so")
    shot(tv, "n2-crown")
    want = give(king, "n3")
    ok(until(lambda: view(tv)["phase"] == "command"), "the order is out")
    called = view(tv)["called"]
    ok(len(called) == want, f"{want} called")
    shot(tv, "n4-hunt")
    ok(until(lambda: tv.locator(".kg-order .kg-who").count() == want, 20000), "the lamps find them on the TV, by name")
    tv.wait_for_timeout(500)
    shot(tv, "n5-called")
    who = [g for g in players if me(g) in [c["id"] for c in called]]
    ok(until(lambda: all(re.search(L("是你|你自己", "It's you|yourself"), g.locator(".kg-say").last.inner_text()) for g in who), 20000), "and their own phones tell them")
    keepsake(players[0])
    away.reload(wait_until="domcontentloaded")
    ok(until(lambda: away.locator(".kg-order .kg-who").count() == want, 20000), "a phone that comes back now finds things as they stand")
    rebel = next((g for g in who if g is not king), None)
    if rebel:
        rebel.locator(".kg-revolt").click()
        r = until(lambda: view(tv)["revolt"])
        ok(bool(r) and until(lambda: re.search(L("造反(成功|失败)", "Overthrown|failed"), tv.locator(".tvk2-say").last.inner_text()), 9000), "a revolt, on every screen")
        shot(tv, "n6-revolt")
        ok(until(lambda: any(g.locator(".stamp-layer").count() for g in players), 9000), "and its price")
        K.paid(players + [watcher])
    ok(until(lambda: btn(king, "下一轮", "Next round").count() == 1, 12000), "the king sends them on")
    btn(king, "下一轮", "Next round").last.click()
    ok(until(lambda: view(tv)["phase"] == "deal" and view(tv)["round"] == 2), "a new hand")
    # one is slow: the host starts without them, and they can still look
    for g in players[:-1]:
        K.pull(g)
        btn(g, "记住了", "Got it").click()
    if host in players:
        btn(host, "不等了", "Don't wait").first.click()
        ok(until(lambda: view(host)["phase"] == "crown"), "started without waiting")
        ok(until(lambda: view(players[-1])["myToken"] is not None), "whoever hadn't pulled was handed one")
    for g in players + [watcher, tv]:
        ok(not g._errs, f"{g._name}: no errors {g._errs[:2]}")
        g.context.close()


with sync_playwright() as p:
    b = p.chromium.launch(args=GL)
    if "one" in WHAT:
        one(b)
    if "net" in WHAT:
        net(b)
    b.close()
print("\nFAILED:\n  " + "\n  ".join(fails) if fails else "\nall passed")
sys.exit(1 if fails else 0)
