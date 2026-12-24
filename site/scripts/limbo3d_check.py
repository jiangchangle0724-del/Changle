"""
林波舞's 3D stage (src/party/limbo/scene3d/), in a browser that only draws WebGL in software: the page
is asked for the 3D anyway (window.__limboGl), then one phone and three online phones go through the
game while this reads what the stage draws (window.__limbo3d: draw calls, triangles, poses) and takes
pictures to look at. Run the dev servers first (site/README.md), then:

    python3 scripts/limbo3d_check.py [http://127.0.0.1:5173/]

Pictures land in $SHOTS (party_test.py's folder) as lb3d-*.png.
"""
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
import party_test as P  # noqa: E402
from party_test import fails, ok, until  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

BASE = P.BASE
# (an init script is run as it is; evaluate wants a function)
FORCE = "window.__limboGl = true;"
FORCE_FN = "() => { window.__limboGl = true; }"

# (both pictures counted, the stage and its mirror image in the water: seven people cost about 75 calls
# and 120,000 triangles, fifteen a few calls more)
CALLS = 110
TRIS = 190_000


def stats(pg):
    return pg.evaluate("() => window.__limbo3d || null")


def shot(pg, tag):
    pg.wait_for_timeout(250)
    P.shot(pg, "lb3d-" + tag)


def three_up(pg, timeout=20000):
    ok(until(lambda: pg.locator(".lbs.is-3d.is-up .limbo-3d canvas").count() == 1, timeout) and until(lambda: (stats(pg) or {}).get("calls", 0) > 0, 8000), "the 3D stage is up and drawing")
    s = stats(pg)
    ok(s["calls"] <= CALLS and s["tris"] <= TRIS, f"within budget: {s['calls']} calls, {s['tris']} triangles, {s['figures'] + s['crowd']} people")
    return s


def star(pg):
    """Whoever is under the bar on this stage: what they're doing, how far back."""
    return next((p for p in (stats(pg) or {}).get("poses", []) if p["at"] == "bar"), {})


def body(pg):
    """The same one's body as it is drawn just now (how high the hips are...)."""
    return next((p for p in (stats(pg) or {}).get("people", []) if p["at"] == "bar"), {})


def mascot(pg, where):
    """The 团子 in its swim ring is somewhere it can be seen, whatever the picture."""
    m = lambda: (stats(pg) or {}).get("mascot") or {}
    ok(until(lambda: 20 < m().get("x", -1) < 370 and 150 < m().get("y", -1) < 800, 4000), f"{where}: the mascot can be seen ({m()})")
    return m


def t_single(browser):
    pg = P.phone(browser, "3d-solo", players=[{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "Mia", "Jay", "Kev", "小雨", "Ben", "Lin"])])
    pg.add_init_script(FORCE)
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    s = three_up(pg)
    ok(s["figures"] == 7 and s["shot"] == "photo", "setup: the seven players, all in the picture")
    pg.wait_for_timeout(1500)
    m = mascot(pg, "setup")
    at = m()
    pg.touchscreen.tap(at["x"], at["y"])
    ok(until(lambda: m().get("mood") == "cheer", 1500), "poked, it jumps for joy")
    ok(until(lambda: m().get("mood") != "cheer", 4000), "and calms down again")
    shot(pg, "01-setup-crowd")
    P.fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(P.their_turn(pg, "Steve"), "Steve's turn")
    ok(until(lambda: stats(pg)["figures"] == 1 and stats(pg)["crowd"] == 6, 4000), "one under the bar, the others watching")
    pg.wait_for_timeout(900)
    m = mascot(pg, "ready")
    shot(pg, "02-ready-one")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    for deg in (12, 24):
        P.lean_to(pg, deg)
        ok(until(lambda: abs((star(pg).get("lean") or 0) - deg) < 1, 3000), f"leaning {deg}°: the figure follows the phone")
        if deg == 12:
            shot(pg, f"03-lean-{deg}")
    ok(until(lambda: star(pg).get("pose") == "pass", 6000), "held past the bar: through")
    pg.wait_for_timeout(1500)
    ok(m().get("mood") == "cheer", "and the mascot cheers")
    mascot(pg, "a pass")
    shot(pg, "04-pass")
    P.lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    P.lean_to(pg, 8)
    ok(until(lambda: star(pg).get("pose") == "fail", 25000), "time's up short of the bar: a miss")
    pg.wait_for_timeout(400)
    shot(pg, "05-fail-knock")
    pg.wait_for_timeout(1600)
    shot(pg, "06-fail-sitting")
    P.lean_to(pg, 0)
    pg.get_by_role("button", name=re.compile("下一个")).click()
    pg.wait_for_timeout(1200)
    shot(pg, "07-next-bar-back")
    # much too far past the bar: over backwards, flat on the water, and the bar left alone
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge", timeout=9000)
    bar = stats(pg)["bar"]
    P.lean_to(pg, P.gauge_target(pg) + 26)
    ok(until(lambda: star(pg).get("pose") == "fall", 6000), "26° past the bar: over backwards")
    pg.wait_for_timeout(350)
    shot(pg, "08-fall-going")
    ok(until(lambda: body(pg).get("hipY", 9) < 0.2, 6000), f"and down on the water (the hips {body(pg).get('hipY', 9):.2f} m up)")
    ok(until(lambda: m().get("mood") == "dizzy", 2500), "the wave gets the mascot")
    pg.wait_for_timeout(1200)
    shot(pg, "09-fall-lying")
    ok(stats(pg)["bar"] == bar, "the bar wasn't touched")
    s = stats(pg)
    ok(s["calls"] <= CALLS and s["tris"] <= TRIS, f"still within budget: {s['calls']} calls, {s['tris']} triangles")
    P.errors([pg])
    pg.context.close()


