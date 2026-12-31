"""国王游戏 · 你画我猜 and 猜歌名 for a turn, played for real (src/party/king/play/ and shared/engine/games/kingPlay.ts).

usage: python3 scripts/king_play_check.py [base_url] [zh|en] [one] [net] [tv] [watch] [gl]
  one    one phone: a drawing somebody gets, a race for songs, a race alone, and back with the phone's back button
  net    five phones and no TV: a drawing (words, ink, guesses, the ones who look on), a rematch nobody gets, one called
         off; then a race for three songs, off the sheet and as an order for everyone
  tv     the same with a TV: the other game's own picture is up on it in between
  watch  the same with a phone that only watches lying there as the big screen
  gl     with the neon of 你画我猜's wall (a machine without a graphics card takes the whole minute over two lines)
Without any of the four: all of them. Needs the site and its rooms server (HANDOFF.md). Apple's songs don't play here:
every preview is the same made-up half minute. Pictures go to $SHOTS. ENGINE=webkit: in the iPhone's engine.
ONLY=draw,tune,orders: those of a table's parts and no others.
"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

import king_moves as K

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in ARGS if a in ("zh", "en")), "zh")
WHAT = [a for a in ARGS if a in ("one", "net", "tv", "watch")] or ["one", "net", "tv", "watch"]
OUT = os.environ.get("SHOTS", "/tmp/king_play_check")
os.makedirs(OUT, exist_ok=True)
NAMES = ["小明", "Ann", "大熊", "小雨", "Cathy"]
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "src", "data")
TITLES = {}
for line in open(os.path.join(DATA, "songs.ts"), encoding="utf-8"):
    if line.startswith("  [") or line.startswith("["):
        try:
            r = json.loads(line.strip().rstrip(","))
            TITLES[r[0]] = r
        except Exception:
            pass
fails = []
T0 = time.time()


def L(zh, en):
    return zh if LANG == "zh" else en


def ok(cond, msg):
    print(f"{time.time() - T0:6.1f} " + ("ok   " if cond else "FAIL ") + msg, flush=True)
    if not cond:
        fails.append(msg)
    return cond


def until(fn, wait=20, step=0.1):
    end = time.time() + wait
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except Exception:
            pass
        time.sleep(step)
    return None


def tune_file():
    """Half a minute of something, in place of every song's preview."""
    path = os.path.join(OUT, "half-minute.mp3")
    if not os.path.exists(path):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:duration=30", "-af", "tremolo=f=2:d=0.8,volume=0.4", "-c:a", "libmp3lame", "-b:a", "64k", path], check=True)
    return open(path, "rb").read()


SONG = tune_file()


def page(browser, name, w=390, h=844, players=None, mobile=True, sound=True, calm=False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=mobile, is_mobile=mobile, reduced_motion="reduce" if calm else "no-preference")
    kept = {"lang": LANG, "sound": sound, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(players or [])]}
    ctx.add_init_script(f"sessionStorage.setItem('lazysusan.entered','1');if(!localStorage.getItem('lazysusan.settings.v1'))localStorage.setItem('lazysusan.settings.v1', {json.dumps(json.dumps(kept))});")
    if "gl" not in ARGS:
        ctx.add_init_script("(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; })();")
    # (Cloudflare's visitor count and our own are for people: AGENTS.md)
    ctx.route(re.compile(r"cloudflareinsights|/cdn-cgi/rum|/api/(ev|oops)$"), lambda r: r.abort())
    ctx.route(re.compile(r"mzstatic\.com|itunes\.apple\.com/(search|lookup|[a-z]{2}/)"), lambda r: r.abort())
    ctx.route(re.compile(r"audio-ssl\.itunes\.apple\.com"), lambda r: r.fulfill(status=200, body=SONG, headers={"content-type": "audio/mpeg", "access-control-allow-origin": "*"}))
    pg = ctx.new_page()
    pg._name = name
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)[:300]))
    return pg


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{LANG}-{tag}-{pg._name}.png"), timeout=60000)


