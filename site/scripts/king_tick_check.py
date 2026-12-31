"""
King's Game on an iPhone: the ticks under the finger (src/lib/tick.tsx). No iPhone here, so this
gives Chromium an iPhone's name and Safari's switch, written out from WebKit's own CheckboxInputType.cpp
(it follows a finger after 200 ms, and ticks each time it finds it on the other half), and counts the
ticks. That they can be felt, only a real iPhone tells.

  python3 scripts/king_tick_check.py [base_url] [3d]
"""
import json
import sys

import king_moves as K
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:5173/").rstrip("/") + "/"
IN_3D = "3d" in sys.argv[2:]
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1"
NAMES = ["小明", "Ann", "小雨"]

SAFARI = """(() => {
  Object.defineProperty(HTMLInputElement.prototype, "switch", { configurable: true, get() { return this.hasAttribute("switch"); } });
  window.ticks = [];
  const all = new WeakMap();
  const of = (el) => { let s = all.get(el); if (!s) all.set(el, (s = { id: null, timer: 0, first: null, start: null, on: false, changed: false })); return s; };
  const isSwitch = (el) => el instanceof HTMLInputElement && el.switch;
  const local = (el, x) => x - scrollX - el.getBoundingClientRect().left;
  const tick = (why) => ticks.push({ at: performance.now(), why });
  const rest = (s) => { s.start = null; s.changed = false; };
  // (on the window, last of all: what Safari does itself comes after the page's own listeners)
  addEventListener("touchstart", (e) => {
    const el = e.target;
    if (!isSwitch(el) || e.targetTouches.length !== 1) return;
    const s = of(el);
    const t = e.targetTouches[0];
    s.id = t.identifier;
    s.first ??= t.pageX; // (its timer keeps the first touch it was made for)
    clearTimeout(s.timer);
    s.timer = setTimeout(() => { if (el.switch && el.isConnected) { s.on = el.checked; s.start = local(el, s.first); } }, 200);
  });
  addEventListener("touchmove", (e) => {
    const el = e.target;
    if (!isSwitch(el)) return;
    const s = of(el);
    const t = [...e.targetTouches].find((x) => x.identifier === s.id);
    if (s.start === null || !t) return;
    const r = el.getBoundingClientRect();
    const isLeft = !s.on;
    let change = r.width / 2;
    if (!s.changed) {
      const free = r.width - r.height;
      if (isLeft && s.start > free) change = s.start + r.width * 0.4;
      else if (!isLeft && s.start < free) change = s.start - r.width * 0.4;
    }
    if (local(el, t.pageX) < change !== isLeft) { s.changed = true; s.on = !s.on; tick("drag"); }
  });
  const end = (e) => {
    const el = e.target;
    if (!isSwitch(el)) return;
    const s = of(el);
    if ([...e.targetTouches].some((x) => x.identifier === s.id) || s.id === null) return;
    s.id = null;
    clearTimeout(s.timer);
    if (e.cancelable) e.preventDefault(); // (Chromium's own tap: Safari sends none either)
    if (s.start !== null && s.changed && s.on === el.checked) { rest(s); el.dispatchEvent(new Event("click", { bubbles: true })); return; }
    if (!(s.start !== null && s.changed && s.on === !el.checked)) tick("lift");
    rest(s);
    el.click();
  };
  addEventListener("touchend", end, { passive: false });
  addEventListener("touchcancel", end);
  // a tap on a label, passed on to its switch
  addEventListener("click", (e) => { if (e.isTrusted && isSwitch(e.target)) tick("tap"); }, true);
})();"""

fails = []


def check(ok, what):
    print(("ok   " if ok else "FAIL ") + what)
    if not ok:
        fails.append(what)


def phone(b, iphone=True):
    more = {"user_agent": IPHONE} if iphone else {}
    ctx = b.new_context(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True, device_scale_factor=1, **more)
    pg = ctx.new_page()
    kept = {"lang": "zh", "sound": False, "music": False, "customPenalty": "", "players": [{"id": f"p{i}", "name": n} for i, n in enumerate(NAMES)]}
    pg.add_init_script("sessionStorage.setItem('lazysusan.entered','1');localStorage.setItem('lazysusan.settings.v1', %s);" % json.dumps(json.dumps(kept)))
    if IN_3D:
        pg.add_init_script("window.__kingAnyGl=true;window.__kingSharp=0.5;")
    if iphone:
        pg.add_init_script(SAFARI)
    pg.on("pageerror", lambda e: check(False, f"no error on the page: {str(e)[:120]}"))
    pg.goto(BASE + "g/kings-game/play", wait_until="domcontentloaded")
    pg.wait_for_selector('.kg-court[data-mode="%s"]' % ("3d" if IN_3D else "flat"), state="attached", timeout=90000)
    pg.wait_for_timeout(1500)
    return pg


