"""现场声 and 活的布景: the place, each step's own sounds, the music that turns with the twist, and a set lit for every step.

    python3 scripts/drama_scape_check.py [http://127.0.0.1:5173/] [zh|en] [out folder] [--1 to --3: one part]

What was played is read off the page itself (`__dmFx`, `__dmTune`, `__dmPlace`: dev only).
"""
import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, cut, fails, me, ok, one_phone, past_lots, phase, pick_show, press, read_cards, sides, table, turn_card, until, view  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

OUT = next((a for a in sys.argv[1:] if a.startswith("/")), None)
ONLY = next((a[2:] for a in sys.argv[1:] if a.startswith("--")), "")


def shoot(pg, tag):
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        pg.screenshot(path=os.path.join(OUT, f"scape-{LANG}-{tag}.png"))


def loud(pg):
    pg.add_init_script("(() => { const k = 'lazysusan.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.sound = true; localStorage.setItem(k, JSON.stringify(s)); })();")


def heard(pg, what):
    return pg.evaluate(f"() => (window.{what} || []).map((x) => x[0])")


def look(pg):
    return pg.evaluate("() => { const on = document.querySelector('.dm-look.is-on'); return on ? [on.dataset.light, document.querySelector('.dm-cam')?.dataset.step ?? ''] : null; }")


def on_stage(pg):
    return pg.locator(".dm.is-acting").count() == 1


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])

    # 1. one phone: a scripted scene, all the way
    if ONLY in ("", "1"):
        pg = one_phone(b, 4, name="solo")
        loud(pg)
        pg.reload(wait_until="networkidle")
        pg.wait_for_selector(".dm-bills")
        pg.wait_for_timeout(900)
        press(pg)
        past_lots(pg)
        ok(until(lambda: heard(pg, "__dmPlace"), 8000), f"the place is there behind the curtain ({heard(pg, '__dmPlace')})")
        pg.wait_for_timeout(600)
        press(pg, 900)
        for _ in range(12):
            if on_stage(pg):
                break
            if pg.locator(".dm-card-back").count() and not pg.locator(".dm-card.is-flipped").count():
                turn_card(pg)
            press(pg, 700)
            pg.wait_for_timeout(700)
        ok(until(lambda: on_stage(pg), 5000), "action")
        ok(until(lambda: look(pg), 5000), f"the set is lit for its story ({look(pg)})")
        ok(until(lambda: heard(pg, "__dmTune"), 6000), f"its music ({heard(pg, '__dmTune')})")
        first = until(lambda: heard(pg, "__dmFx"), 9000)
        ok(first, f"the first step's own sounds ({first})")
        shoot(pg, "1act")
        seen = [look(pg)]
        for k in range(14):
            if pg.locator(".dm.is-acting").count() == 0:
                break
            try:
                press(pg, 500)
            except Exception:
                break
            pg.wait_for_timeout(1300)
            now = look(pg)
            if now and now != seen[-1]:
                seen.append(now)
                pg.wait_for_timeout(1800)
                shoot(pg, f"1step{now[1]}")
        steps = sorted({x[1] for x in seen if x})
        ok(steps == ["0", "1", "2", "3"], f"all four steps, each in its own light ({seen})")
        ok(len(heard(pg, "__dmTune")) >= 1, f"the music, and what it turned into ({heard(pg, '__dmTune')})")
        print("    heard:", heard(pg, "__dmFx"))
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.close()

    # 2. a table with a TV: the TV plays it all, the phones only show it
    if ONLY in ("", "2"):
        tv, phones = table(b, 4)
        host = phones[0]
        loud(host)
        press(host)
        ok(until(lambda: phase(host) == "brief", 12000), "an act is dealt")
        actors, house = sides(phones)
        ok(until(lambda: heard(tv, "__dmPlace"), 9000), f"the TV has the place ({heard(tv, '__dmPlace')})")
        ok(read_cards(actors, host), "every card read: action")
        ok(until(lambda: look(tv), 5000), f"the TV's set is lit ({look(tv)})")
        tv.wait_for_timeout(2500)
        shoot(tv, "2tv0")
        ok(until(lambda: heard(tv, "__dmFx"), 9000), f"the first step's sounds, on the TV ({heard(tv, '__dmFx')})")
        for k in range(16):
            if phase(host) != "act" or (look(tv) or ["", ""])[1] == "3":
                break
            before = look(tv)
            g = next((g for g in actors if g.locator(".dm-next:visible, .game-actions .btn-primary:visible, .dm-dock .btn-primary:visible").count()), actors[0])
            try:
                press(g, 500)
            except Exception:
                pass
            tv.wait_for_timeout(900)
            if look(tv) != before:
                tv.wait_for_timeout(3600)
                shoot(tv, f"2tv{(look(tv) or ['', ''])[1]}")
                shoot(actors[0], f"2actor{(look(tv) or ['', ''])[1]}")
        ok((look(tv) or ["", ""])[1] == "3", f"as far as the last step ({look(tv)})")
        ok(all(not heard(g, "__dmFx") and not heard(g, "__dmPlace") for g in phones), "not a sound from the phones")
        ok(all(look(g) == look(tv) for g in phones), f"the same light on every phone ({[look(g) for g in phones]})")
        print("    heard:", heard(tv, "__dmFx"), heard(tv, "__dmTune"))
        # 现场声 off: the composed score, and the set as it was
        host.evaluate("() => window.__act && window.__act({ x: 'scape', on: false })")
        ok(not tv._errs, f"no errors on the TV {tv._errs[:2]}")
        ok(not any(g._errs for g in phones), f"no errors on the phones {[g._errs[:1] for g in phones]}")

    # 3. a famous scene: the step is read out, and then it happens
    if ONLY in ("", "3"):
        pg = one_phone(b, 4, name="famous")
        loud(pg)
        pg.reload(wait_until="networkidle")
        pg.wait_for_selector(".dm-bills")
        pg.wait_for_timeout(900)
        pick_show(pg, "classic")
        press(pg)
        past_lots(pg)
        press(pg, 900)
        for _ in range(12):
            if on_stage(pg):
                break
            if pg.locator(".dm-card-back").count() and not pg.locator(".dm-card.is-flipped").count():
                turn_card(pg)
            press(pg, 700)
            pg.wait_for_timeout(700)
        ok(until(lambda: on_stage(pg), 5000), "action")
        ok(until(lambda: heard(pg, "__dmFx"), 20000), f"the first step's sounds ({heard(pg, '__dmFx')})")
        t = pg.evaluate("() => { const s = (window.__dmSaid || []).filter((c) => c.lines.some((l) => l.part === 'step')).pop(); const f = (window.__dmFx || [])[0]; return s && f ? f[1] - (s.at + s.long * 1000) : null; }")
        ok(t is not None and t > -200, f"after the narrator has said it, not on top ({t} ms)")
        shoot(pg, "3act")
        ok(not pg._errs, f"no errors {pg._errs[:2]}")

    b.close()
print(f"\n{len(fails)} failed: {fails}" if fails else "\nall passed")
sys.exit(1 if fails else 0)