btn = lambda pg, zh, en: pg.get_by_role("button", name=re.compile(L(zh, en)))
room = lambda pg: pg.evaluate("() => window.__room")
view = lambda pg: pg.evaluate("() => window.__room && window.__room.game")
me = lambda pg: pg.evaluate("() => window.__room && window.__room.you")
say = lambda pg: pg.locator(".kg-say").last.inner_text().replace("\n", "")
hint = lambda pg: pg.evaluate("() => [...document.querySelectorAll('.kg-hint')].at(-1)?.innerText ?? ''")
# what's up on a phone: the court, the drawing, the song; and whether the curtain is
UP = """() => ({
  court: !!document.querySelector('.is-king')?.getClientRects().length,
  draw: !!document.querySelector('.dg')?.getClientRects().length,
  tune: !!document.querySelector('.tb')?.getClientRects().length,
  cloth: document.querySelector('.kp-cloth')?.dataset.at ?? null,
  strip: document.querySelector('.kp-strip')?.innerText ?? null })"""
up = lambda pg: pg.evaluate(UP)
TVUP = """() => ({
  court: !!document.querySelector('.tvk2:not(.is-away)'), draw: !!document.querySelector('.tvdr'), tune: !!document.querySelector('.tvt'),
  cloth: document.querySelector('.kp-cloth')?.dataset.at ?? null, say: document.querySelector('.tvk2:not(.is-away) .tvk2-say')?.innerText ?? null })"""


def keepsake(pg, tag):
    """留影 has the drawing in it too: hung in a gold frame, up at the right."""
    pg.locator(".kg-keepit button").click()
    made = until(lambda: pg.locator(".kg-keep img").count() == 1, 30)
    at = made and pg.evaluate("""() => new Promise((done) => { const i = new Image(); i.onload = () => {
      const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(i, 0, 0);
      let dark = 0; for (let y = 90; y < 250; y += 8) for (let x = 850; x < 990; x += 8) { const [r, gr, b] = g.getImageData(x, y, 1, 1).data; if (r < 60 && gr < 60 && b < 90) dark++; }
      done([c.width, c.height, dark]); }; i.src = document.querySelector('.kg-keep img').src; })""")
    ok(bool(at) and at[:2] == [1080, 1440] and at[2] > 180, f"the keepsake has the drawing in it {at}")
    pg.wait_for_timeout(500)
    shot(pg, tag)
    pg.keyboard.press("Escape")
    ok(until(lambda: pg.locator(".ui-sheet[open]").count() == 0), "put away")


def table(b, mode):
    """Five of them at a table with King's Game on, and what stands in for the TV (or none)."""
    first = page(b, NAMES[0])
    big = None
    if mode == "tv":
        big = page(b, "TV", 1600, 900, mobile=False)
        big.goto(BASE + "tv?g=kings-game", wait_until="domcontentloaded")
        code = until(lambda: room(big)["code"], 30)
    else:
        first.goto(BASE + "g/kings-game", wait_until="domcontentloaded")
        first.get_by_role("button", name=re.compile(L("开一桌|开桌", "Start a table|Open a table|table"))).first.click()
        code = None
    return first, big, code


def sit(b, code, n):
    g = page(b, n)
    g.goto(BASE + f"t/{code}", wait_until="domcontentloaded")
    g.get_by_placeholder(L("你的名字", "Your name")).fill(n)
    g.get_by_role("button", name=L("坐下", "Sit down"), exact=True).click()
    until(lambda: room(g))
    return g


def king_of(phones):
    k = view(phones[0])["king"]
    return next(g for g in phones if me(g) == k)


def round_(phones, big=None):
    """A round, up to the king with his three orders."""
    ok(until(lambda: all(view(g)["phase"] == "deal" for g in phones), 30), "dealt")
    for g in phones:
        K.pull(g)
    for g in phones:
        K.got(g)
        g.wait_for_timeout(80)
    ok(until(lambda: view(phones[0])["phase"] == "crown"), "everyone has looked")
    K.drum(phones[0], 3)
    king = king_of(phones)
    king.wait_for_selector(".kg-offers", timeout=60000)
    king.wait_for_timeout(700)
    return king


def on_sheet(king, pick, nums=(), everyone=False, tag=None):
    """The king picks something off the sheet of shows, calls the numbers, seals it."""
    btn(king, "点节目", "A show").click()
    king.wait_for_selector(".kg-dances")
    king.wait_for_timeout(700)
    if tag:
        shot(king, tag + "-sheet")
    pick(king.locator(".kg-dances"))
    king.wait_for_selector(".kg-numbers")
    king.wait_for_timeout(450)
    ok(btn(king, "盖章下旨", "Seal it").is_disabled(), "no seal before anybody's called")
    if everyone:
        king.locator(".kg-everyone").click()
    for n in nums:
        king.locator(".kg-numbers .kg-coin").nth(n - 1).click()
        king.wait_for_timeout(90)
    if tag:
        shot(king, tag + "-desk")
    btn(king, "盖章下旨", "Seal it").click()
    ok(until(lambda: view(king)["phase"] == "command"), "sealed: " + view(king)["cmd"]["text"][LANG])


