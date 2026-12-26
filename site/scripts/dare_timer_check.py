"""Countdowns on timed dares (真心话大冒险's own bar on the card, games/TruthCard.tsx TruthFuse), on king's
orders (party/king/Edict.tsx) and under the wheel's dares (components/DareTimer.tsx), on one phone.

Run with Vite running (npm run dev): python scripts/dare_timer_check.py [--base http://127.0.0.1:5173]
Python Playwright, Chromium, a 390x844 touch phone. No server, account or network needed: the decks
are narrowed to timed cards in the page (Vite serves each module once, so the game sees the change).
Screenshots go to local-shots/dare-timer/. Exits 1 on any failed check or console error.
"""
import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

import king_moves as K
import truth_play as TD

OUT = Path(__file__).resolve().parents[1] / "local-shots" / "dare-timer"
PLAYERS = [{"id": f"p{i}", "name": n} for i, n in enumerate(["小明", "Ann", "Ben"])]
FAILURES = []


def check(cond, message):
    print(("PASS " if cond else "FAIL ") + message, flush=True)
    if not cond:
        FAILURES.append(message)


def phone(browser, lang):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True,
                              has_touch=True, locale="zh-CN" if lang == "zh" else "en-CA")
    settings = {"lang": lang, "sound": False, "music": False, "customPenalty": "", "players": PLAYERS}
    ctx.add_init_script("localStorage.setItem('lazysusan.settings.v1', %s); sessionStorage.setItem('changle.entered', '1');"
                        % json.dumps(json.dumps(settings)))
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    return ctx, pg, errors


def open_game(pg, base, module, narrow, path):
    """Load the site, narrow a deck to the cards we want, then go to the game without reloading."""
    # (an ordinary night: on a feast truth or dare deals its own cards first)
    pg.goto(base + "/?now=2026-11-15T20:00:00Z", wait_until="networkidle")
    pg.evaluate("""async ([module, narrow]) => {
      const m = await import(module);
      const [name, test] = narrow;
      const keep = m[name].filter((c) => new RegExp(test).test(c.zh));
      m[name].splice(0, m[name].length, ...keep);
      // (truth or dare's first card is one from around the world: none of those here)
      if (module.endsWith('truthDare.ts')) (await import('/src/data/truthWorld.ts')).WORLD_DARES.splice(0);
    }""", [module, narrow])
    pg.evaluate("path => { history.pushState({ inSite: true }, '', path); dispatchEvent(new Event('changle:navigate')); }", path)


def ring(pg):
    return pg.locator(".dare-timer .timer-text").inner_text().strip()


def status(pg):
    return pg.locator(".dare-timer-status").inner_text().strip()


def truth_dare(browser, base, lang, narrow):
    """A timed dare of 真心话大冒险: the whole bar on its card is the button."""
    ctx, pg, errors = phone(browser, lang)
    open_game(pg, base, "/src/data/truthDare.ts", ["DARES", narrow], "/g/truth-or-dare/play")
    TD.ready(pg)
    TD.spin(pg)
    TD.up(pg)
    TD.pick(pg, "dare")
    timer = pg.get_by_role("group", name="倒计时" if lang == "zh" else "Countdown")
    timer.wait_for(timeout=5000)
    return ctx, pg, errors, timer


def bar(pg):
    """What the bar says, and the seconds at its end while it runs."""
    left = pg.locator(".td-fuse-bar b")
    return pg.locator(".td-fuse-says").inner_text().strip(), left.inner_text().strip() if left.count() else None