def t_online(browser):
    host, guests, _ = P.seat_table(browser, ["Steve", "Mia", "Jay"])
    everyone = [host] + guests
    # (the pages opened before __limboGl could be set: from now on every load has it, and the host comes back to the game)
    for g in everyone:
        g.context.add_init_script(FORCE)
    P.start_game(host, everyone, "limbo")
    # (Jay's phone draws the 3D too, for bar 2's picture from a phone that isn't under a drink card)
    for g in (host, guests[1]):
        g.reload(wait_until="networkidle")
        until(lambda: P.view(g) and P.view(g).get("id") == "limbo")
        g.locator(".lb").wait_for()
    s = three_up(host)
    ok(s["figures"] == 3, "ready: the three of them in the picture")
    pg = host
    pg.wait_for_timeout(1200)
    shot(pg, "10-net-ready")
    for g in everyone:
        P.fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(P.view(host)["sensors"]) == 3), "three phones can measure")
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: P.view(host)["phase"] == "go"), "the bar is up")
    host.wait_for_selector(".lb .gauge", timeout=20000)
    P.lean_to(host, 14)
    for g in guests:
        P.lean_to(g, 24)
    ok(until(lambda: len(P.view(host)["passed"]) == 2, 13000), "Mia and Jay through")
    host.wait_for_timeout(600)
    shot(pg, "11-net-two-through-me-short")
    ok(until(lambda: P.me(host) in P.view(host)["failed"], 20000), "Steve stays short: out when time's up")
    # (after a bar everyone who played it stays on the stage: the one out sits where he went down,
    # he doesn't shrink away until the next bar starts)
    ok(until(lambda: P.view(host)["phase"] == "result", 4000) and until(lambda: any(p["id"] == P.me(host) and p["pose"] == "fail" for p in stats(host)["poses"]), 3000), "after the bar Steve is still on the stage, sitting where he missed")
    host.wait_for_timeout(1400)
    shot(pg, "12-net-me-out")
    s = stats(host)
    ok(s["calls"] <= CALLS, f"online within budget: {s['calls']} calls, {s['tris']} triangles")
    # bar 2: Jay gets under and Mia goes over backwards, which ends the game: the stage stays up a
    # moment first (LINGER_MS) with her going down on it, then the champion
    mia, jay = guests
    for g in guests:
        P.lean_to(g, 0)
    ok(until(lambda: P.view(host)["level"] == 1 and P.view(host)["phase"] == "go", 15000), "bar 2 is up")
    for g in guests:
        g.wait_for_selector(".lb .gauge", timeout=15000)
    P.lean_to(jay, P.gauge_target(jay) + 4)
    ok(until(lambda: P.me(jay) in P.view(host)["passed"], 12000), "Jay under")
    P.lean_to(mia, P.gauge_target(mia) + 28)
    ok(until(lambda: P.view(host)["phase"] == "end", 10000), "Mia over backwards: that's the game")
    ok(host.locator(".lb-champ").count() == 0, "Steve's phone: no champion yet")
    ok(until(lambda: any(p["id"] == P.me(mia) and p["pose"] == "fall" for p in stats(host)["poses"]), 2000), "with Mia on it, going over")
    # (Steve's own phone is under his drink card from bar 1, and Mia's gets hers: Jay's shows the stage)
    ok(until(lambda: any(p["id"] == P.me(mia) and p["pose"] == "fall" for p in stats(jay)["poses"]), 4000), "Jay's phone shows her going over too")
    jay.wait_for_timeout(700)
    shot(jay, "13-net-last-fall")
    ok(until(lambda: host.locator(".lb-champ").count() == 1, 9000) and until(lambda: stats(host)["shot"] == "top" and any(p["pose"] == "champ" for p in stats(host)["poses"]), 4000), "then the champion, on the plinth")
    P.errors(everyone)
    for g in everyone:
        g.context.close()


