"""The live site after a deploy: Name That Tune on one phone (upright and sideways) from the crate to a
reveal, then a table of three phones, the big screen beside it, and a phone that only watches. A
production build has no test hook: a table is read off its screens.

usage: python3 scripts/live_tune_check.py [out_dir]
(BASE=https://<branch>.changle-ets.pages.dev/ checks a preview instead; ONLY=solo skips the table)
"""
import json, os, re, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "live-shots"
BASE = os.environ.get("BASE", "https://changle.ca/")
sys.argv = [sys.argv[0], BASE]  # party_test reads its base URL from argv
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import party_test as T  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

os.makedirs(OUT, exist_ok=True)
T.OUT = OUT
PROXY = {"server": os.environ["HTTPS_PROXY"], "bypass": "127.0.0.1"} if os.environ.get("HTTPS_PROXY") else None
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(["Steve", "小雨", "Kevin"])]
ok = T.ok


def quiet(ctx):
    """Visitor numbers count people, not this (AGENTS.md)."""
    ctx.route(re.compile(r"/cdn-cgi/rum|beacon\.min\.js"), lambda r: r.abort())
    ctx.route(re.compile(r"/api/(ev|oops)$"), lambda r: r.fulfill(status=204, body="", headers={"access-control-allow-origin": "*"}))


def errors(pages):
    """Every page's errors but one: Cloudflare puts a bot check of its own into each page, and the site's policy refuses it."""
    for pg in pages:
        pg._errs = [e for e in pg._errs if "Executing inline script violates" not in e]
    T.errors(pages)


def at(pg, step, timeout=25000):
    return T.until(lambda: pg.locator(f'.tb[data-step="{step}"]').count() == 1, timeout)


def solo(browser, w, h, tag):
    pg = T.phone(browser, "solo-" + tag, players=PLAYERS, w=w, h=h, sound=True)
    quiet(pg.context)
    pg.goto(BASE + "g/name-that-tune/play", wait_until="networkidle")
    ok(T.until(lambda: pg.locator(".shf").count() == 1, 15000), f"[{tag}] the crate")
    pg.wait_for_timeout(900)
    T.shot(pg, "shelf")
    pg.locator(".game-actions .btn-primary").click()
    ok(at(pg, "play"), f"[{tag}] a real song is on")
    pg.wait_for_timeout(1200)
    T.shot(pg, "play")
    wide = pg.evaluate("() => document.documentElement.scrollWidth - innerWidth")
    ok(wide <= 0, f"[{tag}] nothing runs off the side ({wide})")
    pg.locator(".bz-pad").nth(1).dispatch_event("pointerdown")
    ok(at(pg, "answer", 4000) and pg.locator(".fo-one").count() == 4, f"[{tag}] a slap, and four titles")
    pg.wait_for_timeout(700)
    i = T.tune_right(pg)
    pg.locator(".fo-one").nth(i).click()
    ok(at(pg, "reveal", 6000), f"[{tag}] right")
    pg.wait_for_timeout(1500)
    ok(pg.evaluate("() => { const i = document.querySelector('.bl-cover'); return !!i && i.naturalWidth > 100; }"), f"[{tag}] its cover, from Apple")
    T.shot(pg, "reveal")
    errors([pg])
    pg.context.close()


def seat_table(browser, names):
    host = T.phone(browser, names[0])
    quiet(host.context)
    host.goto(BASE + "g/name-that-tune", wait_until="networkidle")
    host.wait_for_timeout(400)
    host.get_by_role("button", name=re.compile("每人用自己的手机")).first.click()
    host.wait_for_timeout(400)
    host.evaluate("n => localStorage.setItem('lazysusan.name', n)", names[0])
    host.get_by_role("button", name="开一桌", exact=True).click()
    host.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=8000)
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    guests = []
    for n in names[1:]:
        g = T.phone(browser, n)
        quiet(g.context)
        g.goto(BASE + f"t/{code}", wait_until="networkidle")
        g.wait_for_timeout(400)
        g.locator(".join-card input").fill(n)
        g.locator(".join-card button[type=submit]").click()
        guests.append(g)
    ok(T.until(lambda: all(g.locator(".lobby").count() > 0 for g in guests), 10000), f"{len(names)} seated at {code}")
    return host, guests, code


