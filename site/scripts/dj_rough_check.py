"""打碟 · DJ Booth, a rough night: what goes wrong at a real party, in browsers (a TV and two phones).

A song plays whole, and then: the TV's page is refreshed; the TV loses its Wi-Fi for a while, songs asked
for and one skipped meanwhile; a phone loses its signal; a second screen opens the same table; the TV's
browser is closed and changle.ca/dj opened in it again. The song goes on from where it stopped, on one
screen; nobody's song goes by unheard; the TV finds its own table again; the phones say what to do.

Needs the two local servers (site/README.md). YouTube's player stands in (dj_tube.py).
usage: python3 scripts/dj_rough_check.py [zh|en]
"""
import base64, hashlib, io, json, os, re, sys, tempfile, time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone  # noqa: E402
from dj_tube import FAKE_YT, deck  # noqa: E402

BASE = "http://127.0.0.1:5173/"
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-rough"))
os.makedirs(OUT, exist_ok=True)
L = lambda zh, en: zh if LANG == "zh" else en


def vid(q):
    return base64.urlsafe_b64encode(hashlib.md5(q.encode()).digest()).decode()[:11]


def yt_api(route):
    q = parse_qs(urlparse(route.request.url).query)
    words = q.get("q", ["x"])[0]
    said = {"hits": [{"id": vid(words), "t": f"{words} (Official MV)", "a": "Official"}]} if "/yt/search" in route.request.url else {"bpm": 104} if "/yt/bpm" in route.request.url else {}
    route.fulfill(status=200, body=json.dumps(said), headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"})


def picture(route):
    from PIL import Image
    h = int(hashlib.md5(route.request.url.encode()).hexdigest()[:6], 16)
    o = io.BytesIO()
    Image.new("RGB", (320, 180), (h & 255, (h >> 8) & 255, (h >> 16) & 255)).save(o, "JPEG")
    route.fulfill(status=200, body=o.getvalue(), headers={"Content-Type": "image/jpeg", "Access-Control-Allow-Origin": "*"})


def stand_in(pg):
    """YouTube standing in, and a line to the room that can be cut (`down`) and mended (`up`)"""
    pg.route("http://127.0.0.1:8787/api/yt/**", yt_api)
    pg.route("https://i.ytimg.com/**", picture)
    pg.route("https://www.youtube.com/iframe_api", lambda r: r.fulfill(status=200, body=FAKE_YT, headers={"Content-Type": "text/javascript"}))
    pg.add_init_script("""(() => { const W = window.WebSocket; window.__wsTries = 0; window.WebSocket = class extends W {
      constructor(u, ...a) { const room = String(u).includes(':8787'); if (room) window.__wsTries++; super(room && window.__down ? 'ws://127.0.0.1:9/' : u, ...a); if (room && !window.__down) window.__ws = this; } }; })();""")
    return pg


def down(pg):
    pg.evaluate("() => { window.__down = true; window.__ws.close(); }")


def up(pg):
    pg.evaluate("() => { window.__down = false; }")


def shot(pg, name):
    pg.screenshot(path=os.path.join(OUT, f"{LANG}-{name}.png"))


def place(pg):
    """how far into its song the room says it is (seconds), as this page sees the room's clock"""
    return pg.evaluate("() => { const d = window.__room?.game?.deck; return d?.song ? ((d.paused || Date.now()) - d.song.at) / 1000 : null; }")


def yt(tv):
    return tv.evaluate("() => window.__yt ? { video: window.__yt.video, t: window.__yt.t, state: window.__yt.state, muted: window.__yt.muted, log: window.__yt.log.slice(-14) } : null")


def new_tv(browser, ctx=None):
    ctx = ctx or browser.new_context(viewport={"width": 1600, "height": 900})
    tv = stand_in(ctx.new_page())
    tv._errs = []
    # (the browser's own note that two pages didn't fade into one another isn't one: party_test.py)
    tv.on("pageerror", lambda e: tv._errs.append(str(e)) if "ViewTransition" not in str(e) else None)
    tv.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); window.__ytConf = { length: 240 };" % json.dumps(json.dumps({"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []})))
    tv.set_default_timeout(60000)
    return tv


