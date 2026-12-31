"""国王游戏 · 一起跳: an order that's a dance, played for real (src/party/king/DanceAct.tsx and 一起跳's /party/act).

usage: python3 scripts/king_dance_check.py [base_url] [zh|en] [one] [tv] [phone] [watch]
  one    one phone: a dance picked from the sheet, three numbers called, taught, danced, danced again, left with the
         phone's back button, and the next round; then the smallest phone, with everyone called
  tv     five phones and a TV: it plays on the TV, the king's phone is its remote, a TV that reloads has it again
  phone  five phones and no TV: it plays on the king's phone, the others are told whose to look at
  watch  the same with a phone that only watches lying there as the big screen
Without any of the four: all of them. Needs the site and its rooms server (HANDOFF.md) and 一起跳's pages, built:
`npm ci && npm run build` in games/party-server (this serves them itself on 8793, where the site's dev server looks).
YouTube doesn't play in a data centre: a pretend one stands in for it (games/party-server/scripts/song-yt-check.cjs's).
Pictures go to $SHOTS.
"""
import glob, http.server, json, os, re, sys, threading, time, urllib.request
from playwright.sync_api import sync_playwright

import king_moves as K

ARGS = sys.argv[1:]
BASE = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:5173/")
LANG = next((a for a in ARGS if a in ("zh", "en")), "zh")
WHAT = [a for a in ARGS if a in ("one", "tv", "phone", "watch")] or ["one", "tv", "phone", "watch"]
OUT = os.environ.get("SHOTS", "/tmp/king_dance_check")
os.makedirs(OUT, exist_ok=True)
PARTY = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "games", "party-server")
COVERS = os.path.join(PARTY, "assets", "covers", "*.webp")
SONG = "song-gangnam-style"
NAMES = ["小明", "Ann", "大熊", "小雨", "Cathy"]
fails = []


def L(zh, en):
    return zh if LANG == "zh" else en


def ok(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg, flush=True)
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


def fake_youtube():
    src = open(os.path.join(PARTY, "scripts", "song-yt-check.cjs"), encoding="utf8").read()
    at = src.index("const FAKE_YT = `") + len("const FAKE_YT = `")
    return src[at : src.index("`;", at)]


def serve_party():
    """一起跳's built pages on 8793, unless something's there already."""
    try:
        return urllib.request.urlopen("http://127.0.0.1:8793/party/act", timeout=2) and None
    except Exception:
        pass
    root = os.path.join(PARTY, "dist", "client")
    if not os.path.exists(os.path.join(root, "party", "act.html")):
        sys.exit("build 一起跳's pages first: npm ci && npm run build in games/party-server")

    class Pages(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a):
            super().__init__(*a, directory=root)

        def translate_path(self, path):
            p = super().translate_path(path)
            return p if os.path.exists(p) else p + ".html"

        def log_message(self, *a):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 8793), Pages)
    threading.Thread(target=server.serve_forever, daemon=True).start()


def page(browser, name, w=390, h=844, players=None, mobile=True):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, has_touch=mobile, is_mobile=mobile)
    kept = {"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(players or [])]}
    ctx.add_init_script(f"sessionStorage.setItem('lazysusan.entered','1');if(!localStorage.getItem('lazysusan.settings.v1'))localStorage.setItem('lazysusan.settings.v1', {json.dumps(json.dumps(kept))});")
    ctx.add_init_script(fake_youtube())
    # (Cloudflare's visitor count is for people: AGENTS.md)
    ctx.route(re.compile(r"youtube\.com|cloudflareinsights|/cdn-cgi/rum"), lambda r: r.abort())
    pg = ctx.new_page()
    pg._name = name
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)[:200]))
    return pg


def shot(pg, tag):
    pg.screenshot(path=os.path.join(OUT, f"{LANG}-{tag}-{pg._name}.png"), timeout=60000)


btn = lambda pg, zh, en: pg.get_by_role("button", name=re.compile(L(zh, en)))
room = lambda pg: pg.evaluate("() => window.__room")
view = lambda pg: pg.evaluate("() => window.__room && window.__room.game")
me = lambda pg: pg.evaluate("() => window.__room && window.__room.you")
say = lambda pg: pg.locator(".kg-say").last.inner_text().replace("\n", "")
# the stage over the court: not there, getting ready, open or leaving; and where the dance is, asked through this page
act = lambda pg: pg.evaluate("() => { const e = document.querySelector('.kg-act'); return e && (e.classList.contains('is-leaving') ? 'leaving' : e.classList.contains('is-open') ? 'open' : 'ready'); }")
step = lambda pg: pg.evaluate("() => document.querySelector('.kg-act iframe')?.contentWindow?.partyDebug?.step() ?? null")
asked = lambda pg: pg.evaluate("() => window.partyAct?.ask()")
inside = lambda pg: next(f for f in pg.frames if "/party/act" in f.url)


