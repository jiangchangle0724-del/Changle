"""额头便利贴 tapped at random, for as long as you like: one phone (a made-up camera, a made-up tilt), or two to
four phones and a TV at one table. Taps, double taps, swipes, keys, nods, the back button, reloads, a cut line,
a phone turned on its side. Nothing may break: no error on any page, nothing wider than the screen, never a
screen with nothing to press.

    # in site/, with the page and the rooms server up as for party_test.py (README.md):
    python3 scripts/postit_monkey.py one 1-8 60          # evenings 1 to 8, a minute each: the same number, the same evening
    python3 scripts/postit_monkey.py table 1-8 75
"""
import json, os, random, re, sys, time

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173/")
OUT = os.environ.get("SHOTS", "/tmp/monkey")
os.makedirs(OUT, exist_ok=True)
NAMES = ["Steve", "Mia", "Jay", "小林", "Coco"]
SIZES = [(390, 844), (360, 640), (320, 568), (430, 932)]
TYPED = ["奶茶", "a, b, c、d", "我是猫吗", "一二三四五六七八九十一二三四五六七八九十", "Supercalifragilistic", "1. 猫\n2. 狗", "😀", "="]
# not the game's fault: this computer has no service worker, no camera server, a line we cut ourselves
NOT_OURS = re.compile(r"ERR_|404|service ?worker|sessionStorage|WebSocket|ViewTransition|navigator\.vibrate", re.I)

# everything there is to press, where a finger would press it, and which screen it is
SEE = """() => {
  const there = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 6 || r.height < 6 || r.bottom < 2 || r.top > innerHeight - 2 || r.right < 2 || r.left > innerWidth - 2) return false;
    const s = getComputedStyle(e);
    if (s.visibility === 'hidden' || s.pointerEvents === 'none' || +s.opacity < 0.05) return false;
    const x = Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(2, r.top + r.height / 2));
    const top = document.elementFromPoint(x, y);
    return !!top && (e === top || e.contains(top));
  };
  const screens = { board: '.pi-board', cover: '.pi-cover', worn: '.pi-worn', code: '.pi-code', stage: '.heads-stage', replay: '.pi-replay', reveal: '.pi-reveal', pad: '.pi-own', peek: '.pi-peek', sides: '.pi-camps', out: '.pi-outcome', wall: '.pi-haul', end: '.pi.is-final, .pi-over-title', shelf: '.pi-shelf', ready: '.pi-hand', judge: '.pi-judge', ask: '.pi-know', answer: '.pi-answer', write: '.pi-write', lobby: '.lobby', resume: '.game-resume' };
  return {
    path: location.pathname,
    wider: document.documentElement.scrollWidth - innerWidth,
    where: Object.keys(screens).find((k) => document.querySelector(screens[k])) || 'elsewhere',
    things: [...document.querySelectorAll('button, a[href], input, textarea, [role=slider]')].filter((e) => !e.disabled && there(e)).map((e) => {
      const r = e.getBoundingClientRect();
      return [(e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 24), r.left + r.width / 2, r.top + r.height / 2, e.tagName];
    }),
  };
}"""
TILT = """window.__beta = 90; window.__gamma = 0;
setInterval(() => window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta: window.__beta, gamma: window.__gamma, alpha: 0 })), 30);"""
AWAY = """(gone) => {
  if (gone) { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }) }
  else { delete document.visibilityState; delete document.hidden }
  document.dispatchEvent(new Event('visibilitychange'));
}"""