def said(pg, sel):
    """the words of what's shown there now ("" when nothing is)"""
    return pg.evaluate("(q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\\s+/g, ' ')).join(' | ')", sel)


def waits(pg):
    """how many songs wait on the 歌单, the one up next with them"""
    d = deck(pg)
    return len([r for r in (d.get("reqs") or []) + [d.get("up")] if r and not r.get("auto")])


def ask(ph, name):
    ph.evaluate("(m) => window.__ws.send(JSON.stringify(m))", {"t": "act", "a": {"a": "g", "g": {"x": "req", "yt": [vid(name), name, "歌手"], "key": name}}})


def right_place(tv, tag, within=2.5):
    """the video on the TV is the song the room says plays, about where the room says it is"""
    got = {}

    def there():
        y, s = yt(tv), deck(tv).get("song")
        if not y or not s or y["state"] != 1 or y["video"] != s.get("yt"):
            return False
        got["y"], got["p"] = y["t"], place(tv)
        return abs(y["t"] - got["p"]) < within
    fine = until(there, 25000, 250)
    ok(fine, f"{tag}: the video plays where the room says the song is ({got.get('y', -1):.1f} s, {got.get('p') or -1:.1f} s)")
    if not fine:
        print("   ", yt(tv), {k: deck(tv).get(k) for k in ("song", "up", "paused", "tap")})


