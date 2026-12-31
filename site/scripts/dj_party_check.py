"""打碟 · DJ Booth, a whole night on the pages made over on Dec 21, in browsers: a TV and three phones.

The TV: the code to scan on the record from the first second, nothing over it, and read back from the
picture; 开始 focused, so a remote's OK starts the night. The phones: a party song in one tap (the row
says its place), one found by its name and one by a link, one taken back, one swiped off and put back,
the host's 下一首就放它, 点给谁 and 我来唱; the player at the bottom (暂停, 播放, 切歌, 上一曲), the bar dragged to
a place, ±30 s, the video over the whole TV and back. The TV: the song's name, whose it is, its place
and its length, whose songs come next, everyone a 团子 on the floor. 气氛: a face flicked up lands on the TV
and its owner jumps, 弹幕, a sound, a photo; everyone together, 全场沸腾 on every screen. A song file from a
phone plays whole, its record on the stage. No video found, or today's searches used up: the link's
sheet. The shared phone's own songs. The host's switches; 散场: the poster on the TV and the phones;
another set. Everything in reach of a finger at 44 px, and axe on every page (--axe).

Needs the two local servers (site/README.md), with DEV_LYRIA_ANYONE off. YouTube's player stands in
(dj_tube.py), its lookups and pictures too.
usage: python3 scripts/dj_party_check.py [zh|en] [chromium|webkit] [--axe]   (the TV's browser)
"""
import base64, hashlib, io, json, math, os, re, struct, sys, tempfile, wave
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone, view  # noqa: E402
from dj_tube import FAKE_YT, deck  # noqa: E402

BASE = "http://127.0.0.1:5173/"
LANG = next((a for a in sys.argv[1:] if a in ("zh", "en")), "zh")
WHICH = next((a for a in sys.argv[1:] if a in ("chromium", "webkit")), "chromium")
AXE = "--axe" in sys.argv
ZH = LANG == "zh"
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-party"))
os.makedirs(OUT, exist_ok=True)
L = lambda zh, en: zh if ZH else en
searched = []
mode = {"search": "ok"}


def vid(q):
    return base64.urlsafe_b64encode(hashlib.md5(q.encode()).digest()).decode()[:11]


def yt_api(route):
    """The rooms server's YouTube lookups, standing in."""
    url = route.request.url
    q = parse_qs(urlparse(url).query)
    hdr = {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}
    if "/yt/search" in url:
        words = q.get("q", [""])[0]
        searched.append(words)
        if mode["search"] == "quota":
            return route.fulfill(status=200, body=json.dumps({"quota": True}), headers=hdr)
        if words == "The World Richard Cheese":  # (网易云 stars out a word of it; YouTube has it for signed-in adults only, and others of his)
            other = [{"id": vid(t), "t": f'Richard Cheese "{t}" from the album "Aperitif"', "a": "Richard Cheese"} for t in ("We Are The World", "Down With It")]
            return route.fulfill(status=200, body=json.dumps({"hits": other, "out": [{"t": 'Richard Cheese "Funk The World" (2006)', "a": "Richard Cheese", "why": "age"}]}), headers=hdr)
        hits = [] if mode["search"] == "none" else [{"id": vid(words + str(i)), "t": f"{words} {k}", "a": a} for i, (k, a) in enumerate([("(Official MV)", "Official"), ("Live", "Live Channel")])]
        return route.fulfill(status=200, body=json.dumps({"hits": hits}), headers=hdr)
    if "/yt/bpm" in url:
        return route.fulfill(status=200, body=json.dumps({"bpm": 104}), headers=hdr)
    if "/yt/info" in url:
        return route.fulfill(status=200, body=json.dumps({"id": q.get("id", ["x" * 11])[0], "t": "Luis Fonsi - Despacito (Official Video)", "a": "LuisFonsiVEVO"}), headers=hdr)
    if "/yt/other" in url and "/track/" in q.get("url", [""])[0]:
        return route.fulfill(status=200, body=json.dumps({"from": "sp", "one": {"t": "Redbone", "a": "Childish Gambino / Someone Else"}}), headers=hdr)
    if "/yt/list" in url or "/yt/other" in url:
        songs = [("晴天", "周杰伦"), ("江南", "林俊杰"), ("十年", "陈奕迅")]
        if "/yt/list" in url:
            return route.fulfill(status=200, body=json.dumps({"name": "周末歌单", "hits": [{"id": vid(t), "t": f"{a} - {t}", "a": a} for t, a in songs]}), headers=hdr)
        return route.fulfill(status=200, body=json.dumps({"from": "ne", "name": "周末歌单", "songs": [{"t": t, "a": a} for t, a in songs]}), headers=hdr)
    return route.continue_()


def picture(route):
    """YouTube's small pictures: a painted one for each video."""
    from PIL import Image, ImageDraw
    h = int(hashlib.md5(route.request.url.encode()).hexdigest()[:6], 16)
    im = Image.new("RGB", (320, 180), (h & 255, (h >> 8) & 255, (h >> 16) & 255))
    ImageDraw.Draw(im).ellipse((90, 20, 230, 160), fill=((h >> 3) & 255, (h >> 11) & 255, h & 255))
    o = io.BytesIO()
    im.save(o, "JPEG")
    route.fulfill(status=200, body=o.getvalue(), headers={"Content-Type": "image/jpeg", "Access-Control-Allow-Origin": "*"})


def stand_in(pg):
    pg.route("http://127.0.0.1:8787/api/yt/**", yt_api)
    pg.route("https://i.ytimg.com/**", picture)
    pg.route("https://www.youtube.com/iframe_api", lambda r: r.fulfill(status=200, body=FAKE_YT, headers={"Content-Type": "text/javascript"}))
    # (a message straight to the room: three slow phones here can't throw as fast as a party does)
    pg.add_init_script("(() => { const W = window.WebSocket; window.WebSocket = class extends W { constructor(...a) { super(...a); if (String(a[0]).includes(':8787')) window.__ws = this; } }; })();")
    return pg