def press(pg, zh, en):
    inside(pg).get_by_role("button", name=re.compile(L(zh, en))).click()


def order(king, nums=(2, 3, 4), everyone=False, tag=None):
    """The king picks a dance from the sheet, calls the numbers (or everyone), and seals it."""
    king.wait_for_selector(".kg-offers", timeout=60000)
    king.wait_for_timeout(1000)
    btn(king, "点节目", "A show").click()
    king.wait_for_selector(".kg-dances")
    king.wait_for_timeout(700)
    ok(king.locator('.kg-dances li img[src*="/party/covers/"]').count() == len(glob.glob(COVERS)), "every dance there is, by its cover")
    if tag:
        shot(king, tag + "-dances")
    king.locator(".kg-dances li button").filter(has=king.locator(f'img[src*="{SONG}"]')).click()
    king.wait_for_selector(".kg-everyone")
    king.wait_for_timeout(500)
    ok(btn(king, "盖章下旨", "Seal it").is_disabled(), "no seal before anybody's called")
    if everyone:
        king.locator(".kg-everyone").click()
    else:
        for n in nums:
            king.locator(".kg-numbers .kg-coin").nth(n - 1).click()
            king.wait_for_timeout(90)
    king.wait_for_timeout(500)
    if tag:
        shot(king, tag + "-draft")
    btn(king, "盖章下旨", "Seal it").click()


def fits(pg, what):
    r = pg.evaluate("""() => ({ small: [...document.querySelectorAll('.kg button, .kg-dock button, .kg-dances button')].map(b => b.getBoundingClientRect()).filter(r => r.width && Math.min(r.width, r.height) < 43.5).length,
      cut: [...document.querySelectorAll('.kg-dock button')].filter(b => b.scrollWidth > b.clientWidth + 1).length, wide: document.documentElement.scrollWidth - innerWidth })""")
    ok(r == {"small": 0, "cut": 0, "wide": 0}, f"{what}: everything fits and is big enough to press {r}")


def one(browser):
    for w, h, everyone in ((390, 844, False), (320, 568, True)):
        pg = page(browser, f"{w}x{h}", w, h, players=NAMES)
        pg.goto(BASE + "g/kings-game/play", wait_until="domcontentloaded")
        pg.wait_for_selector(".kg-window")
        pg.wait_for_timeout(1500)
        for _ in NAMES:
            K.pull(pg)
            btn(pg, "记住了", "Got it").click()
            pg.wait_for_timeout(900)
        until(lambda: btn(pg, "敲！", "Drum!").count() == 1)
        pg.wait_for_timeout(500)
        K.drum(pg, 10)
        pg.wait_for_selector(".kg-offers", timeout=60000)
        fits(pg, f"{w}x{h}: the three orders")
        order(pg, everyone=everyone, tag="one")
        ok(until(lambda: btn(pg, "开跳！", "Dance!").is_enabled(), 30), f"{w}x{h}: found, and 开跳！")
        pg.wait_for_timeout(900)
        fits(pg, f"{w}x{h}: the order")
        ok(until(lambda: act(pg) == "ready") and pg.locator(".kg-act").evaluate("e => getComputedStyle(e).visibility") == "hidden", "the stage gets ready out of sight")
        btn(pg, "开跳！", "Dance!").click()
        ok(until(lambda: step(pg) == "title"), "开跳: it's up")
        who = asked(pg)["who"]
        ok(len(who) == (5 if everyone else 3) and (who[0]["hat"] == "crown") == (everyone or who[0]["hat"] == "crown"), f"with {[x['name'] for x in who]} on it")
        ok(until(lambda: step(pg) == "learn", 40), "two moves are taught")
        pg.wait_for_timeout(3000)
        shot(pg, "one-learn")
        press(pg, "会了，直接跳", "Got it. Music!")
        ok(until(lambda: step(pg) == "dance", 40), "the music")
        pg.wait_for_timeout(5000)
        shot(pg, "one-dance")
        ok(until(lambda: act(pg) is None, 60), "danced to its end, and the court is back")
        pg.wait_for_timeout(600)
        fits(pg, f"{w}x{h}: after it")
        pg.locator(".kg-again").click()
        ok(until(lambda: step(pg) == "dance", 25), "once more, straight to the music")
        pg.go_back()
        ok(until(lambda: act(pg) is None) and "/play" in pg.url, "the phone's back button leaves the dance, not the game")
        btn(pg, "做到了，下一轮", "Done. Next round").click()
        ok(until(lambda: L("第 2 轮", "Round 2") in pg.locator(".ui-game-status").inner_text(), 12), "the next round")
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.context.close()


