"""名场面: its own set, the steps read out (and switched off, before and during), and 看原片.

YouTube's player is a pretend one that does as it's told and writes it down (scripts/fixtures/fake_yt.js), so
the check doesn't lean on YouTube: that the clips themselves play, and where the scene is in them, was looked at by
hand (data/dramaClips.ts). Here: that the player starts where the scene does, and stops where it's over.

    python3 scripts/drama_famous_check.py [http://127.0.0.1:5173/] [zh|en] [out folder] [--1 to --3: one part]
"""
import json, os, re, sys

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, cut, fails, me, ok, one_phone, past_lots, phase, pick_show, press, sides, table, turn_card, until, view  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

OUT = next((a for a in sys.argv[1:] if a.startswith("/")), None)
ONLY = next((a[2:] for a in sys.argv[1:] if a.startswith("--")), "")
zh = LANG == "zh"
FAKE = open(os.path.join(os.path.dirname(__file__), "fixtures/fake_yt.js"), encoding="utf-8").read()


def yt(pg):
    """This page's YouTube is the pretend one."""
    pg.route("https://www.youtube.com/iframe_api", lambda r: r.fulfill(body=FAKE, content_type="text/javascript"))
    pg.route("https://player.bilibili.com/**", lambda r: r.fulfill(body="<body style='background:#00a1d6;color:#fff;font:700 40px sans-serif;display:grid;place-items:center;height:100vh;margin:0'>bilibili", content_type="text/html"))


def shoot(pg, tag):
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        pg.screenshot(path=os.path.join(OUT, f"famous-{LANG}-{tag}.png"))


def said(pg):
    """The recorded lines this page has said: `step 0`, `original`, …"""
    return [n.get("show") or n.get("gala") or f"{n['part']}{'' if n.get('k') is None else ' ' + str(n['k'])}" for c in pg.evaluate("() => window.__dmSaid || []") for n in c["lines"]]


def on_stage(pg):
    """(one phone has no room to ask)"""
    return pg.locator(".dm.is-acting").count() == 1


def told(pg):
    return pg.evaluate("() => (window.__yt || []).map((x) => x.join(' '))")


DATA = open(os.path.join(os.path.dirname(__file__), "../src/data/dramaClips.ts"), encoding="utf-8").read()
CLIPS = {m[0]: [m[0], *(int(x) for x in m[1:] if x)] for m in re.findall(r'\["([\w-]{11,12})"(?:, (\d+))?(?:, (\d+))?(?:, (\d+))?\]', DATA)}


def on_now(pg):
    """The clip this page has on (one phone has no room to ask)."""
    return CLIPS[pg.evaluate("() => window.__player ? window.__player.id : new URL(document.querySelector('.dm-film-slot iframe').src).searchParams.get('bvid')")]


def began(pg, clip):
    """The player came up where the scene starts in this clip (a clip: its id, how long it is, where the scene starts, where it's over)."""
    at = clip[2] if len(clip) > 2 else 0
    if clip[0].startswith("BV"):
        return pg.evaluate("() => Number(new URL(document.querySelector('.dm-film-slot iframe').src).searchParams.get('t'))") == at
    new = next(json.loads(x[2]) for x in pg.evaluate("() => window.__yt") if x[0] == "new" and x[1] == clip[0])
    return new.get("start", 0) == (at if at > 2 else 0)