way = lambda k: (lambda s: s.locator(".kp-ways button").nth(k).click())
record = lambda name: (lambda s: s.locator(f'.kp-recs button[aria-label="{name}"]').click())
seat_of = lambda phones, pid: next((g for g in phones if me(g) == pid), None)
holder = lambda king, n: next(c["id"] for c in view(king)["called"] if c["n"] == n)


def squiggle(pg):
    """A line or two on the board."""
    r = pg.locator(".dg-pad").bounding_box()
    for dy in (0.35, 0.6):
        pg.mouse.move(r["x"] + r["width"] * 0.25, r["y"] + r["height"] * dy)
        pg.mouse.down()
        for i in range(12):
            pg.mouse.move(r["x"] + r["width"] * (0.25 + 0.04 * i), r["y"] + r["height"] * (dy + (0.08 if i % 2 else -0.08)))
        pg.mouse.up()


def guess(pg, text):
    box = pg.locator(".dg-guess input")
    if not box.count():
        btn(pg, "打字猜|打字", "Type it|Type").first.click()
    box.fill(text)
    pg.locator(".dg-guess button[type=submit]").click()


def drawing(phones, big, tag):
    king = round_(phones)
    # (not his own number: he looks on, and runs it)
    n = next(i for i in range(1, 6) if any(view(g)["myToken"] == i for g in phones))
    on_sheet(king, way(1), [n], tag=tag)
    ok(until(lambda: btn(king, "开画！", "Draw!").count() == 1, 40), "the king's phone has 开画！")
    painter = seat_of(phones, holder(king, n))
    king.wait_for_timeout(500)
    shot(king, tag + "-1-found")
    print("       king:", say(king), "|", hint(king), " painter:", say(painter), "|", hint(painter))
    btn(king, "开画！", "Draw!").click()
    ok(until(lambda: all(up(g)["cloth"] == "shut" for g in phones), 5), "the curtain shuts on every phone")
    king.wait_for_timeout(420)
    shot(king, tag + "-2-curtain")
    big and shot(big, tag + "-2-curtain")
    ok(until(lambda: all(up(g)["draw"] and not up(g)["court"] and up(g)["cloth"] is None for g in phones), 12), "and parts on 你画我猜 itself")
    others = [g for g in phones if g is not painter]
    ok(painter.locator(".draw-choice").count() == 3 and not any(g.locator(".draw-choice").count() for g in others), "three words, on the painter's phone and no other")
    ok(all(up(g)["strip"] for g in phones), "the king's order over it, while the word's being picked")
    shot(painter, tag + "-3-pick")
    shot(king, tag + "-3-pick")
    big and ok(until(lambda: big.evaluate(TVUP)["draw"] and not big.evaluate(TVUP)["court"]), "你画我猜's own picture is on the big screen")
    big and shot(big, tag + "-3-pick")
    painter.locator(".draw-choice").first.click()
    ok(until(lambda: view(painter)["play"]["v"]["phase"] == "draw"), "picked")
    painter.wait_for_timeout(700)
    squiggle(painter)
    ok(until(lambda: others[0].evaluate("() => window.__strokes ? window.__strokes() : 1")), "ink")
    word = view(painter)["play"]["v"]["word"][LANG]
    wrong = others[0]
    guess(wrong, L("大象牙膏", "toothpaste"))
    painter.wait_for_timeout(600)
    shot(painter, tag + "-4-draw")
    shot(wrong, tag + "-4-draw")
    big and shot(big, tag + "-4-draw")
    ok(not wrong.evaluate("() => /\\+\\d|分|pts/.test(document.querySelector('.dg')?.innerText ?? '')"), "no points anywhere in it")
    for g in others:
        guess(g, word)
        g.wait_for_timeout(120)
    ok(until(lambda: view(king)["play"]["v"]["phase"] == "result"), "everybody has it")
    king.wait_for_selector(".is-timed", timeout=9000)
    king.wait_for_timeout(500)
    shot(king, tag + "-5-word")
    shot(others[-1], tag + "-5-word")
    big and shot(big, tag + "-5-word")
    btn(king, "回大殿", "Back to court").click()
    ok(until(lambda: all(up(g)["court"] and not up(g)["draw"] and up(g)["cloth"] is None for g in phones), 12), "and the court's back on every phone")
    ok(until(lambda: L("猜中了", "They got it") in say(king)), f"it says how it came out: {say(king)} | {hint(king)}")
    king.wait_for_timeout(1800)
    shot(king, tag + "-6-out")
    shot(painter, tag + "-6-out")
    big and shot(big, tag + "-6-out")
    ok(king.locator(".kp-played .draw-replay").count() == 1, "the drawing hangs in the edict")
    keepsake(painter, tag + "-6-keep")
    ok(btn(king, "有人不做", "Refused").count() == 0 and btn(king, "^下一轮", "^Next round").count() == 1, "nobody has anything left to do")
    # a rematch, and nobody gets it: the clock tapped twice
    btn(king, "不服，再来", "Rematch").click()
    ok(until(lambda: all(up(g)["draw"] and up(g)["cloth"] is None for g in phones), 12), "a rematch")
    painter.locator(".draw-choice").first.click()
    until(lambda: view(painter)["play"]["v"]["phase"] == "draw")
    painter.wait_for_timeout(500)
    squiggle(painter)
    king.locator(".dg-clock").click()
    king.wait_for_timeout(200)
    king.locator(".dg-clock").click()
    ok(until(lambda: view(king)["play"]["v"]["phase"] == "result"), "the king ends it")
    ok(until(lambda: (view(king)["play"] or {}).get("over"), 14), "and it goes back by itself")
    ok(until(lambda: all(up(g)["court"] and up(g)["cloth"] is None for g in phones), 12), "the court again")
    print("       king:", say(king), "|", hint(king), " painter:", say(painter), "|", hint(painter))
    ok(L("没人猜中", "Nobody got it") in say(king) and L("喝一口", "sip") in hint(king), "nobody got it: a sip for the painter")
    ok(until(lambda: painter.locator(".stamp-layer").count(), 6), "and the stamp comes down on them")
    painter.wait_for_timeout(500)
    shot(painter, tag + "-7-stamp")
    K.paid(phones)
    # called off from the strip
    btn(king, "不服，再来", "Rematch").click()
    until(lambda: up(king)["strip"] and up(king)["cloth"] is None, 12)
    btn(king, "收场", "^Stop$").click()
    ok(until(lambda: up(king)["court"] and up(king)["cloth"] is None, 12) and L("不算", "doesn't count") in say(king), f"called off: {say(king)}")
    king.wait_for_timeout(600)
    shot(king, tag + "-8-off")
    btn(king, "下一轮", "Next round").click()
    ok(all(not g._errs for g in phones), "no errors: " + str([g._errs for g in phones if g._errs]))


