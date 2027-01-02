"""打碟 · DJ Booth, the big screen's dancer, in browsers: a TV and a phone, twice.

On a TV with no graphics chip (this machine draws WebGL in software) the drawn dancer stays, on the left,
only her, and three.js isn't even downloaded; the host's switch takes her off the TV and back. On a TV told
to take any WebGL she's there as her film (since Dec 24: src/party/dj/film/): on the speaker's beat, a film
of the night's look, the next one coming in after eight bars; to a song, a longer dance played through part after part with
nothing to be seen between them, the next dance coming in on the beat; to a fast song, at its
own tempo; out of a video as well, and there she comes up to the glass when a phone calls her
(since Jan 1): the video makes room and comes back, she's where she was; another outfit when a
phone asks for one; no film to be had, and she's drawn on the page,
where she's there in 3D (since Dec 22 made over: src/party/dj/dancer/figure.ts): the drawn one
never shows while she loads; she dances one of her look's dances on the speaker's beat, in one of its
outfits, and changes both when the night's look does; told to,
she walks across the stage and stops there facing the room; what drawing her costs.

Needs the two local servers (site/README.md).
usage: python3 scripts/dj_dancer_check.py
"""
import io, json, os, re, sys, tempfile
from PIL import Image
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from party_test import until, ok, fails, phone  # noqa: E402
from dj_tube import deck  # noqa: E402
from dj_night import ask, stand_in  # noqa: E402

BASE = "http://127.0.0.1:5173/"
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dj-dancer"))
os.makedirs(OUT, exist_ok=True)
# her dances, idles, walks and outfits (src/party/dj/dancer/dances.ts)
_TS = open(os.path.join(os.path.dirname(__file__), "../src/party/dj/dancer/dances.ts"), encoding="utf-8").read()
DANCES = {i: re.findall(r'"(\w+)"', m) for i, m in re.findall(r'\{ id: "(\w+)", bpm: [\d.]+, looks: \[([^\]]*)\]', _TS)}
IDLES = re.findall(r'\{ id: "(\w+)", bpm: [\d.]+ \}', _TS)
WALKS = set(re.findall(r'id: "(walk_\w+)"', _TS))
_OUT = _TS[_TS.index("export const OUTFITS"):]
OUTFITS = {k: re.findall(r'"([\w/]+)"', v) for k, v in re.findall(r"(sweet|party|club): \[([^\]]*)\]", _OUT[:_OUT.index("};")])}
SOCK = "(() => { const W = window.WebSocket; window.WebSocket = class extends W { constructor(...a) { super(...a); if (String(a[0]).includes(':8787')) window.__ws = this; } }; })();"


def tell(pg, x, **kw):
    pg.evaluate("(m) => window.__ws.send(JSON.stringify(m))", {"t": "act", "a": {"a": "g", "g": {"x": x, **kw}}})


# her films (src/party/dj/film/films.ts, asked of a page: night()): which looks each is for, what she wears in it, and whether it's only a video
FILMS, WEARS_IN, ONLY_VIDEO = {}, {}, set()


def night(br, any_gl, films=False, video=False):
    # (YouTube stands in: the night opens on a song of the DJ's own)
    tv = stand_in(br.new_context(viewport={"width": 1600, "height": 900}).new_page())
    tv.on("pageerror", lambda e: errs.append(str(e)))
    tv.on("console", lambda m: errs.append(m.text) if m.type == "error" and "WebSocket" not in m.text else None)
    tv.on("request", lambda r: three.append(r.url) if not any_gl and "/deps/three.js" in r.url else None)
    if not films:
        tv.add_init_script("window.__djFilms = false")
    # (drawn without a graphics chip, as here, a video's pictures come too late; her films are WebP pictures but where video's the point)
    tv.add_init_script(f"window.__djTape = {'true' if video else 'false'}")
    if any_gl:
        tv.add_init_script("window.__djAnyGl = true; window.__drawn = 0; new MutationObserver(() => { const s = document.querySelector('.dj-coach-svg'); if (s && !s.classList.contains('is-off')) window.__drawn++; }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })")
    tv.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps({"lang": "zh", "sound": True, "music": False, "customPenalty": "", "players": []})))
    tv.goto(BASE + "dj", wait_until="domcontentloaded")
    tv.wait_for_url(re.compile(r"/tv/[A-Z0-9]{4}"), timeout=30000)
    if not FILMS:
        for f in tv.evaluate("() => import('/src/party/dj/film/films.ts').then((m) => m.FILMS)"):
            FILMS[f["id"]], WEARS_IN[f["id"]] = f["looks"], f["wears"]
            if f.get("video"):
                ONLY_VIDEO.add(f["id"])
    code = re.search(r"/tv/([A-Z0-9]{4})", tv.url).group(1)
    ben = phone(br, "Ben", "zh")
    ben.add_init_script(SOCK)
    ben.goto(BASE + f"#/r/{code}", wait_until="networkidle")
    ben.locator(".join-card input").fill("Ben")
    ben.locator(".join-card button[type=submit]").click()
    ok(until(lambda: ben.locator(".djr-tabs").count() == 1, 20000), f"Ben sits down ({code})")
    ok(until(lambda: deck(tv).get("grid"), 60000), "the night's on")
    # (no songs of the DJ's own choosing, the one it opens with neither)
    tell(ben, "autonext", on=False)
    tell(ben, "next")
    return tv, ben


