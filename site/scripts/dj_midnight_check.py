"""打碟 · DJ Booth, 跨年 and 春节 (Dec 21): a TV and three phones through a new year's midnight, in browsers.

The evening before, 点歌 on the phones has the card for the year's first song: one puts a song forward,
another votes for it, a third wants another; the TV shows the time left and the song ahead. The last ten
seconds: the same number on the TV and every phone, the phones in their own colours, the song's sound
down. Midnight: the year on every screen, the song playing ends and the one most wanted goes on as the
new year's first, said so on the TV and on the night's record. Then a table whose host turned it off:
nothing at midnight. Reduced motion (--calm): the number changes, nothing flies.

The table is in Vancouver, but its TV is a box set to Beijing's time and one phone is on Los Angeles's,
an hour behind (Dec 22: B.C. keeps UTC-7 all year, and not every device knows): all of them count down
to Vancouver's midnight.

Needs the two local servers (site/README.md), the rooms server started with `--var DEV_ANY_DAY:1` (its
midnight comes on any day; the pages' clocks are moved by ?now=, which only local runs read).
usage: python3 scripts/dj_midnight_check.py [zh|en] [nye|cny] [--calm]
"""
import base64, datetime, hashlib, io, json, os, re, sys, tempfile, time
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails  # noqa: E402
from dj_tube import FAKE_YT, deck  # noqa: E402

BASE = "http://127.0.0.1:5173/"
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
KIND = next((a for a in sys.argv[1:] if a in ("nye", "cny")), "nye")
CALM = "--calm" in sys.argv
ZH = LANG == "zh"
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-midnight"))
os.makedirs(OUT, exist_ok=True)
L = lambda zh, en: zh if ZH else en
KEY = "nye2027" if KIND == "nye" else "cny2027"
MIDNIGHT = datetime.datetime(2027, 1, 1) if KIND == "nye" else datetime.datetime(2027, 2, 6)
WORD = L("2027", "2027") if KIND == "nye" else L("羊年", "Year of the Goat")
T0 = time.time()
START = 80  # seconds before midnight the check begins at
errs = []


def left():
    return START - (time.time() - T0)


def clock():
    """What a page opened now is told the time is, in Vancouver: one moment, whatever the page's own time zone."""
    return (MIDNIGHT - datetime.timedelta(seconds=left())).isoformat(timespec="milliseconds") + "-07:00"


def yt_api(route):
    q = parse_qs(urlparse(route.request.url).query)
    hdr = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
    words = q.get("q", ["x"])[0]
    vid = base64.urlsafe_b64encode(hashlib.md5(words.encode()).digest()).decode()[:11]
    body = {"bpm": 104} if "/yt/bpm" in route.request.url else {"hits": [{"id": vid, "t": words, "a": "Official"}]}
    route.fulfill(status=200, body=json.dumps(body), headers=hdr)


def picture(route):
    from PIL import Image

    h = int(hashlib.md5(route.request.url.encode()).hexdigest()[:6], 16)
    o = io.BytesIO()
    Image.new("RGB", (320, 180), (h & 255, (h >> 8) & 255, (h >> 16) & 255)).save(o, "JPEG")
    route.fulfill(status=200, body=o.getvalue(), headers={"Content-Type": "image/jpeg", "Access-Control-Allow-Origin": "*"})


def page(b, name, w, h, touch, zone="America/Vancouver"):
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch, reduced_motion="reduce" if CALM else "no-preference", timezone_id=zone)
    pg = ctx.new_page()
    # (what Cloudflare says of whoever asks: they're in Canada)
    pg.route("**/cdn-cgi/trace", lambda r: r.fulfill(status=200, body="fl=1\nloc=CA\ntls=TLSv1.3\n", headers={"Content-Type": "text/plain"}))
    pg.on("pageerror", lambda e: errs.append(f"{name}: {e}"))
    pg.route("http://127.0.0.1:8787/api/yt/**", yt_api)
    pg.route("https://i.ytimg.com/**", picture)
    pg.route("https://www.youtube.com/iframe_api", lambda r: r.fulfill(status=200, body=FAKE_YT, headers={"Content-Type": "text/javascript"}))
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); window.__djAnyGl = true; window.__ytConf = { length: 200 };" % json.dumps(json.dumps({"lang": LANG, "sound": not touch, "music": False, "customPenalty": "", "players": []})))
    pg.set_default_timeout(60000)
    return pg