def net(browser, how):
    tv = page(browser, "TV", 1600, 900, mobile=False)
    tv.goto(BASE + "tv?g=kings-game", wait_until="domcontentloaded")
    code = until(lambda: room(tv)["code"])

    def join(name):
        g = page(browser, name)
        g.goto(BASE + f"t/{code}", wait_until="domcontentloaded")
        g.get_by_placeholder(L("你的名字", "Your name")).fill(name)
        g.get_by_role("button", name=L("坐下", "Sit down"), exact=True).click()
        until(lambda: room(g))
        return g

    phones = [join(n) for n in NAMES]
    if how != "tv":
        tv.context.close()
        tv = None
        time.sleep(6)
    if how == "watch":
        tv = join("Wendy")
        tv.locator(".table-btn").click()
        tv.wait_for_timeout(500)
        tv.locator(".ts-tv", has_text=re.compile("投到电视|Put it on a TV")).click()
        tv.locator(".cast-phone", has_text=re.compile("我的手机|My phone")).click()
        tv.keyboard.press("Escape")
        tv.wait_for_timeout(500)
    host = next(g for g in phones if room(g)["host"] == me(g))
    host.get_by_role("button", name=re.compile(L("^开始", "^Start"))).first.click()
    ok(until(lambda: view(host)["id"] == "king"), f"{how}: King's Game is on")
    for g in phones:
        g.wait_for_selector(".kg-court", state="attached", timeout=90000)
    phones[0].wait_for_timeout(1500)
    for g in phones:
        K.pull(g)
    for g in phones:
        btn(g, "记住了", "Got it").click()
        g.wait_for_timeout(120)
    until(lambda: view(host)["phase"] == "crown")
    K.drum(phones[0], 4)
    king = next(g for g in phones if me(g) == view(host)["king"])
    order(king)
    ok(until(lambda: btn(king, "开跳！", "Dance!").count() == 1, 40), "sealed, found, and the king has 开跳！")
    king.wait_for_timeout(500)
    stage = tv or king
    called = [g for g in phones if g is not king and me(g) in [c["id"] for c in view(king)["called"]]]
    ok(until(lambda: act(stage) == "ready") and all(act(g) is None for g in phones if g is not stage), f"the stage gets ready on {stage._name}, and nowhere else")
    until(lambda: step(stage) == "wait", 60)
    btn(king, "开跳！", "Dance!").click()
    ok(until(lambda: step(stage) == "learn", 40), "it opens there, and teaches")
    want = L("看大屏幕", "big screen") if tv else L("的手机", "'s phone")
    ok(all(until(lambda: want in say(g)) for g in called), f"the ones called are told where to look ({say(called[0]) if called else ''})")
    stage.wait_for_timeout(3000)
    shot(stage, how + "-learn")
    if tv:
        ok(btn(king, "不跳了", "Stop").count() == 1 and all(g.locator(".kg-dock button").count() == 0 for g in called), "the king's phone is its remote, and nobody else has anything to press")
        if how == "tv":
            tv.reload(wait_until="domcontentloaded")
            ok(until(lambda: step(tv) == "learn", 60), "a TV that reloads has it again")
        btn(king, "会了，直接跳", "Got it. Music!").click()
    else:
        press(stage, "会了，直接跳", "Got it. Music!")
    ok(until(lambda: step(stage) == "dance", 40) and until(lambda: view(king)["dance"]["say"] == "dance"), "on with the music, and the table knows")
    stage.wait_for_timeout(5000)
    shot(stage, how + "-dance")
    ok(until(lambda: view(king)["dance"]["say"] == "over", 60) and until(lambda: act(stage) is None), "danced, and the court is back")
    shot(king, how + "-after")
    king.locator(".kg-again").click()
    ok(until(lambda: step(stage) == "dance", 30), "once more, straight to the music")
    if tv:
        btn(king, "不跳了", "Stop").click()
    else:
        press(stage, "不跳了", "Stop")
    ok(until(lambda: act(stage) is None), "enough: it's gone at once")
    btn(king, "做到了，下一轮", "Done. Next round").click()
    ok(until(lambda: view(king)["phase"] == "deal" and view(king)["round"] == 2), "the next round")
    for g in phones + ([tv] if tv else []):
        ok(not g._errs, f"{g._name}: no errors {g._errs[:2]}")
        g.context.close()


serve_party()
with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    if "one" in WHAT:
        one(b)
    for how in ("tv", "phone", "watch"):
        if how in WHAT:
            net(b, how)
    b.close()
print("\nFAILED:\n  " + "\n  ".join(fails) if fails else "\nall passed")
sys.exit(1 if fails else 0)
