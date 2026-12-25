"""打碟 · DJ Booth, songs and videos from a phone (Steve on Dec 22: "我自己上传的MP4视频为什么直接没了"), in
browsers: a TV and a phone. The phone sends an upright video and a song: they go in pieces, the TV's
word coming back as they arrive, and the video plays on the stage with its picture and its own sound,
the DJ quiet under it; 暂停, 播放, ±30 s; over the whole TV and back; the next one after it. The TV opened
again still has them (local/shelf.ts), so they stay on the 歌单; a big one (--big a file) goes no faster
than the TV takes it. --tap: a browser that wants a tap before a video plays with sound (Safari), stood
in for: the picture plays muted and this page's own sound gives it its music.

Needs the two local servers (site/README.md), and ffmpeg to make the videos.
usage: python3 scripts/dj_film_check.py [--tap] [--big FILE]
"""
import json, os, re, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone  # noqa: E402
from dj_tube import deck  # noqa: E402

BASE = "http://127.0.0.1:5173/"
TAP = "--tap" in sys.argv
WHICH = "tap" if TAP else "own"
BIG = sys.argv[sys.argv.index("--big") + 1] if "--big" in sys.argv else None
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-film"))
os.makedirs(OUT, exist_ok=True)


def make(name, size, seconds, hz, video=True):
    path = os.path.join(OUT, name)
    if not os.path.exists(path):
        sound = ["-f", "lavfi", "-i", f"sine=frequency={hz}:duration={seconds}"]
        if video:
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"testsrc2=size={size}:rate=25:duration={seconds}", *sound, "-c:v", "libvpx", "-b:v", "500k", "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libopus", path], check=True)
        else:
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *sound, path], check=True)
    return path


WISH = make("Birthday wish.webm", "360x640", 70, 330)
SHORT = make("Short clip.webm", "640x360", 9, 440)
SONG = make("Alpha - First Song.wav", None, 60, 220, video=False)


def tell(pg, x, **kw):
    pg.evaluate("(m) => window.__ws.send(JSON.stringify(m))", {"t": "act", "a": {"a": "g", "g": {"x": x, **kw}}})


def film(tv):
    """what the TV's video element is doing"""
    return tv.evaluate("() => { const x = window.__phoneVideo; if (!x) return {}; const e = x.el; return { id: x.id, at: e.currentTime, playing: !e.paused && e.readyState > 2, muted: e.muted, w: e.videoWidth, h: e.videoHeight, len: e.duration }; }") or {}


def lit(tv):
    """is there a picture: the middle of the video isn't black"""
    return tv.evaluate("() => { const e = document.querySelector('.tvx-film video'); const c = document.createElement('canvas'); c.width = 8; c.height = 8; const x = c.getContext('2d'); x.drawImage(e, 0, 0, 8, 8); return x.getImageData(0, 0, 8, 8).data.reduce((n, v, i) => n + (i % 4 < 3 ? v : 0), 0); }")


def quiet(tv):
    return tv.evaluate("() => window.__fakeDj.speaker.talkFade.gain.value")


def names(pg):
    d = deck(pg)
    return [r.get("text") for r in ([d["up"]] if d.get("up") else []) + (d.get("reqs") or []) if r.get("local")]