def song_of(pg):
    return pg.evaluate("() => window.__room.game.play.v")


def race(phones, big, tag):
    king = round_(phones)
    held = [i for i in range(1, 6) if any(view(g)["myToken"] == i for g in phones)][:2]
    on_sheet(king, record(L("KTV 必点", "Karaoke Night")), held, tag=tag)
    ok(until(lambda: btn(king, "开抢！", "Go!").count() == 1, 40), "the king's phone has 开抢！")
    btn(king, "开抢！", "Go!").click()
    until(lambda: up(king)["cloth"] == "shut", 5)
    king.wait_for_timeout(750)
    shot(king, tag + "-2-curtain")
    a, b2 = (seat_of(phones, holder(king, n)) for n in held)
    rest = [g for g in phones if g not in (a, b2)]
    ok(until(lambda: all(up(g)["tune"] and up(g)["cloth"] is None for g in phones), 14), "猜歌名 itself on every phone")
    ok(until(lambda: a.locator(".nt-crowd .nt-one").count() == 2), "the two of them in front of the record player")
    ok(all(up(g)["strip"] for g in rest) and not up(a)["strip"], "the king's order over it for whoever only listens")
    a.wait_for_timeout(1500)
    shot(a, tag + "-3-song")
    shot(rest[0], tag + "-3-song")
    big and shot(big, tag + "-3-song")
    for k in range(3):
        ok(until(lambda: song_of(king)["phase"] == "listen" and song_of(king)["round"] == k + 1, 20), f"song {k + 1}")
        who = a if k != 1 else b2
        pad = who.locator(".bz-pad, .bz button, .tb-below button").first
        ok(until(lambda: not pad.is_disabled() and pad.click() is None and until(lambda: song_of(king)["phase"] == "answer", 2), 12), "slapped")
        who.wait_for_timeout(700)
        if k == 0:
            shot(who, tag + "-4-answer")
            shot(rest[0], tag + "-4-answer")
            big and shot(big, tag + "-4-answer")
        # (which one's right only the server knows: whichever it takes, or none)
        who.locator(".tb-below button:not([disabled])").first.click()
        until(lambda: song_of(king)["phase"] in ("reveal", "listen"), 5)
        if song_of(king)["phase"] == "listen":
            other = b2 if who is a else a
            pad = other.locator(".bz-pad, .bz button, .tb-below button").first
            until(lambda: not pad.is_disabled() and pad.click() is None and until(lambda: song_of(king)["phase"] == "answer", 2), 8)
            other.wait_for_timeout(700)
            other.locator(".tb-below button:not([disabled])").first.click()
        ok(until(lambda: song_of(king)["phase"] == "reveal", 12), "it's out")
        king.wait_for_timeout(1300)
        if k == 2:
            shot(king, tag + "-5-last")
            shot(a, tag + "-5-last")
            big and shot(big, tag + "-5-last")
            btn(king, "回大殿", "Back to court").click()
        else:
            btn(king, "下一首", "Next song").click()
    ok(until(lambda: (view(king)["play"] or {}).get("over"), 12), "three songs, and it's over")
    ok(until(lambda: all(up(g)["court"] and not up(g)["tune"] and up(g)["cloth"] is None for g in phones), 14), "the court's back")
    print("       king:", say(king), "|", hint(king), " a:", say(a), "|", hint(a), json.dumps(view(king)["play"]["over"]))
    king.wait_for_timeout(1600)
    shot(king, tag + "-6-out")
    shot(a, tag + "-6-out")
    big and shot(big, tag + "-6-out")
    king.wait_for_timeout(1500)
    K.paid(phones)
    ok(all(not g._errs for g in phones), "no errors: " + str([g._errs for g in phones if g._errs]))
    btn(king, "下一轮", "Next round").click()