def t_variants(browser):
    # a moving bar sways on the 3D stage too, and a tilt-through bar slants
    pg = P.phone(browser, "3d-moving", players=P.PLAYERS[:2])
    pg.add_init_script(FORCE)
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    three_up(pg)
    P.fake_sensor(pg)
    P.limbo_mode(pg, "跟着动的杆")
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(P.their_turn(pg, "Steve"), "Steve's turn")
    P.auto(pg)
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".lb .gauge[data-band]", timeout=6000)
    pg.wait_for_timeout(2600)
    # (looked at a few times: twice alone can be either side of where it turns)
    seen = [stats(pg)["bar"]]
    shot(pg, "30-moving-a")
    for _ in range(6):
        pg.wait_for_timeout(250)
        seen.append(stats(pg)["bar"])
    shot(pg, "30-moving-b")
    ok(max(seen) - min(seen) >= 1, f"the bar floats on the stage ({[round(x, 1) for x in seen]}), the figure with it")
    P.errors([pg])
    pg.context.close()
    pg = P.phone(browser, "3d-tilt", players=P.PLAYERS[:2])
    pg.add_init_script(FORCE)
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    three_up(pg)
    P.fake_sensor(pg)
    P.limbo_mode(pg, "歪着过")
    pg.get_by_role("button", name="放音乐，开始").click()
    ok(P.their_turn(pg, "Steve"), "Steve's turn")
    pg.get_by_role("button", name="准备好了").click()
    pg.wait_for_selector(".gauge[data-want]", timeout=9000)
    want = P.gauge_want(pg)
    P.tilt_to(pg, 22, want + 4 * (1 if want > 0 else -1))
    pg.wait_for_timeout(900)
    shot(pg, "31-tilt")
    P.errors([pg])
    pg.context.close()


def t_tv(browser):
    # the TV draws the same stage, and everyone on it leans as their phone last said
    host, guests, _ = P.seat_table(browser, ["Steve", "Mia"])
    everyone = [host] + guests
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    # (the phones opened before __limboGl could be set: from now on every load has it)
    for g in everyone:
        g.context.add_init_script(FORCE)
        g.reload(wait_until="networkidle")
        until(lambda: P.room(g))
    tv = browser.new_page(viewport={"width": 960, "height": 540})
    tv._errs = []
    tv._name = "tv"
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.add_init_script(FORCE)
    tv.goto(BASE.rstrip("/") + f"/tv/{code}", wait_until="networkidle")
    tv.mouse.click(480, 270)
    P.start_game(host, everyone, "limbo")
    for g in everyone:
        P.fake_sensor(g)
        g.get_by_role("button", name="开启动作感应").click()
    ok(until(lambda: len(P.view(host)["sensors"]) == 2), "two phones can measure")
    host.get_by_role("button", name="开始", exact=True).click()
    ok(until(lambda: P.view(host)["phase"] == "go"), "the bar is up")
    # (three pages drawing in software at once: the phones answer slowly while the TV's stage is built)
    ok(until(lambda: host.locator(".lb .gauge").count() == 1, 20000), "Steve's gauge is up")
    mia = guests[0]
    # (in software the TV's stage takes its time: both go through the first bar, and the TV is watched at the second)
    P.lean_to(host, 24)
    P.lean_to(mia, 24)
    ok(until(lambda: len(P.view(host)["passed"]) == 2, 16000), "bar 1: both through")
    ok(until(lambda: tv.locator(".tvlb .lbs.is-3d.is-up .limbo-3d canvas").count() == 1, 40000) and until(lambda: (stats(tv) or {}).get("figures", 0) == 2, 20000), "the TV draws the 3D stage with both players")
    P.lean_to(host, 0)
    P.lean_to(mia, 0)
    ok(until(lambda: P.view(host)["level"] == 1 and P.view(host)["phase"] == "go", 15000), "bar 2 is up")
    host.wait_for_selector(".lb .gauge", timeout=20000)
    P.lean_to(host, 34)
    P.lean_to(mia, 14)
    # (her phone is slow to read and send while it draws in software; the smoothed reading gets to 14° in a third of a second on a real one.
    # A phone says where it is when that has changed by 2° or more, so the table may stay a degree short of where she stops)
    said = lambda: P.view(host).get("leans", {}).get(P.me(mia))  # noqa: E731
    ok(until(lambda: said() is not None and abs(said() - 14) <= 1, 10000), f"Mia's phone tells the table she's at 14°, to a degree ({said()}°)")
    ok(until(lambda: P.me(host) in P.view(host)["passed"], 6000), "Steve through")
    # (his own way under has his phone's screen first; then it shows everyone still at it)
    ok(until(lambda: any(p["id"] == P.me(mia) and p["at"] == "bar" and p.get("lean") == said() for p in stats(host)["poses"]), 12000), f"her figure on Steve's phone leans {said()}° with her")
    ok(until(lambda: any(p["id"] == P.me(mia) and p.get("lean") == said() for p in stats(tv)["poses"]), 12000), "and so does the TV's")
    ok(until(lambda: any(p["id"] == P.me(host) and p["pose"] == "pass" for p in stats(tv)["poses"]), 8000), "the TV shows Steve through")
    tv.wait_for_timeout(900)
    shot(tv, "40-tv-one-through-one-leaning")
    P.errors(everyone + [tv])
    tv.close()
    for g in everyone:
        g.context.close()