def table(tvb, phb, names, tv_zone="America/Vancouver"):
    tv = page(tvb, "TV", 1600, 900, False, tv_zone)
    tv.goto(f"{BASE}dj?now={clock()}", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    code = re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)
    phones = []
    for n in names:
        g = page(phb, n, 390, 844, True, "America/Los_Angeles" if n == "Cat" else "America/Vancouver")
        g.goto(f"{BASE}?now={clock()}#/r/{code}", wait_until="networkidle")
        g.locator(".join-card input").fill(n)
        g.locator(".join-card button[type=submit]").click()
        ok(until(lambda: g.evaluate("() => !!window.__room"), 15000), f"{n} is in")
        phones.append(g)
    tv.get_by_role("button", name=L("开始派对", "Start the party")).first.click()
    ok(until(lambda: deck(tv).get("grid"), 25000), "the sound's on")
    return tv, phones


first = lambda pg: pg.evaluate("() => window.__room.game.first")
shot = lambda pg, name: pg.screenshot(path=os.path.join(OUT, f"{KIND}-{LANG}-{name}.png"))
wait_till = lambda pg, s: pg.wait_for_timeout(max(0, int((left() - s) * 1000)))

with sync_playwright() as p:
    tvb = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    phb = p.chromium.launch()
    tv, (amy, ben, cat) = table(tvb, phb, ["Amy", "Ben", "Cat"], "Asia/Shanghai")
    ok(until(lambda: first(tv).get("off") == -420, 6000), f"a TV on Beijing's time, a phone on Los Angeles's: the table goes by Vancouver's ({first(tv).get('off')})")

    print("== the evening before")
    ok(amy.locator(".djr-first").count() == 1, "点歌 has the card for the year's first song")
    names = amy.locator(".djr-songs .djr-song-t").all_inner_texts()
    row = lambda pg, i: pg.locator(f".djr-song:has(.djr-song-t:text-is(\"{names[i]}\"))").first
    row(amy, 0).click()
    ok(until(lambda: deck(tv).get("song") or deck(tv).get("up"), 8000), "a song asked for as ever")
    amy.locator(".djr-first-add").click()
    ok(amy.locator(".djr-first.is-picking").count() == 1, "pressed: the next song tapped is put forward")
    row(amy, 3).click()
    ok(until(lambda: [x["text"] for x in first(tv)["list"]] == [names[3]], 5000), f"put forward: {names[3]}")
    ok(amy.locator(".djr-first.is-picking").count() == 0, "and the card's back")
    ben.locator(".djr-first li button").first.click()
    ok(until(lambda: len(first(tv)["list"][0]["votes"]) == 2, 5000), "a vote from another phone")
    cat.locator(".djr-first-add").click()
    row(cat, 4).click()
    ok(until(lambda: len(first(tv)["list"]) == 2, 5000), "a third wants another")
    shot(cat, "1-phone")
    ok(until(lambda: names[3] in tv.locator(".tvx-mid-chip").inner_text(), 5000), f"the TV: the time left, and the song ahead ({' '.join(tv.locator('.tvx-mid-chip').inner_text().split())})")
    ok(until(lambda: deck(tv).get("song"), 20000), "a song plays")
    was = deck(tv)["song"]["id"]
    shot(tv, "2-tv")

    print(f"== the last ten seconds ({left():.0f} s to go)")
    ok(left() > 11, "in time for them")
    wait_till(tv, 9.7)
    ok(until(lambda: tv.locator(".tvx-mid.is-count").count() == 1, 3000), "the count over the stage")
    # (each page notes for itself when a number comes: asked from here, one page after another, a slow one hides the
    # others' numbers. A page's ?now= starts as its script runs, a moment after the address was made: its own lag stays
    # the same, so its numbers have to come a second apart; on the site there's none. The TV here draws its 3D floor
    # without a graphics chip: a little late now and then)
    pages = (("TV", tv, ".tvx-mid-disc b"), ("Amy", amy, ".djr-mid-n"), ("Ben", ben, ".djr-mid-n"), ("Cat", cat, ".djr-mid-n"))
    for _, pg, sel in pages:
        pg.evaluate("""(s) => { const seen = (window.__counted = {}); setInterval(() => { const n = document.querySelector(s)?.textContent ?? '';
          if (/^\\d+$/.test(n) && !(n in seen)) seen[n] = performance.now() / 1000; }, 30); }""", sel)
    wait_till(tv, 0.6)
    seen = {n: {int(k): v for k, v in pg.evaluate("() => window.__counted").items()} for n, pg, _ in pages}
    for n, s in seen.items():
        lag = [k + at for k, at in s.items() if k < max(s)]
        ok(len(lag) >= (3 if n == "TV" else 5) and max(lag) - min(lag) < (1.4 if n == "TV" else 0.75), f"{n}: a number a second ({', '.join(str(k) for k in sorted(s, reverse=True))}; {max(lag, default=0) - min(lag, default=0):.2f} s between the earliest and the latest)")
    ok(len(seen) == 4, "on the TV and every phone")
    ok(tv.evaluate("() => window.__tube.loud") < 50, "the song's sound down under it")
    colours = {pg.locator(".djr-mid").evaluate("(e) => getComputedStyle(e).getPropertyValue('--n')") for pg in (amy, ben, cat)} if left() > 0 else set()
    print(f"   the phones' colours: {sorted(colours)}")

    print("== midnight")
    ok(until(lambda: tv.locator(".tvx-mid.is-here").count() == 1, 6000) and re.sub(r"\s", "", WORD) == re.sub(r"\s", "", tv.locator(".tvx-mid-year b").inner_text()), f"the year on the TV: {WORD}")
    ok(until(lambda: WORD in amy.locator(".djr-mid").inner_text(), 3000), "and on the phones")
    shot(tv, "3-tv-year")
    shot(amy, "4-phone-year")
    ok(until(lambda: first(tv)["done"] == KEY, 9000), "the room has it")
    ok(until(lambda: (deck(tv).get("song") or {}).get("id") not in (None, was), 30000), "the song on ended, another plays")
    one = deck(tv)["heard"][-1]
    ok(one["text"] == names[3] and one.get("first") == KEY, f"the one most wanted ({one['text']}, {one.get('first')})")
    ok(until(lambda: tv.evaluate("() => window.__tube.loud") == 100, 5000), "its sound whole again")
    ok(until(lambda: tv.locator(".tvx-mid").count() == 0 and amy.locator(".djr-mid").count() == 0, 15000), "the screens clear")
    shot(tv, "5-tv-first")
    ok(amy.locator(".djr-first").count() == 0, "the card's gone")
    amy.evaluate("() => 0")
    amy.locator(".djr-tabs button").nth(1).click()
    amy.get_by_role("button", name=L("派对设置", "Settings")).click()
    amy.get_by_role("button", name=L("散场，出今晚的海报", "End the night with a poster")).click()
    amy.get_by_role("button", name=L("散场", "Call it a night"), exact=True).click()
    ok(until(lambda: tv.locator(".tvx-end-songs em").count() == 1, 15000), f"the night's record says which was the first ({tv.locator('.tvx-end-songs em').inner_text()})")
    tv.wait_for_timeout(1500)
    shot(tv, "6-tv-record")
    ok(until(lambda: amy.locator(".djr-end-songs").count() == 1, 8000) and tv.locator(".tvx-end-songs em").inner_text() in amy.locator(".djr-end-songs").inner_text(), "and so do the phones")
    amy.wait_for_timeout(2500)
    shot(amy, "7-phone-record")

    print("== a table whose host turned it off")
    T0, START = time.time(), 30
    tv2, (dan,) = table(tvb, phb, ["Dan"])
    dan.locator(".djr-tabs button").nth(1).click()
    dan.get_by_role("button", name=L("派对设置", "Settings")).click()
    sw = dan.get_by_role("switch", name=re.compile(L("零点倒数", "The countdown to midnight")))
    ok(sw.count() == 1 and sw.get_attribute("aria-checked") == "true", "派对设置 has its switch, on")
    sw.click()
    ok(until(lambda: first(tv2)["on"] is False, 5000), "off")
    dan.keyboard.press("Escape")
    ok(until(lambda: tv2.locator(".tvx-mid-chip").count() == 0 and dan.locator(".djr-first").count() == 0, 5000), "nothing about it on the TV or the phone")
    wait_till(tv2, -2)
    ok(tv2.locator(".tvx-mid").count() == 0 and dan.locator(".djr-mid").count() == 0 and first(tv2)["done"] is None, "and midnight comes and goes")

    ok(not errs, f"no page errors: {errs}")
    tvb.close()
    phb.close()

print(f"\n{len(fails)} failed" if fails else "\nall passed", OUT)
sys.exit(1 if fails else 0)
