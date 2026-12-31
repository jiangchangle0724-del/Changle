"""不 NG 挑战 (名场面 in teams): the switch and the teams at the setup, the original and 就演到这里, who plays what, one team's go
(开拍, NG from more than half of the judges, what for, 演完了, 过), the board; on one phone, at a table with a TV, and at one
without. And how it fits: phones from the smallest up, big tables, both languages. Asked for (--5, five minutes): a whole
night with the TV's camera on (a fake one), and its outtakes at the curtain call.

YouTube and Bilibili are pretend ones, as in drama_famous_check.py.

    python3 scripts/drama_ng_check.py [http://127.0.0.1:5173/] [zh|en] [out folder] [--1 to --5: one part]
"""
import os, sys

sys.path.insert(0, os.path.dirname(__file__))
from drama_table import LANG, NAMES, clear_stamps, fails, me, ok, one_phone, phase, pick_show, press, table, tv_page, until, view  # noqa: E402
from party_test import seat_table, start_game  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

OUT = next((a for a in sys.argv[1:] if a.startswith("/")), None)
ONLY = next((a[2:] for a in sys.argv[1:] if a.startswith("--")), "")
zh = LANG == "zh"
FAKE = open(os.path.join(os.path.dirname(__file__), "fixtures/fake_yt.js"), encoding="utf-8").read()


def yt(pg):
    pg.route("https://www.youtube.com/iframe_api", lambda r: r.fulfill(body=FAKE, content_type="text/javascript"))
    pg.route("https://player.bilibili.com/**", lambda r: r.fulfill(body="<body style='background:#00a1d6'>bilibili", content_type="text/html"))
    pg.add_init_script("(() => { const k = 'lazysusan.settings.v1'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.sound = true; localStorage.setItem(k, JSON.stringify(s)); })();")


def shoot(pg, tag):
    if OUT:
        os.makedirs(OUT, exist_ok=True)
        pg.screenshot(path=os.path.join(OUT, f"ng-{LANG}-{tag}.png"))


def fits(pg, what):
    """Nothing off the side, nothing pressable under 44 px, and nothing written smaller than 12 px."""
    r = pg.evaluate("""() => {
      const seen = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0'; };
      const root = document.querySelector('.dm');
      const small = [...document.querySelectorAll('.dm button, .dm-dock button, .game-actions button')].filter(seen).filter((b) => b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5).map((b) => b.className + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height));
      const off = [...root.querySelectorAll('*')].filter(seen).filter((el) => !el.closest('.dm-bills-row, .dm-ra-set, .dm-toss, .dm-confetti, .dm-say-strip, svg, .dm-who-row, .dm-says-row, .dm-paper, .dm-stagebox, .dm-ng-stage, [aria-hidden="true"]')).filter((el) => { const b = el.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1; }).map((el) => el.className).slice(0, 4);
      const tiny = [...root.querySelectorAll('*')].filter((el) => seen(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(el).fontSize) < 11.9 && !el.closest('.dm-paper')).map((el) => el.className + ': ' + el.textContent.slice(0, 20)).slice(0, 4);
      return { wide: document.documentElement.scrollWidth - innerWidth, small, off, tiny };
    }""")
    ok(r["wide"] <= 0 and not r["small"] and not r["off"] and not r["tiny"], f"{what}: it fits {'' if r['wide'] <= 0 and not (r['small'] or r['off'] or r['tiny']) else r}")


def act(pg):
    return ((view(pg) or {}).get("ng") or {}).get("act") or {}


def pick_ng(pg):
    pick_show(pg, "classic")
    pg.locator(".dm-way-pick button").nth(1).click()
    pg.wait_for_selector(".dm-teams")
    pg.wait_for_timeout(500)


def director(pg):
    """What the director has said from this page, in order (the narrator's lines too: `original`)."""
    return [n.get("ng") or n.get("show") or n.get("gala") or n.get("part") for c in pg.evaluate("() => window.__dmSaid || []") for n in c["lines"]]


def in_order(pg, want, what):
    said = director(pg)
    it = iter(said)
    ok(all(any(w == s for s in it) for w in want), f"{what}: {' · '.join(str(x) for x in said)}")


