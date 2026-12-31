"""除夕 at any table (跨年 has a night of its own: scripts/autopilot/eve.mjs): from ten to nought on three phones and a TV at the same moment, whatever time their own clocks
are on, in the lobby and over a game; and the evening's line in the lobby before it.
Against the local dev servers, the rooms one started with `--var DEV_ANY_DAY:1` (HANDOFF.md). The pages' ?now= moves
their clocks: the year turns about a minute after this starts.

usage: python3 scripts/eve_check.py [lobby|game]     BASE, SHOTS (a folder for pictures)
"""
import datetime, os, random, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173").rstrip("/")
SHOTS = os.environ.get("SHOTS", "")
GAME = "game" in sys.argv[1:]
MIDNIGHT = datetime.datetime(2027, 2, 6, 7, tzinfo=datetime.timezone.utc)  # Vancouver's: UTC-7 all year
bad = []
# what the page shows and when, by the machine's own clock
WATCH = """() => {
  window.seen = [];
  let was = "";
  const look = () => {
    const n = document.querySelector(".fire-count")?.textContent ?? document.querySelector(".fire")?.dataset.step ?? "";
    if (n !== was) window.seen.push([(was = n), Date.now()]);
    requestAnimationFrame(look);
  };
  look();
}"""


def ok(cond, what):
    print(("ok   " if cond else "FAIL ") + what, flush=True)
    if not cond:
        bad.append(what)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    code = "".join(random.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(4))
    at = time.time() + (70 if GAME else 50)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)

    def page(path, zone, name="", create=False, now=None):
        size = dict(viewport={"width": 390, "height": 744}, has_touch=True, is_mobile=True) if name else dict(viewport={"width": 1280, "height": 720})
        g = b.new_context(locale="zh-CN", timezone_id=zone, **size).new_page()
        g.errs = []
        g.on("pageerror", lambda e: g.errs.append(str(e)))
        if name:
            seat = f'sessionStorage.setItem("lazysusan.intent", JSON.stringify({{ code: "{code}", create: true, name: "{name}" }}));' if create else ""
            g.add_init_script(f"localStorage.setItem('changle.dressed', '1'); localStorage.setItem('lazysusan.name', '{name}'); {seat}")
        there = MIDNIGHT - datetime.timedelta(seconds=at - time.time())
        g.goto(f"{BASE}{path}?now={now or there.strftime('%Y-%m-%dT%H:%M:%S.') + f'{there.microsecond // 1000:03d}Z'}")
        g.wait_for_selector(".lobby .rt-seat" if name else ".tv-lobby .rt-seat", timeout=30000)
        return g

    amy = page(f"/t/{code}", "America/Vancouver", "Amy", create=True)
    yu = page(f"/t/{code}", "Asia/Shanghai", "小雨")
    ben = page(f"/t/{code}", "America/Los_Angeles", "Ben")
    tv = page(f"/tv/{code}", "America/Los_Angeles")
    everyone = [amy, yu, ben, tv]
    ok(amy.locator(".eve-card").count() == 1 and yu.locator(".eve-card").count() == 0, "the lobby says how long is left, where it is still tonight")
    if GAME:
        amy.locator(".board-cell", has_text="命运转盘").locator("button").first.tap()
        amy.locator(".dish-do .btn-primary").tap()
        amy.wait_for_timeout(2500)
        amy.locator(".lobby-actions .btn-primary").tap()
        amy.wait_for_selector(".serve", state="detached", timeout=20000)
        amy.wait_for_selector(".lobby", state="detached")
    [g.evaluate(WATCH) for g in everyone]
    amy.wait_for_selector('.fire[data-step="on"]', timeout=80000)
    amy.wait_for_timeout(2600)
    if SHOTS:
        [g.screenshot(path=f"{SHOTS}/eve-{n}.png") for n, g in (("phone", amy), ("tv", tv))]
    seen = [dict(g.evaluate("window.seen")) for g in everyone]
    ok(all([n for n in s if n.isdigit()] == [str(n) for n in range(10, 0, -1)] for s in seen), f"ten to one on every screen: {[len(s) for s in seen]}")
    apart = max(max(s.get(n, 0) for s in seen) - min(s.get(n, 0) for s in seen) for n in ("3", "2", "1", "on"))
    ok(apart < 700, f"together ({apart} ms apart at most, on this machine)")
    ok(all("羊年" in g.locator(".fire-words").inner_text() for g in everyone), "and then it is the year of the goat")
    for g in everyone:
        g.wait_for_selector(".fire", state="detached", timeout=60000)
    ok((amy.locator(".lobby").count() == 0) == GAME, "it ends by itself, back where they were")
    errs = [e for g in everyone for e in g.errs]
    ok(not errs, f"no errors {errs[:3] if errs else ''}")
    b.close()
print("FAILED: " + "; ".join(bad) if bad else "ALL PASS")
sys.exit(1 if bad else 0)