def phone(browser, lang="zh", people=0, w=390, h=844, tilt=False, touch=True):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
    pg = ctx.new_page()
    settings = {"lang": lang, "sound": True, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": NAMES[i]} for i in range(people)]}
    # (once: what the evening changes stays changed after a reload)
    pg.add_init_script("if (location.protocol !== 'about:' && !sessionStorage.getItem('monkey')) { localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('monkey', '1') }" % json.dumps(json.dumps(settings)))
    if tilt:
        ctx.grant_permissions(["accelerometer", "gyroscope", "magnetometer"], origin=BASE.rstrip("/"))
        pg.add_init_script(TILT)
    pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    pg.on("console", lambda m: pg._errs.append("console: " + m.text) if m.type == "error" else None)
    pg.on("dialog", lambda d: d.dismiss())
    pg._size = (w, h)
    return pg


def until(fn, seconds=15):
    end = time.time() + seconds
    while time.time() < end:
        try:
            v = fn()
            if v:
                return v
        except Exception:
            pass
        time.sleep(0.12)
    return None


def swipe(pg, r):
    w, h = pg.viewport_size["width"], pg.viewport_size["height"]
    x, y = r.randint(20, w - 20), r.randint(60, h - 60)
    dx, dy = r.choice([(0, 180), (0, -180), (160, 0), (-160, 0), (0, 40), (30, -30)])
    c = pg.context.new_cdp_session(pg)
    c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for i in range(1, 6):
        c.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / 5, "y": y + dy * i / 5}]})
        time.sleep(0.012)
    c.send("Input.dispatchTouchEvent", {"type": r.choice(["touchEnd", "touchEnd", "touchEnd", "touchCancel"]), "touchPoints": []})
    c.detach()
    return f"swipe {dx},{dy}"


def tap(pg, r, things):
    label, x, y, tag = r.choice(things)
    # (a word under a sheet: it wants a finger that stays)
    if label.startswith(("按住", "Hold to see")) and r.random() < 0.7:
        c = pg.context.new_cdp_session(pg)
        c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        time.sleep(r.choice([0.1, 0.4, 0.7]))
        c.send("Input.dispatchTouchEvent", {"type": r.choice(["touchEnd", "touchEnd", "touchCancel"]), "touchPoints": []})
        c.detach()
        return f"hold {label}"
    pg.touchscreen.tap(x, y)
    twice = r.random() < 0.22
    if twice:
        pg.touchscreen.tap(x, y)
    if tag in ("INPUT", "TEXTAREA") and r.random() < 0.8:
        pg.keyboard.type(r.choice(TYPED))
        pg.keyboard.press("Enter")
    return f"{'double ' if twice else ''}tap {label}"


class Evening:
    """What went wrong, with the last things done before it."""

    def __init__(self, seed):
        self.r, self.seed, self.bad, self.log, self.seen, self.steps, self.idle = random.Random(seed), seed, [], [], {}, 0, {}

    def look(self, pg, who):
        """What is on this phone now, or None while it is between two pages."""
        try:
            s = pg.evaluate(SEE)
        except Exception:
            time.sleep(0.3)
            return None
        self.steps += 1
        self.seen[s["where"]] = self.seen.get(s["where"], 0) + 1
        if s["wider"] > 0:
            self.wrong(f"{s['wider']} px wider than the screen", who, s["where"], pg)
        self.idle[who] = 0 if s["things"] else self.idle.get(who, 0) + 1
        if self.idle[who] > 25:
            self.wrong("nothing to press", who, s["where"], pg)
            self.idle[who] = 0
        return s

    def errors(self, pages):
        for who, pg in pages:
            mine = [e for e in pg._errs if not NOT_OURS.search(e)]
            pg._errs.clear()
            if mine:
                self.wrong(mine[0][:300], who, "", pg)

    def wrong(self, what, who, where, pg):
        self.bad.append((what, who, where, self.log[-8:]))
        pg.screenshot(path=os.path.join(OUT, f"wrong-{self.seed}-{len(self.bad)}.png"))

    def done(self, about):
        print(f"{'ok  ' if not self.bad else 'FAIL'} evening {self.seed}, {about}: {self.steps} steps, {self.seen}", flush=True)
        for b in self.bad[:6]:
            print("    ", b, flush=True)
        return not self.bad


