"""打碟 · DJ Booth, a rough night: what goes wrong at a real party, in browsers (a TV and two phones).

A song plays whole, and then: the TV's page is refreshed; the TV loses its Wi-Fi for a while, songs asked
for and one skipped meanwhile; a phone loses its signal, and what it's asked for then; a second screen
opens the same table; the TV's browser is closed and the table opened again in another. The song that's
playing goes on where it was, once, on one screen; nothing asked for is lost without a word.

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
    return pg.evaluate("() => { const s = window.__room?.game?.deck?.song; return s ? (Date.now() - s.at) / 1000 : null; }")


def yt(tv):
    return tv.evaluate("() => window.__yt ? { video: window.__yt.video, t: window.__yt.t, state: window.__yt.state, muted: window.__yt.muted, log: window.__yt.log.slice(-14) } : null")


def new_tv(browser):
    ctx = browser.new_context(viewport={"width": 1600, "height": 900})
    tv = stand_in(ctx.new_page())
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); window.__ytConf = { length: 240 };" % json.dumps(json.dumps({"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []})))
    tv.set_default_timeout(60000)
    return tv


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
    shot(tv, "1-playing")

    print("== the TV's page is refreshed in the middle of a song")
    tv.reload(wait_until="domcontentloaded")
    ok(until(lambda: deck(tv).get("song", {}).get("id") == first, 20000), "it comes back to the same table, the same song")
    tv.wait_for_timeout(1500)
    shot(tv, "2-refreshed")
    print("   on the screen:", tv.evaluate("() => (document.activeElement?.className || '') + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 220)"))
    shot(ben, "2-phone-tv-refreshed")
    print("   on a phone meanwhile:", ben.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ').slice(0, 260)"))
    ben.wait_for_timeout(8000)
    shot(ben, "2-phone-tv-refreshed-later")
    print("   and later:", ben.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ').slice(0, 260)"), ben.evaluate("() => JSON.stringify(window.__room.game.speaker)"))
    ok(tv.evaluate("() => document.activeElement?.classList.contains('tvx-start')"), "接着放 is what a remote's OK would press")
    tv.keyboard.press("Enter")
    right_place(tv, "refreshed, and 接着放")
    ok(abs((place(ben) or -99) - (place(tv) or 99)) < 1, f"the phones' bar says the same ({place(ben)}, {place(tv)})")

    print("== the TV loses its Wi-Fi for a while")
    ask(ben, "江南")
    ok(until(lambda: len(deck(amy).get("reqs") or []) + bool(deck(amy).get("up")) == 1, 5000), "another song waits")
    log0 = len(tv.evaluate("() => window.__yt.log"))
    down(tv)
    tv.wait_for_timeout(9000)
    shot(tv, "3-tv-offline")
    shot(amy, "3-phone-while-tv-offline")
    print("   on the TV:", tv.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ').slice(0, 200)"))
    ok(yt(tv)["state"] == 1, "its video plays on meanwhile")
    ask(amy, "十年")
    amy.wait_for_timeout(1500)
    up(tv)
    ok(until(lambda: len(deck(tv).get("reqs") or []) + bool(deck(tv).get("up")) == 2, 30000), "back: it knows what was asked for meanwhile")
    right_place(tv, "back on the Wi-Fi")
    more = [x for x in tv.evaluate("(n) => window.__yt.log.slice(n)", log0) if x[1] in ("seekTo", "playVideo", "pauseVideo", "ad over")]
    ok(len([x for x in more if x[1] == "pauseVideo"]) == 0, f"the song never stopped ({more})")

    print("== 切歌 while the TV's away")
    down(tv)
    tv.wait_for_timeout(1500)
    ben.locator(".djr-mini .djr-key").nth(2).click()
    ok(until(lambda: deck(ben).get("song", {}).get("id") not in (None, first) or not deck(ben).get("song"), 12000), "the phones move on")
    ben.wait_for_timeout(5000)
    up(tv)
    ok(until(lambda: deck(tv).get("song") and deck(tv)["song"]["id"] == (deck(ben).get("song") or {}).get("id"), 40000), "the TV catches up with them")
    right_place(tv, "after a 切歌 it missed")

    print("== a phone loses its signal")
    n0 = len(deck(tv).get("reqs") or []) + bool(deck(tv).get("up"))
    down(amy)
    amy.wait_for_timeout(2500)
    shot(amy, "4-phone-offline")
    print("   on the phone:", amy.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ').slice(0, 260)"))
    rows = amy.locator(".djr-row button, .djr-song button, .djr-list button")
    print("   buttons on the page:", amy.evaluate("() => [...document.querySelectorAll('.djr button')].slice(0, 40).map((b) => b.className.split(' ')[0] + ':' + (b.getAttribute('aria-label') || b.innerText).replace(/\\s+/g, ' ').slice(0, 16) + (b.disabled ? '*' : ''))"))
    shot(amy, "4b")
    up(amy)
    ok(until(lambda: amy.evaluate("() => window.__ws.readyState") == 1 and deck(amy).get("song"), 30000), "it's back by itself")

    print("== a second screen opens the same table")
    tv2 = new_tv(tv_in)
    tv2.goto(BASE + f"tv/{code}", wait_until="domcontentloaded")
    until(lambda: deck(tv2).get("song"), 20000)
    tv2.wait_for_timeout(6000)
    shot(tv2, "5-second-screen")
    print("   on the second:", tv2.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ').slice(0, 200)"))
    a, b = yt(tv), yt(tv2)
    print("   the first:", a and (a["state"], a["muted"]), " the second:", b and (b["state"], b["muted"]))
    ok(sum(1 for y in (a, b) if y and y["state"] == 1 and not y["muted"]) == 1, "the song is heard from one of them")

    print("== the TV's browser is closed; the table opened again in another")
    tv.context.close()
    tv2.wait_for_timeout(9000)
    print("   on the one that's left:", tv2.evaluate("() => document.body.innerText.replace(/\\s+/g, ' ').slice(0, 200)"), yt(tv2) and yt(tv2)["state"])
    shot(tv2, "6-the-one-left")
    ok(until(lambda: (yt(tv2) or {}).get("state") == 1 and not yt(tv2)["muted"], 40000), "the one that's left plays")
    right_place(tv2, "the one left")

    ok(not tv2._errs and not amy._errs and not ben._errs, f"no errors {tv2._errs} {[e for e in amy._errs + ben._errs][:4]}")
print("\n" + ("all passed" if not fails else f"{len(fails)} FAILED:\n  " + "\n  ".join(fails)), OUT)
sys.exit(1 if fails else 0)