def online(browser):
    host, guests, code = seat_table(browser, ["Steve", "小雨", "Kevin"])
    everyone = [host] + guests
    screens = []
    for name, path, size in (("tv", f"tv/{code}", {"width": 1600, "height": 900}), ("watcher", f"tv/{code}", {"width": 844, "height": 390})):
        ctx = browser.new_context(viewport=size, locale="zh-CN")
        quiet(ctx)
        pg = ctx.new_page()
        pg._errs, pg._name = [], name
        pg.on("pageerror", lambda e, pg=pg: pg._errs.append(str(e)))
        pg.goto(BASE + path, wait_until="networkidle")
        screens.append(pg)
    host.locator(".lobby .ui-tile", has_text="猜歌名").first.click()
    host.locator(".dish-do .btn-primary").click()
    # (a table opened from the game's card has it up already, and the button on its card starts it; if it hasn't,
    # that button turns the table to it, and only then can it be started)
    if not T.until(lambda: host.locator(".shf").count(), 5000):
        T.until(lambda: host.locator(".lobby-pick:not(.is-turning) .pick-name", has_text="猜歌名").count(), 8000)
        host.locator(".lobby-actions .btn-primary:not([disabled])").click()
    ok(T.until(lambda: all(g.locator(".shf").count() == 1 for g in everyone), 12000), "every phone sees the host's crate")
    host.locator(".crate-all").click()
    host.locator(".crate-grid button", has_text="KTV").first.click()
    ok(T.until(lambda: all("KTV" in g.locator(".sl.is-now").inner_text() for g in guests + screens), 6000), "the host turns to KTV 必点: the guests' crates and the big screen turn too")
    host.wait_for_timeout(900)
    T.shot(guests[0], "net-ready")
    screens[0].screenshot(path=os.path.join(OUT, "net-tv-ready.png"))
    host.locator(".nt-acts .btn-primary").click()
    ok(T.until(lambda: all(g.locator("button.fo-one:not([disabled])").count() == 4 for g in everyone), 20000), "the song is on: four titles on every phone")
    host.wait_for_timeout(900)
    T.shot(guests[0], "net-listen")
    screens[0].screenshot(path=os.path.join(OUT, "net-tv-listen.png"))
    for g in everyone:
        g.locator(".fo-one").nth(0).click()
    ok(T.until(lambda: all(g.locator(".bl-title").count() == 1 for g in everyone), 8000), "the answer, on every phone")
    host.wait_for_timeout(2600)
    ok(all(g.locator(".stamp-layer").count() == 0 for g in everyone) and guests[0].locator(".nt-tag").count() == 3, "everyone's points or sip, and nothing over the cover")
    T.shot(guests[0], "net-told")
    for pg in screens:
        pg.screenshot(path=os.path.join(OUT, f"net-{pg._name}-told.png"))
    shown = screens[1].evaluate("() => { const c = document.querySelector('.tv-canvas'); if (!c) return null; const r = c.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; }")
    ok(shown is not None and shown[0] >= -1 and shown[1] <= shown[2] + 1, f"the watching phone sees the whole stage ({shown})")
    errors(everyone + screens)
    for g in everyone + screens:
        g.context.close()


ONLY = os.environ.get("ONLY", "solo,online").split(",")
with sync_playwright() as p:
    browser = p.chromium.launch(proxy=PROXY)
    if "solo" in ONLY:
        solo(browser, 390, 844, "upright")
        solo(browser, 844, 390, "sideways")
    if "online" in ONLY:
        online(browser)
    browser.close()

print("\nlive tune check:", "ALL PASS" if not T.fails else f"{len(T.fails)} FAILED: {T.fails}")
sys.exit(1 if T.fails else 0)