def one(browser, seed, seconds):
    e = Evening(seed)
    r = e.r
    (w, h), lang, people = r.choice(SIZES), r.choice(["zh", "en"]), r.choice([0, 1, 2, 3, 5])
    pg = phone(browser, lang, people, w, h, tilt=r.random() < 0.75)

    def enter():
        # (some are the second phone of two, opened by the code on the first)
        guest = r.random() < 0.15
        pg.goto("about:blank")
        pg.goto(BASE + "g/post-it/play" + ("#vs=people." + "".join(r.sample("0123456789ABCDEFGHIJ", 6)) if guest else ""), wait_until="domcontentloaded")
        pg.wait_for_selector(".pi, .heads-stage, .game-resume", timeout=20000)
        time.sleep(0.6)
        # (most evenings go straight into one of the ways to play: the shelf has more to press than all the rest)
        if r.random() < 0.8 and pg.locator(".pi-ways [role=radio]").count():
            way = r.choice([0, 1, 1, 2, 2, 2])
            pg.locator(".pi-ways [role=radio]").nth(way).click()
            time.sleep(0.5)
            if way == 2 and r.random() < 0.5:
                pg.locator(".pi-ways-more").click()
                pg.locator(".game-setup-body .seg button").last.click()
                pg.locator(".game-setup-done button").click()
                time.sleep(0.6)
            pg.locator(".pi-start > .btn-primary").click()
            time.sleep(0.5)

    enter()
    end = time.time() + seconds
    while time.time() < end and len(e.bad) < 6:
        s = e.look(pg, "phone")
        if not s:
            continue
        if not s["path"].startswith("/g/post-it/play"):
            e.log.append(f"left to {s['path']}")
            enter()
            continue
        k, did = r.random(), ""
        try:
            if s["where"] == "peek" and r.random() < 0.6:
                # (two words to look at before anything happens: it gets there in an evening)
                did = tap(pg, r, [t for t in s["things"] if t[0].startswith(("按住", "Hold to see", "看好了", "Got it"))])
            elif k < 0.5 and s["things"]:
                did = tap(pg, r, s["things"])
            elif k < 0.62:
                did = f"key {(key := r.choice(['ArrowDown', 'ArrowUp', ' ', 'Escape', 'Enter', 'Tab', 'ArrowLeft', 'ArrowRight']))}"
                pg.keyboard.press(key)
            elif k < 0.78:
                did = swipe(pg, r)
            elif k < 0.92:
                beta, gamma = r.choice([(90, 0), (88, 2), (88, 0), (30, 0), (140, 0), (10, 0), (0, 85), (0, -85), (60, 20), (90, 0)])
                did = f"held at {beta},{gamma}"
                pg.evaluate("([b, g]) => { window.__beta = b; window.__gamma = g }", [beta, gamma])
            elif k < 0.94:
                did = "a call comes in"
                pg.evaluate(AWAY, True)
                time.sleep(0.3)
                pg.evaluate(AWAY, False)
            elif k < 0.96:
                did = "back"
                pg.evaluate("() => history.back()")
            elif k < 0.98:
                did = "turned"
                v = pg.viewport_size
                pg.set_viewport_size({"width": v["height"], "height": v["width"]})
            else:
                did = "reload"
                pg.reload(wait_until="domcontentloaded")
        except Exception as x:
            did += " ! " + str(x).split("\n")[0][:80]
        e.log.append(f"{s['where']}: {did}")
        e.errors([("phone", pg)])
        time.sleep(r.choice([0.02, 0.05, 0.15, 0.3, 0.7, 1.4]))
    pg.context.close()
    return e.done(f"one phone, {w}x{h}, {lang}, {people} people")


# what gets a game online on: tapped more often than the rest
ON = re.compile("随机|Pick|就是它|That's it|不对|Wrong|是|Yes|No|我要猜|I know|再来|again|撕|好|Nice|不等|换人|Pass")
OUT_OF_IT = ("回到", "返回", "大厅", "Back", "Home", "EN", "中", "English", "离开", "Leave")


