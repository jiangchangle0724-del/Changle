"""木头人蹦迪's 3D club (src/party/freeze/club/), played in a browser that draws in software: one phone,
a short game to its end, the four photos and the picture they make, and the two ways out of the 3D (a
phone whose graphics go away, and one too slow for it) landing in the drawn club with the game still on.
Software drawing is slow (a few frames a second): this looks at what is drawn, not at how fast.
Run it against the dev server (npm run dev): the switches it uses (__fzGl, __fzRatio, __fzWatch) aren't
in a build.

usage: python3 scripts/freeze_club_check.py [base_url]
Pictures go to $SHOTS (default: /tmp/freeze-club).
"""
import json, os, struct, sys, time
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5173/")
OUT = os.environ.get("SHOTS", "/tmp/freeze-club")
os.makedirs(OUT, exist_ok=True)
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
fails = []


def ok(cond, what):
    print(("ok   " if cond else "FAIL ") + what, flush=True)
    if not cond:
        fails.append(what)


def until(f, ms=20000, step=100):
    end = time.time() + ms / 1000
    while time.time() < end:
        r = f()
        if r:
            return r
        time.sleep(step / 1000)
    return f()


def phone(browser, flags="window.__fzGl = true; window.__fzRatio = 0.75;"):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, locale="zh-CN", accept_downloads=True)
    pg = ctx.new_page()
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    names = ["Steve", "小美", "Jay"]
    settings = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(names)]}
    pg.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); %s" % (json.dumps(json.dumps(settings)), flags))
    pg.goto(BASE + "g/freeze-dance/play", wait_until="networkidle")
    return pg


phase = lambda pg: pg.evaluate("() => document.querySelector('.fz')?.dataset.phase")
shot = lambda pg, n: pg.screenshot(path=os.path.join(OUT, n + ".png"))


def cut(pg):
    pg.locator(".fz-cut:not([disabled])").click(timeout=20000)
    return until(lambda: phase(pg) == "freeze", 4000)


def game(browser):
    pg = phone(browser)
    pg.wait_for_selector(".fz-club.is-3d.is-ready", timeout=60000)
    ok(pg.locator(".fz-tag").count() == 3, "the club in 3D, everyone on the floor by name")
    calls = pg.evaluate("() => window.__fzClub.renderer.info.render.calls")
    ok(10 < calls < 90, f"drawn in few calls ({calls})")
    pg.wait_for_timeout(1500)
    shot(pg, "1-setup")
    pg.get_by_role("button", name="放音乐").click()
    ok(until(lambda: phase(pg) == "dance"), "dancing")
    pg.wait_for_timeout(3000)
    ok(until(lambda: pg.evaluate("() => window.__fzClub.uniforms.uWood.value") < 0.05, 8000), "all lights, no wood")
    shot(pg, "2-dance")
    ok(cut(pg), "cut")
    pg.wait_for_timeout(700)
    shot(pg, "3-wave")
    ok(until(lambda: pg.evaluate("() => window.__fzClub.uniforms.uWood.value") > 0.99, 15000), "it all turned to wood")
    pg.locator(".fz-catch-btn").nth(2).click(position={"x": 20, "y": 20})
    pg.wait_for_timeout(2500)
    shot(pg, "4-pushed")
    pg.locator(".game-actions .btn-primary").click()
    pg.wait_for_selector(".stamp-done", timeout=20000)
    pg.wait_for_timeout(900)
    pg.locator(".stamp-done").click()
    ok(until(lambda: phase(pg) == "dance"), "round 2")
    ok(cut(pg), "cut again")
    pg.wait_for_timeout(1500)
    pg.locator(".fz-catch-btn").first.click(position={"x": 20, "y": 20})
    pg.locator(".game-actions .btn-primary").click()
    pg.wait_for_selector(".stamp-done", timeout=20000)
    pg.wait_for_timeout(900)
    pg.locator(".stamp-done").click()
    ok(until(lambda: phase(pg) == "end"), "one left: the end")
    pg.wait_for_timeout(4000)
    shot(pg, "5-end")
    ok(pg.locator(".fz-strip .fz-photo canvas").count() == 2, "a photo of each hold")
    ok(pg.evaluate("() => document.documentElement.scrollHeight <= innerHeight"), "all of it on one screen")
    # (no share sheet in this browser: the picture comes on a sheet of its own, lib/handOut.ts, and is saved from there)
    pg.evaluate("() => { Object.defineProperty(navigator, 'canShare', { value: () => false }); }")
    pg.get_by_role("button", name="存下照片").click()
    pg.locator(".picture-out img").wait_for(timeout=60000)
    with pg.expect_download(timeout=60000) as d:
        pg.locator("dialog[open] .ui-sheet-footer button").click()
    path = os.path.join(OUT, "6-strip.jpg")
    d.value.save_as(path)
    b = open(path, "rb").read()
    i, size = 2, None
    while size is None and i < len(b):
        mark, n = b[i + 1], struct.unpack(">H", b[i + 2 : i + 4])[0]
        if 0xC0 <= mark <= 0xC2:
            size = struct.unpack(">HH", b[i + 5 : i + 9])[::-1]
        i += 2 + n
    ok(size == (1080, 1440), f"the photos as one picture to keep {size} ({len(b) // 1024} KB)")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    pg.context.close()


def lost(browser):
    pg = phone(browser)
    pg.wait_for_selector(".fz-club.is-3d.is-ready", timeout=60000)
    pg.get_by_role("button", name="放音乐").click()
    until(lambda: phase(pg) == "dance")
    pg.evaluate("() => document.querySelector('.fz-club canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    ok(until(lambda: pg.locator(".fz-club.is-drawn .fzd-one").count() == 3, 8000), "the graphics go away mid-round: the drawn club takes over, with everyone in it")
    ok(cut(pg) and pg.locator(".fz-catch-btn").count() == 3, "and the game goes on")
    shot(pg, "7-lost")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    pg.context.close()


def slow(browser):
    pg = phone(browser, "window.__fzGl = true; window.__fzWatch = true;")
    ok(until(lambda: pg.locator(".fz-club.is-drawn .fzd-one").count() == 3, 60000), "too slow for the 3D, even plainer: drawn instead")
    ok(not pg._errs, f"no page errors {pg._errs[:3]}")
    pg.context.close()


with sync_playwright() as p:
    b = p.chromium.launch(args=GL)
    for f in (game, lost, slow):
        try:
            f(b)
        except Exception as e:
            ok(False, f"{f.__name__} crashed: {str(e)[:400]}")
    b.close()
print("\nfreeze club check:", "ALL PASS" if not fails else f"{len(fails)} FAILED: {fails}")
sys.exit(1 if fails else 0)