def offered(king, heat, want, tag):
    """The king turns his three orders over till one is the kind wanted, and picks it."""
    if view(king)["heat"] != heat:
        king.locator(".kg-heat button").nth(heat - 1).click()
        until(lambda: view(king)["heat"] == heat)
    for _ in range(400):
        o = next((k for k, x in enumerate(view(king)["offer"] or []) if want(x)), None)
        if o is not None:
            break
        was = [x["id"] for x in view(king)["offer"]]
        king.get_by_role("button", name=re.compile(L("换三道", "3 more"))).click()
        until(lambda: [x["id"] for x in view(king)["offer"]] != was, 5, 0.02)
    king.wait_for_timeout(900)
    shot(king, tag + "-offer")
    king.locator(".kg-offer").nth(o).click()
    king.wait_for_timeout(500)
    return view(king)["offer"][o]


def orders(phones, big, tag):
    """Two of them as they come among the three: a drawing with somebody busy with the one who draws, and a race for everyone."""
    king = round_(phones)
    o = offered(king, 3, lambda x: (x.get("play") or {}).get("game") == "draw" and x["people"] == 2 and not x["play"].get("only") and x["play"].get("then") == "lose", tag + "-busy")
    held = [i for i in range(1, 6) if any(view(g)["myToken"] == i for g in phones)][:2]
    for n in held:
        king.locator(".kg-numbers .kg-coin").nth(n - 1).click()
        king.wait_for_timeout(80)
    btn(king, "盖章下旨", "Seal it").click()
    ok(until(lambda: btn(king, "开画！", "Draw!").count() == 1, 40), "an order from the three: " + view(king)["cmd"]["text"][LANG])
    a, busy = (seat_of(phones, holder(king, n)) for n in held)
    btn(king, "开画！", "Draw!").click()
    ok(until(lambda: all(up(g)["draw"] and up(g)["cloth"] is None for g in phones), 14), "up it comes")
    a.locator(".draw-choice").first.click()
    until(lambda: view(a)["play"]["v"]["phase"] == "draw")
    a.wait_for_timeout(600)
    ok(not busy.locator(".dg-guess").count() and up(busy)["strip"] and all(g.locator(".dg-guess").count() for g in phones if g not in (a, busy)), "the second one called has his hands full: the order over it, and nothing to guess with")
    shot(busy, tag + "-busy-draw")
    k2 = king if king is not busy else a
    k2.locator(".dg-clock").click()
    k2.wait_for_timeout(200)
    k2.locator(".dg-clock").click()
    ok(until(lambda: (view(king)["play"] or {}).get("over"), 16), "nobody got it")
    ok(until(lambda: all(up(g)["court"] and up(g)["cloth"] is None for g in phones), 12), "back at court")
    king.wait_for_timeout(1500)
    print("       king:", say(king), "|", hint(king), " a:", say(a), "|", hint(a), " busy:", say(busy), "|", hint(busy))
    ok(btn(king, "有人不做", "Refused").count() == 1 and btn(king, "做到了", "Done").count() == 1, "the order has something for them to do")
    ok(btn(a, "不做，认罚", "Pay up").count() == 1, "and whoever it's for may still pay instead")
    shot(king, tag + "-busy-out")
    shot(a, tag + "-busy-out")
    btn(a, "不做，认罚", "Pay up").click()
    ok(until(lambda: a.locator(".stamp-layer").count(), 6), "a sip")
    a.wait_for_timeout(800)
    K.paid(phones)
    btn(king, "下一轮", "Next round").click()
    king = round_(phones)
    offered(king, 2, lambda x: (x.get("play") or {}).get("game") == "tune" and x.get("all"), tag + "-all")
    ok(not king.locator(".kg-numbers").count() and btn(king, "盖章下旨", "Seal it").is_enabled(), "everyone: no numbers to call")
    shot(king, tag + "-all-desk")
    btn(king, "盖章下旨", "Seal it").click()
    ok(until(lambda: btn(king, "开抢！", "Go!").count() == 1, 40), "everyone: " + view(king)["cmd"]["text"][LANG] + " / " + say(king))
    king.wait_for_timeout(700)
    shot(king, tag + "-all-found")
    btn(king, "开抢！", "Go!").click()
    ok(until(lambda: all(up(g)["tune"] and up(g)["cloth"] is None for g in phones), 14) and phones[0].locator(".nt-crowd .nt-one").count() == 5, "all five in it")
    king.wait_for_timeout(2500)
    shot(king, tag + "-all-song")
    # one of them goes home in the middle; the king has had enough, from the way out
    gone = next(g for g in phones if g is not king)
    phones.remove(gone)
    gone.context.close()
    king.locator(".topbar-side button:visible").first.click()
    king.wait_for_timeout(500)
    shot(king, tag + "-all-way")
    btn(king, "回国王的大殿", "Back to the court").click()
    ok(until(lambda: all(up(g)["court"] and up(g)["cloth"] is None for g in phones), 12) and L("不算", "doesn't count") in say(king), f"called off from the way out: {say(king)}")
    ok(all(not g._errs for g in phones), "no errors: " + str([g._errs for g in phones if g._errs]))


