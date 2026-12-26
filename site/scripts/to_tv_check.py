"""A table goes up on a TV (投到电视): by the TV's code typed on a phone, by the phone's camera on the TV's
QR code, and by scanning it with the phone's own camera app, which opens the TV's table in the browser.
Against the local dev servers (HANDOFF.md).

usage: python3 scripts/to_tv_check.py [zh|en] [type|scan|door|no ...]     BASE, SHOTS (a folder for pictures)
"""
import os, re, subprocess, sys, tempfile, time
from PIL import Image
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173").rstrip("/")
LANG = "en-US" if "en" in sys.argv[1:] else "zh-CN"
PARTS = [a for a in sys.argv[1:] if a in ("type", "scan", "door", "no")] or ["type", "scan", "door", "no"]
SHOTS = os.environ.get("SHOTS", "")
bad = []


def ok(cond, what):
    print(("ok   " if cond else "FAIL ") + what, flush=True)
    if not cond:
        bad.append(what)


def shot(g, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        g.screenshot(path=f"{SHOTS}/{name}.png")


def page(b, name="", **kw):
    """a phone (with a name), or a TV (without)"""
    size = dict(viewport={"width": 390, "height": 744}, has_touch=True, is_mobile=True) if name else dict(viewport={"width": 1280, "height": 720})
    g = b.new_context(locale=LANG, **size, **kw).new_page()
    g.errs = []
    g.on("pageerror", lambda e: g.errs.append(str(e)))
    # (another part's look at a table that isn't there is a 404, as it should be)
    g.on("console", lambda m: m.type == "error" and "404" not in m.text and "409" not in m.text and g.errs.append(m.text))
    if name:
        g.add_init_script(f"localStorage.setItem('changle.dressed', '1'); localStorage.setItem('lazysusan.name', '{name}')")
    everyone.append(g)
    return g


def tv(b):
    t = page(b)
    t.goto(f"{BASE}/tv")
    t.wait_for_selector(".tv-lobby .tv-qr svg", timeout=30000)
    t.wait_for_url(re.compile(r"/tv/\w{4}"))
    return t, t.url.rsplit("/", 1)[1]


def away(*pages):
    """(a TV keeps a machine without a graphics card busy: gone as soon as it isn't needed)"""
    for g in pages:
        g.context.close()


def open_table(g):
    g.goto(BASE + "/")
    g.wait_for_selector(".dock-join")
    g.wait_for_timeout(1200)
    g.locator(".dock-join").tap()
    g.locator(".way.is-own").tap()
    g.wait_for_selector(".join-open")
    g.wait_for_timeout(500)
    g.locator(".join-open").tap()
    g.wait_for_selector(".lobby .rt-seat")
    return re.search(r"/t/(\w{4})", g.url).group(1)


def sit(g, code):
    g.goto(f"{BASE}/t/{code}")
    g.wait_for_selector(".lobby .rt-seat")


def on_tv(t, code, n, what):
    try:
        t.wait_for_url(f"**/tv/{code}", timeout=12000)
        t.wait_for_function("(n) => document.querySelectorAll('.tv-lobby .rt-seat:not(.rt-stool)').length === n", arg=n, timeout=8000)
        ok(True, f"{what}: the TV shows the table, all {n} of them")
    except Exception:
        ok(False, f"{what}: the TV shows the table (at {t.url}, {t.locator('.tv-lobby .rt-seat:not(.rt-stool)').count()} there)")


everyone = []
with sync_playwright() as p:
    b = p.chromium.launch()
    if "type" in PARTS:
        t, at = tv(b)
        amy, ben = page(b, "Amy"), page(b, "Ben")
        code = open_table(amy)
        sit(ben, code)
        # (Ben isn't the host: anyone at the table can put it on the TV)
        ben.locator(".cast-btn").tap()
        ben.wait_for_selector(".cast-tv .cast-do")
        ben.wait_for_timeout(500)
        shot(ben, "sheet")
        ben.locator(".cast-do .link-btn").tap()
        ok(ben.evaluate("document.activeElement?.id") == "cast-code", "type: the keyboard comes up with the boxes")
        ben.locator("#cast-code").press_sequentially(at.lower(), delay=40)
        ben.wait_for_selector(".tv-set[data-on]", timeout=12000)
        ben.wait_for_timeout(900)
        shot(ben, "on-the-tv")
        on_tv(t, code, 2, "type")
        ben.wait_for_function("() => !document.querySelector('.cast-tv')?.getBoundingClientRect().height", timeout=6000)
        ok(True, "type: the sheet goes by itself")
        ok("is-on" in (amy.locator(".cast-btn").get_attribute("class") or ""), "type: the host's phone knows there is a TV")
        shot(t, "tv")
        away(t, amy, ben)

    if "scan" in PARTS:
        t, at = tv(b)
        with tempfile.TemporaryDirectory() as d:
            # what the phone's camera sees: the TV's own code, a bit off the middle
            t.locator(".tv-qr").screenshot(path=f"{d}/qr.png")
            view = Image.new("RGB", (1280, 720), "#7a7290")
            view.paste(Image.open(f"{d}/qr.png").convert("RGB").resize((420, 420)), (450, 130))
            view.save(f"{d}/view.png")
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-loop", "1", "-i", f"{d}/view.png", "-t", "2", "-r", "10", "-pix_fmt", "yuv420p", f"{d}/camera.y4m"], check=True)
            cam = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", f"--use-file-for-fake-video-capture={d}/camera.y4m"])
            amy = page(cam, "Amy", permissions=["camera"])
            code = open_table(amy)
            amy.locator(".cast-btn").tap()
            amy.wait_for_selector(".cast-do .btn-primary")
            amy.wait_for_timeout(400)
            amy.locator(".cast-do .btn-primary").tap()
            amy.wait_for_selector(".tv-set[data-on]", timeout=15000)
            on_tv(t, code, 1, "scan")
            ok(amy.evaluate("!document.querySelector('.scan-view video')?.srcObject"), "scan: the camera is off again")
            ok(amy.locator(".lobby").count() == 1, "scan: and the phone is still at its table")
            cam.close()
            away(t)

    if "door" in PARTS:
        t, at = tv(b)
        amy, ben = page(b, "Amy"), page(b, "Ben")
        code = open_table(amy)
        sit(ben, code)
        # the camera app opens the TV's code in a new tab of the same browser
        tab = amy.context.new_page()
        tab.errs = []
        tab.on("pageerror", lambda e: tab.errs.append(str(e)))
        everyone.append(tab)
        tab.goto(f"{BASE}/t/{at}?from=qr")
        tab.wait_for_selector(".screen-door .btn-primary", timeout=8000)
        tab.wait_for_timeout(600)
        shot(tab, "door")
        ok(code in tab.locator(".pick-line").inner_text(), "door: asked whether to bring their own table over")
        ok(tab.locator(".tv-set-out .guest").count() == 2, "door: both of them stand in front of it")
        tab.locator(".screen-door .btn-primary").tap()
        on_tv(t, code, 2, "door")
        tab.wait_for_url(f"**/t/{code}", timeout=8000)
        tab.wait_for_selector(".lobby .rt-seat")
        ok(tab.locator(".rt-seat:not(.rt-stool)").count() == 2, "door: and the phone is back at its own table")

        # "no": a table of the TV's own, as before
        away(t)
        t2, at2 = tv(b)
        tab.goto(f"{BASE}/t/{at2}?from=qr")
        tab.wait_for_selector(".screen-door .link-btn", timeout=8000)
        tab.locator(".screen-door .link-btn").tap()
        tab.wait_for_selector(".lobby .rt-seat")
        ok(f"/t/{at2}" in tab.url, "door: or they sit down at the TV's own table")

        # a phone that comes from nowhere isn't asked anything
        away(t2)
        t3, at3 = tv(b)
        cat = page(b, "Cat")
        cat.goto(f"{BASE}/t/{at3}?from=qr")
        cat.wait_for_selector(".lobby .rt-seat", timeout=20000)
        ok(cat.locator(".screen-door").count() == 0, "door: somebody without a table just sits down")
        away(t3, amy, ben, cat)

    if "no" in PARTS:
        amy, ben = page(b, "Amy"), page(b, "Ben")
        t, at = tv(b)
        code = open_table(amy)
        sit(ben, at)
        amy.locator(".cast-btn").tap()
        amy.wait_for_selector(".cast-do .link-btn")
        amy.wait_for_timeout(400)
        amy.locator(".cast-do .link-btn").tap()

        def says(typed):
            amy.locator("#cast-code").fill("")
            amy.wait_for_timeout(150)
            before = amy.locator(".cast-why").inner_text() if amy.locator(".cast-why").count() else ""
            amy.locator("#cast-code").press_sequentially(typed, delay=40)
            try:
                amy.wait_for_function("(was) => (document.querySelector('.cast-why')?.textContent ?? '') !== was", arg=before, timeout=6000)
            except Exception:
                pass
            return amy.locator(".cast-why").inner_text() if amy.locator(".cast-why").count() else ""

        own, taken, none = says(code), says(at), says("QQQQ")
        shot(amy, "no-such-tv")
        ok(len({own, taken, none}) == 3 and all((own, taken, none)), f"no: its own code, a TV with people at it, no TV at all: {[own, taken, none]}")
        ok(f"/tv/{at}" in t.url, "no: and the TV with people at it stays with them")

    for g in everyone:
        if getattr(g, "errs", None):
            ok(False, f"errors on a page: {g.errs[:3]}")
    b.close()
print("to-tv check:", "ALL PASS" if not bad else f"{len(bad)} FAILED: {bad}")
sys.exit(1 if bad else 0)