def tell(pg, x, **kw):
    pg.evaluate("(m) => window.__ws.send(JSON.stringify(m))", {"t": "act", "a": {"a": "g", "g": {"x": x, **kw}}})


def line(pg):
    d = deck(pg)
    return ([d["up"]] if d.get("up") else []) + (d.get("reqs") or [])


def me(pg):
    return pg.evaluate("() => window.__room.you")


def tab(pg, n):
    pg.locator(".djr-tabs button").nth(n).click()
    pg.wait_for_timeout(350)


def shut(pg):
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(450)


def shot(pg, name):
    pg.screenshot(path=os.path.join(OUT, f"{LANG}-{name}.png"))


def axe(pg, name):
    if not AXE:
        return
    src = os.path.join(os.path.dirname(__file__), "..", "node_modules", "axe-core", "axe.min.js")
    pg.add_script_tag(path=src)
    pg.wait_for_timeout(500)
    bad = pg.evaluate("async () => (await axe.run({ exclude: ['.table-btn'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((v) => v.id + ': ' + v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).join(' | '))")
    ok(not bad, f"axe on {name}: {bad or 'nothing'}")


def small(pg, name):
    """Whatever a finger is meant for is at least 44 by 44 (its own box, or what widens it)."""
    bad = pg.evaluate(
        """() => [...document.querySelectorAll('.djr button, .djr a, .djr input:not([type=file]):not([type=range])')].filter((b) => {
          const r = b.getBoundingClientRect(); if (!r.width || !r.height || b.closest('[hidden]') || b.disabled) return false;
          const p = getComputedStyle(b, '::before'); const w = Math.max(r.width, p.content !== 'none' ? parseFloat(p.width) || 0 : 0); const h = Math.max(r.height, p.content !== 'none' ? parseFloat(p.height) || 0 : 0);
          return w < 43.5 || h < 43.5; }).map((b) => (b.className || b.tagName) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height))"""
    )
    ok(not bad, f"{name}: everything's big enough for a finger ({sorted(set(bad))[:6]})")


def whole(tv):
    """are the names on the TV whole: the song's under the screen, those that come next (party/dj/tv/fit.tsx)"""
    return tv.evaluate("() => [...document.querySelectorAll('.tvx-now-text > *, .djx-line li b')].every((x) => x.scrollWidth <= x.clientWidth + 1 && x.scrollHeight <= x.clientHeight + 2)")


def flick(pg, dx=0):
    b = pg.locator(".djr-pad").bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    pg.mouse.move(x, y)
    pg.mouse.down()
    pg.mouse.move(x + dx / 2, y - 60)
    pg.mouse.move(x + dx, y - 130)
    pg.mouse.up()


def song_file(path, seconds=52, rate=44100, bpm=120):
    """A made-up song: a kick on every beat, a little bass."""
    out = bytearray()
    for i in range(int(seconds * rate)):
        t = i / rate
        u = t % (60 / bpm)
        x = math.sin(2 * math.pi * (55 + 90 * math.exp(-u * 30)) * u) * math.exp(-u * 18) + 0.12 * math.sin(2 * math.pi * 49 * t)
        out += struct.pack("<h", int(max(-1, min(1, x * 0.8)) * 32767))
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(out))


