"""七八九, walked through: one phone, everyone's phones at once, and the big screen.

    python3 scripts/dice_check.py [http://127.0.0.1:5173/] [--3d] [one] [online] [custom] [leave] [tilt]

Needs the site and the rooms server running locally (HANDOFF.md, "Run the site locally"). Pictures go to
$SHOTS (or the system's temporary folder: never here, where they would be committed). The check's browser draws in software, so it looks at the still picture of the
table; --3d draws the real one, slowly.
"""
import math, os, sys, tempfile

FLAGS = [a for a in sys.argv[1:] if a.startswith("--")]
ONLY = [a for a in sys.argv[1:] if not a.startswith(("--", "http"))]
sys.argv = [sys.argv[0]] + [a for a in sys.argv[1:] if a.startswith("http")]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import party_test as P
from party_test import ok, phone, room, until, view
from playwright.sync_api import sync_playwright

DEEP = "--3d" in FLAGS
OUT = os.environ.get("SHOTS", os.path.join(tempfile.gettempdir(), "dice-check"))
os.makedirs(OUT, exist_ok=True)
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] if DEEP else []
BASE = P.BASE


def shot(pg, name):
    pg.screenshot(path=f"{OUT}/{name}.png")


def hold(pg, sel, ms):
    """A thumb on the button for `ms`."""
    b = pg.locator(sel).bounding_box()
    pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    pg.mouse.down()
    pg.wait_for_timeout(ms)
    pg.mouse.up()


def said(v):
    a, b = v["dice"]
    return "1+1" if v["outcome"] == "ones" else f"{a}+{b}" if v["outcome"] == "double" else str(a + b)


def by_pid(pages, pid):
    return next(g for g in pages if P.me(g) == pid)


def round_of(host, players, seen, screens=(), custom=False, tag=""):
    """One throw, whatever it is, all the way to the next one."""
    v = view(host)
    turn = by_pid(players, v["turn"])
    ok(until(lambda: turn.locator(".dc-throw:not([aria-disabled])").count() == 1, 9000), f"{tag}whoever's turn it is may throw")
    ok(sum(g.locator(".dc-throw").count() for g in players) == 1, f"{tag}and nobody else")
    turn.locator(".dc-throw").click()
    ok(until(lambda: view(host)["roll"] == v["roll"] + 1), f"{tag}thrown")
    everyone = list(players) + list(screens)
    big = lambda g: g.locator(".dc-big, .tvdc-sum")
    ok(until(lambda: all(big(g).count() for g in everyone), 7000), f"{tag}they land on every screen")
    now = view(host)
    o = now["outcome"]
    words = [big(g).first.inner_text() for g in everyone]
    ok(set(words) == {said(now)}, f"{tag}every screen says {words[0]} ({o})")
    if o not in seen:
        for g in [turn, *screens]:
            shot(g, f"{tag.strip(': ') or 'net'}-{o}-{getattr(g, '_name', 'tv')}")
    seen.add(o)
    drinks = o in ("eight", "nine", "ones")
    drinker = turn
    if o == "seven" and now["full"]:
        was = now["pot"] if custom else now["level"]
        b = turn.locator(".dc-hold").bounding_box()
        turn.mouse.move(b["x"] + 40, b["y"] + 20)
        turn.mouse.down()
        ok(until(lambda: view(players[-1]).get("pour"), 4000, 40), f"{tag}everyone sees the bottle run")
        turn.wait_for_timeout(500)
        if "pour" not in seen:
            for g in [turn, *screens]:
                shot(g, f"{tag.strip(': ') or 'net'}-pour-{getattr(g, '_name', 'tv')}")
            seen.add("pour")
        turn.mouse.up()
        ok(until(lambda: view(host)["phase"] != "pour"), f"{tag}let go, it stops")
        now = view(host)
        drinks = now["over"]
        is_now = now["pot"] if custom else now["level"]
        ok(drinks or is_now > was, f"{tag}{was:.2f} became {is_now:.2f}{', over the rim' if drinks else ''}")
    if o == "ones":
        who = turn.locator(".who:not([disabled])")
        if len(players) > 2:
            ok(turn.locator(".who[disabled]").count() == 1 and who.count() == len(players) - 1, f"{tag}snake eyes: anyone but themselves")
            who.first.click()
    if drinks:
        button = ".stamp-layer .btn" if custom else ".dc-drink"
        mine = lambda g: g.locator(".stamp-layer").get_by_role("button", name="做完了").count() if custom else g.locator(button).count()
        ok(until(lambda: any(mine(g) for g in players), 9000), f"{tag}whoever drinks gets the glass")
        drinker = next((g for g in players if mine(g)), turn)
        drinker.wait_for_timeout(900)
        shot(drinker, f"{tag.strip(': ') or 'net'}-drink")
        if screens:
            shot(screens[0], f"{tag.strip(': ') or 'net'}-drink-tv")
        if custom:
            text = " ".join(g.locator(".stamp-layer").first.inner_text() if g.locator(".stamp-layer").count() else "" for g in players)
            ok("喝" not in text and "Drink" not in text, f"{tag}nobody is told to drink")
            drinker.locator(".stamp-layer").get_by_role("button", name="做完了").click()
        else:
            drinker.locator(".dc-drink").click()
        ok(until(lambda: view(host)["phase"] == "roll", 9000), f"{tag}they do, and on it goes")
        ok(by_pid(players, view(host)["turn"]) is drinker or not now["full"], f"{tag}whoever drank throws next")
    ok(until(lambda: view(host)["phase"] == "roll", 9000), f"{tag}the next throw comes by itself")