def table(browser, seed, seconds):
    e = Evening(seed)
    r = e.r
    n = r.choice([2, 3, 4])
    host = phone(browser)
    host.goto(BASE, wait_until="domcontentloaded")
    host.locator(".dock-join").click()
    host.locator(".way.is-own").click()
    host.evaluate("(n) => localStorage.setItem('lazysusan.name', n)", NAMES[0])
    time.sleep(0.5)
    host.locator(".join-open").click()
    host.wait_for_url(re.compile(r"/t/[A-Z0-9]{4}"), timeout=15000)
    code = re.search(r"/t/([A-Z0-9]{4})", host.url).group(1)
    phones = [host]
    for i in range(1, n):
        w, h = r.choice([*SIZES, (844, 390)])
        g = phone(browser, r.choice(["zh", "en"]), 0, w, h)
        g.goto(BASE + f"t/{code}", wait_until="domcontentloaded")
        g.locator(".join-card input").first.fill(NAMES[i])
        g.locator(".join-card button[type=submit]").click()
        g.wait_for_selector(".lobby", timeout=15000)
        phones.append(g)
    tv = phone(browser, w=1280, h=720, touch=False)
    tv.goto(BASE + f"tv/{code}", wait_until="domcontentloaded")
    host.locator(".lobby [data-tile]", has=host.locator("[src*='postit']")).first.click()
    host.locator(".dish-do .btn-primary").click()
    time.sleep(0.9)
    host.locator(".lobby-actions .btn-primary").click()
    until(lambda: all(g.locator(".pi").count() and not g.locator(".serve").count() for g in phones))
    end = time.time() + seconds
    while time.time() < end and len(e.bad) < 6:
        who = r.randrange(n)
        g = phones[who]
        s = e.look(g, who)
        if not s:
            continue
        if not s["path"].startswith("/t/"):
            e.log.append(f"{who} left to {s['path']}")
            g.goto(BASE + f"t/{code}", wait_until="domcontentloaded")
            until(lambda: g.locator(".pi, .lobby, .join-card").count())
            if g.locator(".join-card button[type=submit]").count():
                try:
                    g.locator(".join-card button[type=submit]").click(timeout=1500)
                except Exception:
                    pass
            continue
        k, did = r.random(), ""
        try:
            if k < 0.72 and s["things"]:
                on = [t for t in s["things"] if ON.search(t[0])]
                some = on if on and r.random() < 0.55 else [t for t in s["things"] if not t[0].startswith(OUT_OF_IT) or r.random() < 0.15]
                if some:
                    did = tap(g, r, some)
            elif k < 0.86:
                did = swipe(g, r)
            elif k < 0.90:
                did = "reload"
                g.reload(wait_until="domcontentloaded")
            elif k < 0.93:
                did = "cut off for a moment"
                g.context.set_offline(True)
                time.sleep(r.choice([0.4, 1.5]))
                g.context.set_offline(False)
            elif k < 0.96:
                did = "back"
                g.evaluate("() => history.back()")
            else:
                did = f"key {(key := r.choice(['Escape', 'Enter', 'Tab', ' ']))}"
                g.keyboard.press(key)
        except Exception as x:
            did += " ! " + str(x).split("\n")[0][:80]
        e.log.append(f"{who} {s['where']}: {did}")
        e.errors([*enumerate(phones), ("tv", tv)])
        time.sleep(r.choice([0.02, 0.06, 0.15, 0.3, 0.6]))
    for g in [*phones, tv]:
        g.context.close()
    return e.done(f"{n} phones and a TV")


if __name__ == "__main__":
    kind = sys.argv[1] if len(sys.argv) > 1 else "one"
    first, _, last = (sys.argv[2] if len(sys.argv) > 2 else "1-4").partition("-")
    seconds = float(sys.argv[3]) if len(sys.argv) > 3 else 60
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
        good = [{"one": one, "table": table}[kind](b, seed, seconds) for seed in range(int(first), int(last or first) + 1)]
        b.close()
    print("\nmonkey: ALL PASS" if all(good) else f"\nmonkey: {good.count(False)} went wrong, pictures in {OUT}")
    sys.exit(not all(good))