def ticks(pg, clear=True):
    got = pg.evaluate("ticks.map((t) => ({ ...t }))")
    if clear:
        pg.evaluate("ticks.length = 0")
    return got


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(args=GL if IN_3D else [])

        plain = phone(b, iphone=False)
        check(plain.locator("[data-feel], .kg button label, .kg-dock label").count() == 0, "anything but an iPhone: no switches on the page")
        plain.context.close()

        pg = phone(b)
        cdp = pg.context.new_cdp_session(pg)
        touch = lambda kind, *at: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for x, y, i in at]})
        check(pg.locator(".kg-window [data-feel] input").count() == 7, "an iPhone: switches over the court")

        # three slips, each pulled by a finger, at three speeds
        for turn, wait in enumerate((26, 14, 40)):
            pg.wait_for_timeout(900)
            r = pg.locator(".kg-window").bounding_box()
            ticks(pg)
            x, y = r["x"] + r["width"] / 2, r["y"] + r["height"] * (0.5 if IN_3D else 0.56)
            t0 = pg.evaluate("performance.now()")
            touch("touchStart", (x, y, 1))
            pg.wait_for_timeout(120)
            for i in range(24):
                touch("touchMove", (x, y - 9 * (i + 1), 1))
                pg.wait_for_timeout(wait)
                if pg.locator(".kg-say:has-text('记住它')").count() and i > 14:
                    break
            out = pg.locator(".kg-say:has-text('记住它')")
            try:
                out.wait_for(timeout=3000)
                came = True
            except Exception:
                came = False
            check(came, f"slip {turn + 1}: it comes out under the finger")
            for j in range(8):
                touch("touchMove", (x + j, y - 9 * (i + 1) - 3 * j, 1))
                pg.wait_for_timeout(30)
            got = ticks(pg)
            gaps = [round(b["at"] - a["at"]) for a, b in zip(got, got[1:])]
            check(len(got) >= 3 and all(t["why"] == "drag" for t in got), f"slip {turn + 1}: it ticks on the way up ({len(got)} ticks, {gaps} ms apart)")
            check(not got or got[0]["at"] - t0 >= 235, f"slip {turn + 1}: the first tick is late enough for Safari ({round(got[0]['at'] - t0) if got else 0} ms)")
            check(all(g >= 55 for g in gaps), f"slip {turn + 1}: each tick is one of its own")
            touch("touchEnd")
            pg.wait_for_timeout(200)
            check(not ticks(pg), f"slip {turn + 1}: none more as it's let go")
            # (the slip has been looked at: on to the next)
            b2 = pg.get_by_role("button", name=K.GOT)
            b2.wait_for(timeout=5000)
            b2.tap()
            pg.wait_for_timeout(150)
            got = ticks(pg)
            check([t["why"] for t in got] == ["tap"], f"slip {turn + 1}: 记住了 ticks once ({[t['why'] for t in got]})")

        # the drum: two fingers, each its own tick
        pg.get_by_role("button", name=K.DRUM).wait_for(timeout=20000)
        pg.wait_for_timeout(700)
        ticks(pg)
        r = pg.locator(".kg-window").bounding_box()
        a, c = (r["x"] + 60, r["y"] + 120, 1), (r["x"] + r["width"] - 60, r["y"] + 140, 2)
        for _ in range(2):
            touch("touchStart", a)
            pg.wait_for_timeout(30)
            touch("touchStart", a, c)
            pg.wait_for_timeout(30)
            touch("touchEnd", c)
            pg.wait_for_timeout(30)
            touch("touchEnd")
            pg.wait_for_timeout(60)
        got = ticks(pg)
        check(len(got) == 4 and all(t["why"] == "lift" for t in got), f"the drum: every finger ticks ({[t['why'] for t in got]})")
        if pg.locator(".kg-drumbtn").count():
            pg.locator(".kg-drumbtn").tap()
            pg.wait_for_timeout(80)
            check([t["why"] for t in ticks(pg)] == ["tap"], "the drum's button ticks")
        for _ in range(12):
            if not pg.locator(".kg-window.is-drum").count():
                break
            touch("touchStart", a)
            touch("touchEnd")
            pg.wait_for_timeout(70)

        # the order: one tick a tap, and one tap a tap
        pg.wait_for_selector(".kg-offers", timeout=60000)
        pg.wait_for_timeout(1200)
        ticks(pg)
        # (one left to the reels takes its time to say what it is)
        pg.locator(".kg-offer:not(:has(.is-fate, .is-dance))").first.tap()
        pg.wait_for_selector(".kg-numbers")
        pg.wait_for_timeout(300)
        check([t["why"] for t in ticks(pg)] == ["tap"], "an order ticks as it's picked")
        # (someone may be in the order twice: as many as it takes, not as many as there are blanks)
        want = 0
        while pg.get_by_role("button", name=K.SEAL).is_disabled() and want < 3:
            pg.locator(".kg-numbers button").nth(want).tap()
            pg.wait_for_timeout(150)
            want += 1
        check(pg.locator(".kg-numbers button[aria-pressed=true]").count() == want, "a coin tapped once is picked once")
        check([t["why"] for t in ticks(pg)] == ["tap"] * want, "each coin ticks")
        pg.get_by_role("button", name=K.SEAL).tap()
        pg.wait_for_timeout(200)
        check([t["why"] for t in ticks(pg)] == ["tap"], "the seal ticks")
        pg.wait_for_selector(".kg-edict.is-sealed", timeout=10000)
        check(True, "and the edict is sealed")
        b.close()
    print("\nall passed" if not fails else f"\n{len(fails)} FAILED")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