def t_short_screen(browser):
    pg = P.phone(browser, "3d-se", players=P.PLAYERS[:2], w=375, h=667)
    pg.add_init_script(FORCE)
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    three_up(pg)
    pg.wait_for_timeout(800)
    shot(pg, "20-short-screen")
    P.errors([pg])
    pg.context.close()


def t_film(browser):
    """回放视频 has a 3D stage of its own; with that taken away half way (a phone does it to a page it's done with), the film is made all the same, with the drawn people."""
    pg = P.phone(browser, "3d-film", players=P.PLAYERS[:2])
    pg.add_init_script(
        FORCE
        + """window.__limboFilm = { wide: 180, fps: 5 }; window.__gl = [];
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, how) { const c = get.call(this, kind, how); if (/webgl/.test(kind) && c && !window.__gl.includes(c)) window.__gl.push(c); return c; };"""
    )
    pg.goto(BASE + "#/g/limbo", wait_until="networkidle")
    P.limbo_up(pg)
    P.fake_sensor(pg)
    pg.get_by_role("button", name="放音乐，开始").click()
    for deg in (24, 47):
        pg.wait_for_selector(".lb[data-phase=ready]", timeout=20000)
        pg.wait_for_timeout(1500)
        pg.get_by_role("button", name="准备好了").click()
        pg.wait_for_selector(".lb .gauge", timeout=20000)
        for k in range(1, 9):
            P.lean_to(pg, deg * k / 8)
            pg.wait_for_timeout(110)
        pg.wait_for_selector(".lb-verdict", timeout=25000)
        P.lean_to(pg, 0)
        pg.wait_for_timeout(300)
        pg.get_by_role("button", name=re.compile("下一个|这一杆结束")).click()
        pg.wait_for_timeout(300)
        P.clear_stamps([pg])
    pg.wait_for_selector(".lb-board", timeout=30000)
    had = pg.evaluate("() => window.__gl.length")
    pg.locator(".lb-keep").click()
    done = lambda: int(pg.locator(".lb-film-wait").get_attribute("aria-valuenow") or 0) if pg.locator(".lb-film-wait").count() else -1
    ok(until(lambda: done() >= 12, 60000) and pg.evaluate("() => window.__gl.length") > had, f"the film has a 3D stage of its own ({done()}% made)")
    pg.evaluate("() => window.__gl.at(-1).getExtension('WEBGL_lose_context').loseContext()")
    ok(until(lambda: pg.locator(".lb-film video").count() == 1, 120000), "its graphics taken away half way, it's made all the same")
    ok(pg.locator(".lbs.is-3d").count() == 1, "and the game's own stage never noticed")
    shot(pg, "film")
    ok(not pg._errs, f"no page errors {pg._errs[:2]}")
    pg.context.close()


if __name__ == "__main__":
    only = [a for a in sys.argv[1:] if not a.startswith("http")]
    t0 = time.time()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for name, fn in (("single", t_single), ("online", t_online), ("variants", t_variants), ("tv", t_tv), ("short", t_short_screen), ("film", t_film)):
            if only and name not in only:
                continue
            print(f"--- {name}", flush=True)
            try:
                fn(browser)
            except Exception as e:  # noqa: BLE001
                ok(False, f"{name} crashed: {e}")
        browser.close()
    print(f"\nlimbo 3d check: {'ALL PASS' if not fails else str(len(fails)) + ' FAILED: ' + str(fails)} ({time.time() - t0:.0f}s)")
    sys.exit(1 if fails else 0)