now = lambda tv: tv.evaluate("() => window.__coach3d") or {}


def keeps_on(tv, what, do, ms=7000):
    """(Jan 2) she never stands like a photo while the song's paused, dragged or changed: the longest she's in one picture, and no place in a film that's no number"""
    tv.evaluate("() => { const w = (window.__was = []); const go = () => { const f = window.__film || {}; w.push([performance.now(), f.film, f.frame, f.beat]); window.__wasRun = requestAnimationFrame(go); }; go(); }")
    do()
    tv.wait_for_timeout(ms)
    seen = tv.evaluate("() => { cancelAnimationFrame(window.__wasRun); return window.__was; }")
    still = run = 0
    for a, b in zip(seen, seen[1:]):
        run = run + b[0] - a[0] if a[1:3] == b[1:3] else 0
        still = max(still, run)
    slow = max([b[0] - a[0] for a, b in zip(seen, seen[1:])] or [0])
    ok(len(seen) > 5 and still < 900 + 2 * slow and all(x[3] is not None and x[3] == x[3] for x in seen), f"{what}: she goes on (in one picture at most {still:.0f} ms; this machine's slowest {slow:.0f})")
errs, three = [], []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])

    print("== a TV with no graphics chip")
    tv, ben = night(br, False)
    ok(until(lambda: tv.locator(".dj-coach").count() == 1, 8000), "the dancer is on the TV")
    ok(not tv.locator(".dj-coach").inner_text().strip() and tv.locator(".dj-coach").get_attribute("aria-hidden") == "true", "only her: no card, no words")
    cb = tv.locator(".dj-coach").bounding_box()
    ok(cb and cb["x"] < 40 and cb["height"] >= 700, f"on the left, tall ({cb})")
    is3d = until(lambda: tv.evaluate("() => window.__coach3dIs"), 20000, 200)
    ok(is3d in ("software", "none") and until(lambda: tv.locator(".dj-coach-svg:not(.is-off)").count() == 1, 5000), f"no chip for her here ({is3d}): the drawn one")
    pose = lambda: tv.evaluate("() => document.querySelector('.dj-coach-svg').innerHTML.slice(0, 4000)")
    p0 = pose()
    tv.wait_for_timeout(900)
    ok(pose() != p0, "and dances")
    ok(not three, f"three.js never downloaded for her ({three[:2]})")
    tell(ben, "dancer", on=False)
    ok(until(lambda: tv.locator(".dj-coach").count() == 0, 5000), "the host's switch off: she leaves the TV")
    tell(ben, "dancer", on=True)
    ok(until(lambda: tv.locator(".dj-coach").count() == 1, 5000), "on again: she's back")
    tv.context.close()

    print("== a TV that takes any WebGL: her film")
    tv, ben = night(br, True, True)
    film = lambda: tv.evaluate("() => window.__film") or {}
    ok(until(lambda: film().get("is") == "on", 60000), f"her film's on ({film()})")
    ok(tv.evaluate("() => window.__drawn") == 0 and not tv.evaluate("() => window.__coach3dIs"), "the drawn one never shown while it came, nor the one in 3D made")
    f = until(lambda: (lambda f: f if f.get("film") in FILMS else None)(film()), 30000, 200) or {}
    ok(f, f"one of her films ({f or film()})")
    # (the page's first seconds, the DJ finding its beat, have everything else in them too)
    tv.wait_for_timeout(5000)
    seen, late = set(), []
    for _ in range(24):
        f = film()
        seen.add((f.get("film"), f.get("frame")))
        late.append(f.get("late", 9))
        tv.wait_for_timeout(120)
    ok(len(seen) > 8 and sorted(late)[len(late) // 2] <= 2, f"moving, and its frames ready in time ({len(seen)} different of 24, late {late})")
    tv.screenshot(path=os.path.join(OUT, "dancer-0-film.png"))
    # (the DJ's warm-up with no song on is the ballad's look too: the party's comes with a song)
    for phase, look in (("cool", "sweet"), ("peak", "club")):
        tell(ben, "phase", phase=phase)
        f = until(lambda: (lambda f: f if look in FILMS.get(f.get("film"), []) and not f.get("next") else None)(film()), 90000, 300)
        ok(f, f"{phase}: a film of her {look} look ({f or film()})")
        tv.wait_for_timeout(1200)
        tv.screenshot(path=os.path.join(OUT, f"dancer-0-film-{look}.png"))
    one = film().get("film")
    ok(until(lambda: film().get("film") not in (None, one), 60000, 300), f"after eight bars another ({one}, then {film().get('film')})")
    each = []
    for name in [n for n in FILMS if n not in ONLY_VIDEO]:
        tv.evaluate("(f) => { window.__djFilm = f }", name)
        if not until(lambda: film().get("film") == name and not film().get("next"), 30000, 100):
            each.append(name)
        tv.wait_for_timeout(700)
        tv.screenshot(path=os.path.join(OUT, f"dancer-1-{name}.png"))
    ok(not each, f"every one of the {len(FILMS) - len(ONLY_VIDEO)} that are pictures can be shown (not: {each})")
    # (a slow dance with her arms wide: a step nearer the video, and nothing of her cut off by the screen's left edge, all the dance long)
    tv.evaluate("() => { window.__djFilm = 'tender-silk-1' }")
    until(lambda: film().get("film") == "tender-silk-1" and not film().get("next"), 30000, 100)
    edge, frames = [], set()
    for _ in range(60):
        strip = Image.open(io.BytesIO(tv.screenshot(clip={"x": 0, "y": 200, "width": 1, "height": 560}))).convert("RGB")
        edge.append(strip.getextrema()[0][1])
        frames.add(film().get("frame"))
        tv.wait_for_timeout(100)
    ok(film().get("stand", 0) > 0.05 and len(frames) > 20 and max(edge) < 90, f"her arms wide, her hands on the screen ({film().get('stand')} m to the right, {len(frames)} pictures, the brightest at the edge {max(edge)})")
    tv.evaluate("() => { delete window.__djFilm }")

    print("== to a song (104 a minute): dances played through")
    ask(ben, "A Song")
    # (in what this song wears: the sequin dress, or the qipao)
    here = lambda: sum("party" in FILMS.get(f, []) for f in film().get("films", [])) >= 4
    ok(until(lambda: "party" in FILMS.get(film().get("film"), []) and not film().get("next") and here(), 90000, 200), f"the party's dances, the next ones fetched ahead ({film()})")
    tv.evaluate("""() => { const w = window.__seq = []; const go = () => { const f = window.__film || {}; const l = w[w.length - 1]; if (!l || l.film !== f.film || l.next !== f.next) w.push({ film: f.film, next: f.next, from: f.beat, frame: f.frame, to: f.beat, left: f.left }); else { l.to = f.beat; l.left = f.left; } window.__seqRun = requestAnimationFrame(go); }; go(); }""")
    parts = lambda: tv.evaluate("() => window.__seq")
    until(lambda: len({s["film"] for s in parts()}) >= 4, 75000, 500)
    seq = [s for s in parts() if s["film"]]
    tv.evaluate("() => cancelAnimationFrame(window.__seqRun)")
    turns = []
    for s in seq:
        # (the flash she came in goes on a moment with her own name on it: only one towards another film is a way out)
        out = bool(s["next"]) and s["next"] != s["film"]
        if turns and turns[-1]["film"] == s["film"]:
            turns[-1].update(to=s["to"], flashed=turns[-1]["flashed"] or out)
        else:
            turns.append({"film": s["film"], "from": s["from"], "to": s["to"], "flashed": out})
    on = [(a, b) for a, b in zip(turns, turns[1:])]
    same = [(a, b) for a, b in on if a["film"].split("-")[0] == b["film"].split("-")[0]]
    other = [(a, b) for a, b in on if (a, b) not in same]
    ok(same and all(not a["flashed"] and b["from"] < 1 and a["to"] > 14.5 for a, b in same), f"one part goes on into the next: no flash, from its last beat to the next one's first ({[(a['film'], round(a['to'], 1), b['film'], round(b['from'], 1)) for a, b in same]})")
    ok(other and all(a["flashed"] and b["from"] < 1 for a, b in other), f"another dance comes in a flash, on its first beat ({[(a['film'], round(a['to'], 1), b['film'], round(b['from'], 1)) for a, b in other]})")
    keeps_on(tv, "the song paused", lambda: tell(ben, "pause"))
    keeps_on(tv, "on again", lambda: tell(ben, "play"))
    keeps_on(tv, "dragged on", lambda: tell(ben, "seek", to=100))
    ask(ben, "B Song")
    keeps_on(tv, "the next song", lambda: tell(ben, "next"))
    print("== to a fast one of our own (149 a minute): at its own tempo, its own kind of dance")
    tv.route("http://127.0.0.1:8787/api/yt/bpm*", lambda r: r.fulfill(status=200, body='{"bpm": 149, "look": "club"}', headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}))
    ask(ben, "A Fast Song")
    tell(ben, "next")
    ok(until(lambda: film().get("bpm") == 149 and "club" in FILMS.get(film().get("film"), []), 60000, 200), f"she dances at its 149, not at half of it, a club's dance ({film().get('bpm')}, {film().get('film')})")
    tell(ben, "dancer", on=False)
    ok(until(lambda: tv.locator(".dj-coach").count() == 0, 5000), "the host's switch off: she leaves the TV")
    tell(ben, "dancer", on=True)
    ok(until(lambda: tv.locator(".dj-coach-3d.is-film canvas").count() == 1, 20000), "on again: she's back")
    tv.context.close()
    print("== the picture program lost, as an iPad's is while another app's in front")
    tv, ben = night(br, True, True)
    old = lambda pg: pg.evaluate("() => document.querySelectorAll('.dj-coach-svg').length + (window.__coach3dIs ? 1 : 0)")
    film = lambda: tv.evaluate("() => window.__film") or {}
    ok(until(lambda: film().get("is") == "on", 60000), "her film's on")
    lose = "() => document.querySelector('.is-film canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"
    tv.evaluate(lose)
    ok(until(lambda: film().get("is") == "failed", 3000, 20), f"it's gone ({film()})")
    ok(until(lambda: film().get("is") == "on", 30000), f"and back by itself ({film()})")
    ok(until(lambda: tv.locator(".dj-coach-loop").count() == 0, 5000) and old(tv) == 0, "only her film there, none of the older figures")
    # (and not to be had again for a while)
    tv.route("**/dancer/film/*.film*", lambda r: r.abort())
    tv.evaluate(lose)
    ok(until(lambda: tv.locator(".dj-coach-loop.is-here").count() == 1, 12000), "the line down as well: a small picture of her stands in")
    b = tv.locator(".dj-coach-loop").bounding_box()
    ok(b and b["height"] > 700 and b["x"] > -140 and b["x"] + b["width"] < 560, f"in her place, as tall ({b})")
    tv.screenshot(path=os.path.join(OUT, "dancer-0-loop.png"))
    ok(old(tv) == 0, "none of the older figures")
    tv.unroute("**/dancer/film/*.film*")
    # (the line that was down was this check's own doing)
    errs[:] = [e for e in errs if "ERR_FAILED" not in e]
    ok(until(lambda: film().get("is") == "on" and tv.locator(".dj-coach-loop").count() == 0, 60000), f"the line back: her film's on again ({film()})")
    tv.context.close()

    print("== her films as video (WebCodecs: an iPad's Safari, Chrome, Edge)")
    tv, ben = night(br, True, True, video=True)
    tv.evaluate("() => { const D = window.VideoDecoder; window.__decoders = 0; window.VideoDecoder = class extends D { constructor(o) { super(o); window.__decoders++; } decode(c) { if (window.__breaks) throw new Error('broken'); super.decode(c); } }; window.VideoDecoder.isConfigSupported = (c) => D.isConfigSupported(c); }")
    got = []
    tv.on("request", lambda r: got.append(r.url.split("?")[0].split("/")[-1]) if "/dancer/film/" in r.url else None)
    ok(until(lambda: film().get("is") == "on" and film().get("video"), 60000), f"her film's on, out of a video ({film()})")
    was = film().get("frame")
    ok(until(lambda: film().get("frame") not in (None, -1, was), 15000), "and she moves in it")
    tv.screenshot(path=os.path.join(OUT, "dancer-1-video.png"))
    ask(ben, "A Song")
    ok(until(lambda: "party" in FILMS.get(film().get("film"), []) and film().get("video"), 90000, 200), f"to a song too ({film().get('film')}, {tv.evaluate('() => window.__decoders')} decoders so far)")
    ok(got and all(x.endswith(".tape") for x in got), f"only the videos fetched ({len(got)}, not: {[x for x in got if not x.endswith('.tape')]})")
    print("== she comes up to the glass")
    stage, mid = tv.locator(".dj-stage"), lambda: tv.locator(".dj-tube").first.bounding_box() or {}
    before = mid()
    ben.locator("#djr-tab-vibe").click()
    call, change = ben.locator(".djr-her-key.is-come"), ben.locator(".djr-her-key.is-wear")
    ok(until(lambda: call.count() == 1 and call.is_enabled(), 8000) and change.count() == 1, "on a phone, under 气氛: 叫她过来 and 换一套")
    tv.wait_for_timeout(1500)
    call.click()
    ok(until(lambda: (film().get("film") or "").startswith("closer-"), 25000, 50), f"called: on the next bar she comes ({film().get('film')})")
    ok(until(lambda: "is-near" in (stage.get_attribute("class") or ""), 15000, 50), "the stage makes room for her")
    ok(until(lambda: mid().get("x", 0) > before["x"] + 200 and mid().get("width", 9999) < before["width"] * 0.9, 6000), f"the video goes aside, smaller, all of it still there ({before} to {mid()})")
    v = mid()
    ok(v["x"] + v["width"] <= 1600 and v["y"] >= 0 and v["y"] + v["height"] <= 900, "none of it off the screen")
    tv.wait_for_timeout(3500)
    tv.screenshot(path=os.path.join(OUT, "dancer-1-near.png"))
    ok(not call.is_enabled(), "the phone's key waits while she's here")
    ok(until(lambda: "is-near" not in (stage.get_attribute("class") or ""), 30000, 50), "she goes back")
    ok(until(lambda: abs(mid().get("x", 0) - before["x"]) < 2 and abs(mid().get("width", 0) - before["width"]) < 2, 6000), "the video's back where it was")
    ok(until(lambda: film().get("film") in FILMS and not film().get("next"), 30000), f"and she dances on ({film().get('film')})")
    wore = WEARS_IN.get(film().get("film"))
    change.click()
    ok(until(lambda: WEARS_IN.get(film().get("film"), wore) != wore and not film().get("next"), 60000), f"换一套: in something else ({wore}, then {WEARS_IN.get(film().get('film'))})")
    tv.screenshot(path=os.path.join(OUT, "dancer-1-changed.png"))
    # (while she's in something that's only on video: nothing of it is left to show)
    tv.evaluate("() => { window.__breaks = true; window.__djAgain = 8000 }")
    ok(until(lambda: film().get("is") == "on" and film().get("video") is False, 60000, 100), f"video no good here after all: on with her WebP films, by herself ({film()})")
    was = film().get("frame")
    ok(until(lambda: film().get("frame") not in (None, -1, was), 15000) and old(tv) == 0 and tv.locator(".dj-coach-loop.is-here").count() == 0, "she moves, and nothing older stood in")
    ok(until(lambda: call.count() == 0 and change.count() == 0, 15000), "the phones' two keys gone with them")
    tv.evaluate("() => { window.__breaks = false }")
    tv.wait_for_timeout(8500)
    ask(ben, "B Song")
    tell(ben, "next")
    ok(until(lambda: film().get("is") == "on" and film().get("video") is True, 60000, 100), f"by another song, a while later: as video again ({film()})")
    ok(until(lambda: call.count() == 1 and change.count() == 1, 15000), "and the keys with it")
    # (a TV too slow for it, and found so while she's up at the glass: as this machine is, when it's watched. Jan 2, seen on the real site)
    ok(until(lambda: call.is_enabled(), 60000), "she can be called again")
    call.click()
    until(lambda: "is-near" in (stage.get_attribute("class") or ""), 30000, 50)
    tv.evaluate("() => { window.__djWatch = true }")
    late = until(lambda: film().get("is") == "on" and film().get("video") is False, 45000, 50)
    near = "is-near" in (stage.get_attribute("class") or "")
    ok(not late or not near, f"too slow for video, in the middle of it: in her corner again, as pictures ({film()})")
    if not late:
        print("     (this machine was quick enough for it this time)")
    tv.context.close()

    print("== a TV with no graphics chip: the small picture")
    pg = stand_in(br.new_context(viewport={"width": 1600, "height": 900}).new_page())
    pg.goto(BASE + "dj", wait_until="domcontentloaded")
    ok(until(lambda: pg.locator(".dj-coach-loop.is-here").count() == 1, 15000) and old(pg) == 0, f"there, and nothing older ({pg.evaluate('() => window.__film')})")
    pg.context.close()

    print("== the figure drawn on the page")
    tv, ben = night(br, True)
    ok(until(lambda: tv.locator(".dj-coach-3d canvas").count() == 1 and tv.evaluate("() => window.__coach3dIs") == "on", 60000), f"she's there in 3D ({tv.evaluate('() => window.__coach3dIs')})")
    ok(tv.evaluate("() => window.__drawn") == 0, "the drawn one never shown while she loaded")
    ok(len(DANCES) >= 6 and len(IDLES) >= 1 and all(OUTFITS.values()), f"her dances and outfits read ({len(DANCES)}, {len(IDLES)}, {OUTFITS})")
    # (the opening song's look, gone with it, had its own dance: she ends that one first)
    c = until(lambda: (lambda c: c if c.get("dancing") and c.get("look") in DANCES.get(c.get("move"), []) else None)(now(tv)), 90000, 200) or {}
    ok(c and c.get("outfit") in OUTFITS[c["look"]], f"one of her look's dances, on the beat, in one of its outfits ({c or now(tv)})")
    ok(c.get("tris", 1e9) < 330000 and c.get("calls", 999) <= 60, f"what a picture costs, her shadows and the floor's mirror in it ({c.get('tris')} triangles, {c.get('calls')} draws)")
    tv.screenshot(path=os.path.join(OUT, "dancer-1-party.png"))

    print("== across the stage")
    tv.evaluate("() => { window.__djWalkTo = 700 }")
    w = until(lambda: (lambda c: c if c.get("walking") and c.get("move") in WALKS and 0 < c.get("x", 0) < 700 else None)(now(tv)), 40000, 100)
    ok(w, f"she walks across, in her look's walk ({w or now(tv)})")
    tv.screenshot(path=os.path.join(OUT, "dancer-2-walking.png"))
    w = until(lambda: (lambda c: c if c.get("x") == 700 and not c.get("walking") else None)(now(tv)), 60000, 200)
    ok(w and (tv.locator(".dj-coach-3d").bounding_box() or {}).get("x", 0) > 550, f"and stops there, facing the room ({w or now(tv)})")
    tv.evaluate("() => { delete window.__djWalkTo }")

    print("== the night's looks")
    for phase, look in (("cool", "sweet"), ("peak", "club")):
        tell(ben, "phase", phase=phase)
        c = until(lambda: (lambda c: c if c.get("look") == look and c.get("outfit") in OUTFITS[look] and (c.get("walking") or look in DANCES.get(c.get("move"), [])) else None)(now(tv)), 90000, 300)
        ok(c, f"{phase}: her {look} look, its outfits and its dances ({c or now(tv)})")
        tv.wait_for_timeout(1500)
        tv.screenshot(path=os.path.join(OUT, f"dancer-3-{look}.png"))
    tv.context.close()

    bad = [e for e in errs if "favicon" not in e]
    ok(not bad, f"no errors {bad[:3]}")
    br.close()

print("\nall passed" if not fails else f"\n{len(fails)} failed: {fails}")
sys.exit(1 if fails else 0)