def burnt(pg):
    """How much of the bar is left (0 to 1), as drawn."""
    return pg.evaluate("() => { const f = document.querySelector('.td-fuse-fill').getBoundingClientRect(), b = document.querySelector('.td-fuse-bar').getBoundingClientRect(); return f.width / b.width; }")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:5173")
    base = parser.parse_args().base.rstrip("/")
    OUT.mkdir(parents=True, exist_ok=True)
    all_errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # 1. a ten-second dare, in Chinese: start, pause, resume, time's up, again
        ctx, pg, errors, timer = truth_dare(browser, base, "zh", "十秒")
        check(bar(pg) == ("开始计时 10 秒", None), f"truth or dare: waits at 10 seconds ({bar(pg)})")
        pg.screenshot(path=str(OUT / "truth-ready-zh.png"), full_page=True)
        timer.get_by_role("button").click()
        pg.wait_for_timeout(2300)
        says, left = bar(pg)
        check(says == "暂停" and 6 <= int(left) <= 8 and 0.6 < burnt(pg) < 0.85, f"counting down after Start ({left}, {burnt(pg):.2f} of the bar)")
        pg.screenshot(path=str(OUT / "truth-running-zh.png"), full_page=True)
        timer.get_by_role("button").click()
        says, held = bar(pg)
        drawn = burnt(pg)
        pg.wait_for_timeout(1500)
        check(says == "继续" and bar(pg)[1] == held and abs(burnt(pg) - drawn) < 0.01, f"Pause holds the time ({held}, {drawn:.2f} of the bar)")
        pg.screenshot(path=str(OUT / "truth-paused-zh.png"), full_page=True)
        timer.get_by_role("button").click()
        pg.wait_for_function("() => document.querySelector('.td-fuse')?.dataset.state === 'done'", timeout=12000)
        check(bar(pg)[0] == "时间到！再来一次" and burnt(pg) < 0.02, "Resume runs on to time's up")
        pg.screenshot(path=str(OUT / "truth-done-zh.png"), full_page=True)
        timer.get_by_role("button").click()
        pg.wait_for_timeout(300)
        check(bar(pg) == ("开始计时 10 秒", None), "Again sets it back to 10, waiting for Start")
        w, h = pg.evaluate("() => { const r = document.querySelector('.td-fuse-bar').getBoundingClientRect(); return [r.width, r.height]; }")
        check(w >= 200 and h >= 44, f"the whole bar is the button ({w:.0f}x{h:.0f})")
        TD.done(pg)
        pg.wait_for_timeout(900)
        check(pg.locator(".td-fuse").count() == 0, "Done it: the countdown goes with the card")
        all_errors += errors
        ctx.close()

        # 2. a one-minute dare reads as a clock
        ctx, pg, errors, timer = truth_dare(browser, base, "zh", "一分钟")
        check(bar(pg)[0] == "开始计时 1 分钟", f"one minute waits ({bar(pg)})")
        timer.get_by_role("button").click()
        pg.wait_for_timeout(1600)
        check(bar(pg)[1] in ("0:59", "0:58"), f"and counts 0:59 ({bar(pg)})")
        all_errors += errors
        ctx.close()

        # 3. English
        ctx, pg, errors, timer = truth_dare(browser, base, "en", "对视")
        check(bar(pg)[0] == "Start 20 seconds", f"English: {bar(pg)}")
        timer.get_by_role("button").click()
        pg.wait_for_timeout(1200)
        check(bar(pg)[0] == "Pause", "English: Pause while counting")
        pg.screenshot(path=str(OUT / "truth-running-en.png"), full_page=True)
        all_errors += errors
        ctx.close()

        # 4. a truth has no countdown
        ctx, pg, errors = phone(browser, "zh")
        open_game(pg, base, "/src/data/truthDare.ts", ["DARES", "."], "/g/truth-or-dare/play")
        TD.ready(pg)
        TD.spin(pg)
        TD.up(pg)
        TD.pick(pg, "truth")
        check(pg.locator(".td-fuse").count() == 0, "a truth gets no countdown")
        all_errors += errors
        ctx.close()

        # 5. king's game: a timed order (ten seconds) counts down in the edict too (party/king/Edict.tsx)
        ctx, pg, errors = phone(browser, "zh")
        open_game(pg, base, "/src/data/king.ts", ["COMMANDS", "[^二三]十秒"], "/g/kings-game/play")
        pg.wait_for_selector(".kg-window")
        # everyone pulls a slip in turn (pass the phone), looks, and passes it on; then the king's three
        for _ in PLAYERS:
            K.pull(pg)
            K.got(pg)
            pg.wait_for_timeout(900)
        pg.get_by_role("button", name=K.DRUM).wait_for(timeout=8000)
        K.drum(pg)
        K.order(pg, two=False)
        clock = pg.locator(".kg-clock")
        clock.wait_for(timeout=20000)
        label = clock.inner_text().split()
        check(label[:1] == ["10"], f"king's game: a ten-second order waits at 10 ({' '.join(label)})")
        pg.wait_for_timeout(600)
        pg.screenshot(path=str(OUT / "king-ready-zh.png"), full_page=True)
        clock.click()
        pg.wait_for_function("() => document.querySelector('.kg-clock')?.textContent.includes('时间到')", timeout=15000)
        check(True, "king's game: runs to time's up")
        all_errors += errors
        ctx.close()

        # 6. the wheel of fate: a timed dare gets the countdown inside its card
        ctx, pg, errors = phone(browser, "zh")
        pg.goto(base + "/", wait_until="networkidle")
        pg.evaluate("""async () => {
          const dares = (await import('/src/data/truthDare.ts')).DARES;
          dares.splice(0, dares.length, ...dares.filter((d) => d.zh.includes('对视 20 秒')));
          // (the wheel this phone has on: nothing but dares)
          const dare = (await import('/src/data/wheel.ts')).DEFAULT_SLICES.find((x) => x.kind === 'dare');
          localStorage.setItem('lazysusan.wheel.v2', JSON.stringify([dare, dare, dare, dare]));
        }""")
        pg.evaluate("() => { history.pushState({ inSite: true }, '', '/g/wheel-of-fate/play'); dispatchEvent(new Event('changle:navigate')); }")
        pg.locator(".wheel-go").click()  # (the card comes by itself once it has landed)
        pg.get_by_role("group", name="倒计时").wait_for(timeout=25000)
        pg.wait_for_timeout(600)
        check(ring(pg) == "20" and pg.locator(".wheel-card .dare-timer").count() == 1, f"wheel of fate: the dare's card has a countdown at 20 ({ring(pg)})")
        pg.screenshot(path=str(OUT / "wheel-ready-zh.png"), full_page=True)
        all_errors += errors
        ctx.close()

        browser.close()
    check(not all_errors, "no console or page errors" + ("" if not all_errors else f": {all_errors[:3]}"))
    print(f"\n{'FAIL' if FAILURES else 'PASS'}: {len(FAILURES)} failed. Screenshots in {OUT}")
    return 1 if FAILURES else 0


if __name__ == "__main__":
    sys.exit(main())