def t_online(browser):
    host, guests, code = P.seat_table(browser, ["Steve", "小雨", "Ben", "Cat"])
    players = [host, *guests]
    ctx = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
    tv = ctx.new_page()
    tv._name = "tv"
    tv._errs = []
    tv.on("pageerror", lambda e: tv._errs.append(str(e)))
    tv.goto(BASE + f"tv/{code}", wait_until="networkidle")
    tv.mouse.click(800, 450)
    if DEEP:
        for g in [*players, tv]:
            g.evaluate("window.__diceGl = true")
    P.start_game(host, players, "dice")
    ok(until(lambda: tv.locator(".tvdc").count() == 1, 8000), "the big screen has the table")
    tv.wait_for_timeout(1500)
    shot(tv, "net-start-tv")
    shot(guests[0], "net-wait")
    shot(host, "net-start")
    seen = set()
    for r in range(30):
        round_of(host, players, seen, [tv], tag=f"net: ")
        if r > 8 and {"seven", "safe"} <= seen and seen & {"eight", "nine", "ones"}:
            break
    print("  seen:", sorted(seen), flush=True)
    P.errors(players)
    ok(not tv._errs, f"no page errors on the big screen {tv._errs[:3]}")


def t_leave(browser):
    """Whoever has the dice gets up: they go to the next one round, not back to the first seat."""
    host, guests, code = P.seat_table(browser, ["Steve", "小雨", "Ben"])
    players = [host, *guests]
    P.start_game(host, players, "dice")
    for _ in range(12):
        v = view(host)
        order = [s["id"] for s in room(host)["seats"]]
        if v["turn"] == order[1]:
            break
        round_of(host, players, set(), tag="leave: ")
    v = view(host)
    order = [s["id"] for s in room(host)["seats"]]
    if v["turn"] != order[1]:
        return ok(True, "leave: never 小雨's turn this time")
    heir = order[2] if v["dir"] == 1 else order[0]
    guests[0].locator(".topbar .ui-hall").click()
    guests[0].wait_for_timeout(500)
    guests[0].locator(".sheet").get_by_role("button", name="回大厅").click()
    ok(until(lambda: view(host)["turn"] == heir, 9000), "leave: the dice go to whoever was next")
    ok(until(lambda: view(host).get("phase") == "roll"), "leave: and the game goes on")


def t_custom(browser):
    host, guests, code = P.seat_table(browser, ["Steve", "小雨", "Ben"])
    players = [host, *guests]
    host.locator(".table-btn").first.click()
    host.wait_for_timeout(500)
    host.get_by_role("radio", name="自己写").click()
    field = host.locator(".ts-penalty input[maxlength='24']").first
    field.fill("做 5 个深蹲")
    field.press("Enter")
    ok(until(lambda: room(host).get("penalty") == "做 5 个深蹲", 4000), "custom: the table has a penalty of its own")
    host.keyboard.press("Escape")
    host.wait_for_timeout(500)
    P.start_game(host, players, "dice")
    seen = set()
    for r in range(18):
        round_of(host, players, seen, custom=True, tag="custom: ")
        if r > 4 and seen & {"eight", "nine", "ones"} and "seven" in seen:
            break
    P.errors(players)


def held(pg, roll, face=75):
    """The phone's sensors say: rolled over by `roll` degrees to its right, the screen `face` degrees from lying on its back."""
    r, f = math.radians(roll), math.radians(face)
    x, y, z = -math.sin(r) * math.sin(f), math.cos(r) * math.sin(f), math.cos(f)
    way = -1 if z < 0 else 1
    pg.evaluate("([b, g]) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: b, gamma: g }))", [math.degrees(math.atan2(y, way * math.hypot(x, z))), math.degrees(math.atan2(-x * way, abs(z)))])


