"""庆祝 at the online table: from someone's card and from the shouts, on every phone, on a TV and on a phone that
is the TV, at the same moment; what a finger throws on one phone is on the big screens, and on them alone; the × is for that phone alone;
the picture to keep; a game starting takes it down everywhere; and it ends by itself.
Against the local dev servers (HANDOFF.md).

usage: python3 scripts/fire_check.py [zh|en]     BASE, SHOTS (a folder for pictures)
"""
import os, re, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173").rstrip("/")
EN = "en" in sys.argv[1:]
SHOTS = os.environ.get("SHOTS", "")
bad = []


def ok(cond, what):
    print(("ok   " if cond else "FAIL ") + what, flush=True)
    if not cond:
        bad.append(what)


def page(b, name=""):
    """a phone (with a name), or a TV (without)"""
    size = dict(viewport={"width": 390, "height": 744}, has_touch=True, is_mobile=True) if name else dict(viewport={"width": 1280, "height": 720})
    g = b.new_context(locale="en-CA" if EN else "zh-CN", accept_downloads=True, **size).new_page()
    g.errs = []
    g.on("pageerror", lambda e: g.errs.append(str(e)))
    g.on("console", lambda m: m.type == "error" and "404" not in m.text and g.errs.append(m.text))
    if name:
        g.add_init_script(f"localStorage.setItem('changle.dressed', '1'); localStorage.setItem('lazysusan.name', '{name}')")
    return g


def opened(g):
    """how much has gone off on this screen in the last while (FireShow.tsx keeps count of it in dev)"""
    return g.evaluate("(window.__fire ?? []).filter(([, , t]) => performance.now() - t < 1500).length")


def thrown(g, what):
    return g.evaluate("(w) => (window.__fire ?? []).filter(([x]) => x === w).length", what)


# when the first rocket goes up on this page, by the machine's own clock
WATCH = """() => {
  window.began = 0;
  const look = () => (document.querySelector('.fire[data-step="on"]') ? (window.began = Date.now()) : requestAnimationFrame(look));
  look();
}"""


def until(f, ms=6000):
    end = time.time() + ms / 1000
    while time.time() < end:
        if f():
            return True
        time.sleep(0.05)
    return False