def stage(pg):
    """What a phone with no room to ask is showing."""
    c = pg.evaluate("document.querySelector('.dm-ng')?.className || ''")
    return next((w[3:] for w in c.split() if w.startswith("is-") and w != "is-ours"), "")


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])

    # 1. one phone: it lies with somebody from the other team, who is the judge
    if ONLY in ("", "1"):
        pg = one_phone(b, 3, name="three")
        pick_ng(pg)
        ok(pg.locator(".game-actions .btn-primary").last.is_disabled() and pg.locator(".dm-teams small").first.inner_text() != "", "three of them: it says it takes four")
        pg.close()
        pg = one_phone(b, 6, name="solo")
        yt(pg)
        pg.reload(wait_until="networkidle")
        pg.wait_for_selector(".dm-bills")
        pg.wait_for_timeout(900)
        pick_ng(pg)
        fits(pg, "the teams")
        shoot(pg, "1teams")
        teams = lambda: pg.evaluate("[...document.querySelectorAll('.dm-teams-list > li')].map((li) => [...li.querySelectorAll('small')].map((s) => s.textContent))")
        t0 = teams()
        ok([len(t) for t in t0] == [3, 3], f"two teams of three {t0}")
        pg.locator(".dm-teams-list button").first.click()
        pg.wait_for_timeout(300)
        t1 = teams()
        ok(t0[0][0] in t1[1] and [len(t) for t in t1] == [3, 3], f"a tap, and they've swapped teams, level as ever {t1}")
        pg.locator(".dm-teams-n button").nth(1).click()
        pg.wait_for_timeout(300)
        ok([len(t) for t in teams()] == [2, 2, 2], "three teams")
        pg.locator(".dm-teams-n button").nth(0).click()
        press(pg)
        pg.wait_for_selector(".dm-ng-brief")
        pg.wait_for_timeout(700)
        fits(pg, "the parts")
        shoot(pg, "2brief")
        pg.locator(".dm-film-open").click()
        ok(until(lambda: pg.locator(".dm-film-here").count() == 1, 5000), "先看原片: it opens here, with 就演到这里 under it")
        pg.wait_for_timeout(6500)
        shoot(pg, "3film")
        pg.locator(".dm-film-here").click()
        ok(until(lambda: not pg.locator(".dm-film-here").is_visible() and pg.locator(".dm-film-row button").count() == 2, 4000), "that's the scene: 再看一遍, or 重新定长短")
        words = pg.locator(".dm-film-open small").inner_text()
        ok(any(c.isdigit() for c in words), f"and it says how far ({words})")
        # 重新定长短, and this time nobody says stop
        pg.locator(".dm-film-row button").nth(1).click()
        ok(until(lambda: pg.locator(".dm-film-here").count() == 1, 5000), "重新定长短: all of it again")
        if pg.evaluate("() => !!window.__player && !!document.querySelector('.fake-yt')"):
            until(lambda: pg.evaluate("() => window.__player.getPlayerState()") == 1, 3000)
            pg.evaluate("() => window.__player._s(0)")
            ok(until(lambda: pg.locator(".fake-yt").count() == 0, 4000), "played to its end")
            pg.wait_for_timeout(600)
            words = pg.locator(".dm-film-open small").inner_text()
            ok(words == ("整段都演" if zh else "all of it"), f"all of it is the scene ({words})")
            shoot(pg, "3whole")
        else:
            pg.wait_for_timeout(6500)
            pg.locator(".dm-film-here").click()
            pg.wait_for_timeout(600)
        cast = lambda: pg.locator(".dm-ng-team").first.locator("li small").all_inner_texts()
        c0 = cast()
        pg.locator(".dm-ng-spin").first.click()
        pg.wait_for_timeout(300)
        ok(cast() != c0, f"换角色: {c0} → {cast()}")
        press(pg)
        ok(until(lambda: stage(pg) == "wait", 4000), "the first team gets into place")
        fits(pg, "getting into place")
        pg.wait_for_timeout(400)
        shoot(pg, "4wait")
        press(pg)
        ok(until(lambda: stage(pg) == "run", 6000), "三，二，一: the clock is going")
        fits(pg, "the judge's button")
        for i in range(3):
            pg.wait_for_timeout(900)
            pg.locator(".dm-ng-button").click()
            ok(until(lambda: stage(pg) == "ng", 2000) and pg.locator(".dm-ng-lamps i.is-on").count() == i + 1, f"NG {i + 1}: one judge is enough on one phone")
            if not i:
                pg.wait_for_timeout(600)
                fits(pg, "NG")
                shoot(pg, "5ng")
                pg.locator(".dm-ng-whys button").nth(0).click()
                pg.wait_for_timeout(250)
                ok(pg.locator(".dm-ng-whys button[aria-pressed=true]").count() == 1, "笑场了")
            ok(until(lambda: stage(pg) == "run", 6000), f"take {i + 2}")
        ok(pg.locator(".dm-ng-button").is_disabled(), "three is all there are: the fourth take counts")
        shoot(pg, "6spent")
        press(pg)
        ok(until(lambda: stage(pg) == "out", 2000), "演完了，过！")
        fits(pg, "their time")
        shoot(pg, "7out")
        ok(until(lambda: stage(pg) == "wait", 8000), "the other team")
        press(pg)
        until(lambda: stage(pg) == "run", 6000)
        pg.wait_for_timeout(1500)
        press(pg)
        ok(until(lambda: pg.locator(".dm-ng-board li").count() == 2, 14000), "the board")
        ok(pg.locator(".dm-ng-board li.is-win").count() == 1, "with a winner")
        pg.wait_for_timeout(3200)
        fits(pg, "the board")
        shoot(pg, "8board")
        until(lambda: pg.locator(".stamp-layer").count() == 1, 12000)
        clear_stamps([pg], wait=False)
        press(pg)
        ok(until(lambda: pg.locator(".dm-ng-brief").count() == 1, 6000), "the next act")
        in_order(pg, ["learn", "side0", "three", "two", "one", "action", "cut0", "cut1", "cut2", "wrap", "side1", "three", "action", "wrap", "fastest", "extra"], "the director")
        ok(not pg._errs, f"no errors {pg._errs[:2]}")
        pg.close()

    # 2. a table with a TV
    if ONLY in ("", "2"):
        tv = tv_page(b)
        yt(tv)
        tv, ph = table(b, 6, tv=tv)
        host = ph[0]
        by = {me(g): g for g in ph}
        pick_ng(host)
        ok(until(lambda: tv.locator(".tvd-ng-sides li").count() == 2, 4000), "the TV has the teams")
        guest = ph[1]
        fits(guest, "a guest's setup")
        k = lambda g: next(i for i, t in enumerate(view(host)["ng"]["teams"]) if me(g) in t)
        was = k(guest)
        guest.locator(".dm-teams-list button.is-me").click()
        ok(until(lambda: k(guest) != was, 3000), "a guest changes sides on their own phone")
        shoot(tv, "9tv-setup")
        press(host)
        ok(until(lambda: bool((view(host) or {}).get("film")), 9000) and until(lambda: tv.locator(".tvd-film").count() == 1, 4000), "it begins with the original, on the TV")
        ok(guest.locator(".dm-film-here").count() == 1, "every phone can say 就演到这里")
        host.wait_for_timeout(5200)
        fits(guest, "the remote")
        shoot(guest, "10remote")
        guest.locator(".dm-film-here").click()
        ok(until(lambda: not view(host).get("film") and (act(host).get("to") or 0) >= 4, 4000), f"the scene ends there ({act(host).get('to')} s)")
        tv.wait_for_timeout(900)
        shoot(tv, "11tv-brief")
        teams = view(host)["ng"]["teams"]
        first, second = act(host)["order"]
        a0 = by[teams[first][0]]
        fits(a0, "a team's parts")
        swap = a0.locator(".dm-ng-team.is-mine li > button")
        if swap.count():
            c0 = act(host)["casts"][first]
            swap.first.click()
            ok(until(lambda: act(host)["casts"][first] != c0, 3000), "换我演")
        press(a0)
        ok(until(lambda: act(host).get("ready") == [first], 3000), "one of them says the team is ready")
        press(by[teams[second][1]])
        ok(until(lambda: phase(host) == "act" and act(host)["stage"] == "wait", 4000), "both: on stage")
        judges = [by[x] for x in act(host)["judges"]]
        ok(sorted(me(g) for g in judges) == sorted(teams[second]) and act(host)["need"] == 2, "the other team are the judges: two of three")
        fits(judges[0], "a judge, before")
        press(a0)
        ok(until(lambda: act(host)["stage"] == "run", 6000), "rolling")
        tv.wait_for_timeout(1200)
        t1 = tv.locator(".tvd-ng-clock b").inner_text()
        tv.wait_for_timeout(1000)
        ok(tv.locator(".tvd-ng-clock b").inner_text() != t1, "the TV's clock is going")
        fits(judges[0], "a judge's button")
        fits(a0, "the team's phone")
        shoot(tv, "12tv-run")
        judges[0].locator(".dm-ng-button").click()
        ok(until(lambda: len(act(host)["calls"]) == 1, 2000) and act(host)["stage"] == "run", "one judge alone doesn't stop them")
        ok(until(lambda: judges[1].locator(".dm-ng-need i.is-on").count() == 1, 2000), "the others see who has called it")
        judges[1].locator(".dm-ng-button").click()
        ok(until(lambda: act(host)["stage"] == "ng", 2000), "two do")
        ok(until(lambda: tv.locator(".tvd-ng-stamp").count() == 1, 2000), "NG！ on the TV")
        judges[1].locator(".dm-ng-whys button").nth(1).click()
        ok(until(lambda: act(host).get("why") == 1, 2000), "忘词了")
        tv.wait_for_timeout(250)
        shoot(tv, "13tv-ng")
        ok(until(lambda: act(host)["stage"] == "run" and act(host)["take"] == 2, 6000), "take 2")
        a0.wait_for_timeout(1200)
        press(a0)
        ok(until(lambda: act(host)["stage"] == "check", 2000), "演完了！ anything wrong?")
        tv.wait_for_timeout(300)
        fits(judges[2], "a judge, at the check")
        shoot(judges[2], "14check")
        shoot(tv, "15tv-check")
        for g in judges[:2]:
            press(g)
        ok(until(lambda: act(host)["stage"] == "out", 3000), "两个人说没毛病: 过")
        tv.wait_for_timeout(500)
        shoot(tv, "16tv-out")
        ok(until(lambda: act(host).get("stage") == "wait" and act(host)["turn"] == 1, 9000), "the other team")
        c0 = by[teams[second][2]]
        press(c0)
        until(lambda: act(host)["stage"] == "run", 6000)
        c0.wait_for_timeout(1500)
        press(c0)
        for g in [by[x] for x in act(host).get("judges", [])][:2]:
            press(g)
        ok(until(lambda: phase(host) == "reveal", 12000), "the board")
        ok(until(lambda: tv.locator(".dm-ng-board li").count() == 2, 6000), "on the TV")
        tv.wait_for_timeout(5200)
        fits(guest, "the board on a phone")
        shoot(tv, "17tv-board")
        scores = view(host)["scores"]
        win = view(host)["result"]["ng"]["win"]
        ok(all(scores[x] == 3 for x in teams[win]) and all(scores[x] == 1 for x in teams[1 - win]), f"three each, and one each for finishing {scores}")
        until(lambda: any(g.locator(".stamp-layer").count() for g in ph), 12000)
        clear_stamps(ph)
        press(host)
        ok(until(lambda: phase(host) == "brief" and act(host)["order"][0] == second, 8000), "the next act: the other team goes first")
        in_order(tv, ["original", "learn", "side0", "three", "action", "cut0", "check", "wrap", "side1", "check", "wrap", "fastest", "extra"], "the director, on the TV")
        ok(not any(director(g) for g in ph), "and nobody's phone says it as well")
        ok(not any(g._errs for g in [tv, *ph]), f"no errors {[g._errs[:1] for g in [tv, *ph] if g._errs]}")
        for g in [tv, *ph]:
            g.close()

    # 3. a table with no TV: the original is on whichever phone wants it, and the host's phone has the sound
    if ONLY in ("", "3"):
        host, guests, _ = seat_table(b, NAMES[:5], LANG, loud=True)
        ph = [host, *guests]
        for g in ph:
            yt(g)
        start_game(host, ph, "drama")
        host.wait_for_selector(".dm-bills")
        host.wait_for_timeout(900)
        by = {me(g): g for g in ph}
        pick_ng(host)
        press(host)
        ok(until(lambda: phase(host) == "brief", 9000) and not view(host).get("film"), "nothing plays by itself")
        a1, a2 = ph[1], ph[2]
        a1.locator(".dm-film-open").click()
        a2.locator(".dm-film-open").click()
        ok(until(lambda: a1.locator(".dm-film-here").is_visible() and a2.locator(".dm-film-here").is_visible(), 6000), "two of them watch it, each on their own phone")
        a1.wait_for_timeout(6500)
        a1.locator(".dm-film-here").click()
        ok(until(lambda: (act(host).get("to") or 0) >= 4, 4000), f"one of them says that's enough ({act(host).get('to')} s)")
        ok(until(lambda: not a2.locator(".dm-film-here").is_visible(), 9000), "and the other's stops there too")
        # (a scene with a part for only some of a team: the others help from the side, and can take one)
        teams = view(host)["ng"]["teams"]
        first = act(host)["order"][0]
        spare = [x for x in teams[first] if x not in act(host)["casts"][first]]
        if spare:
            g = by[spare[0]]
            g.locator(".dm-ng-team.is-mine li > button").first.click()
            ok(until(lambda: spare[0] in act(host)["casts"][first], 3000), "whoever was prompting takes a part")
        press(host) if not host.locator(".dm-dock .net-wait").count() else None
        host.locator("button.dm-act-link").last.click()
        ok(until(lambda: phase(host) == "act", 4000), "the host doesn't wait for the rest")
        press(host)
        ok(until(lambda: act(host)["stage"] == "run", 6000), "the host can start them")
        fits(host, "the host's phone")
        shoot(host, "18no-tv")
        judge = by[next(x for x in act(host)["judges"])]
        judge.wait_for_timeout(700)
        gone = by[next(x for x in act(host)["casts"][first] if x and by[x] is not host)]
        gone.close()
        judge.wait_for_timeout(1500)
        ok(act(host)["stage"] == "run", "a phone that goes dark in the middle stops nothing")
        # (WebKit writes down a socket the page itself closed again before it was up)
        errs = [(g._name, e) for g in ph if g is not gone for e in g._errs if "WebSocket" not in e]
        ok(not errs, f"no errors {errs[:3]}")
        in_order(host, ["learn", f"side{first}", "three", "action"], "the director, on the host's phone")
        for g in ph:
            if g is not gone:
                g.close()

    # 4. how it fits: small phones, wide ones, a big table, the TV with four teams
    if ONLY in ("", "4"):
        for w, h, n in ((320, 568, 6), (375, 553, 12), (430, 932, 8), (844, 390, 6)):
            pg = one_phone(b, min(n, 8), w=w, h=h, name=f"{w}x{h}")
            pick_ng(pg)
            fits(pg, f"{w} by {h}, the teams")
            shoot(pg, f"20-{w}x{h}-teams")
            press(pg)
            pg.wait_for_selector(".dm-ng-brief")
            pg.wait_for_timeout(600)
            fits(pg, f"{w} by {h}, the parts")
            shoot(pg, f"21-{w}x{h}-brief")
            press(pg)
            until(lambda: stage(pg) == "wait", 4000)
            pg.wait_for_timeout(300)
            fits(pg, f"{w} by {h}, getting into place")
            shoot(pg, f"22-{w}x{h}-wait")
            press(pg)
            until(lambda: stage(pg) == "run", 6000)
            pg.wait_for_timeout(300)
            fits(pg, f"{w} by {h}, the button")
            r = pg.evaluate("""() => { const b = document.querySelector('.dm-ng-button').getBoundingClientRect(); const d = (document.querySelector('.game-actions, .dm-dock')).getBoundingClientRect(); return [b.top, b.bottom, d.top, innerHeight, b.width]; }""")
            ok(r[0] >= 0 and r[1] <= max(r[2], 0) + 2 and r[4] >= 130, f"{w} by {h}: the whole button in sight, above the dock {[round(x) for x in r]}")
            shoot(pg, f"23-{w}x{h}-run")
            pg.locator(".dm-ng-button").click()
            until(lambda: stage(pg) == "ng", 2000)
            pg.wait_for_timeout(500)
            fits(pg, f"{w} by {h}, NG")
            shoot(pg, f"24-{w}x{h}-ng")
            pg.close()
    # 5. the TV's camera, a whole night: an NG each act, and the outtakes at the curtain call
    if ONLY == "5":
        b.close()
        b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        tv = tv_page(b, permissions=["camera", "microphone"])
        yt(tv)
        tv, ph = table(b, 4, tv=tv)
        host = ph[0]
        by = {me(g): g for g in ph}
        pick_ng(host)
        tv.locator(".tvd-cam-btn").click()
        ok(until(lambda: tv.locator(".tvd-cam-preview").count() == 1, 8000), "the camera is on")
        press(host)
        for n in range(3):
            until(lambda: phase(host) == "brief" and view(host).get("film"), 9000)
            host.locator(".dm-film-x").click()
            host.wait_for_timeout(900)
            host.locator("button.dm-act-link").last.click()
            for t in range(2):
                until(lambda: act(host).get("stage") == "wait" and act(host)["turn"] == t, 14000)
                a = act(host)
                team = view(host)["ng"]["teams"][a["order"][t]]
                host.wait_for_timeout(700)
                press(by[team[0]])
                until(lambda: act(host).get("stage") == "run", 6000)
                tv.wait_for_timeout(3500)
                if t == 0:
                    if n == 0:
                        ok(tv.locator(".tvd-rec").count() == 1, "a red light while they're filmed")
                        shoot(tv, "25tv-filming")
                    for q in a["judges"][: a["need"]]:
                        by[q].locator(".dm-ng-button").click()
                    until(lambda: act(host).get("stage") == "ng", 3000)
                    tv.wait_for_timeout(500)
                    by[a["judges"][0]].locator(".dm-ng-whys button").nth(n).click()
                    until(lambda: act(host).get("stage") == "run", 6000)
                    tv.wait_for_timeout(2500)
                press(by[team[0]])
                until(lambda: act(host).get("stage") != "run", 3000)
                for q in a["judges"]:
                    if act(host).get("stage") == "check":
                        try:
                            by[q].locator(".dm-dock .btn-primary:visible").last.click(timeout=1200)
                        except Exception:
                            pass
            ok(until(lambda: phase(host) == "reveal", 14000), f"act {n + 1}: the board")
            until(lambda: clear_stamps(ph, wait=False) or phase(host) != "reveal" or (host.locator(".dm-dock .btn-primary:visible:not([disabled])").count() and press(host, 200)) or phase(host) != "reveal", 30000, 700)
        ok(until(lambda: phase(tv) == "end", 12000), "the curtain call")
        ok(until(lambda: tv.locator(".tvd-montage").count() == 1, 120000, 500), "tonight's best moments")
        until(lambda: tv.locator(".tvd-replay-caption").count() == 1, 5000)
        tv.wait_for_timeout(1200)
        shoot(tv, "26tv-outtakes")
        seen = []
        until(lambda: (lambda x: (seen.append(x) if x and x not in seen else None, tv.locator(".tvd-montage").count() == 0)[1])((tv.locator(".tvd-replay-caption").inner_text() if tv.locator(".tvd-replay-caption").count() else "").replace("\n", " · ")), 70000, 400)
        whys = ("笑场了", "忘词了", "词不对") if zh else ("laughing", "forgot a line", "wrong words")
        ok(all(any(w in x for x in seen) for w in whys), f"every act's NG, and what for: {seen}")
        ok(not tv._errs, f"no errors {tv._errs[:3]}")
    b.close()

print(f"\n{len(fails)} failed: {fails}" if fails else "\nall passed")
sys.exit(1 if fails else 0)