def online(b, mode):
    print(f"—— {mode}", flush=True)
    big = page(b, "TV", 1600, 900, mobile=False, sound=False)
    big.goto(BASE + "tv?g=kings-game", wait_until="domcontentloaded")
    code = until(lambda: room(big)["code"], 30)
    ok(bool(code), f"a table: {code}")
    phones = [sit(b, code, n) for n in NAMES]
    if mode != "tv":
        big.context.close()
        big = None
    if mode == "watch":
        w = sit(b, code, "Wendy")
        w.locator(".table-btn").click()
        w.wait_for_timeout(500)
        w.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click()
        w.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
        w.keyboard.press("Escape")
        big = w
    host = next(g for g in phones if room(g)["host"] == me(g))
    if (view(host) or {}).get("id") != "king":
        host.get_by_role("button", name=re.compile(L("^开始", "^Start"))).first.click()
    ok(until(lambda: view(host)["id"] == "king"), "King's Game is on")
    for g in phones:
        g.wait_for_selector(".kg-court", state="attached", timeout=90000)
    if not os.environ.get("ONLY") or "draw" in os.environ["ONLY"]:
        drawing(phones, big, f"{mode}-draw")
    if not os.environ.get("ONLY") or "tune" in os.environ["ONLY"]:
        race(phones, big, f"{mode}-tune")
    if (not os.environ.get("ONLY") and mode == "net") or "orders" in os.environ.get("ONLY", ""):
        orders(phones, big, f"{mode}-orders")
    for g in [*phones, big]:
        g and g.context.close()


def to_order(pg, names):
    """One phone, up to the king with his three orders."""
    for _ in names:
        K.pull(pg)
        K.got(pg)
        pg.wait_for_timeout(700)
    pg.wait_for_selector(".kg-drumbtn", timeout=20000)
    K.drum(pg, 8)
    pg.wait_for_selector(".kg-offers", timeout=60000)
    pg.wait_for_timeout(700)