with sync_playwright() as p:
    phones_in = p.chromium.launch()
    tv_in = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(tv_in)
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    code = re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)
    phones = []
    for name in ("Amy", "Ben"):
        g = stand_in(phone(phones_in, name, LANG))
        g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
        g.locator(".join-card input").fill(name)
        g.locator(".join-card button[type=submit]").click()
        ok(until(lambda: g.locator(".djr-tabs").count() == 1, 20000), f"{name} sits down")
        phones.append(g)
    amy, ben = phones
    tv.locator(".tvx-start").click()
    ok(until(lambda: deck(tv).get("grid"), 30000), "the night starts")
    ask(amy, "晴天")
    ok(until(lambda: deck(tv).get("song"), 20000), "a song asked for comes on")
    right_place(tv, "a song on")
    first = deck(tv)["song"]["id"]
    tv.wait_for_timeout(6000)
    shot(tv, "1-playing")

    print("== the TV's page is refreshed in the middle of a song")
    stopped = place(tv)
    tv.reload(wait_until="domcontentloaded")
    ok(until(lambda: (deck(tv).get("song") or {}).get("id") == first, 20000), "it comes back to the same table, the same song")
    ok(until(lambda: deck(ben).get("still"), 6000), "the room holds the song: no screen plays it")
    ben.wait_for_timeout(6500)
    held = place(ben)
    ok(abs(held - stopped) < 2, f"where it stopped ({stopped:.1f} s, held at {held:.1f} s)")
    ok(said(ben, ".djr-nudge") == L("电视停了，去按一下「接着放」", "The TV stopped. Press “Keep the music going” on it"), f"the phones say what to do ({said(ben, '.djr-nudge')})")
    ok(ben.locator(".djr-mini .djr-key.is-main").is_disabled() and L("等电视接着放", "Waiting for the TV") in said(ben, ".djr-now-a"), "and don't pretend it plays")
    ok(not said(ben, ".djr-tv"), "(the TV's there: nothing about finding one)")
    ok(L("歌停在这儿了", "The music") in said(tv, ".tvx-idle h1") and "晴天" in said(tv, ".tvx-idle-side > p"), f"the TV says it too ({said(tv, '.tvx-idle h1')}; {said(tv, '.tvx-idle-side > p')})")
    ok(tv.evaluate("() => document.activeElement?.classList.contains('tvx-start')"), "接着放 is what a remote's OK would press")
    shot(tv, "2-tv-refreshed")
    shot(ben, "2-phone-tv-refreshed")
    tv.keyboard.press("Enter")
    ok(until(lambda: not deck(ben).get("still") and not deck(ben).get("paused"), 8000), "OK pressed: the night goes on")
    right_place(tv, "refreshed, and 接着放")
    ok(place(tv) - held < 12, f"from where it stopped, not where the clock had got to ({held:.1f} s, now {place(tv):.1f} s)")
    ok(abs((place(ben) or -99) - (place(tv) or 99)) < 1 and not said(ben, ".djr-nudge"), "the phones' bar with it, and nothing more to do")

    print("== the TV loses its Wi-Fi for a while")
    ask(ben, "江南")
    ok(until(lambda: waits(amy) == 1, 5000), "another song waits")
    log0 = len(tv.evaluate("() => window.__yt.log"))
    down(tv)
    tv.wait_for_timeout(9000)
    shot(tv, "3-tv-offline")
    shot(amy, "3-phone-tv-offline")
    ok(yt(tv)["state"] == 1, "its video plays on meanwhile")
    ok(code in said(amy, ".djr-tv") and L("连不上电视了", "Can't reach the TV") in said(amy, ".djr-tv"), f"the phones say it's out of reach ({said(amy, '.djr-tv')})")
    ask(amy, "十年")
    amy.wait_for_timeout(1500)
    up(tv)
    ok(until(lambda: waits(tv) == 2, 30000), "back: it knows what was asked for meanwhile")
    right_place(tv, "back on the Wi-Fi")
    ok(until(lambda: not said(amy, ".djr-tv"), 12000), "the phones are quiet about it again")
    stops = [x for x in tv.evaluate("(n) => window.__yt.log.slice(n)", log0) if x[1] == "pauseVideo"]
    ok(not stops and not deck(tv).get("still"), f"the song never stopped {stops}")

    print("== 切歌 while the TV's away")
    down(tv)
    tv.wait_for_timeout(1500)
    ben.locator(".djr-mini .djr-key").nth(2).click()
    ok(until(lambda: (deck(ben).get("song") or {}).get("id") not in (None, first), 15000), "the phones move on")
    up(tv)
    ok(until(lambda: deck(tv).get("song") and deck(tv)["song"]["id"] == (deck(ben).get("song") or {}).get("id"), 40000), "the TV catches up with them")
    right_place(tv, "after a 切歌 it missed")

    print("== a phone loses its signal")
    down(amy)
    amy.wait_for_timeout(2500)
    shot(amy, "4-phone-offline")
    ok(L("网断了", "offline") in amy.evaluate("() => document.body.innerText") or amy.locator(".net-off, .net-lost, [data-offline]").count() > 0 or L("重连", "econnect") in amy.evaluate("() => document.body.innerText"), "it says so")
    up(amy)
    ok(until(lambda: amy.evaluate("() => window.__ws.readyState") == 1 and deck(amy).get("song"), 30000), "it's back by itself")

    print("== a second screen opens the same table")
    tv2 = new_tv(tv_in)
    tv2.goto(BASE + f"tv/{code}", wait_until="domcontentloaded")
    until(lambda: deck(tv2).get("song"), 20000)
    tv2.wait_for_timeout(9000)
    shot(tv2, "5-second-screen")
    a, b = yt(tv), yt(tv2)
    ok(a and a["state"] == 1 and not a["muted"] and not b, "the first plays on, the second plays nothing")
    ok(not deck(ben).get("still") and not deck(ben).get("paused") and not said(ben, ".djr-nudge"), "and the room isn't held for it")
    ok(L("点一首", "Pick a song") in said(tv2, ".tvx-idle h1"), "the second just shows the code")
    tv2.context.close()

    print("== the TV's browser is closed in the middle of a song, and changle.ca/dj opened in it again")
    n = waits(ben)
    song = deck(ben)["song"]["id"]
    stopped = place(ben)
    ctx = tv.context
    tv.close()
    ok(until(lambda: L("连不上电视了", "Can't reach the TV") in said(ben, ".djr-tv"), 12000), "the phones say it's gone, and where to open it")
    shot(ben, "6-phone-tv-closed")
    tv = new_tv(tv_in, ctx)
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    ok(tv.url.endswith(code), f"back at the same table ({code}, {tv.url[-4:]})")
    ok(until(lambda: deck(ben).get("still") and said(ben, ".djr-nudge") and not said(ben, ".djr-tv"), 8000), "the phones: just 接着放 to press")
    ok(tv.locator(".tvx-idle-side .tvx-start").count() == 1 and waits(tv) == n and (deck(tv).get("song") or {}).get("id") == song, f"its song and the {n} that wait are all there")
    shot(tv, "6-tv-again")
    tv.locator(".tvx-start").click()
    right_place(tv, "接着放")
    ok(place(tv) - stopped < 15, f"from where it stopped ({stopped:.1f} s, now {place(tv):.1f} s)")

    print("== someone clicks the video on the TV")
    # (the stand-in has no picture to click: the click's work, and the focus gone into YouTube's page)
    tv.evaluate("() => { document.querySelector('.fake-yt').focus(); window.__yt.userPause(); window.dispatchEvent(new Event('blur')); }")
    ok(until(lambda: deck(ben).get("paused"), 5000), "paused there: the room's paused")
    ben.wait_for_timeout(400)
    ok(ben.locator(".djr-mini .djr-key.is-main").get_attribute("aria-label") == L("播放", "Play"), "and every phone's button says 播放")
    ok(tv.evaluate("() => document.activeElement?.tagName") != "IFRAME", "the keys are this page's again")
    tv.wait_for_timeout(1500)
    tv.evaluate("() => window.__yt.userTap()")
    ok(until(lambda: not deck(ben).get("paused"), 5000), "clicked again: it plays, for everyone")
    right_place(tv, "played on by hand")
    ben.locator(".djr-mini .djr-key.is-main").click()
    ok(until(lambda: yt(tv)["state"] == 2 and deck(tv).get("paused"), 5000), "暂停 on a phone still pauses it")
    tv.wait_for_timeout(2600)
    ok(deck(tv).get("paused"), "and it stays paused")
    ben.locator(".djr-mini .djr-key.is-main").click()
    right_place(tv, "播放 on the phone")

    print("== this screen's own buttons, a video on")
    reach = """() => { const b = document.querySelector('[data-way=exit].tv-ctl'); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const f = document.querySelector('.fake-yt').getBoundingClientRect(); return { up: b.contains(e), over: r.bottom > f.top && r.top < f.bottom && r.right > f.left && r.left < f.right }; }"""
    tv.mouse.move(700, 700)
    tv.mouse.move(720, 720)
    tv.wait_for_timeout(700)
    got = tv.evaluate(reach)
    ok(got["up"] and not got["over"], f"the mouse moved: they can be pressed, and none is on the video ({got})")
    shot(tv, "7-buttons")
    tv.locator("[data-way=exit].tv-ctl").click()
    ok(until(lambda: tv.locator(".ask-way").count() == 1, 3000), "退出 asks first: the songs come from here")
    tv.keyboard.press("Escape")
    ok(until(lambda: tv.locator(".ask-way").count() == 0, 3000) and yt(tv)["state"] == 1, "stay: nothing changed")
    ben.evaluate("(m) => window.__ws.send(JSON.stringify(m))", {"t": "act", "a": {"a": "g", "g": {"x": "full", "on": True}}})
    ok(until(lambda: tv.locator(".dj-tube.is-full").count() == 1, 5000), "the video over the whole TV")
    tv.wait_for_timeout(6000)
    ok(not tv.evaluate(reach)["up"], "(they're gone while nobody moves)")
    tv.mouse.move(900, 6)
    tv.mouse.move(910, 4)
    tv.wait_for_timeout(700)
    ok(tv.evaluate(reach)["up"], "the mouse at the top edge: there they are")
    shot(tv, "7-buttons-over-the-video")

    print("== taken off on purpose: the next one is a new table")
    tv.locator("[data-way=exit].tv-ctl").click()
    tv.locator(".ask-way button").filter(has_text=re.compile("^(退出|Exit)")).click()
    tv.wait_for_url(re.compile(r"5173/(#.*)?$"), timeout=20000)
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    ok(not tv.url.endswith(code), f"a fresh one ({tv.url[-4:]}, not {code})")

    ok(not tv._errs, f"no errors on the TV {tv._errs}")
    mine = [e for e in amy._errs + ben._errs if "127.0.0.1:9" not in e]
    ok(not mine, f"nor on the phones {mine[:4]}")
print("\n" + ("all passed" if not fails else f"{len(fails)} FAILED:\n  " + "\n  ".join(fails)), OUT)
sys.exit(1 if fails else 0)
