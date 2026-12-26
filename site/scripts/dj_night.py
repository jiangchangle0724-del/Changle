"""打碟 · DJ Booth: a night's pages for the checks that need no real song (dj_rough_check.py, dj_long_check.py): a TV
and phones with YouTube standing in (dj_tube.py), a line to the room that can be cut, and what a check asks of them."""
import base64, hashlib, io, json, os, re, sys, tempfile, time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone  # noqa: E402
from dj_tube import FAKE_YT, deck  # noqa: E402

BASE = os.environ.get("BASE", "http://127.0.0.1:5173/")
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-night"))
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


def sit(browser, code, name):
    """a phone at the table"""
    g = stand_in(phone(browser, name, LANG))
    g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    g.locator(".join-card input").fill(name)
    g.locator(".join-card button[type=submit]").click()
    ok(until(lambda: g.locator(".djr-tabs").count() == 1, 20000), f"{name} sits down")
    return g


def no_picks(ben):
    """(a phone's) no songs of the DJ's own choosing, the one it opened the night with neither"""
    tell(ben, "autonext", on=False)
    tell(ben, "next")


def open_tv(tv):
    """changle.ca/dj on it: the table's code. (The night's on by itself, on a song of the DJ's, since Dec 25)"""
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    return re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)


def tell(pg, x, **more):
    """a word straight to the room, as a tap on this phone would send it"""
    pg.evaluate("(m) => window.__ws.send(JSON.stringify(m))", {"t": "act", "a": {"a": "g", "g": {"x": x, **more}}})


def ask(ph, name):
    tell(ph, "req", yt=[vid(name), name, "歌手"], key=vid(name).lower().replace("-", "0").replace("_", "0"))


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