def t_tilt(browser):
    """The phone is the glass: whoever drinks tips it, and it goes down on everyone's screens as they do."""
    host, guests, code = P.seat_table(browser, ["Steve", "小雨", "Ben"])
    players = [host, *guests]
    P.start_game(host, players, "dice")
    glass = lambda g: g.evaluate("(({ level, drinking, left, up }) => ({ level, drinking, left, tip: Math.round((Math.atan2(-up.x, up.y) * 180) / Math.PI) }))(window.__dice.look)")
    for _ in range(30):
        until(lambda: any(g.locator(".dc-throw:not([aria-disabled])").count() for g in players), 9000)
        turn = by_pid(players, view(host)["turn"])
        turn.locator(".dc-throw").click()
        until(lambda: view(host)["phase"] != "roll")
        now = view(host)
        if now["outcome"] == "seven":
            until(lambda: turn.locator(".dc-hold").count(), 6000)
            hold(turn, ".dc-hold", 900)
        if now["outcome"] == "ones":
            until(lambda: turn.locator(".who:not([disabled])").count(), 6000)
            turn.locator(".who:not([disabled])").first.click()
        if until(lambda: any(g.locator(".dc-drink").count() for g in players) or view(host)["phase"] == "roll", 9000) and any(g.locator(".dc-drink").count() for g in players):
            break
    drinker = next((g for g in players if g.locator(".dc-drink").count()), None)
    ok(drinker is not None, "tilt: somebody has to drink")
    if not drinker:
        return
    other = next(g for g in players if g is not drinker)
    drinker.wait_for_timeout(900)
    # (a phone asks first, from a tap)
    drinker.evaluate("for (const C of [DeviceOrientationEvent, DeviceMotionEvent]) C.requestPermission = async () => 'granted'")
    drinker.locator(".dc-tilt").click()
    for _ in range(6):
        drinker.wait_for_timeout(100)
        held(drinker, 0)
    ok(until(lambda: drinker.locator(".dc-how").count(), 3000), "tilt: allowed, it says how")
    before = glass(drinker)
    ok(before["drinking"] == "wait" and before["left"] >= 1, f"tilt: upright, nothing is lost ({before})")
    seen = False
    for roll in [*range(0, 96, 6), *[95] * 40]:
        held(drinker, roll)
        drinker.wait_for_timeout(90)
        if roll == 72:
            theirs = glass(other)
            seen = abs(theirs["tip"] - 72) < 20
            shot(drinker, "tilt-mine")
            shot(other, "tilt-theirs")
        if not drinker.locator(".stamp-layer").count() or glass(drinker)["drinking"] == "done":
            break
    ok(seen, f"tilt: the others see it tipped ({theirs})")
    ok(until(lambda: glass(drinker)["drinking"] in ("done", None), 3000), "tilt: tipped over, it is empty")
    ok(until(lambda: view(host)["phase"] == "roll", 6000), "tilt: and on it goes")
    ok(by_pid(players, view(host)["turn"]) is drinker, "tilt: with them")
    ok(until(lambda: glass(other)["drinking"] is None and not other.locator(".stamp-layer").count(), 4000), "tilt: the others are back at the table")
    P.errors(players)


def t_one(browser):
    pg = phone(browser, "one", players=[{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "小雨", "Kevin", "阿强"])])
    pg.add_init_script("sessionStorage.setItem('lazysusan.entered', '1')")
    if DEEP:
        pg.add_init_script("window.__diceGl = true")
    pg.goto(BASE + "g/seven-eight-nine/play", wait_until="networkidle")
    until(lambda: pg.locator(".dc-throw").count())
    seen = set()
    for r in range(40):
        ok(until(lambda: pg.locator('.dc[data-phase="roll"]').count() == 1, 9000), f"one: {r}: somebody's throw")
        pg.locator(".dc-throw").click()
        ok(until(lambda: pg.locator(".dc-said").count() == 1, 6000), f"one: {r}: landed")
        o = pg.locator(".dc").get_attribute("data-out")
        seen.add(o)
        if o == "seven":
            until(lambda: pg.locator(".dc-hold").count())
            hold(pg, ".dc-hold", 300)
        elif o == "ones":
            pg.locator(".who:not([disabled])").first.click()
        if until(lambda: pg.locator(".dc-drink").count() or pg.locator('.dc[data-phase="roll"]').count(), 9000) and pg.locator(".dc-drink").count():
            pg.wait_for_timeout(700)
            pg.locator(".dc-drink").click()
            ok(until(lambda: pg.locator(".stamp-layer").count() == 0, 9000), f"one: {r}: drunk")
        if len(seen) == 6:
            break
    print("  seen:", sorted(x for x in seen if x), flush=True)
    pg.reload(wait_until="networkidle")
    ok(until(lambda: pg.get_by_role("button", name="继续这局").count(), 5000), "one: after a reload the game is still there")
    pg.get_by_role("button", name="继续这局").click()
    ok(until(lambda: pg.locator(".dc-throw").count(), 5000), "one: and goes on")
    pg.locator(".ui-game-header button").first.click()
    pg.wait_for_timeout(900)
    shot(pg, "one-tally")
    ok(pg.locator(".dc-recap").count() == 1, "one: the tally says how it went")
    ok(not pg._errs, f"one: no page errors {pg._errs[:3]}")


TESTS = {"one": t_one, "online": t_online, "custom": t_custom, "leave": t_leave, "tilt": t_tilt}
if __name__ == "__main__":
    with sync_playwright() as p:
        for name, fn in TESTS.items():
            if ONLY and name not in ONLY:
                continue
            print(f"--- {name}", flush=True)
            browser = p.chromium.launch(args=ARGS)
            try:
                fn(browser)
            except Exception as e:
                ok(False, f"{name} crashed: {str(e)[:400]}")
            browser.close()
    print("\ndice check:", "ALL PASS" if not P.fails else f"{len(P.fails)} FAILED: {P.fails}")
    sys.exit(1 if P.fails else 0)