def loud(pg):
    pg.add_init_script("(() => { const k = 'lazysusan.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.sound = true; localStorage.setItem(k, JSON.stringify(s)); })();")


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])

    # 1. one phone
    if ONLY in ("", "1"):
        pg = one_phone(b, 4, name="solo")
        yt(pg)
        loud(pg)
        pg.reload(wait_until="networkidle")
        pg.wait_for_selector(".dm-bills")
        pg.wait_for_timeout(900)
        pick_show(pg, "classic")
        press(pg)
        past_lots(pg)
        pg.wait_for_timeout(900)
        v = view(pg) or {}
        src = pg.evaluate("document.querySelector('.dm-backdrop-img')?.getAttribute('src') || ''")
        ok("/drama/classic-" + ("zh" if zh else "en") in src or "/drama/classic-" in src, f"a set of its own ({src})")
        ok(pg.locator(".dm-story .dm-film-open").count() == 1 and pg.locator(".dm-story .dm-steps-ask").count() == 1, "the story, with its original and the steps' voice")
        shoot(pg, "1story")
        w = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        ok(w <= 0, "nothing off the side")
        pg.locator(".dm-story .dm-film-open").click()
        ok(until(lambda: pg.locator(".fake-yt, .dm-film-slot iframe").count() == 1, 5000), "先看原片: it opens on this phone")
        clip = on_now(pg)
        ok(began(pg, clip), f"from where the scene starts ({clip})")
        pg.wait_for_timeout(500)
        shoot(pg, "2film")
        if len(clip) > 3 and not clip[0].startswith("BV"):
            # dragged past the end on YouTube's own bar: they can see the rest; played as far as the end: it closes
            until(lambda: pg.evaluate("() => window.__player.getPlayerState()") == 1, 3000)
            pg.evaluate("(t) => window.__player.seekTo(t)", clip[3] + 6)
            pg.wait_for_timeout(900)
            ok(pg.locator(".fake-yt").count() == 1, "moved on past the end by hand: it plays on")
            pg.evaluate("(t) => window.__player.seekTo(t)", clip[3] - 1)
            ok(until(lambda: pg.locator(".fake-yt").count() == 0, 5000), "played to the end of the scene: it closes, the upload's not over")
            pg.wait_for_timeout(700)
            pg.locator(".dm-story .dm-film-open").click()
            until(lambda: pg.locator(".fake-yt").count() == 1, 5000)
        ok(pg.evaluate("document.querySelector('.dm-film-box').getBoundingClientRect().height > 150"), "a picture's size")
        pg.locator("dialog[open] .ui-sheet-close, dialog[open] button[aria-label*='关'], dialog[open] button[aria-label*='lose']").first.click()
        ok(until(lambda: pg.locator(".fake-yt, .dm-film-slot iframe").count() == 0, 4000), "closed, and gone")
        # the first card
        press(pg, 900)
        until(lambda: pg.locator(".dm-card-back").count() == 1, 6000)
        turn_card(pg)
        ok(pg.locator(".dm-cardwrap .dm-film-row").count() == 1, "on the actor's card too")
        shoot(pg, "3card")
        for _ in range(4):
            if on_stage(pg):
                break
            if pg.locator(".dm-card-back").count() and not pg.locator(".dm-card.is-flipped").count():
                turn_card(pg)
            press(pg, 700)
            pg.wait_for_timeout(700)
        ok(until(lambda: on_stage(pg), 5000), "action")
        ok(until(lambda: "step 0" in said(pg), 9000), f"the first step is read out ({said(pg)})")
        pg.wait_for_timeout(600)
        shoot(pg, "4act")
        n = len([x for x in said(pg) if x == "step 0"])
        pg.locator(".dm-steps-pill button").first.click()
        ok(until(lambda: len([x for x in said(pg) if x == "step 0"]) == n + 1, 4000), "再念一遍: once more")
        press(pg, 900)
        ok(until(lambda: "step 1" in said(pg), 4000), "the next step, the next line")
        pg.locator(".dm-steps-pill button").last.click()
        pg.wait_for_timeout(400)
        shoot(pg, "5silent")
        press(pg, 900)
        pg.wait_for_timeout(1500)
        ok("step 2" not in said(pg) and pg.locator(".dm-steps-pill button").count() == 1, "switched off in the middle: not another word")
        pg.locator(".dm-steps-pill button").last.click()
        ok(until(lambda: "step 2" in said(pg), 4000), "and on again: this step, now")
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.close()

    # 2. a table with a TV: it plays there and nowhere else, and the phones work it
    if ONLY in ("", "2"):
        tv, ph = table(b, 4)
        yt(tv)
        for x in ph:
            yt(x)
        host = ph[0]
        pick_show(host, "classic")
        press(host)
        ok(until(lambda: phase(host) == "brief", 9000), "a famous scene is dealt")
        past_lots(host)
        until(lambda: all(x.locator(".dm-casting").count() == 0 for x in ph), 9000)
        actors, house = sides(ph)
        h = house[0]
        ok(until(lambda: h.locator(".dm-story .dm-film-open").count() == 1, 6000), "whoever is watching can put the original on")
        shoot(tv, "6tvbrief")
        h.wait_for_timeout(500)
        h.locator(".dm-story .dm-film-open").click()
        ok(until(lambda: tv.locator(".tvd-film .fake-yt, .tvd-film iframe").count() == 1, 7000), "it's on the TV")
        ok(all(x.locator(".fake-yt, .dm-film-slot").count() == 0 for x in ph), "and on no phone")
        ok(until(lambda: all(x.locator(".dm-film-remote").count() == 1 for x in ph), 4000), "every phone is its remote")
        whole = (view(host)["classic"]["clips"] or [[""]])[0]
        clip = whole[0]
        ok(began(tv, whole), f"from where the scene starts ({whole})")
        until(lambda: "original" in said(tv), 5000)
        ok("original" in said(tv), "「先看一眼原片！」")
        tv.wait_for_timeout(900)
        shoot(tv, "7tvfilm")
        shoot(h, "8remote")
        for x in ph:
            ok(x.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f"{x._name}: nothing off the side")
        if not clip.startswith("BV"):
            h.locator(".dm-film-vol button").last.click()
            h.locator(".dm-film-vol button").last.click()
            ok(until(lambda: "vol 90" in told(tv), 4000), f"louder, twice ({[x for x in told(tv) if x.startswith('vol')]})")
            host.locator(".dm-film-play").click()
            ok(until(lambda: told(tv)[-1] == "pause", 4000), "paused from another phone")
            host.wait_for_timeout(500)
            shoot(host, "9paused")
            host.locator(".dm-film-play").click()
            ok(until(lambda: told(tv)[-1] == "play", 4000), "and on again")
        # ten seconds back or on, from any phone
        where = lambda: tv.evaluate("() => window.__player ? window.__player.getCurrentTime() : Number(new URL(document.querySelector('.tvd-film iframe').src).searchParams.get('t'))")
        hop = lambda g, k: g.locator(".dm-film-hop").nth(k).click()
        was = where()
        hop(host, 1)
        ok(until(lambda: where() >= was + 8.5, 4000), f"进 10 秒: from {was:.0f} s to {where():.0f} s")
        host.wait_for_timeout(700)
        was = where()
        hop(h, 0)
        ok(until(lambda: where() <= max(0.5, was - 7), 4000), f"退 10 秒, from somebody else's phone: from {was:.0f} s to {where():.0f} s")
        tv.wait_for_timeout(4600)
        at = view(host)["film"]
        ok(at["hops"] == 2 and tv.locator(".tvd-film .fake-yt, .tvd-film iframe").count() == 1, "and it plays on from there")
        for w, h_ in [(320, 568), (375, 553), (844, 390), (390, 844)]:
            h.set_viewport_size({"width": w, "height": h_})
            h.wait_for_timeout(350)
            cut_off = h.evaluate("() => [...document.querySelectorAll('.dm-film-remote button, .dm-film-remote p')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth + 0.5 || (e.tagName === 'BUTTON' && (r.height < 44 || r.width < 44))); }).map((e) => (e.textContent || e.ariaLabel).slice(0, 16))")
            ok(not cut_off and h.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, f"{w}x{h_}: the remote fits {cut_off}")
            shoot(h, f"8remote-{w}x{h_}")
        # the actors have read their cards: the curtain waits
        for x in actors:
            if x.locator(".dm-card-back").count():
                turn_card(x)
            press(x, 400)
        host.wait_for_timeout(700)
        ok(phase(host) == "brief", "the curtain waits for the film")
        if clip.startswith("BV"):
            h.locator(".dm-film-x").click()
        else:
            # (at the end of the scene, or with the upload)
            tv.evaluate("(t) => t ? window.__player.seekTo(t - 0.5) : window.__player._s(0)", whole[3] if len(whole) > 3 else 0)
        ok(until(lambda: phase(host) == "act" and tv.locator(".tvd-film").count() == 0, 5000), "it's over: up it goes")
        ok(until(lambda: "step 0" in said(tv), 9000) and not any(said(x) for x in ph), "the TV reads the steps, and no phone does")
        shoot(tv, "10tvact")
        a = actors[0]
        ok(a.locator(".dm-steps-pill").count() == 1 and house[0].locator(".dm-steps-pill").count() == (1 if house[0] is host else 0), "the switch is with the actors and the host")
        a.locator(".dm-steps-pill button").last.click()
        ok(until(lambda: view(host).get("steps") is False, 3000), "off from an actor's phone")
        press(a, 700)
        tv.wait_for_timeout(1400)
        ok("step 1" not in said(tv), "and the TV says no more")
        cut(a)
        until(lambda: phase(host) == "vote", 5000)
        for g in house:
            for r in range(g.locator(".dm-stars").count()):
                g.locator(".dm-stars").nth(r).locator(".dm-star").nth(3).click()
            press(g, 300)
        ok(until(lambda: phase(host) == "reveal", 6000), "the stars are in")
        until(lambda: h.locator(".dm-reveal .dm-film-open, .dm-film-row .dm-film-open").count() == 1, 9000)
        ok(h.locator(".dm-film-open").count() == 1, "afterwards: 看看原版怎么演的")
        # one that won't play, nor its spare
        tv.evaluate("(ids) => { window.__ytBad = ids; }", [c[0] for c in view(host)["classic"]["clips"]])
        h.locator(".dm-film-open").first.click()
        yts = [c for c in view(host)["classic"]["clips"] if not c[0].startswith("BV")]
        if len(yts) == len(view(host)["classic"]["clips"]):
            ok(until(lambda: (view(host).get("film") or {}).get("say") == "bad", 9000), "neither plays: it says so")
            shoot(tv, "11tvbad")
        h.locator(".dm-film-x").click()
        ok(until(lambda: not view(host).get("film"), 3000), "closed")
        for x in [tv, *ph]:
            ok(not x._errs, f"no errors {x._errs[:2]}")
        tv.close()
        for x in ph:
            x.close()

    # 3. the switch before the show, and every size of phone
    if ONLY in ("", "3"):
        for w, h_ in [(320, 568), (360, 640), (375, 553), (393, 759), (844, 390)]:
            pg = one_phone(b, 4, w=w, h=h_, name=f"s{w}")
            yt(pg)
            pick_show(pg, "classic")
            if w == 320:
                pg.locator(".dm-tonight").click()
                pg.wait_for_timeout(500)
                shoot(pg, "12options")
                pg.keyboard.press("Escape")
                pg.wait_for_timeout(500)
            press(pg)
            past_lots(pg)
            press(pg, 1200)
            until(lambda: pg.locator(".dm-card-back").count() == 1, 6000)
            turn_card(pg)
            shoot(pg, f"card-{w}x{h_}")
            r = pg.evaluate("""() => { const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(r.left), Math.round(r.right)]; }; return { card: q('.dm-card'), row: q('.dm-film-row'), btn: q('.game-actions .btn-primary'), wide: document.documentElement.scrollWidth - innerWidth }; }""")
            ok(r["wide"] <= 0 and r["row"] and r["row"][2] >= 0 and r["row"][3] <= w, f"{w}x{h_}: the row fits across {r}")
            pg.close()
    b.close()

print("\nall good" if not fails else f"\n{len(fails)} FAILED:\n" + "\n".join(fails))
sys.exit(1 if fails else 0)