ONEUP = """() => ({
  court: !!document.querySelector('.kg')?.getClientRects().length, frame: !!document.querySelector('.kp-frame')?.getClientRects().length,
  draw: !!document.querySelector('.kp-frame .dg'), tune: !!document.querySelector('.kp-frame .tb'), cloth: document.querySelector('.kp-cloth')?.dataset.at ?? null })"""
lid = lambda pg: btn(pg, "点一下看词", "Tap to see the words")


def one(b, w=390, h=844, names=None, tag="one"):
    print(f"—— one phone, {w} x {h}", flush=True)
    names = names or NAMES
    pg = page(b, f"{w}", w, h, players=names)
    pg.goto(BASE + "g/kings-game/play", wait_until="domcontentloaded")
    pg.wait_for_selector(".kg-window", timeout=60000)
    pg.wait_for_timeout(1500)
    to_order(pg, names)
    # a drawing, for one of them
    btn(pg, "点节目", "A show").click()
    pg.wait_for_selector(".kg-dances")
    pg.wait_for_timeout(700)
    shot(pg, tag + "-sheet")
    pg.locator(".kp-ways button").nth(0).click()
    pg.wait_for_selector(".kg-numbers")
    pg.locator(".kg-numbers .kg-coin").nth(1).click()
    pg.wait_for_timeout(400)
    btn(pg, "盖章下旨", "Seal it").click()
    ok(until(lambda: btn(pg, "开画！", "Draw!").count() == 1 and btn(pg, "开画！", "Draw!").is_enabled(), 40), "开画！ on the king's phone: " + say(pg) + " | " + hint(pg))
    pg.wait_for_timeout(400)
    shot(pg, tag + "-1-found")
    btn(pg, "开画！", "Draw!").click()
    ok(until(lambda: pg.evaluate(ONEUP)["frame"] and not pg.evaluate(ONEUP)["court"] and pg.evaluate(ONEUP)["cloth"] is None, 12), "the drawing has the screen, the court's out of it")
    pg.wait_for_timeout(500)
    shot(pg, tag + "-2-lid")
    lid(pg).click()
    pg.wait_for_timeout(1300)
    ok(pg.locator(".draw-choice").count() == 3, "three words under the lid")
    shot(pg, tag + "-3-words")
    pg.locator(".draw-choice").first.click()
    pg.wait_for_selector(".dg-pens, .dg-clock", timeout=9000)
    pg.wait_for_timeout(400)
    squiggle(pg)
    shot(pg, tag + "-4-draw")
    ok(pg.locator(".dg-people li").count() == len(names) and not pg.locator(".dg-pts").count(), "everyone under it, and nobody's points")
    pg.locator(".dg-people li button").first.click()
    pg.wait_for_selector(".is-timed", timeout=9000)
    pg.wait_for_timeout(500)
    shot(pg, tag + "-5-word")
    btn(pg, "^回大殿", "^Back to court").click()
    ok(until(lambda: pg.evaluate(ONEUP)["court"] and not pg.evaluate(ONEUP)["frame"] and pg.evaluate(ONEUP)["cloth"] is None, 12), "back at court")
    pg.wait_for_timeout(1900)
    ok(L("猜中了", "They got it") in say(pg) and pg.locator(".kp-played .draw-replay").count() == 1, f"{say(pg)} | {hint(pg)}, and the drawing in the edict")
    shot(pg, tag + "-6-out")
    keepsake(pg, tag + "-6-keep")
    ok(not pg.locator(".stamp-layer").count(), "nobody pays")
    # again, and nobody gets it
    btn(pg, "不服，再来", "Rematch").click()
    lid(pg).wait_for(timeout=9000)
    until(lambda: pg.evaluate(ONEUP)["cloth"] is None)
    pg.wait_for_timeout(300)
    lid(pg).click()
    pg.wait_for_timeout(1300)
    pg.locator(".draw-choice").nth(1).click()
    pg.wait_for_selector(".dg-clock", timeout=9000)
    squiggle(pg)
    pg.locator(".dg-clock").click()
    btn(pg, "没人猜到", "Nobody got it").click()
    ok(until(lambda: pg.evaluate(ONEUP)["court"] and pg.evaluate(ONEUP)["cloth"] is None, 14), "nobody: back by itself")
    ok(until(lambda: L("没人猜中", "Nobody got it") in say(pg), 4), f"{say(pg)} | {hint(pg)}")
    ok(until(lambda: pg.locator(".stamp-layer").count() == 1, 6), "and whoever drew it drinks")
    pg.wait_for_timeout(500)
    shot(pg, tag + "-7-stamp")
    K.paid([pg])
    pg.wait_for_timeout(1500)
    ok(not pg.locator(".stamp-layer").count(), "once")
    shot(pg, tag + "-8-after")
    # the phone's back button: it doesn't count
    btn(pg, "不服，再来", "Rematch").click()
    lid(pg).wait_for(timeout=9000)
    until(lambda: pg.evaluate(ONEUP)["cloth"] is None)
    pg.go_back()
    ok(until(lambda: pg.evaluate(ONEUP)["court"] and pg.evaluate(ONEUP)["cloth"] is None, 12) and L("不算", "doesn't count") in say(pg), f"back: {say(pg)}")
    btn(pg, "下一轮", "Next round").click()
    pg.wait_for_timeout(1500)
    to_order(pg, names)
    # a race, the first two of them that aren't the king
    btn(pg, "点节目", "A show").click()
    pg.wait_for_selector(".kg-dances")
    pg.wait_for_timeout(600)
    pg.locator(".kp-recs button").nth(1).click()
    pg.wait_for_selector(".kg-numbers")
    for k in range(3):
        pg.locator(".kg-numbers .kg-coin").nth(k).click()
        pg.wait_for_timeout(80)
    pg.wait_for_timeout(300)
    shot(pg, tag + "-t0-desk")
    btn(pg, "盖章下旨", "Seal it").click()
    ok(until(lambda: btn(pg, "开抢！", "Go!").count() == 1 and btn(pg, "开抢！", "Go!").is_enabled(), 40), "开抢！: " + say(pg) + " | " + hint(pg))
    btn(pg, "开抢！", "Go!").click()
    ok(until(lambda: pg.evaluate(ONEUP)["tune"] and pg.evaluate(ONEUP)["cloth"] is None, 14), "the record player has the screen")
    pads = pg.locator(".kp-frame .bz button")
    ok(until(lambda: pads.count() == 3), "three of them, a 团子 each")
    pg.wait_for_timeout(1500)
    shot(pg, tag + "-t1-song")
    for k in range(3):
        ok(until(lambda: pg.locator(".tb").get_attribute("data-step") == "play", 20), f"song {k + 1}")
        pads.nth(k % 2).click()
        ok(until(lambda: pg.locator(".tb").get_attribute("data-step") == "answer", 5), "slapped")
        pg.wait_for_timeout(700)
        if k == 0:
            shot(pg, tag + "-t2-answer")
        pg.locator(".kp-frame .fo button").first.click()
        until(lambda: pg.locator(".tb").get_attribute("data-step") in ("reveal", "wrong", "play"), 5)
        if until(lambda: pg.locator(".stamp-layer").count(), 2):
            K.paid([pg])
            until(lambda: pg.locator(".tb").get_attribute("data-step") in ("play", "reveal"), 6)
        if pg.locator(".tb").get_attribute("data-step") == "play":
            # (nobody else knows it: held to see)
            r = pg.locator(".tb-acts .btn").first.bounding_box()
            pg.mouse.move(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
            pg.mouse.down()
            until(lambda: pg.locator(".tb").get_attribute("data-step") == "reveal", 5)
            pg.mouse.up()
        ok(until(lambda: pg.locator(".tb").get_attribute("data-step") == "reveal", 6), "it's out")
        pg.wait_for_timeout(900)
        if k == 2:
            shot(pg, tag + "-t3-last")
            btn(pg, "^回大殿", "^Back to court").click()
        else:
            btn(pg, "下一首", "Next song").click()
    ok(until(lambda: pg.evaluate(ONEUP)["court"] and not pg.evaluate(ONEUP)["frame"] and pg.evaluate(ONEUP)["cloth"] is None, 12), "back at court")
    pg.wait_for_timeout(1200)
    print("      ", say(pg), "|", hint(pg))
    shot(pg, tag + "-t4-out")
    pg.wait_for_timeout(1500)
    K.paid([pg])
    ok(not pg._errs, "no errors: " + str(pg._errs))
    pg.context.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.webkit.launch() if os.environ.get("ENGINE") == "webkit" else p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for what in WHAT:
            if what == "one":
                one(b)
                one(b, 360, 640, NAMES[:3], "small")
            else:
                online(b, what)
        b.close()
    print("\n" + ("all passed" if not fails else f"{len(fails)} failed:\n  " + "\n  ".join(fails)))
    sys.exit(1 if fails else 0)