def say(g, words):
    g.wait_for_selector(".fire-say")
    g.wait_for_timeout(500)
    if SHOTS:
        g.screenshot(path=f"{SHOTS}/fire-sheet.png")
    g.locator(".fire-say", has_text=words).tap()


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
    amy, ben, may, cat = [page(b, n) for n in ("Amy", "Ben", "May", "Cat")]
    amy.goto(BASE + "/")
    amy.wait_for_selector(".dock-join")
    amy.wait_for_timeout(1200)
    amy.locator(".dock-join").tap()
    amy.locator(".way.is-own").tap()
    amy.wait_for_selector(".join-open")
    amy.wait_for_timeout(500)
    amy.locator(".join-open").tap()
    amy.wait_for_selector(".lobby .rt-seat")
    code = re.search(r"/t/(\w{4})", amy.url).group(1)
    for g in (ben, may, cat):
        g.goto(f"{BASE}/t/{code}")
        g.wait_for_selector(".lobby .rt-seat")
    tv = page(b)
    tv.goto(f"{BASE}/tv/{code}")
    tv.wait_for_selector(".tv-lobby .rt-seat", timeout=30000)
    cat.locator(".cast-btn").tap()
    cat.locator(".cast-phone").first.tap()
    cat.wait_for_selector(".watch-note", timeout=8000)
    everyone = [amy, ben, may, tv, cat]
    [g.evaluate(WATCH) for g in everyone]

    # a guest, for somebody: their card has them chosen already; with nobody chosen, a birthday asks whose it is
    ben.locator(".rt-tag", has_text="May").first.tap(force=True)
    ben.locator(".who-act", has_text="Celebrate" if EN else "庆祝一下").tap()
    ben.wait_for_selector(".fire-say")
    ben.wait_for_timeout(500)
    ok("May" in ben.locator('.fire-who [aria-checked="true"]').inner_text(), "from her card: she is chosen already")
    ben.locator(".fire-who button").first.tap()
    say(ben, "Happy birthday" if EN else "生日快乐")
    ok(until(lambda: ben.locator(".fire-pick[data-ask]").count() == 1, 2000) and ben.get_by_text("Whose birthday?" if EN else "谁过生日？").count() == 1, "a birthday with nobody chosen: it asks whose")
    ben.wait_for_timeout(600)
    if SHOTS:
        ben.screenshot(path=f"{SHOTS}/fire-whose.png")
    ben.locator(".fire-who button", has_text="May").tap()
    ok(until(lambda: all(g.locator(".fire").count() for g in everyone), 5000), "every phone, the TV and the phone that is the TV count down")
    for g in everyone:
        g.wait_for_selector('.fire[data-step="on"]', timeout=9000)
    starts = [g.evaluate("window.began") for g in everyone]
    apart = max(starts) - min(starts)
    ok(apart < 600, f"and start together ({apart} ms apart, on this machine)")
    ok("May" in amy.locator(".fire-name").inner_text() and may.locator(".fire-words small").count() == 1, "her name is in the sky, and her own phone says it's for her")
    ok([g.locator(".fire.is-screen").count() for g in everyone] == [0, 0, 0, 1, 1] and cat.locator(".fire-tap").count() == 0, "a screen watches: the taps are the phones'")
    ben.wait_for_timeout(2500)
    quiet = opened(amy) + opened(may)
    was = [thrown(g, "beer") for g in (tv, cat)]
    ben.locator(".fire-tray button", has_text="Beer" if EN else "啤酒").tap()
    ben.wait_for_timeout(260)
    ben.touchscreen.tap(260, 220)
    ok(until(lambda: thrown(tv, "beer") >= was[0] + 4 and thrown(cat, "beer") >= was[1] + 4, 5000), "two mugs from one phone: on the TV and on the phone that is one (they leave a hand there, and land)")
    ok(quiet == 0 and thrown(amy, "beer") == 0 and thrown(may, "beer") == 0 and thrown(ben, "beer") == 2, "the other phones stay quiet, and on his own they only go up")
    if SHOTS:
        [g.screenshot(path=f"{SHOTS}/fire-{n}.png") for n, g in (("amy", amy), ("may", may), ("tv", tv), ("cat", cat))]
    amy.locator(".fire-out").tap()
    ok(until(lambda: amy.locator(".fire").count() == 0, 2000) and ben.locator(".fire").count() == 1 and tv.locator(".fire").count() == 1, "× is for that phone alone")
    amy.locator(".rt-tag", has_text="Ben").first.tap(force=True)
    amy.locator(".who-act", has_text="Celebrate" if EN else "庆祝一下").tap()
    amy.wait_for_timeout(700)
    ok(amy.locator(".fire-say").first.is_disabled(), "not two at once: the sheet says how long it is")
    amy.locator(".sheet-close").first.tap()
    may.wait_for_selector(".fire-keep", timeout=20000)
    may.locator(".fire-keep").tap()
    may.wait_for_selector(".picture-out img", timeout=15000)
    may.wait_for_timeout(700)
    if SHOTS:
        may.screenshot(path=f"{SHOTS}/fire-kept.png")
    with may.expect_download(timeout=15000) as d:
        may.get_by_role("button", name="Save the picture" if EN else "保存图片").tap()
    ok(re.match(r"changle-\d{4}-\d\d-\d\d\.png", d.value.suggested_filename), "a picture of it to keep")
    if SHOTS:
        d.value.save_as(f"{SHOTS}/fire-picture.png")
    may.keyboard.press("Escape")
    may.wait_for_selector(".picture-out", state="detached")
    ok(until(lambda: not any(g.locator(".fire").count() for g in everyone), 40000), "nobody taps any more: it ends by itself, everywhere")

    # for the whole table, from the shouts; then the host starts a game under it
    time.sleep(26)
    amy.locator(".emotes-btn").tap()
    amy.wait_for_timeout(500)
    amy.locator(".emote-fire:not(.emote-loud)").tap()
    say(amy, "Cheers" if EN else "干杯")
    amy.wait_for_selector('.fire[data-step="on"]', timeout=9000)
    ok(amy.locator(".fire-name").count() == 0 and amy.locator(".is-mid .fire-toy").count() == 1, "for everyone: no name, the toy in the middle")
    amy.locator(".fire-out").tap()
    amy.wait_for_selector(".fire", state="detached")
    amy.locator(".lobby .btn-primary").first.tap()
    ok(until(lambda: not any(g.locator(".fire").count() for g in everyone), 6000), "the host starts a game: gone on every screen")
    errs = [e for g in everyone for e in g.errs]
    ok(not errs, f"no errors {errs[:3] if errs else ''}")
    b.close()
print("FAILED: " + "; ".join(bad) if bad else "ALL PASS")
sys.exit(1 if bad else 0)