with sync_playwright() as p:
    phones_in = p.chromium.launch()
    ctx = phones_in.new_context(viewport={"width": 1600, "height": 900})
    tv = ctx.new_page()
    errs = []
    SOCK = "(() => { const W = window.WebSocket; window.WebSocket = class extends W { constructor(...a) { super(...a); if (String(a[0]).includes(':8787')) window.__ws = this; } }; })();"
    tv.on("pageerror", lambda e: errs.append(str(e)))
    tv.add_init_script(SOCK)
    if TAP:
        tv.add_init_script("(() => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return this.muted ? play.call(this) : Promise.reject(new DOMException('a tap first', 'NotAllowedError')); }; })();")
    tv.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps({"lang": "zh", "sound": True, "music": False, "customPenalty": "", "players": []})))
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    code = re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)
    ben = phone(phones_in, "Ben", "zh")
    ben.add_init_script(SOCK)
    ben.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    ben.locator(".join-card input").fill("Ben")
    ben.locator(".join-card button[type=submit]").click()
    ok(until(lambda: ben.locator(".djr-tabs").count() == 1, 20000), f"Ben sits down ({WHICH}, {code})")
    tv.locator(".tvx-start").click()
    ok(until(lambda: deck(tv).get("grid"), 30000), "the night starts")

    # (no DJ picks between the songs: they'd want the real YouTube)
    tell(ben, "autonext", on=False)

    print("== a video from his phone")
    ben.locator(".djr-tabs button").nth(0).click()
    ok("歌或视频" in ben.locator(".djr-send .djr-way").inner_text(), "the button says songs or videos")
    ben.locator(".djr-send input[type=file]").set_input_files([WISH, SONG])
    ok(until(lambda: ben.locator(".djr-send-done li.is-ok").count() == 2, 90000), f"both there ({ben.locator('.djr-send-done').inner_text() if ben.locator('.djr-send-done').count() else ''!r})")
    ok(until(lambda: (deck(tv).get("song") or {}).get("video"), 60000), f"its turn: a video ({deck(tv).get('song')}, {names(tv)})")
    ok(until(lambda: film(tv).get("playing"), 15000), f"it plays ({film(tv)})")
    f = film(tv)
    ok(f.get("w") == 360 and f.get("h") == 640 and lit(tv) > 500, "with its picture")
    ok(f.get("muted") is TAP, f"{'muted' if TAP else 'with its own sound'} ({f.get('muted')})")
    if TAP:
        ok(until(lambda: tv.evaluate("() => !!(window.__phoneSong || {}).playing"), 8000), "muted here: this page's own sound plays its music")
    ok(until(lambda: quiet(tv) < 0.05, 5000), f"the DJ quiet under it ({quiet(tv):.2f})")
    ok(until(lambda: 68 < ((deck(tv).get("song") or {}).get("len") or 0) < 72, 6000), "how long it is, known on the phones")
    box = tv.locator(".tvx-film").bounding_box()
    ok(box and box["width"] > 900 and tv.locator(".tvx-file").count() == 0, f"in the middle, no record over it ({box})")
    tv.wait_for_timeout(700)
    tv.screenshot(path=os.path.join(OUT, f"{WHICH}-1-stage.png"))

    print("== 暂停, 播放, 快进, 铺满")
    tell(ben, "pause")
    ok(until(lambda: film(tv).get("playing") is False, 5000), "paused: it stops")
    at = film(tv).get("at", 0)
    tv.wait_for_timeout(1500)
    tell(ben, "play")
    ok(until(lambda: film(tv).get("playing"), 5000), "played: it goes on")
    ok(abs(film(tv).get("at", 99) - at) < 1.5, f"from where it was ({at:.1f} → {film(tv).get('at', 0):.1f})")
    tv.wait_for_timeout(1200)
    was = film(tv).get("at", 0)
    tell(ben, "seek", by=30)
    ok(until(lambda: film(tv).get("at", 0) > was + 27, 5000), f"快进 30 秒 ({was:.1f} → {film(tv).get('at', 0):.1f})")
    ben.locator(".djr-mini").first.click(position={"x": 60, "y": 20})
    ok(until(lambda: ben.locator(".djr-wide.is-video").count() == 1, 5000), "his player can put it over the whole TV")
    ben.locator(".djr-wide.is-video").click()
    ok(until(lambda: (tv.locator(".tvx-film").bounding_box() or {}).get("width", 0) > 1590, 5000), "it's over the whole TV")
    tv.wait_for_timeout(700)
    tv.screenshot(path=os.path.join(OUT, f"{WHICH}-2-full.png"))
    ben.locator(".djr-wide.is-video").click()
    ok(until(lambda: (tv.locator(".tvx-film").bounding_box() or {}).get("width", 0) < 1000, 5000), "and back")
    ben.keyboard.press("Escape")

    print("== the TV opened again")
    n = tv.evaluate("() => window.__room.game.crateN")
    tv.reload(wait_until="domcontentloaded")
    ok(until(lambda: tv.locator(".tvx-start, .dj-start-btn").count() >= 1, 20000), "it wants its button again")
    tv.wait_for_timeout(2500)
    ok(tv.evaluate("() => window.__room.game.crateN") == n == 2, f"it still has both files ({n})")
    ok("First Song" in names(ben), f"and the song is still on the 歌单 ({names(ben)})")
    ok((deck(ben).get("song") or {}).get("video"), "the video still on")
    tv.locator(".tvx-start, .dj-start-btn").first.click()
    ok(until(lambda: film(tv).get("playing"), 20000), f"started again: the video goes on ({film(tv)})")
    ok(film(tv).get("at", 0) > 30, f"where the room is in it ({film(tv).get('at', 0):.1f} s)")
    ok(until(lambda: not (deck(tv).get("song") or {}).get("video"), 60000), "to its end")
    ok(until(lambda: (deck(tv).get("song") or {}).get("local") and tv.evaluate("() => !!(window.__phoneSong || {}).playing"), 40000), "then the song")
    ok(tv.locator(".tvx-film.is-on").count() == 0 and tv.locator(".tvx-file").count() == 1, "its record on the stage, the video gone")

    print("== a short one")
    ben.locator(".djr-send input[type=file]").set_input_files([SHORT])
    ok(until(lambda: ben.locator(".djr-send-done li.is-ok").count() == 3, 40000), "nine seconds: taken")
    tell(ben, "next")
    ok(until(lambda: film(tv).get("playing"), 30000), "it plays")
    ok(until(lambda: not deck(tv).get("song"), 20000), "and it's over by itself")

    if BIG:
        print("== a big one")
        t = time.time()
        ben.locator(".djr-send input[type=file]").set_input_files([BIG])
        ok(until(lambda: ben.locator(".djr-send-done li").count() == 4, 180000), "sent")
        ok(ben.locator(".djr-send-done li").last.get_attribute("class") == "is-ok", f"{os.path.getsize(BIG) / 1e6:.0f} MB in {time.time() - t:.0f} s ({ben.locator('.djr-send-done li').last.inner_text()!r})")

    bad = [e for e in errs + ben._errs if "WebSocket" not in e and "favicon" not in e]
    ok(not bad, f"no errors {bad[:3]}")
    phones_in.close()
sys.exit(1 if fails else 0)
