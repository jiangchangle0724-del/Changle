"""打碟 · DJ Booth, a long night: a TV's page stays open five hours, and a TV has little memory. Sixty songs one after
another (each asked for on a phone, faces, lines and sounds thrown in, then skipped), every outfit she has put on twice,
every film of hers shown twice: what the page keeps grows at first, then stays where it is.

Needs the two local servers (site/README.md). YouTube's player stands in (dj_night.py).
usage: python3 scripts/dj_long_check.py [songs]
"""
import os, re, sys, time
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from dj_night import ask, deck, fails, new_tv, ok, open_tv, sit, tell, until  # noqa: E402

SONGS = next((int(a) for a in sys.argv[1:] if a.isdigit()), 60)
OUTFITS = ["party/gold", "qipao/red", "gown/wine", "club/black", "sweet/pink", "party/ice", "qipao/jade", "gown/midnight", "club/red", "sweet/sky", "party/ruby", "qipao/pink", "gown/emerald", "club/violet", "sweet/rose"]
# her films (src/party/dj/film/films.ts)
FILMS = re.findall(r'\{ id: "([\w-]+)", dance:', open(os.path.join(os.path.dirname(__file__), "../src/party/dj/film/films.ts"), encoding="utf-8").read())


def watch(pg):
    """what a page keeps, with what it let go of swept up first"""
    c = pg.context.new_cdp_session(pg)
    c.send("Performance.enable")
    c.send("HeapProfiler.enable")

    def now():
        c.send("HeapProfiler.collectGarbage")
        m = {x["name"]: x["value"] for x in c.send("Performance.getMetrics")["metrics"]}
        return {"MB": round(m["JSHeapUsedSize"] / 1e6, 1), "nodes": int(m["Nodes"]), "listeners": int(m["JSEventListeners"])}
    return now


def level(what, half, end, slack):
    grown = {k: round(end[k] - half[k], 1) for k in slack}
    ok(all(grown[k] <= slack[k] for k in slack), f"{what}: the second half of it adds nothing much ({grown}; now {end})")


with sync_playwright() as p:
    print(f"== {SONGS} songs, one after another")
    phones_in = p.chromium.launch()
    tv_in = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(tv_in)
    code = open_tv(tv)
    amy, ben = sit(phones_in, code, "Amy"), sit(phones_in, code, "Ben")
    tv.locator(".tvx-start").click()
    ok(until(lambda: deck(tv).get("grid"), 30000), "the night starts")
    keeps = {"the TV": watch(tv), "a phone": watch(amy)}
    half, missed = {}, []
    for i in range(1, SONGS + 1):
        was = (deck(tv).get("song") or {}).get("id")
        ask((amy, ben)[i % 2], f"歌{i}")
        until(lambda: any(r and r.get("text") == f"歌{i}" for r in [deck(tv).get("up"), *(deck(tv).get("reqs") or []), *(deck(tv).get("heard") or [])[-1:]]), 6000)
        if was:
            tell(ben, "next")
        if not until(lambda: (deck(tv).get("song") or {}).get("id") not in (None, was), 16000, 100):
            missed.append(i)
        for k in range(3):
            tell(amy, "toss", k=k, n=3, px=0.4, v=0.8)
            amy.wait_for_timeout(450)
        tell(ben, "danmu", text=f"好听 {i}")
        tell(amy, "sfx", i=i % 20)
        tv.wait_for_timeout(500)
        if i == SONGS // 2:
            half = {k: f() for k, f in keeps.items()}
    ok(not missed, f"every one of them came on ({missed})")
    for k, f in keeps.items():
        # (a phone lists the last thirty that played: with fewer songs than sixty it's still filling up)
        level(k, half[k], f(), {"MB": 3, "nodes": 80 if SONGS >= 60 else 220, "listeners": 40})
    ok(not tv._errs and not amy._errs and not ben._errs, f"no errors {tv._errs[:2]} {(amy._errs + ben._errs)[:2]}")
    tv_in.close()

    print("== every outfit, twice")
    gl = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
    tv = new_tv(gl)
    tv.set_viewport_size({"width": 960, "height": 540})
    tv.add_init_script("window.__djAnyGl = true; window.__djFilms = false;")
    open_tv(tv)
    tv.locator(".tvx-start").click()
    her = lambda: tv.evaluate("() => window.__coach3d") or {}
    ok(until(lambda: her().get("outfit"), 60000), "she's on the stage")
    keep = watch(tv)
    rounds = []
    for n in range(2):
        slow = []
        for o in OUTFITS:
            tv.evaluate("(o) => { window.__djOutfit = o; }", o)
            if not until(lambda: her().get("outfit") == o, 30000):
                slow.append(o)
            time.sleep(0.8)
        ok(not slow, f"round {n + 1}: each of them on her {slow}")
        h = her()
        rounds.append({**keep(), "geometries": h["geometries"], "textures": h["textures"]})
    level("her wardrobe", rounds[0], rounds[1], {"MB": 4, "nodes": 80, "geometries": 0, "textures": 0})
    ok(not tv._errs, f"no errors {tv._errs[:3]}")
    tv.close()

    print("== every film of hers, twice")
    tv = new_tv(gl)
    tv.set_viewport_size({"width": 960, "height": 540})
    tv.add_init_script("window.__djAnyGl = true;")
    open_tv(tv)
    tv.locator(".tvx-start").click()
    film = lambda: tv.evaluate("() => window.__film") or {}
    ok(until(lambda: film().get("is") == "on", 60000), "her film's on")
    keep = watch(tv)
    rounds = []
    for n in range(2):
        slow, most = [], 0
        for f in FILMS:
            tv.evaluate("(f) => { window.__djFilm = f; }", f)
            if not until(lambda: film().get("film") == f and not film().get("next"), 30000):
                slow.append(f)
            most = max(most, len(film().get("films") or []))
            time.sleep(0.8)
        ok(not slow and most <= 5, f"round {n + 1}: each of them shown, no more than four kept and the one coming in {slow or most}")
        rounds.append(keep())
    level("her films", rounds[0], rounds[1], {"MB": 4, "nodes": 80})
    ok(not tv._errs, f"no errors {tv._errs[:3]}")
print("\n" + ("all passed" if not fails else f"{len(fails)} FAILED:\n  " + "\n  ".join(fails)))
sys.exit(1 if fails else 0)