with sync_playwright() as p:
    phones_in = p.chromium.launch()
    tv_in = (p.webkit if WHICH == "webkit" else p.chromium).launch(**({} if WHICH == "webkit" else {"args": ["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]}))
    ctx = tv_in.new_context(viewport={"width": 1600, "height": 900})
    tv = stand_in(ctx.new_page())
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); window.__djAnyGl = true; window.__ytConf = { length: 200 };" % json.dumps(json.dumps({"lang": LANG, "sound": True, "music": False, "customPenalty": "", "players": []})))
    tv.set_default_timeout(60000)

    print("== the TV opens straight into the party")
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    code = re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)

    def reads():
        """what a camera reads off the TV's picture"""
        import cv2
        import numpy as np
        img = cv2.imdecode(np.frombuffer(tv.screenshot(), np.uint8), cv2.IMREAD_COLOR)
        return cv2.QRCodeDetector().detectAndDecode(img)[0]
    ok(until(lambda: (deck(tv).get("song") or {}).get("yt") and tv.evaluate("() => window.__yt?.state") == 1, 20000), "a song of the DJ's plays, nobody having pressed anything")
    ok(tv.locator(".tvx-start").count() == 0 and tv.locator(".dj-wake").count() == 0, "nothing to press")
    ok(tv.locator(".tvx-join svg").count() == 1 and code in tv.locator(".tvx-join").inner_text(), f"the code to scan is there from the start ({code})")
    try:
        got = reads()
        ok(got.endswith(f"/t/{code}?from=qr"), f"a camera reads it off the TV's picture ({got})")
    except ImportError:
        print("   (no cv2 here: the code isn't read back)")
    shot(tv, "01-tv-open")
    axe(tv, "the TV as it opens")

    phones = []
    for name in ("Amy", "Ben", "Cat"):
        g = stand_in(phone(phones_in, name, LANG))
        g.goto(BASE + f"#/r/{code}", wait_until="networkidle")
        g.locator(".join-card input").fill(name)
        g.locator(".join-card button[type=submit]").click()
        ok(until(lambda: g.locator(".djr-tabs").count() == 1, 20000), f"{name} sits down: the three tabs")
        phones.append(g)
    amy, ben, cat = phones

    print("== the DJ's own picks turned off, none on: the record")
    ben.evaluate("() => { for (const x of [{ x: 'autonext', on: false }, { x: 'next' }]) window.__ws.send(JSON.stringify({ t: 'act', a: { a: 'g', g: x } })); }")
    ok(until(lambda: tv.locator(".tvx-disc-label svg").count() == 1, 15000), "the code to scan is on the record")
    tv.wait_for_timeout(1200)
    top = tv.evaluate("() => { const r = document.querySelector('.tvx-disc-label .tvx-qr').getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e.closest('.tvx-qr'); }")
    ok(top, "nothing stands over it")
    ok(tv.locator(".tvx-code b").inner_text() == code, f"the table's code beside it ({code})")
    ok(until(lambda: tv.locator(".dj-dancer, .dj-f3-tag").count() == 3, 15000), "each of them a 团子 on the TV")
    ok(until(lambda: deck(tv).get("grid"), 30000), "the DJ plays")
    ok(until(lambda: tv.evaluate("() => window.__floor3dIs") == "on", 30000), f"the crowd in 3D ({tv.evaluate('() => window.__floor3dIs')})")
    ok(until(lambda: tv.locator(".dj-f3-tag").count() == 3 and tv.locator(".dj-floor").count() == 0, 8000), "the drawn ones give way")
    tv.wait_for_timeout(1500)
    shot(tv, "02-tv-idle")
    axe(tv, "the TV with no song on")

    print("== 点歌: one tap")
    small(amy, "点歌")
    axe(amy, "点歌")
    shot(amy, "03-songs")
    n0 = len(searched)
    row = amy.locator(".djr-song").nth(0)
    first = row.locator(".djr-song-t").inner_text()
    # (YouTube plays an ad before this one, longer than the song has to get ready)
    tv.evaluate("(id) => { window.__ytConf.ads = { [id]: 14000 }; }", row.evaluate("(x) => x.querySelector('img')?.src.split('/vi/')[1]?.slice(0, 11) ?? ''"))
    row.click()
    ok(until(lambda: any(r["text"] == first for r in line(amy)) or (deck(amy).get("now") or {}).get("text") == first, 6000), f"a party song, one tap: on the 歌单 ({first})")
    ok(len(searched) == n0, "its video known already: nothing searched")
    ok(until(lambda: "is-in" in (row.get_attribute("class") or "") or (deck(amy).get("now") or {}).get("text") == first, 5000), "its row says it's in")
    ok(until(lambda: amy.locator(".djr-asked").count() == 1, 3000), "and what else to do with it comes up")
    ok(until(lambda: tv.locator(".tvx-now-text b").count() == 1 and tv.locator(".tvx-now-text b").inner_text() == first, 30000), "the TV says its name, once")
    ok(whole(tv), "and whole, not cut")
    ok(until(lambda: (deck(tv).get("song") or {}).get("yt"), 60000, 60), "it comes on by itself, whole")
    ok("Amy" in tv.locator(".tvx-now-side").inner_text(), "whose it is, on the TV")
    ok(tv.locator(".tvx-disc").count() == 0 and tv.locator(".tvx-join svg").count() == 1, "the record gives way to the screen; the code to scan stays, small")
    place = lambda: tv.evaluate("() => { const d = window.__room.game.deck; const y = window.__yt; return [d.song ? (Date.now() - d.song.at) / 1000 : -99, y.t, y.state, (y.adLeft[y.video] ?? 0) > 0]; }")
    ok(until(lambda: (p := place())[2] == 1 and not p[3] and p[1] > 1 and abs(p[0] - p[1]) < 1.2, 45000), f"an ad came first: the song's bar is where its video is, not the ad's length ahead ({place()[0]:.1f} and {place()[1]:.1f} s)")
    ok(until(lambda: (deck(tv).get("song") or {}).get("len") == 200, 9000), f"the TV tells the room how long it is ({(deck(tv).get('song') or {}).get('len')})")
    tube = tv.locator(".dj-tube").bounding_box()
    ok(tube["width"] > 940 and tube["y"] + tube["height"] < tv.locator(".tvx-now").bounding_box()["y"], f"the video big in the middle, its name under it ({round(tube['width'])} wide of 1600)")
    ok(until(lambda: tv.evaluate("() => getComputedStyle(document.querySelector('.dj-stage')).getPropertyValue('--gel').trim()") != "", 3000) and "is-tinted" in tv.locator(".dj-stage").get_attribute("class"), "the room's lights in the song's own colour")
    ok(until(lambda: "is-tinted" in (amy.locator(".djr").first.get_attribute("class") or ""), 5000), "and the phone's page")

    print("== 歌手: faces, one singer's songs; found by the letters of a name")
    cat.locator(".djr-mood", has_text=L("歌手", "Artists")).click()
    ok(until(lambda: cat.locator(".djr-star").count() == 16, 6000), "sixteen faces")
    cat.wait_for_timeout(900)
    shot(cat, "03b-singers")
    axe(cat, "歌手")
    ok(cat.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), "nothing sticks out sideways")
    small(cat, "歌手")
    cat.locator(".djr-turn").click()
    ok(until(lambda: cat.locator(".djr-star").count() == 32, 3000), "更多歌手: sixteen more under them")
    face = cat.locator(".djr-star").nth(17)
    name = face.locator("b").inner_text()
    face.click()
    ok(until(lambda: cat.locator(".djr-star-head b").count() == 1 and cat.locator(".djr-star-head b").inner_text() == name, 3000), f"one tapped: {name}")
    ok(set(cat.locator("#djr-panel-songs .djr-song-a").all_inner_texts()) == {name}, "all of theirs, and nobody else's")
    ok(cat.evaluate("() => { const r = document.querySelector('.djr-star-head').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }"), "whose they are is in sight")
    shot(cat, "03c-singer")
    axe(cat, "one singer's songs")
    cat.locator(".djr-star-back").click()
    ok(until(lambda: cat.locator(".djr-star").count() == 32, 3000), "back to the faces")
    seek = cat.locator(".djr-search input")
    seek.click()
    ok(cat.locator(".djr-tip").count() == 1, "in the box, nothing typed: pinyin works too")
    asked = len(searched)
    seek.fill("gbqq")
    ok(until(lambda: cat.locator(".djr-found .djr-song-t").count() > 0 and cat.locator(".djr-found .djr-song-t").first.inner_text() == "告白气球", 9000), "gbqq: 告白气球")
    ok("告白气球 周杰伦" in cat.locator(".djr-more").inner_text(), "YouTube would be asked for its name, not the letters")
    cat.keyboard.press("Enter")
    cat.wait_for_timeout(1500)
    ok(len(searched) == asked, "the keyboard's search key spends no search while songs of ours are there")
    seek.fill("zjl")
    ok(until(lambda: cat.locator(".djr-found .djr-song").count() >= 30, 5000), f"zjl: all of 周杰伦's ({cat.locator('.djr-found .djr-song').count()})")
    seek.fill("")
    cat.locator(".djr-mood", has_text=L("热门", "Hot now")).click()

    print("== found by name, by a link, taken back")
    box = ben.locator(".djr-search input")
    box.fill("周杰伦" if ZH else "Taylor Swift")
    ok(until(lambda: ben.locator(".djr-found .djr-song").count() > 2, 9000), "a singer typed: their songs, as it's typed")
    ben.locator(".djr-found .djr-song").nth(0).click()
    ok(until(lambda: any(r["by"] == me(ben) for r in line(ben)), 9000), "one tapped: on the 歌单")
    box.fill("https://youtu.be/kJQP7kiw5Fk")
    ok(until(lambda: ben.locator(".djr-found .djr-song").count() == 1 and "Despacito" in ben.locator(".djr-found .djr-song-t").inner_text(), 9000), "a link pasted: its song, by its plain name")
    ok(ben.locator(".djr-found .djr-song-t").inner_text() == "Despacito" and ben.locator(".djr-found .djr-song-a").inner_text() == "Luis Fonsi", "without (Official Video), the singer apart")
    ok(until(lambda: sum(r["by"] == me(ben) for r in line(ben)) == 2, 9000), "and on the 歌单 by itself, nothing to tap (Steve on Dec 24: \"链接放进来也听不了？\")")
    ben.locator(".djr-asked .djr-act").nth(2).click()
    ok(until(lambda: sum(r["by"] == me(ben) for r in line(ben)) == 1, 5000), "撤回: gone again")
    ben.wait_for_timeout(1500)
    ok(sum(r["by"] == me(ben) for r in line(ben)) == 1, "and it stays off")
    box.fill("https://open.spotify.com/track/0wXuerDYiBnERgIpbb3JBR?si=1a2b3c4d5e6f7a8b")
    ok(until(lambda: any(r["by"] == me(ben) and "Redbone" in (r.get("text") or "") for r in line(ben)), 9000), f"a song's link from Spotify: its video found, on the 歌单 ({searched[-1]})")
    ok(searched[-1] == "Redbone Childish Gambino", "looked for by its name and its first singer")
    ben.wait_for_timeout(600)
    shot(ben, "6b-spotify")
    small(ben, "a link's song")
    ben.locator(".djr-asked .djr-act").nth(2).click()
    ok(until(lambda: sum(r["by"] == me(ben) for r in line(ben)) == 1, 5000), "taken back too")
    # (the text Steve pasted: a name with a word starred out, and YouTube only has it for signed-in adults)
    n = len(line(ben))
    box.fill("分享Richard Cheese/Richard Cheese & Lounge Against The Machine的单曲《**** The World》https://y.music.163.com/m/song?id=1466774084 (@网易云音乐)")
    why = L("YouTube 只给登录的成年人看这个视频", "only shows this video to signed-in adults")
    ok(until(lambda: why in ben.locator(".djr-found").inner_text(), 9000), f"one no video plays of: why ({ben.locator('.djr-found').inner_text()[:140]!r})")
    ok(ben.locator(".djr-found .djr-song").count() == 0 and len(line(ben)) == n, "none of the singer's other songs in its place, and nothing asked for")
    shot(ben, "6c-starred")
    axe(ben, "a song that can't play")
    ben.locator(".djr-found .ui-empty button, .djr-found button").last.click()
    ben.wait_for_timeout(900)
    ok(box.input_value() == "" and ben.evaluate("() => { const r = document.querySelector('.djr-send').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }"), "its button: to where a phone sends its own file")
    ben.evaluate("() => window.scrollTo(0, 0)")
    box.fill("")
    ben.keyboard.press("Enter")
    ok(until(lambda: tv.locator(".djx-line li").count() == len(line(tv)), 5000), f"the TV lists whose songs come next ({tv.locator('.djx-line li').count()})")
    ok(whole(tv), "their names whole")

    print("== 歌单: swiped off, put back, 下一首就放它, 点给谁, 我来唱")
    for _ in range(2):  # (two nobody has asked for yet)
        cat.locator(".djr-songs .djr-song:not(.is-in)").nth(4).click()
        cat.wait_for_timeout(700)
    ok(until(lambda: sum(r["by"] == me(cat) for r in line(cat)) == 2, 9000), "Cat asks for two")
    tab(cat, 1)
    small(cat, "歌单")
    axe(cat, "歌单")
    shot(cat, "04-queue")
    mine = cat.locator(".djr-q.is-mine .djr-q-row").last
    b = mine.bounding_box()
    cat.mouse.move(b["x"] + b["width"] * 0.7, b["y"] + b["height"] / 2)
    cat.mouse.down()
    for k in range(1, 7):
        cat.mouse.move(b["x"] + b["width"] * (0.7 - 0.1 * k), b["y"] + b["height"] / 2)
    cat.mouse.up()
    ok(until(lambda: sum(r["by"] == me(cat) for r in line(cat)) == 1, 5000), "swiped to the left: off the 歌单")
    cat.locator(".djr-undo button").click()
    ok(until(lambda: sum(r["by"] == me(cat) for r in line(cat)) == 2, 6000), "放回去: back on it")
    tab(amy, 1)
    lowest = amy.locator(".djr-q").last
    last = lowest.locator(".djr-song-t").inner_text()
    lowest.locator(".djr-q-main").click()
    amy.wait_for_timeout(500)
    shot(amy, "05-song-sheet")
    amy.locator(".djr-sheet-acts .djr-act", has_text=L("下一首就放它", "Play it next")).click()
    ok(until(lambda: last in amy.locator(".djr-q .djr-song-t").all_inner_texts()[:2], 5000), f"the host puts the last one next ({last})")
    shut(amy)
    own = cat.locator(".djr-q.is-mine .djr-q-main").first
    own.click()
    cat.wait_for_timeout(500)
    cat.locator(".djr-sheet-acts .djr-act", has_text=L("点给谁", "Dedicate")).click()
    cat.wait_for_timeout(600)
    cat.locator(".ui-sheet input[type=text]").first.fill("小雨")
    shot(cat, "06-gift")
    small_gift = cat.locator(".ui-sheet button.is-primary, .ui-sheet .ui-button-primary").last
    small_gift.click()
    ok(until(lambda: any(r.get("to") == "小雨" for r in line(cat)), 5000), "点给谁: whose it's for is on it")
    cat.wait_for_timeout(400)
    cat.locator(".djr-q.is-mine .djr-q-main").last.click()
    cat.wait_for_timeout(500)
    cat.locator(".djr-sheet-acts .djr-act").first.click()
    ok(until(lambda: any(r.get("sing") and r["by"] == me(cat) for r in line(cat)), 9000), "我来唱: hers to sing, its karaoke video found")
    shut(cat)

    print("== the player at the bottom")
    ben.locator(".djr-mini .djr-key").nth(1).click()
    ok(until(lambda: deck(tv).get("paused"), 5000), "暂停 from any phone")
    ok(until(lambda: tv.locator(".tvx-now-time.is-held").count() == 1, 4000), "the TV says so")
    ben.locator(".djr-mini .djr-key").nth(1).click()
    ok(until(lambda: not deck(tv).get("paused"), 5000), "播放: on it goes")
    ben.locator(".djr-now").click()
    ben.wait_for_timeout(700)
    shot(ben, "07-now")
    axe(ben, "the player's sheet")
    r = ben.locator(".djr-scrub input")
    ok(until(lambda: r.count() == 1, 5000), "the song's bar, to drag")
    rb = r.bounding_box()
    ben.mouse.move(rb["x"] + 30, rb["y"] + rb["height"] / 2)
    ben.mouse.down()
    ben.mouse.move(rb["x"] + rb["width"] * 0.6, rb["y"] + rb["height"] / 2, steps=6)
    ben.mouse.up()
    at = lambda: tv.evaluate("() => { const d = window.__room.game.deck; return d.song ? (Date.now() - d.song.at) / 1000 : 0; }")
    ok(until(lambda: 105 < at() < 140, 6000), f"dragged to 60%: the song's there ({at():.0f} s of 200)")
    ok(until(lambda: abs(tv.evaluate("() => window.__yt.t") - at()) < 1.5, 8000), f"and so is the TV's video ({tv.evaluate('() => window.__yt.t'):.0f} s)")
    was = at()
    ben.locator(".djr-key.is-jump").first.click()
    ok(until(lambda: at() < was - 22, 5000), "快退 30 秒")
    ben.locator(".djr-wide.is-video").click()
    ok(until(lambda: tv.locator(".dj-tube.is-full").count() == 1, 5000), "视频铺满电视")
    tv.wait_for_timeout(700)
    shot(tv, "08-tv-full")
    ben.locator(".djr-wide.is-video").click()
    ok(until(lambda: tv.locator(".dj-tube.is-full").count() == 0, 5000), "and back to the stage")
    shut(ben)
    cur = deck(tv)["song"]["id"]
    ben.locator(".djr-mini .djr-key").nth(2).click()
    ok(until(lambda: (deck(tv).get("song") or {}).get("id") not in (None, cur), 60000, 60), "切歌: the next one comes on")
    tv.wait_for_timeout(1800)
    shot(tv, "09-tv-song")
    axe(tv, "the TV with a song on")

    print("== a video that won't play here")
    tab(ben, 0)
    row = ben.locator(".djr-songs .djr-song:not(.is-in)").first
    lost = row.locator(".djr-song-t").inner_text()
    dead = ben.evaluate("(t) => { const x = [...document.querySelectorAll('.djr-song')].find((e) => e.querySelector('.djr-song-t')?.textContent === t); return x.querySelector('img')?.src.split('/vi/')[1]?.slice(0, 11); }", lost)
    tv.evaluate("(id) => { window.__ytConf.bad[id] = 150; }", dead)
    row.click()
    ok(until(lambda: any(r["text"] == lost for r in line(tv)) or (deck(tv).get("up") or {}).get("text") == lost, 6000), f"Ben asks for {lost} ({dead}), which YouTube won't play here")
    for _ in range(14):  # (切歌, till it's that one's turn)
        if lost in ((deck(tv).get("up") or {}).get("text"), (deck(tv).get("now") or {}).get("text")):
            break
        ben.locator(".djr-mini .djr-key").nth(2).click()
        ben.wait_for_timeout(1800)
    # (one player, one video: YouTube says no only between the two songs, the switch on its way)
    other = lambda r: (r or {}).get("lost") == dead and (r or {}).get("yt") not in (None, dead)
    # (its switch on the way already, from the last press: another would skip it too)
    if (deck(tv).get("now") or {}).get("text") != lost and not deck(tv).get("drop"):
        ben.locator(".djr-mini .djr-key").nth(2).click()
    ok(until(lambda: other(deck(tv).get("now")) and (deck(tv).get("song") or {}).get("yt") == deck(tv)["now"]["yt"], 25000), f"another video of it, found by its name, plays whole ({(deck(tv).get('song') or {}).get('yt')})")
    ok(until(lambda: tv.locator(".tvx-now-text b").count() == 1 and tv.locator(".tvx-now-text b").inner_text() == lost, 8000), "under its own name on the TV")

    print("== 气氛: faces, lines, sounds, photos")
    tab(ben, 2)
    small(ben, "气氛")
    axe(ben, "气氛")
    if (game_full := view(tv).get("full")):
        tell(amy, "full", on=False)
        until(lambda: not view(tv).get("full"), 4000)
    before = view(tv)["total"].get(me(ben), 0)
    jumped = []
    flick(ben, 30)
    ok(until(lambda: (jumped.append(tv.evaluate("(id) => window.__floor3d ? window.__floor3d().bots[id]?.y ?? 0 : 0", me(ben))), max(jumped) > 0.12)[1] or (flick(ben), False)[1], 9000, 60), f"his 团子 jumps ({max(jumped):.2f} of its height)")
    ok(until(lambda: tv.evaluate("() => { const c = document.querySelector('.tvx-toss'); const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < x.length; i += 400) if (x[i] > 20) return true; return false; }") or (flick(ben), False)[1], 9000, 80), "and the face flies on the TV")
    shot(ben, "10-vibe")
    ben.locator(".djr-say-ready .djr-chip").first.click()
    ok(until(lambda: tv.locator(".dj-danmu-line").count() > 0, 5000), "a ready line flies across the TV")
    ok(until(lambda: view(tv)["total"].get(me(ben), 0) > before, 5000), "his throws counted for him")
    sounds = ben.locator(".djk-board .djk-cat, .djk-cat")
    sounds.first.click()
    ben.wait_for_timeout(400)
    ben.locator(".djk-sfx").first.click()
    heard = []  # (up for a moment only: read as it's found)
    ok(until(lambda: heard.append(tv.evaluate("() => document.querySelector('.tvx-say')?.textContent ?? ''")) or bool(heard[-1]), 8000, 60), f"a sound: said over his 团子's head ({heard[-1]})")
    from PIL import Image
    pic = os.path.join(OUT, "photo.jpg")
    Image.new("RGB", (1200, 900), (230, 120, 90)).save(pic)
    ben.locator(".djr-say-own input[type=file]").set_input_files(pic)
    ok(until(lambda: tv.locator(".dj-photo-pop .dj-polaroid > img").count() == 1, 15000), "a photo: up on the TV")

    print("== everyone together: 全场沸腾")
    n = 0
    # (it's over in under three seconds: each phone keeps count, a slow machine can look too late)
    for g in (amy, ben):
        g.evaluate("() => { window.__boils = 0; new MutationObserver((l) => { for (const m of l) for (const x of m.addedNodes) if (x.nodeType === 1 && (x.matches('.djr-boil') || x.querySelector('.djr-boil'))) window.__boils++; }).observe(document.body, { childList: true, subtree: true }); }")
    while n < 60 and not tv.locator(".tvx-boil").count():
        for i, g in enumerate(phones):
            tell(g, "toss", k=(i + n) % 7, n=4, px=((i * 37 + n * 13) % 100) / 100, v=0.6)
        n += 1
        tv.wait_for_timeout(180)
    ok(tv.locator(".tvx-boil").count() == 1, f"the strip fills and the stage goes off (after {n} rounds of throws)")
    ok(until(lambda: all(g.evaluate("() => window.__boils") > 0 for g in (amy, ben)), 4000), "and every phone with it")
    tv.wait_for_timeout(1300)
    shot(tv, "11-tv-boil")
    ok(until(lambda: tv.locator(".tvx-boil").count() == 0, 12000), "over in a few seconds")

    print("== a song from a phone, whole")
    wav = os.path.join(OUT, "Alpha - First Song.wav")
    song_file(wav)
    tab(cat, 0)
    cat.locator(".djr-send input[type=file]").set_input_files(wav)
    ok(until(lambda: cat.locator(".djr-send-done li.is-ok").count() == 1, 60000), "sent in pieces, heard by the TV")
    fid = until(lambda: next((r["id"] for r in line(cat) if r.get("local")), None), 9000)
    ok(fid, "on the 歌单, as hers")
    tell(amy, "bump", id=fid)
    until(lambda: any(r["id"] == fid for r in line(amy)[:1]) or (deck(amy).get("song") or {}).get("local"), 4000)
    for _ in range(3):
        if (deck(tv).get("song") or {}).get("local") or not until(lambda: deck(tv).get("song"), 40000, 60):
            break
        if (deck(tv).get("song") or {}).get("local"):
            break
        ben.locator(".djr-mini .djr-key").nth(2).click()
        until(lambda: (deck(tv).get("song") or {}).get("local"), 30000, 60)
    ok((deck(tv).get("song") or {}).get("local"), "its turn: it plays")
    ok(until(lambda: tv.locator(".tvx-file .djx-record.is-on").count() == 1, 5000), "its record turns on the stage, where the video would be")
    ok(until(lambda: 50 < ((deck(tv).get("song") or {}).get("len") or 0) < 54, 6000), f"how long it is, known ({(deck(tv).get('song') or {}).get('len')})")
    tv.wait_for_timeout(600)
    shot(tv, "12-tv-file")

    print("== no video for it")
    mode["search"] = "quota"
    tab(ben, 0)
    # (one off the site's song list with no video known)
    box.fill("后来" if ZH else "Africa")
    ok(until(lambda: ben.locator(".djr-found .djr-song").count() > 0, 9000), "the site's own list still finds it")
    unknown = None
    for word in (["简单爱", "红豆", "遇见", "平凡之路", "成都", "匆匆那年", "海阔天空", "突然好想你"] if ZH else ["Africa", "Roxanne", "Zombie", "Creep", "Valerie", "Dreams", "Jolene"]):
        box.fill(word)
        ben.wait_for_timeout(700)
        rows = ben.locator(".djr-found .djr-song")
        for i in range(min(4, rows.count())):
            if not rows.nth(i).locator("img").count():
                unknown = rows.nth(i)
                break
        if unknown:
            break
    ok(unknown is not None, "one on the list with no video known")
    if unknown is not None:
        unknown.click()
        ok(until(lambda: ben.locator(".djr-need").count() == 1, 9000), "today's searches used up: its link is asked for")
        ben.locator(".djr-need .djr-field").fill("https://youtu.be/kJQP7kiw5Fk")
        go = ben.locator(".djr-need button", has_text=L("点这首", "Ask for it"))
        ok(until(lambda: go.is_enabled(), 6000), "a link pasted: found")
        shot(ben, "13-need")
        had = len(line(ben))
        go.click()
        ok(until(lambda: len(line(ben)) == had + 1 or any(r.get("yt") == "kJQP7kiw5Fk" for r in line(ben)), 6000), "on the 歌单 with that video")
    mode["search"] = "ok"
    box.fill("https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG")
    ok(until(lambda: ben.locator(".djr-found").inner_text().count("晴天") > 0, 9000), "a playlist's link: its songs, to go on")
    ben.wait_for_timeout(300)
    shot(ben, "14-import")
    box.fill("")
    ben.keyboard.press("Enter")

    print("== DJ 配歌: what tonight is like, a list for it")
    shut(cat)
    tab(cat, 0)
    cat.evaluate("() => window.scrollTo(0, 0)")
    cat.locator(".djr-mood.is-plan").click()
    ok(until(lambda: cat.locator(".djr-tap").count() >= 10, 6000), "the first tile opens it: a line to say, or taps")
    go = cat.locator(".djr-plan-go .ui-button-primary")
    ok(go.is_disabled(), "nothing said yet: nothing to pick for")
    cat.locator(".djr-tap", has_text=L("爸妈也在", "Parents are here")).click()
    cat.locator(".djr-plan-say textarea").fill(L("先吃饭再唱 K", "dinner first, then karaoke"))
    cat.wait_for_timeout(300)
    shot(cat, "19-plan-say")
    axe(cat, "DJ 配歌, what's said")
    ok(cat.evaluate("() => { const s = document.querySelector('.ui-sheet[open]'); return s.scrollWidth <= s.clientWidth + 1; }"), "nothing sticks out sideways")
    go.click()
    rows = cat.locator(".djr-plan-row")
    ok(until(lambda: rows.count() == 8, 15000), f"eight songs ({cat.locator('.djr-plan-row .djr-song-t').all_inner_texts()})")
    cat.wait_for_timeout(900)
    shot(cat, "20-plan-got")
    axe(cat, "DJ 配歌, the list")
    words = cat.locator(".djr-plan-line").inner_text().strip("“”")
    ok(len(words) >= 6, f"and what the DJ will say ({words})")
    rows.nth(7).locator(".djr-plan-off").click()
    ok(until(lambda: rows.count() == 7, 3000), "one put back")
    waiting = [r.get("yt") for r in line(tv)]
    go.click()
    ok(until(lambda: (view(tv).get("plan") or {}).get("n", 0) >= 5 and view(tv)["plan"]["by"] == me(cat), 6000), f"the room has it ({(view(tv).get('plan') or {}).get('n')} of 7, none heard tonight)")
    ok(until(lambda: cat.locator(".djr-nudge").count() == 1 or cat.locator(".djr-asked").count() == 1, 2000), "Cat's phone says it's on")
    ok(until(lambda: tv.locator(".tvx-plan").count() == 1, 5000), "its records dealt out on the TV")
    ok(tv.locator(".tvx-plan em").inner_text() == words and tv.evaluate("(w) => (window.__said || []).some((x) => x.text === w)", words), "the DJ's line, shown and said")
    tv.wait_for_timeout(1300)
    shot(tv, "21-tv-plan")
    ok([r.get("yt") for r in line(tv) if not r.get("plan")] == [y for y in waiting if y in [r.get("yt") for r in line(tv)]], "the songs asked for stay first")
    tab(cat, 1)
    left = lambda: [s[0] for s in (view(tv).get("plan") or {}).get("songs", [])]
    ok(until(lambda: cat.locator(".djr-planned .djr-song").count() == len(left()) > 0, 5000), f"on the 歌单 after them ({len(left())} left)")
    cat.wait_for_timeout(400)
    shot(cat, "22-plan-queue")
    small(cat, "歌单, with the DJ's list")
    axe(cat, "歌单, with the DJ's list")
    want = left()[-1]
    cat.locator(".djr-planned .djr-song").last.click()
    ok(until(lambda: want not in left() and any(r.get("yt") == want and r.get("by") == me(cat) and not r.get("auto") for r in line(tv)), 6000), "a tap on one: it's Cat's, and off the DJ's list")
    tab(ben, 1)
    ok(until(lambda: ben.locator(".djr-planned").count() == 1, 5000) and ben.locator(".djr-planned .djr-turn").count() == 0, "Ben sees it, and can't drop it")
    tab(ben, 0)

    print("== the shared phone's own")
    tv.evaluate("() => { window.__stage = document.querySelector('.dj-stage'); }")
    tv.mouse.move(400, 300)
    tv.mouse.move(420, 320)
    ok(until(lambda: "is-away" not in (tv.locator(".dj-share-col").get_attribute("class") or ""), 3000), "the mouse moves: the TV's own buttons come up")
    # (they go again when the mouse is still: it goes to the button and presses, as a hand does)
    at = tv.locator(".dj-share-btn").first.bounding_box()
    tv.mouse.move(at["x"] + at["width"] / 2, at["y"] + at["height"] / 2)
    until(lambda: "is-away" not in (tv.locator(".dj-share-col").get_attribute("class") or ""), 3000)
    tv.mouse.down()
    tv.mouse.up()
    ok(until(lambda: tv.locator(".djr.is-shared .djr-song").count() > 5, 9000), "its 点歌: the phones' own songs")
    had = len(line(tv))
    tv.locator(".djr.is-shared .djr-song:not(.is-in)").nth(2).click()
    ok(until(lambda: len(line(tv)) > had, 6000), "one tap there too")
    tv.wait_for_timeout(400)
    shot(tv, "15-tv-shared")
    tv.keyboard.press("Escape")
    ok(until(lambda: tv.locator(".ui-sheet[open]").count() == 0, 4000), "the sheet closes")
    tv.wait_for_timeout(900)
    ok(tv.evaluate("() => window.__stage.isConnected && document.querySelectorAll('.tvx-start').length === 0"), "and the page plays on (opened at /dj, it started over when its first sheet closed: router.ts readdress)")

    print("== the switches, everybody's, and the night's end, the host's (Steve on Dec 24: \"应该所有人都能看到\")")
    ben.locator(".djr-tabs button").nth(1).click()
    ben.wait_for_timeout(500)
    mine = ben.locator(".djr-head .djr-head-btn")
    ok(mine.count() == amy.locator(".djr-head .djr-head-btn").count(), f"Ben, not the host, has the same buttons on his 歌单 ({mine.all_inner_texts()})")
    mine.last.click()
    ben.wait_for_timeout(600)
    shot(ben, "15b-settings-guest")
    small(ben, "派对设置, a guest's")
    ok(ben.locator(".djr-party .djr-switch").count() >= 4 and ben.get_by_text(L("散场，出今晚的海报", "End the night with a poster")).count() == 0, "派对设置: every switch, but not 散场")
    ben.locator(".djr-party .djr-switch").nth(3).click()
    ok(until(lambda: view(amy).get("danmuOn") is False, 5000), "弹幕 off, by Ben")
    ben.locator(".djr-party .djr-switch").nth(3).click()
    ok(until(lambda: view(amy).get("danmuOn") is not False, 5000), "and on")
    ben.keyboard.press("Escape")
    amy.locator(".djr-head .djr-head-btn").last.click()
    amy.wait_for_timeout(600)
    shot(amy, "16-settings")
    small(amy, "派对设置")
    axe(amy, "派对设置")
    amy.locator(".djr-party .djr-switch").nth(3).click()
    ok(until(lambda: view(ben).get("danmuOn") is False, 5000), "弹幕 off")
    amy.locator(".djr-party .djr-switch").nth(3).click()
    ok(until(lambda: view(ben).get("danmuOn") is not False, 5000), "and on")
    amy.locator(".djr-party > button").last.click()
    amy.wait_for_timeout(300)
    amy.locator(".djr-party-sure button").last.click()
    ok(until(lambda: view(tv)["phase"] == "end", 5000), "散场: asked once, then the night's over")
    ok(until(lambda: tv.locator(".tvx-end").count() == 1, 8000), "tonight's record on the TV")
    ok(until(lambda: tv.evaluate("() => { const c = document.querySelector('.tvx-album canvas'); const d = c.getContext('2d').getImageData(c.width / 2, 40, 1, 1).data; return d[3] > 200 && d[0] + d[1] + d[2] > 60; }"), 8000), "a groove for each song, in its colours")
    ok(tv.locator(".tvx-end-songs li").count() >= 3, f"what was on it, and whose ({tv.locator('.tvx-end-songs li').all_inner_texts()[:3]})")
    ok(until(lambda: all(g.locator(".djr-end-poster img").count() == 1 for g in phones), 15000), "and every phone has its picture, already drawn")
    tv.wait_for_timeout(1500)
    shot(tv, "17-tv-poster")
    shot(ben, "18-end")
    axe(ben, "the night's end")
    said = ben.locator(".djr-end-poster img").get_attribute("alt")
    ok(L("今晚这张唱片", "Tonight's record") in said, f"said in words too ({said[:80]})")
    try:
        import cv2
        import numpy as np
        data = ben.evaluate("async () => { const b = await (await fetch(document.querySelector('.djr-end-poster img').src)).arrayBuffer(); let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); }")
        img = cv2.imdecode(np.frombuffer(base64.b64decode(data), np.uint8), cv2.IMREAD_COLOR)
        link, _, _ = cv2.QRCodeDetector().detectAndDecode(img[1100:1440, 740:1080])
        ok(img.shape[:2] == (1440, 1080) and link == "https://changle.ca/g/dj-booth?from=poster", f"the picture's code brings someone else to the game ({link})")
    except ImportError:
        print("   (no cv2 here: the poster's code isn't read back)")
    amy.get_by_role("button", name=L("再来一场", "Another set")).click()
    ok(until(lambda: view(tv)["phase"] != "end" and amy.locator(".djr-tabs").count() == 1, 9000), "再来一场")
    ok(until(lambda: tv.locator(".tvx-disc, .tvx-now").count() >= 1 and tv.locator(".tvx-end").count() == 0, 9000), "the stage again")

    for pg, who in ((tv, "the TV"), (amy, "Amy"), (ben, "Ben"), (cat, "Cat")):
        bad = [e for e in pg._errs if not re.search(r"favicon|ERR_|429|WebSocket|Failed to load resource", e)]
        ok(not bad, f"no page errors: {who} {bad[:3]}")
    phones_in.close()
    tv_in.close()

print(f"\n{'all passed' if not fails else str(len(fails)) + ' failed'}: {OUT}")
sys.exit(1 if fails else 0)
